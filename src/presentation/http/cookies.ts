import { ADMIN_SESSION_ABSOLUTE_TTL_SEC } from '@/domain/auth/authTypes';

export const ADMIN_SESSION_COOKIE_NAME = 'portfolio_admin_session';

export function parseCookieHeader(
  cookieHeader: string | null | undefined,
): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  if (cookieHeader === null || cookieHeader === undefined || cookieHeader.trim().length === 0) {
    return map;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const name = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (name.length > 0 && !map.has(name)) {
      map.set(name, rawValue);
    }
  }

  return map;
}

export function extractAdminSessionCookie(
  cookieHeader: string | null | undefined,
): string | null {
  const value = parseCookieHeader(cookieHeader).get(ADMIN_SESSION_COOKIE_NAME);
  return value !== undefined && value.length > 0 ? value : null;
}

export function serializeAdminSessionCookie(params: {
  readonly rawSessionToken: string;
  readonly maxAgeSec?: number;
  readonly secure: boolean;
}): string {
  const maxAge = params.maxAgeSec ?? ADMIN_SESSION_ABSOLUTE_TTL_SEC;
  const parts = [
    `${ADMIN_SESSION_COOKIE_NAME}=${params.rawSessionToken}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/admin',
    `Max-Age=${Math.max(0, Math.floor(maxAge))}`,
  ];
  if (params.secure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function serializeClearAdminSessionCookie(params: {
  readonly secure: boolean;
}): string {
  const parts = [
    `${ADMIN_SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/admin',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (params.secure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}
