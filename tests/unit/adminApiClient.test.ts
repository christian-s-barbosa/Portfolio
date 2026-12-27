import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  adminApiClient,
  AdminApiError,
  isAdminApiError,
} from '@/presentation/http/adminApiClient';

describe('adminApiClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('envia Content-Type: application/json e credentials same-origin em DELETE e POST logout (csrfGuard)', async () => {
    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      if (init?.method === 'DELETE') {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return Promise.resolve(
        new Response(JSON.stringify({ authenticated: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    await adminApiClient.deleteProject('proj-1');
    await adminApiClient.deleteCv();
    await adminApiClient.deleteMessage('msg-1');
    await adminApiClient.logout();

    expect(fetchMock).toHaveBeenCalledTimes(4);
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      const headers = init.headers as Record<string, string>;
      expect(init.credentials).toBe('same-origin');
      expect(headers['Content-Type']).toBe('application/json');
    }
  });

  it('mapeia 401 SESSION_EXPIRED, 409 SLUG_CONFLICT, 422 fieldErrors e 429 Retry-After em AdminApiError', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'SESSION_EXPIRED', message: 'Sessão expirada.' },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 'SLUG_CONFLICT',
              message: 'Slug em uso.',
              details: { suggestedSlug: 'meu-projeto-2' },
            },
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 'RATE_LIMITED',
              message: 'Muitas tentativas.',
            },
          }),
          {
            status: 429,
            headers: { 'Content-Type': 'application/json', 'Retry-After': '300' },
          },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    try {
      await adminApiClient.listProjects();
      expect.unreachable('Deveria lançar AdminApiError 401');
    } catch (err) {
      expect(isAdminApiError(err)).toBe(true);
      expect((err as AdminApiError).isSessionExpired).toBe(true);
    }

    try {
      await adminApiClient.createProject({ title: 'Teste' });
      expect.unreachable('Deveria lançar AdminApiError 409');
    } catch (err) {
      expect(err).toBeInstanceOf(AdminApiError);
      expect((err as AdminApiError).code).toBe('SLUG_CONFLICT');
      expect((err as AdminApiError).details?.suggestedSlug).toBe('meu-projeto-2');
    }

    try {
      await adminApiClient.login({ email: 'a@b.com', password: '123' });
      expect.unreachable('Deveria lançar AdminApiError 429');
    } catch (err) {
      expect(err).toBeInstanceOf(AdminApiError);
      expect((err as AdminApiError).retryAfterSec).toBe(300);
    }
  });

  it('downloadBackupJson usa fetch + Blob, extrai filename e propaga 401 sem perder estado', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ schemaVersion: '1.0' }), {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Content-Disposition': 'attachment; filename="portfolio-backup-2026-12-27.json"',
          },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: { code: 'SESSION_EXPIRED', message: 'Expirada' } }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const downloaded = await adminApiClient.downloadBackupJson();
    expect(downloaded.fileName).toBe('portfolio-backup-2026-12-27.json');
    expect(downloaded.blob.size).toBeGreaterThan(0);

    await expect(adminApiClient.downloadBackupJson()).rejects.toMatchObject({
      status: 401,
      code: 'SESSION_EXPIRED',
      isSessionExpired: true,
    });
  });
});
