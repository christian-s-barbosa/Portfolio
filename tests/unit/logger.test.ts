import { describe, expect, it } from 'vitest';
import { createLogger, type LogLevel } from '@/infrastructure/logging/logger';

describe('logger.ts', () => {
  it('emite JSON estruturado redigindo segredos, cabeçalhos sensíveis e PII recursivamente', () => {
    const lines: Array<{ level: LogLevel; parsed: Record<string, unknown> }> = [];
    const logger = createLogger({
      write(level, line) {
        lines.push({ level, parsed: JSON.parse(line) as Record<string, unknown> });
      },
    });

    logger.error('http.request_failed', {
      requestId: 'req-123',
      route: '/api/contact',
      statusCode: 500,
      Cookie: 'portfolio_admin_session=secret-cookie-value',
      Authorization: 'Bearer super-secret-jwt-token',
      'X-Origin-Verify': 'origin-verify-secret',
      password: 'MinhaSenhaSuperSecreta123!',
      rawIp: '203.0.113.42',
      email: 'visitante@empresa.com',
      name: 'Maria Silva',
      message: 'Texto privado de contato',
      nested: {
        resendApiKey: 'secret-value',
        turnstileToken: 'tok-abc',
        tokenHash: 'sha256-session-hash',
        recoveryToken: 'raw-recovery-token',
        safeField: 'contato enviado por joao@teste.com com Bearer abc.def.ghi',
      },
    });

    expect(lines).toHaveLength(1);
    const entry = lines[0]!.parsed;
    expect(entry.level).toBe('error');
    expect(entry.event).toBe('http.request_failed');
    expect(entry.requestId).toBe('req-123');
    expect(entry.route).toBe('/api/contact');
    expect(entry.statusCode).toBe(500);

    expect(entry.Cookie).toBe('[REDACTED]');
    expect(entry.Authorization).toBe('[REDACTED]');
    expect(entry['X-Origin-Verify']).toBe('[REDACTED]');
    expect(entry.password).toBe('[REDACTED]');
    expect(entry.rawIp).toBe('[REDACTED]');
    expect(entry.email).toBe('[REDACTED]');
    expect(entry.name).toBe('[REDACTED]');
    expect(entry.message).toBe('[REDACTED]');

    const nested = entry.nested as Record<string, unknown>;
    expect(nested.resendApiKey).toBe('[REDACTED]');
    expect(nested.turnstileToken).toBe('[REDACTED]');
    expect(nested.tokenHash).toBe('[REDACTED]');
    expect(nested.recoveryToken).toBe('[REDACTED]');
    expect(nested.safeField).not.toContain('joao@teste.com');
    expect(nested.safeField).not.toContain('abc.def.ghi');
    expect(String(nested.safeField)).toContain('[REDACTED]');
  });

  it('trata objetos circulares e Error sem lançar exceção', () => {
    const lines: string[] = [];
    const logger = createLogger({
      write(_level, line) {
        lines.push(line);
      },
    });

    const circular: Record<string, unknown> = { ok: true };
    circular.self = circular;

    logger.warn('circular.test', {
      payload: circular,
      err: new Error('Falha ao notificar cliente@dominio.com'),
    });

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('[CIRCULAR]');
    expect(lines[0]).not.toContain('cliente@dominio.com');
  });

  it('impede spoofing de envelope, redige padding = em Bearer e preserva referências irmãs (DAG)', () => {
    const entries: Array<Record<string, unknown>> = [];
    const logger = createLogger({
      write(_level, line) {
        entries.push(JSON.parse(line) as Record<string, unknown>);
      },
    });

    const shared = { ok: 'valor' };
    logger.error('real.event', {
      level: 'info',
      event: 'spoofed.event',
      timestamp: '1999-01-01',
      note: 'header Bearer dG9rZW4tc2VjcmV0== fim',
      first: shared,
      second: shared,
    });

    const entry = entries[0]!;
    expect(entry.level).toBe('error');
    expect(entry.event).toBe('real.event');
    expect(entry.timestamp).not.toBe('1999-01-01');
    expect(entry.note).toBe('header [REDACTED] fim');
    expect(entry.first).toEqual({ ok: 'valor' });
    expect(entry.second).toEqual({ ok: 'valor' });
  });
});
