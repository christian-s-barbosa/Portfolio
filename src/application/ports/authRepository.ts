import type {
  AdminSession,
  OwnerCredential,
  RecoveryToken,
} from '@/domain/auth/authTypes';

export interface AuthRepository {
  getOwnerCredential(): Promise<OwnerCredential | null>;
  createSession(session: AdminSession): Promise<void>;
  findSession(tokenHash: string): Promise<AdminSession | null>;
  touchSessionIdle(
    tokenHash: string,
    lastActivityAt: string,
    idleExpiresAt: number,
  ): Promise<void>;
  deleteSession(tokenHash: string): Promise<void>;
  revokeAllSessions(): Promise<void>;
  createRecoveryToken(token: RecoveryToken): Promise<void>;
  findRecoveryToken(tokenHash: string): Promise<RecoveryToken | null>;
  consumeRecoveryTokenAndUpdatePassword(params: {
    readonly tokenHash: string;
    readonly nowEpochSec: number;
    readonly newPasswordHash: string;
    readonly newPasswordSalt: string;
    readonly updatedAt: string;
  }): Promise<boolean>;
}
