import {
  BatchWriteCommand,
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { AuthRepository } from '@/application/ports/authRepository';
import type {
  AdminSession,
  OwnerCredential,
  RecoveryToken,
} from '@/domain/auth/authTypes';
import {
  dynamoKeys,
  getTransactionCancellationReasons,
  isConditionalCheckFailed,
  toDynamoServiceUnavailable,
} from '@/infrastructure/dynamodb/keyBuilder';

const BATCH_WRITE_CHUNK_SIZE = 25;
const MAX_BATCH_RETRIES = 5;

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class DynamoAuthRepository implements AuthRepository {
  constructor(
    private readonly docClient: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async getOwnerCredential(): Promise<OwnerCredential | null> {
    try {
      const response = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: dynamoKeys.ownerCredential(),
        }),
      );
      if (response.Item === undefined) {
        return null;
      }
      const item = response.Item;
      return {
        email: String(item.email),
        passwordHash: String(item.passwordHash),
        passwordSalt: String(item.passwordSalt),
        updatedAt: String(item.updatedAt),
      };
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async createSession(session: AdminSession): Promise<void> {
    try {
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            ...dynamoKeys.session(session.tokenHash),
            entityType: 'ADMIN_SESSION',
            tokenHash: session.tokenHash,
            createdAt: session.createdAt,
            lastActivityAt: session.lastActivityAt,
            absoluteExpiresAt: session.absoluteExpiresAt,
            idleExpiresAt: session.idleExpiresAt,
            expiresAt: session.expiresAt,
          },
        }),
      );
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async findSession(tokenHash: string): Promise<AdminSession | null> {
    try {
      const response = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: dynamoKeys.session(tokenHash),
        }),
      );
      if (response.Item === undefined) {
        return null;
      }
      const item = response.Item;
      return {
        tokenHash: String(item.tokenHash),
        createdAt: String(item.createdAt),
        lastActivityAt: String(item.lastActivityAt),
        absoluteExpiresAt: Number(item.absoluteExpiresAt),
        idleExpiresAt: Number(item.idleExpiresAt),
        expiresAt: Number(item.expiresAt),
      };
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async touchSessionIdle(
    tokenHash: string,
    lastActivityAt: string,
    idleExpiresAt: number,
  ): Promise<void> {
    try {
      await this.docClient.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: dynamoKeys.session(tokenHash),
          ConditionExpression: 'attribute_exists(PK)',
          UpdateExpression:
            'SET lastActivityAt = :lastActivityAt, idleExpiresAt = :idleExpiresAt',
          ExpressionAttributeValues: {
            ':lastActivityAt': lastActivityAt,
            ':idleExpiresAt': idleExpiresAt,
          },
        }),
      );
    } catch (error: unknown) {
      if (isConditionalCheckFailed(error)) {
        return;
      }
      throw toDynamoServiceUnavailable(error);
    }
  }

  async deleteSession(tokenHash: string): Promise<void> {
    try {
      await this.docClient.send(
        new DeleteCommand({
          TableName: this.tableName,
          Key: dynamoKeys.session(tokenHash),
        }),
      );
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async revokeAllSessions(): Promise<void> {
    try {
      const sessionKeys: { PK: string; SK: string }[] = [];
      let exclusiveStartKey: Record<string, unknown> | undefined;

      do {
        const response = await this.docClient.send(
          new QueryCommand({
            TableName: this.tableName,
            KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
            ExpressionAttributeValues: {
              ':pk': dynamoKeys.sessionsPk(),
              ':prefix': 'SESSION#',
            },
            ProjectionExpression: 'PK, SK',
            ...(exclusiveStartKey !== undefined ? { ExclusiveStartKey: exclusiveStartKey } : {}),
          }),
        );

        for (const item of response.Items ?? []) {
          sessionKeys.push({ PK: String(item.PK), SK: String(item.SK) });
        }

        exclusiveStartKey = response.LastEvaluatedKey as Record<string, unknown> | undefined;
      } while (exclusiveStartKey !== undefined);

      for (let i = 0; i < sessionKeys.length; i += BATCH_WRITE_CHUNK_SIZE) {
        let pendingRequests = sessionKeys.slice(i, i + BATCH_WRITE_CHUNK_SIZE).map((key) => ({
          DeleteRequest: { Key: key },
        }));

        let attempt = 0;
        while (pendingRequests.length > 0) {
          const response = await this.docClient.send(
            new BatchWriteCommand({
              RequestItems: {
                [this.tableName]: pendingRequests,
              },
            }),
          );

          const unprocessed = response.UnprocessedItems?.[this.tableName];
          if (unprocessed === undefined || unprocessed.length === 0) {
            break;
          }

          attempt += 1;
          if (attempt > MAX_BATCH_RETRIES) {
            throw new Error('Failed to revoke all sessions after retries');
          }

          pendingRequests = unprocessed as typeof pendingRequests;
          await sleepMs(50 * 2 ** (attempt - 1));
        }
      }
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async createRecoveryToken(token: RecoveryToken): Promise<void> {
    try {
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            ...dynamoKeys.recoveryToken(token.tokenHash),
            entityType: 'RECOVERY_TOKEN',
            tokenHash: token.tokenHash,
            used: token.used,
            createdAt: token.createdAt,
            expiresAt: token.expiresAt,
          },
        }),
      );
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async findRecoveryToken(tokenHash: string): Promise<RecoveryToken | null> {
    try {
      const response = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: dynamoKeys.recoveryToken(tokenHash),
        }),
      );
      if (response.Item === undefined) {
        return null;
      }
      const item = response.Item;
      return {
        tokenHash: String(item.tokenHash),
        used: Boolean(item.used),
        createdAt: String(item.createdAt),
        expiresAt: Number(item.expiresAt),
      };
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async consumeRecoveryTokenAndUpdatePassword(params: {
    readonly tokenHash: string;
    readonly nowEpochSec: number;
    readonly newPasswordHash: string;
    readonly newPasswordSalt: string;
    readonly updatedAt: string;
  }): Promise<boolean> {
    try {
      await this.docClient.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Update: {
                TableName: this.tableName,
                Key: dynamoKeys.recoveryToken(params.tokenHash),
                ConditionExpression: 'attribute_exists(PK) AND used = :false AND expiresAt > :now',
                UpdateExpression: 'SET used = :true',
                ExpressionAttributeValues: {
                  ':false': false,
                  ':true': true,
                  ':now': params.nowEpochSec,
                },
              },
            },
            {
              Update: {
                TableName: this.tableName,
                Key: dynamoKeys.ownerCredential(),
                ConditionExpression: 'attribute_exists(PK)',
                UpdateExpression:
                  'SET passwordHash = :hash, passwordSalt = :salt, updatedAt = :updatedAt',
                ExpressionAttributeValues: {
                  ':hash': params.newPasswordHash,
                  ':salt': params.newPasswordSalt,
                  ':updatedAt': params.updatedAt,
                },
              },
            },
          ],
        }),
      );
      return true;
    } catch (error: unknown) {
      const reasons = getTransactionCancellationReasons(error);
      if (reasons !== null && reasons[0]?.Code === 'ConditionalCheckFailed') {
        return false;
      }
      throw toDynamoServiceUnavailable(error);
    }
  }
}
