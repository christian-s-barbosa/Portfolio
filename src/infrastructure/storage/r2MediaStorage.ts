import {
  CopyObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { MediaStoragePort } from '@/application/ports/mediaStoragePort';
import type { SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import { AppError, isAppError } from '@/domain/errors/appError';

const MAX_DELETE_BATCH = 1000;

export interface R2MediaStorageOptions {
  readonly accountId: string;
  readonly stagingBucket: string;
  readonly mediaBucket: string;
  readonly mediaPublicUrl: string;
  readonly secretsProvider: SecretsProviderPort;
  readonly s3ClientOverride?: S3Client;
}

function encodeCopySource(bucket: string, key: string): string {
  const encodedKey = key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${bucket}/${encodedKey}`;
}

function isNotFoundS3Error(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const err = error as { name?: unknown; $metadata?: { httpStatusCode?: unknown } };
  return (
    err.name === 'NotFound' ||
    err.name === 'NoSuchKey' ||
    err.$metadata?.httpStatusCode === 404
  );
}

function toStorageUnavailable(error: unknown): AppError {
  if (isAppError(error)) {
    return error;
  }
  return new AppError(
    'SERVICE_UNAVAILABLE',
    'Serviço de armazenamento temporariamente indisponível.',
    { cause: error },
  );
}

async function bodyToUint8Array(body: unknown): Promise<Uint8Array> {
  if (body === null || body === undefined) {
    return new Uint8Array(0);
  }
  if (body instanceof Uint8Array) {
    return body;
  }
  if (
    typeof body === 'object' &&
    'transformToByteArray' in body &&
    typeof (body as { transformToByteArray?: unknown }).transformToByteArray === 'function'
  ) {
    return (body as { transformToByteArray(): Promise<Uint8Array> }).transformToByteArray();
  }
  if (typeof body === 'object' && Symbol.asyncIterator in body) {
    const chunks: Uint8Array[] = [];
    for await (const chunk of body as AsyncIterable<Uint8Array | Buffer | string>) {
      if (typeof chunk === 'string') {
        chunks.push(new TextEncoder().encode(chunk));
      } else {
        chunks.push(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength));
      }
    }
    const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return merged;
  }
  return new Uint8Array(0);
}

export class R2MediaStorage implements MediaStoragePort {
  private readonly accountId: string;
  private readonly stagingBucket: string;
  private readonly mediaBucket: string;
  private readonly mediaPublicUrl: string;
  private readonly secretsProvider: SecretsProviderPort;
  private client: S3Client | null;

  constructor(options: R2MediaStorageOptions) {
    this.accountId = options.accountId;
    this.stagingBucket = options.stagingBucket;
    this.mediaBucket = options.mediaBucket;
    this.mediaPublicUrl = options.mediaPublicUrl.replace(/\/+$/, '');
    this.secretsProvider = options.secretsProvider;
    this.client = options.s3ClientOverride ?? null;
  }

  private async getClient(): Promise<S3Client> {
    if (this.client !== null) {
      return this.client;
    }
    const secrets = await this.secretsProvider.getSecrets();
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${this.accountId}.r2.cloudflarestorage.com`,
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      credentials: {
        accessKeyId: secrets.r2AccessKeyId,
        secretAccessKey: secrets.r2SecretAccessKey,
      },
    });
    return this.client;
  }

  async createStagingPresignedPut(params: {
    readonly tmpKey: string;
    readonly contentLength: number;
    readonly expiresInSec: number;
  }): Promise<{
    readonly uploadUrl: string;
    readonly requiredHeaders: Readonly<Record<string, string>>;
  }> {
    try {
      const client = await this.getClient();
      const command = new PutObjectCommand({
        Bucket: this.stagingBucket,
        Key: params.tmpKey,
        ContentLength: params.contentLength,
      });
      const uploadUrl = await getSignedUrl(client, command, {
        expiresIn: params.expiresInSec,
      });
      // Content-Length é enviado nativamente pelo navegador via XMLHttpRequest(File) — NUNCA em requiredHeaders
      return {
        uploadUrl,
        requiredHeaders: {},
      };
    } catch (error: unknown) {
      throw toStorageUnavailable(error);
    }
  }

  async headAndReadPrefixFromStaging(
    tmpKey: string,
    maxPrefixBytes: number,
  ): Promise<{ readonly sizeBytes: number; readonly prefix: Uint8Array } | null> {
    let client: S3Client;
    let sizeBytes: number;
    try {
      client = await this.getClient();
      const head = await client.send(
        new HeadObjectCommand({
          Bucket: this.stagingBucket,
          Key: tmpKey,
        }),
      );
      sizeBytes = Number(head.ContentLength ?? 0);
    } catch (error: unknown) {
      if (isNotFoundS3Error(error)) {
        return null;
      }
      throw toStorageUnavailable(error);
    }

    // Evita 416 Range Not Satisfiable para arquivos vazios
    if (sizeBytes <= 0 || maxPrefixBytes <= 0) {
      return { sizeBytes: Math.max(0, sizeBytes), prefix: new Uint8Array(0) };
    }

    const endByte = Math.min(sizeBytes, maxPrefixBytes) - 1;
    try {
      const getRes = await client.send(
        new GetObjectCommand({
          Bucket: this.stagingBucket,
          Key: tmpKey,
          Range: `bytes=0-${endByte}`,
        }),
      );
      const prefix = await bodyToUint8Array(getRes.Body);
      return { sizeBytes, prefix };
    } catch (error: unknown) {
      if (isNotFoundS3Error(error)) {
        return null;
      }
      throw toStorageUnavailable(error);
    }
  }

  async promoteTmpToVerifiedStaging(
    tmpKey: string,
    verifiedKey: string,
    contentType: string,
  ): Promise<void> {
    try {
      const client = await this.getClient();
      await client.send(
        new CopyObjectCommand({
          Bucket: this.stagingBucket,
          Key: verifiedKey,
          CopySource: encodeCopySource(this.stagingBucket, tmpKey),
          MetadataDirective: 'REPLACE',
          ContentType: contentType,
          CacheControl: 'private, no-store',
        }),
      );
    } catch (error: unknown) {
      throw toStorageUnavailable(error);
    }
  }

  async createStagingPresignedGet(
    verifiedKey: string,
    expiresInSec: number,
  ): Promise<string> {
    try {
      const client = await this.getClient();
      const command = new GetObjectCommand({
        Bucket: this.stagingBucket,
        Key: verifiedKey,
      });
      return await getSignedUrl(client, command, { expiresIn: expiresInSec });
    } catch (error: unknown) {
      throw toStorageUnavailable(error);
    }
  }

  async promoteStagingToPublicMedia(params: {
    readonly sourceBucket: 'staging';
    readonly sourceKey: string;
    readonly targetKey: string;
    readonly contentType: string;
    readonly cacheControl: string;
  }): Promise<{ readonly publicUrl: string }> {
    try {
      const client = await this.getClient();
      await client.send(
        new CopyObjectCommand({
          Bucket: this.mediaBucket,
          Key: params.targetKey,
          CopySource: encodeCopySource(this.stagingBucket, params.sourceKey),
          MetadataDirective: 'REPLACE',
          ContentType: params.contentType,
          CacheControl: params.cacheControl,
        }),
      );

      const normalizedKey = params.targetKey.replace(/^\/+/, '');
      return {
        publicUrl: `${this.mediaPublicUrl}/${normalizedKey}`,
      };
    } catch (error: unknown) {
      throw toStorageUnavailable(error);
    }
  }

  async deleteFromStaging(keys: readonly string[]): Promise<void> {
    await this.deleteKeysFromBucket(this.stagingBucket, keys);
  }

  async deleteFromPublicMedia(keys: readonly string[]): Promise<void> {
    await this.deleteKeysFromBucket(this.mediaBucket, keys);
  }

  private async deleteKeysFromBucket(
    bucket: string,
    keys: readonly string[],
  ): Promise<void> {
    const uniqueKeys = [...new Set(keys.filter((k) => k.length > 0))];
    if (uniqueKeys.length === 0) {
      return;
    }

    try {
      const client = await this.getClient();
      for (let i = 0; i < uniqueKeys.length; i += MAX_DELETE_BATCH) {
        const chunk = uniqueKeys.slice(i, i + MAX_DELETE_BATCH);
        const result = await client.send(
          new DeleteObjectsCommand({
            Bucket: bucket,
            Delete: {
              Objects: chunk.map((Key) => ({ Key })),
              Quiet: true,
            },
          }),
        );
        if (result.Errors !== undefined && result.Errors.length > 0) {
          throw new Error(
            `DeleteObjects partial failure (${result.Errors.length} errors)`,
          );
        }
      }
    } catch (error: unknown) {
      throw toStorageUnavailable(error);
    }
  }
}
