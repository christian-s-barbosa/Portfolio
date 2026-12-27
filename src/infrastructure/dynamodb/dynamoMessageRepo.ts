import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { MessageRepository } from '@/application/ports/messageRepository';
import type { ContactMessage, EmailDeliveryStatus } from '@/domain/contact/contactTypes';
import {
  dynamoKeys,
  isConditionalCheckFailed,
  toDynamoServiceUnavailable,
} from '@/infrastructure/dynamodb/keyBuilder';

function toContactMessage(item: Record<string, unknown>): ContactMessage {
  return {
    id: String(item.id),
    name: String(item.name),
    email: String(item.email),
    message: String(item.message),
    read: Boolean(item.read),
    emailDeliveryStatus: item.emailDeliveryStatus as EmailDeliveryStatus,
    ...(typeof item.emailDeliveryError === 'string'
      ? { emailDeliveryError: item.emailDeliveryError }
      : {}),
    createdAt: String(item.createdAt),
    expiresAt: Number(item.expiresAt),
  };
}

export class DynamoMessageRepository implements MessageRepository {
  constructor(
    private readonly docClient: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async create(message: ContactMessage): Promise<void> {
    try {
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: {
            ...dynamoKeys.inboxMessage(message.id),
            entityType: 'INBOX_MESSAGE',
            id: message.id,
            name: message.name,
            email: message.email,
            message: message.message,
            read: message.read,
            emailDeliveryStatus: message.emailDeliveryStatus,
            ...(message.emailDeliveryError !== undefined
              ? { emailDeliveryError: message.emailDeliveryError }
              : {}),
            createdAt: message.createdAt,
            expiresAt: message.expiresAt,
          },
        }),
      );
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async updateEmailDelivery(
    id: string,
    status: EmailDeliveryStatus,
    errorSummary?: string,
  ): Promise<void> {
    try {
      if (errorSummary !== undefined) {
        await this.docClient.send(
          new UpdateCommand({
            TableName: this.tableName,
            Key: dynamoKeys.inboxMessage(id),
            ConditionExpression: 'attribute_exists(PK)',
            UpdateExpression:
              'SET emailDeliveryStatus = :status, emailDeliveryError = :err',
            ExpressionAttributeValues: {
              ':status': status,
              ':err': errorSummary.slice(0, 120),
            },
          }),
        );
      } else {
        await this.docClient.send(
          new UpdateCommand({
            TableName: this.tableName,
            Key: dynamoKeys.inboxMessage(id),
            ConditionExpression: 'attribute_exists(PK)',
            UpdateExpression:
              'SET emailDeliveryStatus = :status REMOVE emailDeliveryError',
            ExpressionAttributeValues: {
              ':status': status,
            },
          }),
        );
      }
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async listActiveDesc(nowEpochSec: number): Promise<readonly ContactMessage[]> {
    try {
      const messages: ContactMessage[] = [];
      let exclusiveStartKey: Record<string, unknown> | undefined;

      do {
        const response = await this.docClient.send(
          new QueryCommand({
            TableName: this.tableName,
            KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
            ExpressionAttributeValues: {
              ':pk': dynamoKeys.inboxPk(),
              ':prefix': 'MSG#',
            },
            ScanIndexForward: false,
            ...(exclusiveStartKey !== undefined ? { ExclusiveStartKey: exclusiveStartKey } : {}),
          }),
        );

        for (const raw of response.Items ?? []) {
          const msg = toContactMessage(raw as Record<string, unknown>);
          // Validação em código obrigatória além do DynamoDB TTL (assíncrono até 48h — LGPD RNF-09)
          if (msg.expiresAt > nowEpochSec) {
            messages.push(msg);
          }
        }

        exclusiveStartKey = response.LastEvaluatedKey as Record<string, unknown> | undefined;
      } while (exclusiveStartKey !== undefined);

      return messages;
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async findById(id: string, nowEpochSec: number): Promise<ContactMessage | null> {
    try {
      const response = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: dynamoKeys.inboxMessage(id),
        }),
      );
      if (response.Item === undefined) {
        return null;
      }
      const msg = toContactMessage(response.Item as Record<string, unknown>);
      return msg.expiresAt > nowEpochSec ? msg : null;
    } catch (error: unknown) {
      throw toDynamoServiceUnavailable(error);
    }
  }

  async updateReadStatus(
    id: string,
    read: boolean,
    nowEpochSec: number,
  ): Promise<ContactMessage | null> {
    try {
      const response = await this.docClient.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: dynamoKeys.inboxMessage(id),
          ConditionExpression: 'attribute_exists(PK) AND expiresAt > :now',
          UpdateExpression: 'SET #read = :read',
          ExpressionAttributeNames: { '#read': 'read' },
          ExpressionAttributeValues: { ':read': read, ':now': nowEpochSec },
          ReturnValues: 'ALL_NEW',
        }),
      );
      if (response.Attributes === undefined) {
        return null;
      }
      return toContactMessage(response.Attributes as Record<string, unknown>);
    } catch (error: unknown) {
      if (isConditionalCheckFailed(error)) {
        return null;
      }
      throw toDynamoServiceUnavailable(error);
    }
  }

  async deleteById(id: string): Promise<boolean> {
    try {
      await this.docClient.send(
        new DeleteCommand({
          TableName: this.tableName,
          Key: dynamoKeys.inboxMessage(id),
          ConditionExpression: 'attribute_exists(PK)',
        }),
      );
      return true;
    } catch (error: unknown) {
      if (isConditionalCheckFailed(error)) {
        return false;
      }
      throw toDynamoServiceUnavailable(error);
    }
  }
}
