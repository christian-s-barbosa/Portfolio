import { PutCommand } from '@aws-sdk/lib-dynamodb';
import process from 'node:process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { z } from 'zod';
import { getDynamoDocumentClient } from '../src/infrastructure/dynamodb/client';
import { dynamoKeys } from '../src/infrastructure/dynamodb/keyBuilder';
import { ScryptPasswordHasher } from '../src/infrastructure/security/scryptPasswordHasher';

const bootstrapInputSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email('E-mail do proprietário inválido.')),
  password: z
    .string()
    .min(12, 'A senha do proprietário deve ter pelo menos 12 caracteres.')
    .max(128, 'A senha deve ter no máximo 128 caracteres.'),
  tableName: z.string().trim().min(1, 'DYNAMODB_TABLE_NAME é obrigatório.'),
  region: z.string().trim().min(1, 'AWS_REGION é obrigatório.'),
});

export interface BootstrapOwnerPayload {
  readonly PK: string;
  readonly SK: string;
  readonly entityType: 'AUTH_OWNER';
  readonly email: string;
  readonly passwordHash: string;
  readonly passwordSalt: string;
  readonly updatedAt: string;
}

export async function buildOwnerCredentialItem(params: {
  readonly email: string;
  readonly password: string;
  readonly tableName: string;
  readonly region: string;
  readonly nowIso?: string;
}): Promise<BootstrapOwnerPayload> {
  const parsed = bootstrapInputSchema.parse(params);
  const hasher = new ScryptPasswordHasher();
  const { hash, salt } = await hasher.hash(parsed.password);
  const key = dynamoKeys.ownerCredential();

  return {
    PK: key.PK,
    SK: key.SK,
    entityType: 'AUTH_OWNER',
    email: parsed.email,
    passwordHash: hash,
    passwordSalt: salt,
    updatedAt: params.nowIso ?? new Date().toISOString(),
  };
}

async function promptIfMissing(label: string, envValue: string | undefined): Promise<string> {
  if (envValue !== undefined && envValue.trim().length > 0) {
    return envValue;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await rl.question(label);
  } finally {
    rl.close();
  }
}

async function main(): Promise<void> {
  const forceOverwrite = process.argv.includes('--force');
  const tableName = process.env.DYNAMODB_TABLE_NAME ?? 'portfolio_main';
  const region = process.env.AWS_REGION ?? 'us-east-1';

  const email = await promptIfMissing(
    'E-mail do proprietário (/admin): ',
    process.env.OWNER_EMAIL,
  );
  const password = await promptIfMissing(
    'Senha inicial (mín. 12 caracteres; prefira definir via OWNER_PASSWORD): ',
    process.env.OWNER_PASSWORD,
  );

  const item = await buildOwnerCredentialItem({
    email,
    password,
    tableName,
    region,
  });

  const docClient = getDynamoDocumentClient(region);

  try {
    await docClient.send(
      new PutCommand({
        TableName: tableName,
        Item: item,
        ...(forceOverwrite ? {} : { ConditionExpression: 'attribute_not_exists(PK)' }),
      }),
    );
  } catch (error: unknown) {
    if (
      typeof error === 'object' &&
      error !== null &&
      (error as { name?: unknown }).name === 'ConditionalCheckFailedException'
    ) {
      throw new Error(
        '[bootstrap-owner] Credencial AUTH#OWNER já existe no DynamoDB. Use --force somente se quiser sobrescrever intencionalmente.',
      );
    }
    throw error;
  }

  console.log(
    `[bootstrap-owner] Credencial AUTH#OWNER gravada com sucesso em ${tableName} (${region}) para ${item.email}.`,
  );
}

const isMainModule =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
