export type RateLimitScope =
  | 'contact'
  | 'recovery_ip'
  | 'recovery_global'
  | 'recovery_confirm'
  | 'login_global';

export interface RateLimitConsumeResult {
  readonly allowed: boolean;
  readonly retryAfterSec: number;
  readonly currentCount: number;
}

export interface LoginLockoutResult {
  readonly locked: boolean;
  readonly retryAfterSec: number;
}

export interface RateLimitRepository {
  consumeFixedWindow(params: {
    readonly scope: RateLimitScope;
    readonly key: string;
    readonly limit: number;
    readonly windowSec: number;
    readonly nowEpochSec: number;
  }): Promise<RateLimitConsumeResult>;
  checkLoginLockout(ipHmac: string, nowEpochSec: number): Promise<LoginLockoutResult>;
  recordLoginFailure(
    ipHmac: string,
    maxAttempts: number,
    lockDurationSec: number,
    nowEpochSec: number,
  ): Promise<LoginLockoutResult>;
  resetLoginFailures(ipHmac: string): Promise<void>;
}
