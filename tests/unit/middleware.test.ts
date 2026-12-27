import { describe, expect, it, vi } from 'vitest';
import type { LoggerPort } from '@/application/ports/systemPorts';
import { AppError } from '@/domain/errors/appError';
import { executeSecurityMiddleware } from '@/presentation/http/securityMiddleware';

function createLoggerMock(): LoggerPort {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

describe('securityMiddleware.ts', () => {
  it('propaga requestId pré-atribuído para logs de erro e aplica cabeçalhos de segurança em rotas públicas', async () => {
    const preAssignedId = '11111111-2222-4333-8444-555555555555';
    const logger = createLoggerMock();

    const { requestId, response } = await executeSecurityMiddleware(
      '/projetos',
      async () => new Response('<html>ok</html>', { status: 200 }),
      {
        requestId: preAssignedId,
        publicSiteUrl: 'https://portfolio.example.com',
        nodeEnv: 'test',
        isStubMode: false,
        mediaPublicUrl: 'https://media.example.com',
        r2AccountId: 'acc1234567890',
        logger,
      },
    );

    expect(requestId).toBe(preAssignedId);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Security-Policy')).toContain("style-src-attr 'none'");
    expect(response.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('X-Frame-Options')).toBe('DENY');
    expect(response.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(response.headers.get('Permissions-Policy')).toBe(
      'camera=(), microphone=(), geolocation=()',
    );
    expect(response.headers.get('X-Robots-Tag')).toBeNull();

    // Verifica que erros lançados dentro de next() são correlacionados com o mesmo requestId
    await executeSecurityMiddleware(
      '/api/contact',
      async () => {
        throw new Error('falha interna simulada');
      },
      {
        requestId: preAssignedId,
        publicSiteUrl: 'https://portfolio.example.com',
        nodeEnv: 'test',
        isStubMode: false,
        mediaPublicUrl: 'https://media.example.com',
        r2AccountId: 'acc1234567890',
        logger,
      },
    );
    expect(logger.error).toHaveBeenCalledWith(
      'http.unhandled_error',
      expect.objectContaining({ requestId: preAssignedId }),
    );
  });

  it('aplica no-store e noindex em /admin/** e em erros capturados pelo errorMapper', async () => {
    const adminResult = await executeSecurityMiddleware(
      '/admin/login',
      async () => new Response('<html>login</html>', { status: 200 }),
      {
        publicSiteUrl: 'https://portfolio.example.com',
        nodeEnv: 'test',
        isStubMode: false,
        mediaPublicUrl: 'https://media.example.com',
        r2AccountId: 'acc1234567890',
        logger: createLoggerMock(),
      },
    );
    expect(adminResult.response.headers.get('Cache-Control')).toBe('no-store');
    expect(adminResult.response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(adminResult.response.headers.get('Content-Security-Policy')).toContain(
      'https://acc1234567890.r2.cloudflarestorage.com',
    );

    const apiErrResult = await executeSecurityMiddleware(
      '/api/contact',
      async () => {
        throw new AppError('VALIDATION_ERROR', 'Dados inválidos.', {
          fieldErrors: { email: ['E-mail obrigatório.'] },
        });
      },
      {
        publicSiteUrl: 'https://portfolio.example.com',
        nodeEnv: 'test',
        isStubMode: false,
        mediaPublicUrl: 'https://media.example.com',
        r2AccountId: 'acc1234567890',
        logger: createLoggerMock(),
      },
    );

    expect(apiErrResult.response.status).toBe(422);
    expect(apiErrResult.response.headers.get('Cache-Control')).toBe('no-store');
    expect(apiErrResult.response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(apiErrResult.response.headers.get('Content-Security-Policy')).not.toBeNull();
    expect(await apiErrResult.response.json()).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        fieldErrors: { email: ['E-mail obrigatório.'] },
      },
    });
  });

  it('captura falha fail-closed do manifesto CSP em production retornando 500 seguro com cabeçalhos de proteção', async () => {
    const logger = createLoggerMock();
    const { response } = await executeSecurityMiddleware(
      '/api/contact',
      async () => new Response('ok', { status: 200 }),
      {
        publicSiteUrl: 'https://portfolio.example.com',
        nodeEnv: 'production',
        isStubMode: false,
        mediaPublicUrl: 'https://media.example.com',
        r2AccountId: 'acc1234567890',
        logger,
        manifestPath: '/caminho/inexistente/csp-hashes.json',
      },
    );

    expect(response.status).toBe(500);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(response.headers.get('X-Frame-Options')).toBe('DENY');
    expect(response.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
    expect(response.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect(await response.json()).toMatchObject({
      error: { code: 'INTERNAL_ERROR' },
    });
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('omite cabeçalho CSP apenas durante o modo de extração (isStubMode=true em test)', async () => {
    const { response } = await executeSecurityMiddleware(
      '/',
      async () => new Response('<html>home</html>', { status: 200 }),
      {
        publicSiteUrl: 'https://portfolio.example.com',
        nodeEnv: 'test',
        isStubMode: true,
        mediaPublicUrl: 'https://media.example.com',
        r2AccountId: 'acc1234567890',
        logger: createLoggerMock(),
      },
    );

    expect(response.headers.get('Content-Security-Policy')).toBeNull();
    expect(response.headers.get('X-Frame-Options')).toBe('DENY');
  });
});
