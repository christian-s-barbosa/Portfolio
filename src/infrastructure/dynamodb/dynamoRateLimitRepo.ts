import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  UpdateCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type {
  LoginLockoutResult,
  RateLimitConsumeResult,
  RateLimitRepository,
  RateLimitScope,
} from '@/application/ports/rateLimitRepository';
import { AppError } from '@/domain/errors/appError';
import {
  dynamoKeys,
  isConditionalCheckFailed,
  toDynamoServiceUnavailable,
} from '@/infrastructure/dynamodb/keyBuilder';

const TTL_GRACE_BUFFER_SEC = 300;
const MAX_RACE_RETRIES = 3;

export class DynamoRateLimitRepository implements RateLimitRepository {
  constructor(
    private readonly docClient: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async consumeFixedWindow(params: {
    readonly scope: RateLimitScope;
    readonly key: string;
    readonly limit: number;
    readonly windowSec: number;
    readonly nowEpochSec: number;
  }): Promise<RateLimitConsumeResult> {
    const itemKey = dynamoKeys.rateLimit(params.scope, params.key);
    const nextResetAt = params.nowEpochSec + params.windowSec;
    const ttlExpiresAt = nextResetAt + TTL_GRACE_BUFFER_SEC;

    for (let attempt = 0; attempt < MAX_RACE_RETRIES; attempt += 1) {
      // 1. Inicia ou reinicia janela expirada (ou corrompida sem windowResetAt) atomicamente
      try {
        await this.docClient.send(
          new PutCommand({
            TableName: this.tableName,
            Item: {
              ...itemKey,
              entityType: 'RATE_LIMIT',
              count: 1,
              windowResetAt: nextResetAt,
              expiresAt: ttlExpiresAt,
            },
            ConditionExpression:
              'attribute_not_exists(PK) OR attribute_not_exists(windowResetAt) OR windowResetAt <= :now',
            ExpressionAttributeValues: {
              ':now': params.nowEpochSec,
            },
          }),
        );

        return {
          allowed: 1 <= params.limit,
          retryAfterSec: params.windowSec,
          currentCount: 1,
        };
      } catch (error: unknown) {
        if (!isConditionalCheckFailed(error)) {
          throw toDynamoServiceUnavailable(error);
        }
      }

      // 2. Janela ativa: incremento atômico exigindo que o item exista e não tenha expirado
      // (impede upsert de item zumbi sem windowResetAt/expiresAt em corrida com Delete/TTL)
      try {
        const updated = await this.docClient.send(
          new UpdateCommand({
            TableName: this.tableName,
            Key: itemKey,
            ConditionExpression:
              'attribute_exists(PK) AND attribute_exists(windowResetAt) AND windowResetAt > :now',
            UpdateExpression: 'ADD #count :one',
            ExpressionAttributeNames: { '#count': 'count' },
            ExpressionAttributeValues: {
              ':one': 1,
              ':now': params.nowEpochSec,
            },
            ReturnValues: 'ALL_NEW',
          }),
        );

        const currentCount = Number(updated.Attributes?.count ?? 1);
        const windowResetAt = Number(updated.Attributes?.windowResetAt ?? nextResetAt);
        const retryAfterSec = Math.max(1, windowResetAt - params.nowEpochSec);

        return {
          allowed: currentCount <= params.limit,
          retryAfterSec,
          currentCount,
        };
      } catch (error: unknown) {
        if (isConditionalCheckFailed(error)) {
          // Registro foi removido/expirado concorrentemente -> tenta novamente o PutCommand
          continue;
        }
        throw toDynamoServiceUnavailable(error);
      }
    }

    throw new AppError(
      'SERVICE_UNAVAILABLE',
      'Contenção transitória no controle de taxa. Tente novamente em instantes.',
    );
  }

  async checkLoginLockout(
    ipHmac: string,
    nowEpochSec: number,
  ): Promise<LoginLockoutResult> {
    try {
      const response = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: dynamoKeys.rateLimit('login', ipHmac),
        }),
      );
      const item = response.Item;
      if (item === undefined || typeof item.lockedUntil !== 'number') {
        return { locked: false, retryAfterSec: 0 };
      }

      if (nowEpochSec < item.lockedUntil) {
        return {
          locked: true,
          retryAfterSec: Math.max(1, item.lockedUntil - nowEpochSec),
        };
      }

      return { locked: false, retryAfterSec: 0 };
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async recordLoginFailure(
    ipHmac: string,
    maxAttempts: number,
    lockDurationSec: number,
    nowEpochSec: number,
  ): Promise<LoginLockoutResult> {
    const itemKey = dynamoKeys.rateLimit('login', ipHmac);
    const nextResetAt = nowEpochSec + lockDurationSec;
    const ttlExpiresAt = nextResetAt + TTL_GRACE_BUFFER_SEC;

    for (let attempt = 0; attempt < MAX_RACE_RETRIES; attempt += 1) {
      // 1. Se registro inexistente, sem windowResetAt, janela expirada ou lockout expirado -> reinicia count = 1
      try {
        const initialLockedUntil = maxAttempts <= 1 ? nextResetAt : undefined;
        await this.docClient.send(
          new PutCommand({
            TableName: this.tableName,
            Item: {
              ...itemKey,
              entityType: 'RATE_LIMIT',
              count: 1,
              windowResetAt: nextResetAt,
              ...(initialLockedUntil !== undefined ? { lockedUntil: initialLockedUntil } : {}),
              expiresAt: ttlExpiresAt,
            },
            ConditionExpression:
              'attribute_not_exists(PK) OR attribute_not_exists(windowResetAt) OR windowResetAt <= :now OR (attribute_exists(lockedUntil) AND lockedUntil <= :now)',
            ExpressionAttributeValues: {
              ':now': nowEpochSec,
            },
          }),
        );

        if (initialLockedUntil !== undefined) {
          return { locked: true, retryAfterSec: lockDurationSec };
        }
        return { locked: false, retryAfterSec: 0 };
      } catch (error: unknown) {
        if (!isConditionalCheckFailed(error)) {
          throw toDynamoServiceUnavailable(error);
        }
      }

      // 2. Janela ativa: incrementa falhas exigindo existência + janela válida (bloqueia upsert zumbi)
      let currentCount: number;
      try {
        const updated = await this.docClient.send(
          new UpdateCommand({
            TableName: this.tableName,
            Key: itemKey,
            ConditionExpression:
              'attribute_exists(PK) AND attribute_exists(windowResetAt) AND windowResetAt > :now',
            UpdateExpression: 'ADD #count :one',
            ExpressionAttributeNames: { '#count': 'count' },
            ExpressionAttributeValues: {
              ':one': 1,
              ':now': nowEpochSec,
            },
            ReturnValues: 'ALL_NEW',
          }),
        );
        currentCount = Number(updated.Attributes?.count ?? 1);
      } catch (error: unknown) {
        if (isConditionalCheckFailed(error)) {
          continue;
        }
        throw toDynamoServiceUnavailable(error);
      }

      // 3. Ao atingir maxAttempts, grava lockedUntil SOMENTE se o item ainda existir
      // e mantiver count >= maxAttempts (evita lockout falso após resetLoginFailures + 1ª falha)
      if (currentCount >= maxAttempts) {
        const lockedUntil = nowEpochSec + lockDurationSec;
        try {
          await this.docClient.send(
            new UpdateCommand({
              TableName: this.tableName,
              Key: itemKey,
              ConditionExpression:
                'attribute_exists(PK) AND attribute_exists(windowResetAt) AND #count >= :maxAttempts',
              UpdateExpression:
                'SET lockedUntil = :lockedUntil, windowResetAt = :lockedUntil, expiresAt = :expiresAt',
              ExpressionAttributeNames: {
                '#count': 'count',
              },
              ExpressionAttributeValues: {
                ':lockedUntil': lockedUntil,
                ':expiresAt': lockedUntil + TTL_GRACE_BUFFER_SEC,
                ':maxAttempts': maxAttempts,
              },
            }),
          );
          return { locked: true, retryAfterSec: lockDurationSec };
        } catch (error: unknown) {
          if (isConditionalCheckFailed(error)) {
            return { locked: false, retryAfterSec: 0 };
          }
          throw toDynamoServiceUnavailable(error);
        }
      }

      return { locked: false, retryAfterSec: 0 };
    }

    throw new AppError(
      'SERVICE_UNAVAILABLE',
      'Contenção transitória no controle de tentativas de login.',
    );
  }

  async resetLoginFailures(ipHmac: string): Promise<void> {
    try {
      await this.docClient.send(
        new DeleteCommand({
          TableName: this.tableName,
          Key: dynamoKeys.rateLimit('login', ipHmac),
        }),
      );
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }
}
