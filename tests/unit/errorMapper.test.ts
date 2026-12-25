import { describe, expect, it, vi } from 'vitest';
import type { LoggerPort } from '@/application/ports/systemPorts';
import { APP_ERROR_BRAND, AppError, isAppError } from '@/domain/errors/appError';
import { isApiPathname, mapErrorToHttpResponse } from '@/presentation/http/errorMapper';

function createLoggerMock(): LoggerPort {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

describe('errorMapper.ts', () => {
  it('identifica corretamente rotas de API públicas e administrativas', () => {
    expect(isApiPathname('/api/contact')).toBe(true);
    expect(isApiPathname('/admin/api/projects')).toBe(true);
    expect(isApiPathname('/projetos')).toBe(false);
    expect(isApiPathname('/admin/login')).toBe(false);
  });

  it('serializa AppError no envelope JSON padronizado com fieldErrors, details e Retry-After', async () => {
    const logger = createLoggerMock();
    const error = new AppError('RATE_LIMITED', 'Muitas tentativas.', {
      retryAfterSec: 45,
      details: { scope: 'contact' },
    });

    const response = mapErrorToHttpResponse(error, {
      isApiRequest: true,
      requestId: 'req-1',
      route: '/api/contact',
      logger,
    });

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('45');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');

    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'Muitas tentativas.',
        details: { scope: 'contact' },
      },
    });
  });

  it('oculta detalhes internos de exceções não tratadas e devolve 500 seguro', async () => {
    const logger = createLoggerMock();
    const response = mapErrorToHttpResponse(new Error('DynamoDB internal secret table name'), {
      isApiRequest: true,
      requestId: 'req-2',
      route: '/admin/api/projects',
      logger,
    });

    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).not.toContain('DynamoDB');
    expect(text).toContain('INTERNAL_ERROR');
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('escapa HTML em respostas de erro SSR não-API', async () => {
    const logger = createLoggerMock();
    const response = mapErrorToHttpResponse(
      new AppError('NOT_FOUND', 'Recurso <script>alert(1)</script> não encontrado.'),
      {
        isApiRequest: false,
        requestId: 'req-3',
        route: '/projetos/inexistente',
        logger,
      },
    );

    expect(response.status).toBe(404);
    expect(response.headers.get('Content-Type')).toContain('text/html');
    const html = await response.text();
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('reconhece AppError cross-bundle via Symbol.for sem degradar 503 para 500', async () => {
    const logger = createLoggerMock();
    // Simula instância criada em bundle separado (ex.: server.mjs vs entry.mjs)
    const crossBundleError = Object.assign(new Error('Serviço temporariamente indisponível.'), {
      [APP_ERROR_BRAND]: true,
      code: 'SERVICE_UNAVAILABLE',
      statusCode: 503,
    });

    expect(crossBundleError instanceof AppError).toBe(false);
    expect(isAppError(crossBundleError)).toBe(true);

    const response = mapErrorToHttpResponse(crossBundleError, {
      isApiRequest: true,
      requestId: 'req-cross',
      route: '/api/contact',
      logger,
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Serviço temporariamente indisponível.',
      },
    });
  });
});
