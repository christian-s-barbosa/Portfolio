export interface MediaStoragePort {
  createStagingPresignedPut(params: {
    readonly tmpKey: string;
    readonly contentLength: number;
    readonly expiresInSec: number;
  }): Promise<{
    readonly uploadUrl: string;
    readonly requiredHeaders: Readonly<Record<string, string>>;
  }>;
  headAndReadPrefixFromStaging(
    tmpKey: string,
    maxPrefixBytes: number,
  ): Promise<{ readonly sizeBytes: number; readonly prefix: Uint8Array } | null>;
  promoteTmpToVerifiedStaging(
    tmpKey: string,
    verifiedKey: string,
    contentType: string,
  ): Promise<void>;
  createStagingPresignedGet(verifiedKey: string, expiresInSec: number): Promise<string>;
  promoteStagingToPublicMedia(params: {
    readonly sourceBucket: 'staging';
    readonly sourceKey: string;
    readonly targetKey: string;
    readonly contentType: string;
    readonly cacheControl: string;
  }): Promise<{ readonly publicUrl: string }>;
  deleteFromStaging(keys: readonly string[]): Promise<void>;
  deleteFromPublicMedia(keys: readonly string[]): Promise<void>;
}
