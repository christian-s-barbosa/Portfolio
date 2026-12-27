import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { CvRepository } from '@/application/ports/cvRepository';
import type { CvRecord } from '@/domain/cv/cvTypes';
import {
  dynamoKeys,
  toDynamoServiceUnavailable,
} from '@/infrastructure/dynamodb/keyBuilder';

export class DynamoCvRepository implements CvRepository {
  constructor(
    private readonly docClient: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async getCurrent(): Promise<CvRecord | null> {
    try {
      const response = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: dynamoKeys.cvCurrent(),
        }),
      );
      if (response.Item === undefined) {
        return null;
      }
      const item = response.Item;
      return {
        key: String(item.key),
        url: String(item.url),
        fileName: String(item.fileName),
        sizeBytes: Number(item.sizeBytes),
        updatedAt: String(item.updatedAt),
      };
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async saveCurrent(record: CvRecord): Promise<void> {
    try {
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            ...dynamoKeys.cvCurrent(),
            entityType: 'CV',
            key: record.key,
            url: record.url,
            fileName: record.fileName,
            sizeBytes: record.sizeBytes,
            updatedAt: record.updatedAt,
          },
        }),
      );
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async deleteCurrent(): Promise<void> {
    try {
      await this.docClient.send(
        new DeleteCommand({
          TableName: this.tableName,
          Key: dynamoKeys.cvCurrent(),
        }),
      );
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }
}
