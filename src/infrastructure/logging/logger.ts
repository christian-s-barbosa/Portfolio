import type { LoggerPort } from '@/application/ports/systemPorts';

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogSink {
  write(level: LogLevel, serializedLine: string): void;
}

const REDACTED = '[REDACTED]';
const MAX_DEPTH = 6;

/**
 * Chaves cuja exibição em logs é estritamente proibida (segredos, credenciais, cabeçalhos sensíveis e PII).
 */
const REDACTED_KEYS = new Set<string>([
  'cookie',
  'set-cookie',
  'setcookie',
  'authorization',
  'x-origin-verify',
  'xoriginverify',
  'password',
  'newpassword',
  'passwordhash',
  'passwordsalt',
  'rawsessiontoken',
  'sessiontoken',
  'rawtoken',
  'token',
  'turnstiletoken',
  'originverifycurrent',
  'originverifyprevious',
  'iphmacsecret',
  'turnstilesecretkey',
  'resendapikey',
  'ownernotificationemail',
  'r2accesskeyid',
  'r2secretaccesskey',
  'secret',
  'secrets',
  'apikey',
  'rawip',
  'clientip',
  'x-forwarded-for',
  'xforwardedfor',
  'cloudfront-viewer-address',
  'cloudfrontvieweraddress',
  'email',
  'replyto',
  'fromname',
  'name',
  'message',
]);

const SENSITIVE_VALUE_PATTERNS: readonly RegExp[] = [
  /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\bre_[A-Za-z0-9]{16,}\b/g,
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
];

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9-]/g, '');
}

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  const compact = normalizeKey(key).replace(/-/g, '');
  if (REDACTED_KEYS.has(lower) || REDACTED_KEYS.has(compact)) {
    return true;
  }
  return (
    compact.includes('password') ||
    compact.includes('secret') ||
    compact.includes('apikey') ||
    compact.includes('token') ||
    compact.includes('cookie') ||
    compact.includes('authorization') ||
    compact.includes('originverify')
  );
}

function redactStringValue(input: string): string {
  let output = input;
  for (const pattern of SENSITIVE_VALUE_PATTERNS) {
    output = output.replace(pattern, REDACTED);
  }
  return output;
}

export function redactLogValue(
  value: unknown,
  depth = 0,
  seen = new WeakSet<object>(),
): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === 'string') {
    return redactStringValue(value);
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactStringValue(value.message),
    };
  }

  if (depth >= MAX_DEPTH) {
    return '[TRUNCATED]';
  }

  if (Array.isArray(value)) {
    if (seen.has(value)) {
      return '[CIRCULAR]';
    }
    seen.add(value);
    const mapped = value.map((item) => redactLogValue(item, depth + 1, seen));
    seen.delete(value);
    return mapped;
  }

  if (typeof value === 'object') {
    if (seen.has(value)) {
      return '[CIRCULAR]';
    }
    seen.add(value);
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(k)) {
        out[k] = REDACTED;
      } else {
        out[k] = redactLogValue(v, depth + 1, seen);
      }
    }
    seen.delete(value);
    return out;
  }

  return String(value);
}

const defaultSink: LogSink = {
  write(level: LogLevel, serializedLine: string): void {
    if (level === 'error') {
      process.stderr.write(`${serializedLine}\n`);
    } else {
      process.stdout.write(`${serializedLine}\n`);
    }
  },
};

export function createLogger(sink: LogSink = defaultSink): LoggerPort {
  function emit(
    level: LogLevel,
    event: string,
    context?: Readonly<Record<string, unknown>>,
  ): void {
    const sanitized =
      context !== undefined
        ? (redactLogValue(context) as Record<string, unknown>)
        : undefined;

    const payload: Record<string, unknown> = {
      ...(sanitized ?? {}),
      timestamp: new Date().toISOString(),
      level,
      event,
    };

    sink.write(level, JSON.stringify(payload));
  }

  return {
    info: (event, context) => emit('info', event, context),
    warn: (event, context) => emit('warn', event, context),
    error: (event, context) => emit('error', event, context),
  };
}
