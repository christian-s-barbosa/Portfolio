import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { StagedUploadRepository } from '@/application/ports/stagedUploadRepository';
import type { AllowedImageMime } from '@/domain/project/projectTypes';
import type { StagedUpload } from '@/domain/upload/uploadTypes';
import {
  dynamoKeys,
  toDynamoServiceUnavailable,
} from '@/infrastructure/dynamodb/keyBuilder';

export class DynamoStagedUploadRepository implements StagedUploadRepository {
  constructor(
    private readonly docClient: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async save(upload: StagedUpload): Promise<void> {
    try {
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            ...dynamoKeys.stagedUpload(upload.uploadId),
            entityType: 'STAGED_UPLOAD',
            uploadId: upload.uploadId,
            purpose: upload.purpose,
            stagingKey: upload.stagingKey,
            mimeType: upload.mimeType,
            sizeBytes: upload.sizeBytes,
            createdAt: upload.createdAt,
            expiresAt: upload.expiresAt,
          },
        }),
      );
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async findActiveById(
    uploadId: string,
    nowEpochSec: number,
  ): Promise<StagedUpload | null> {
    try {
      const response = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: dynamoKeys.stagedUpload(uploadId),
        }),
      );
      const item = response.Item;
      if (item === undefined) {
        return null;
      }

      const expiresAt = Number(item.expiresAt);
      if (expiresAt <= nowEpochSec) {
        return null;
      }

      return {
        uploadId: String(item.uploadId),
        purpose: item.purpose as 'cover' | 'gallery',
        stagingKey: String(item.stagingKey),
        mimeType: item.mimeType as AllowedImageMime,
        sizeBytes: Number(item.sizeBytes),
        createdAt: String(item.createdAt),
        expiresAt,
      };
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async deleteById(uploadId: string): Promise<void> {
    try {
      await this.docClient.send(
        new DeleteCommand({
          TableName: this.tableName,
          Key: dynamoKeys.stagedUpload(uploadId),
        }),
      );
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }
}
