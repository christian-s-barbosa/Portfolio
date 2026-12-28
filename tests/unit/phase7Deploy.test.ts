import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { buildOwnerCredentialItem } from '../../scripts/bootstrap-owner';
import {
  assertZipWithinBudget,
  MAX_LAMBDA_DIRECT_ZIP_BYTES,
  readZipEntryUnixMode,
} from '../../scripts/build-lambda-zip';
import { ScryptPasswordHasher } from '@/infrastructure/security/scryptPasswordHasher';

interface CfEvent {
  request: {
    uri: string;
    headers?: Record<string, { value: string }>;
    querystring?: Record<string, { value: string }>;
  };
}

interface CfResponseOrRequest {
  statusCode?: number;
  headers?: Record<string, { value: string }>;
  uri?: string;
  querystring?: Record<string, { value: string }>;
}

function loadCloudFrontHandler(): (event: CfEvent) => CfResponseOrRequest {
  const fnPath = path.resolve(process.cwd(), 'infra', 'opentofu', 'cloudfront-function.js');
  const source = readFileSync(fnPath, 'utf8');
  const sandbox: Record<string, unknown> = {};
  vm.runInNewContext(`${source}\nthis.__handler = handler;`, sandbox);
  return sandbox.__handler as (event: CfEvent) => CfResponseOrRequest;
}

describe('Fase 7 — CloudFront Function, bootstrap-owner e budget ZIP Lambda', () => {
  it('CloudFront Function redireciona www -> apex (301), normaliza /projetos/ e higieniza query strings', () => {
    const handler = loadCloudFrontHandler();

    // 1. Redirect www -> apex
    const wwwRes = handler({
      request: {
        uri: '/projetos',
        headers: { host: { value: 'www.exemplo.dev' } },
      },
    });
    expect(wwwRes.statusCode).toBe(301);
    expect(wwwRes.headers?.location?.value).toBe('https://exemplo.dev/projetos');

    // 2. Normaliza /projetos/ e mantém apenas ?area válido (descarta cache-busters)
    const validArea = handler({
      request: {
        uri: '/projetos/',
        headers: { host: { value: 'exemplo.dev' } },
        querystring: {
          area: { value: 'RPA' },
          utm_source: { value: 'spam' },
          random: { value: '12345' },
        },
      },
    });
    expect(validArea.uri).toBe('/projetos');
    expect(validArea.querystring).toEqual({ area: { value: 'rpa' } });

    // 3. Em /projetos com area inválida -> remove tudo
    const invalidArea = handler({
      request: {
        uri: '/projetos',
        querystring: { area: { value: 'invalida' } },
      },
    });
    expect(invalidArea.querystring).toEqual({});

    // 4. Em / ou /projetos/:slug -> remove TODAS as query strings (inclusive area)
    const homeRes = handler({
      request: {
        uri: '/',
        querystring: { area: { value: 'fullstack' }, cb: { value: '999' } },
      },
    });
    expect(homeRes.querystring).toEqual({});
  });

  it('bootstrap-owner gera item AUTH#OWNER com hash scrypt válido e rejeita senha < 12 chars', async () => {
    const item = await buildOwnerCredentialItem({
      email: '  Dono@Portfolio.Dev ',
      password: 'SenhaSuperForte#2026!',
      tableName: 'portfolio_main',
      region: 'us-east-1',
      nowIso: '2026-12-27T00:00:00.000Z',
    });

    expect(item.PK).toBe('AUTH#OWNER');
    expect(item.SK).toBe('CREDENTIAL');
    expect(item.email).toBe('dono@portfolio.dev');
    expect(item.passwordHash).toHaveLength(128);
    expect(item.passwordSalt).toHaveLength(32);

    const hasher = new ScryptPasswordHasher();
    await expect(
      hasher.verify('SenhaSuperForte#2026!', item.passwordHash, item.passwordSalt),
    ).resolves.toBe(true);

    await expect(
      buildOwnerCredentialItem({
        email: 'dono@portfolio.dev',
        password: 'curta',
        tableName: 'portfolio_main',
        region: 'us-east-1',
      }),
    ).rejects.toThrow(/12 caracteres/i);
  });

  it('assertZipWithinBudget valida limite estrito < 50 MB e verifica run.sh executável (0755) no ZIP quando gerado', () => {
    expect(() => assertZipWithinBudget(10 * 1024 * 1024)).not.toThrow();
    expect(() => assertZipWithinBudget(0)).toThrow(/vazio/i);
    expect(() => assertZipWithinBudget(MAX_LAMBDA_DIRECT_ZIP_BYTES)).toThrow(/50 MB/i);

    const zipPath = path.resolve(process.cwd(), 'dist', 'lambda-package.zip');
    if (existsSync(zipPath)) {
      const zipBuf = readFileSync(zipPath);
      const mode = readZipEntryUnixMode(zipBuf, 'run.sh');
      expect(mode).toBe(0o100755);
    }
  });
});
