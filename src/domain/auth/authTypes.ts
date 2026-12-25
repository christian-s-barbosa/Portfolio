export const ADMIN_SESSION_ABSOLUTE_TTL_SEC = 24 * 60 * 60; // 24h
export const ADMIN_SESSION_IDLE_TTL_SEC = 2 * 60 * 60; // 2h
export const ADMIN_SESSION_TOUCH_DEBOUNCE_SEC = 5 * 60; // 5 min
export const RECOVERY_TOKEN_TTL_SEC = 30 * 60; // 30 min
export const MIN_ADMIN_PASSWORD_LENGTH = 12;

export interface OwnerCredential {
  readonly email: string;
  readonly passwordHash: string;
  readonly passwordSalt: string;
  readonly updatedAt: string;
}

export interface AdminSession {
  readonly tokenHash: string;
  readonly createdAt: string;
  readonly lastActivityAt: string;
  readonly absoluteExpiresAt: number;
  readonly idleExpiresAt: number;
  readonly expiresAt: number;
}

export interface RecoveryToken {
  readonly tokenHash: string;
  readonly used: boolean;
  readonly createdAt: string;
  readonly expiresAt: number;
}

export interface RateLimitState {
  readonly count: number;
  readonly windowResetAt: number;
  readonly lockedUntil?: number;
  readonly expiresAt: number;
}

export interface AdminAuthMeResponse {
  readonly authenticated: true;
  readonly email: string;
  readonly sessionExpiresAt: string;
}
