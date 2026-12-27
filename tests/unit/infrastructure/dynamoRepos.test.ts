import {
  BatchGetCommand,
  BatchWriteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import { describe, expect, it, vi } from 'vitest';
import type { Project } from '@/domain/project/projectTypes';
import { DynamoAuthRepository } from '@/infrastructure/dynamodb/dynamoAuthRepo';
import { DynamoMessageRepository } from '@/infrastructure/dynamodb/dynamoMessageRepo';
import { DynamoProjectRepository } from '@/infrastructure/dynamodb/dynamoProjectRepo';
import { DynamoRateLimitRepository } from '@/infrastructure/dynamodb/dynamoRateLimitRepo';

function makeDocClient(handler: (cmd: unknown) => Promise<unknown>): DynamoDBDocumentClient {
  return { send: vi.fn(handler) } as unknown as DynamoDBDocumentClient;
}

const SAMPLE_PROJECT: Project = {
  id: '01J00000000000000000000001',
  slug: 'meu-projeto',
  title: 'Meu Projeto',
  summary: 'Resumo',
  areas: ['fullstack'],
  tags: ['TypeScript'],
  contextProblem: 'Contexto',
  solution: 'Solução',
  resultsMetrics: 'Resultados',
  gallery: [],
  featured: true,
  status: 'published',
  publishedAt: '2026-06-15T10:00:00.000Z',
  createdAt: '2026-06-01T10:00:00.000Z',
  updatedAt: '2026-06-15T10:00:00.000Z',
};

describe('infrastructure/dynamodb/* (Single-Table repositories)', () => {
  it('DynamoProjectRepository executa TransactWriteItems 2/3 itens, mapeia SLUG_CONFLICT e faz retry em BatchGet UnprocessedKeys', async () => {
    let batchAttempts = 0;
    const client = makeDocClient(async (cmd) => {
      if (cmd instanceof TransactWriteCommand) {
        const items = cmd.input.TransactItems ?? [];
        if (items.length === 2 && items[1]?.Put?.Item?.slug === 'ocupado') {
          const err = Object.assign(new Error('TransactionCanceled'), {
            name: 'TransactionCanceledException',
            CancellationReasons: [{ Code: 'None' }, { Code: 'ConditionalCheckFailed' }],
          });
          throw err;
        }
        return {};
      }
      if (cmd instanceof QueryCommand) {
        const pk = cmd.input.ExpressionAttributeValues?.[':pk'];
        if (pk === 'STATUS#published') {
          return { Items: [{ ...SAMPLE_PROJECT }] };
        }
        return { Items: [] };
      }
      if (cmd instanceof BatchGetCommand) {
        batchAttempts += 1;
        if (batchAttempts === 1) {
          return {
            Responses: { portfolio_main: [] },
            UnprocessedKeys: {
              portfolio_main: {
                Keys: [{ PK: 'PROJECT#01J00000000000000000000001', SK: 'META' }],
              },
            },
          };
        }
        return {
          Responses: { portfolio_main: [{ ...SAMPLE_PROJECT }] },
        };
      }
      return {};
    });

    const repo = new DynamoProjectRepository(client, 'portfolio_main');

    await expect(
      repo.createWithSlugLock({ ...SAMPLE_PROJECT, slug: 'ocupado' }),
    ).rejects.toMatchObject({ code: 'SLUG_CONFLICT', statusCode: 409 });

    await expect(
      repo.updateWithOptionalSlugRename({ ...SAMPLE_PROJECT, slug: 'novo-slug' }, 'meu-projeto'),
    ).resolves.toBeUndefined();

    const backupProjects = await repo.getAllFullProjectsForBackup();
    expect(backupProjects).toHaveLength(1);
    expect(backupProjects[0]!.slug).toBe('meu-projeto');
    expect(batchAttempts).toBe(2);
  });

  it('DynamoMessageRepository itera LastEvaluatedKey e filtra mensagens com expiresAt <= now (LGPD)', async () => {
    let page = 0;
    const client = makeDocClient(async (cmd) => {
      if (cmd instanceof QueryCommand) {
        page += 1;
        if (page === 1) {
          return {
            Items: [
              {
                id: '01M2',
                name: 'Ativa',
                email: 'a@example.com',
                message: 'Olá!',
                read: false,
                emailDeliveryStatus: 'sent',
                createdAt: '2026-06-15T10:00:00.000Z',
                expiresAt: 2_000_000_000,
              },
            ],
            LastEvaluatedKey: { PK: 'INBOX', SK: 'MSG#01M2' },
          };
        }
        return {
          Items: [
            {
              id: '01M1',
              name: 'Expirada',
              email: 'b@example.com',
              message: 'Velha',
              read: true,
              emailDeliveryStatus: 'sent',
              createdAt: '2025-01-01T10:00:00.000Z',
              expiresAt: 1_500_000_000,
            },
          ],
        };
      }
      return {};
    });

    const repo = new DynamoMessageRepository(client, 'portfolio_main');
    const active = await repo.listActiveDesc(1_700_000_000);
    expect(page).toBe(2);
    expect(active.map((m) => m.id)).toEqual(['01M2']);
  });

  it('DynamoRateLimitRepository reinicia janela expirada, incrementa janela ativa e aplica lockout', async () => {
    let putShouldFail = false;
    let updateCount = 1;
    const client = makeDocClient(async (cmd) => {
      if (cmd instanceof PutCommand) {
        if (putShouldFail) {
          throw Object.assign(new Error('CondFailed'), {
            name: 'ConditionalCheckFailedException',
          });
        }
        return {};
      }
      if (cmd instanceof UpdateCommand) {
        if (cmd.input.UpdateExpression?.includes('ADD')) {
          updateCount += 1;
          return {
            Attributes: { count: updateCount, windowResetAt: 1_700_000_900 },
          };
        }
        return {};
      }
      if (cmd instanceof GetCommand) {
        return {
          Item: { lockedUntil: 1_700_000_500 },
        };
      }
      return {};
    });

    const repo = new DynamoRateLimitRepository(client, 'portfolio_main');

    // Primeira chamada cria nova janela (count=1)
    const first = await repo.consumeFixedWindow({
      scope: 'contact',
      key: 'ip1',
      limit: 5,
      windowSec: 3600,
      nowEpochSec: 1_700_000_000,
    });
    expect(first).toEqual({ allowed: true, retryAfterSec: 3600, currentCount: 1 });

    // Janela ativa incrementa atomicamente
    putShouldFail = true;
    const second = await repo.consumeFixedWindow({
      scope: 'contact',
      key: 'ip1',
      limit: 1,
      windowSec: 3600,
      nowEpochSec: 1_700_000_100,
    });
    expect(second.allowed).toBe(false);
    expect(second.currentCount).toBe(2);

    // Check lockout ativo vs expirado
    expect(await repo.checkLoginLockout('ip1', 1_700_000_400)).toEqual({
      locked: true,
      retryAfterSec: 100,
    });
    expect(await repo.checkLoginLockout('ip1', 1_700_000_600)).toEqual({
      locked: false,
      retryAfterSec: 0,
    });

    // recordLoginFailure ao atingir maxAttempts grava lockedUntil
    updateCount = 4;
    const lockRes = await repo.recordLoginFailure('ip1', 5, 900, 1_700_000_100);
    expect(lockRes).toEqual({ locked: true, retryAfterSec: 900 });

    // Corrida Delete+Update em consumeFixedWindow: 1º Put falha (ativo), 1º Update falha (deletado no meio), 2º Put vence limpo
    let raceStep = 0;
    const raceClient = makeDocClient(async (cmd) => {
      raceStep += 1;
      if (raceStep === 1 && cmd instanceof PutCommand) {
        throw Object.assign(new Error('CondFailed'), { name: 'ConditionalCheckFailedException' });
      }
      if (raceStep === 2 && cmd instanceof UpdateCommand) {
        expect(cmd.input.ConditionExpression).toContain('attribute_exists(PK)');
        expect(cmd.input.ConditionExpression).toContain('windowResetAt > :now');
        throw Object.assign(new Error('CondFailed'), { name: 'ConditionalCheckFailedException' });
      }
      if (raceStep === 3 && cmd instanceof PutCommand) {
        return {};
      }
      throw new Error(`Unexpected step ${raceStep}`);
    });
    const raceRepo = new DynamoRateLimitRepository(raceClient, 'portfolio_main');
    const raceRes = await raceRepo.consumeFixedWindow({
      scope: 'login_global',
      key: 'global',
      limit: 25,
      windowSec: 900,
      nowEpochSec: 1_700_000_000,
    });
    expect(raceRes).toEqual({ allowed: true, retryAfterSec: 900, currentCount: 1 });
    expect(raceStep).toBe(3);
  });

  it('DynamoAuthRepository consome token de recuperação atomicamente e revoga todas as sessões via BatchWrite', async () => {
    let batchWrites = 0;
    const client = makeDocClient(async (cmd) => {
      if (cmd instanceof TransactWriteCommand) {
        return {};
      }
      if (cmd instanceof QueryCommand) {
        return {
          Items: [
            { PK: 'SESSIONS#OWNER', SK: 'SESSION#1' },
            { PK: 'SESSIONS#OWNER', SK: 'SESSION#2' },
          ],
        };
      }
      if (cmd instanceof BatchWriteCommand) {
        batchWrites += 1;
        return {};
      }
      return {};
    });

    const repo = new DynamoAuthRepository(client, 'portfolio_main');
    const consumed = await repo.consumeRecoveryTokenAndUpdatePassword({
      tokenHash: 'hash1',
      nowEpochSec: 1_700_000_000,
      newPasswordHash: 'a'.repeat(128),
      newPasswordSalt: 'b'.repeat(32),
      updatedAt: '2026-06-15T12:00:00.000Z',
    });
    expect(consumed).toBe(true);

    await repo.revokeAllSessions();
    expect(batchWrites).toBe(1);
  });
});
