import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

const clientsByRegion = new Map<string, DynamoDBDocumentClient>();

export function getDynamoDocumentClient(region: string): DynamoDBDocumentClient {
  const existing = clientsByRegion.get(region);
  if (existing !== undefined) {
    return existing;
  }

  const baseClient = new DynamoDBClient({ region });
  const docClient = DynamoDBDocumentClient.from(baseClient, {
    marshallOptions: {
      removeUndefinedValues: true,
      convertEmptyValues: false,
    },
  });

  clientsByRegion.set(region, docClient);
  return docClient;
}
