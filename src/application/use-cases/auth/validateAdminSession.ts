import type { AuthRepository } from '@/application/ports/authRepository';
import type { ClockPort, IdGeneratorPort } from '@/application/ports/systemPorts';
import {
  ADMIN_SESSION_IDLE_TTL_SEC,
  ADMIN_SESSION_TOUCH_DEBOUNCE_SEC,
  type AdminSession,
} from '@/domain/auth/authTypes';
import { AppError } from '@/domain/errors/appError';

export class ValidateAdminSessionUseCase {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly clock: ClockPort,
    private readonly idGenerator: IdGeneratorPort,
  ) {}

  async execute(input: { readonly rawSessionToken: string | null | undefined }): Promise<{
    readonly session: AdminSession;
  }> {
    const raw = input.rawSessionToken?.trim();
    if (raw === undefined || raw.length === 0) {
      throw new AppError('UNAUTHENTICATED', 'Autenticação obrigatória.');
    }

    const tokenHash = this.idGenerator.sha256Hex(raw);
    const session = await this.authRepository.findSession(tokenHash);
    if (session === null) {
      throw new AppError('SESSION_EXPIRED', 'Sua sessão expirou. Faça login novamente.');
    }

    const nowEpochSec = this.clock.nowEpochSec();
    if (nowEpochSec >= session.absoluteExpiresAt || nowEpochSec >= session.idleExpiresAt) {
      throw new AppError('SESSION_EXPIRED', 'Sua sessão expirou. Faça login novamente.');
    }

    const lastActivityEpochSec = Math.floor(Date.parse(session.lastActivityAt) / 1000);
    const shouldTouch =
      !Number.isFinite(lastActivityEpochSec) ||
      nowEpochSec - lastActivityEpochSec >= ADMIN_SESSION_TOUCH_DEBOUNCE_SEC;

    if (shouldTouch) {
      const nowIso = this.clock.now().toISOString();
      const nextIdleExpiresAt = Math.min(
        nowEpochSec + ADMIN_SESSION_IDLE_TTL_SEC,
        session.absoluteExpiresAt,
      );
      await this.authRepository.touchSessionIdle(
        session.tokenHash,
        nowIso,
        nextIdleExpiresAt,
      );
      return {
        session: {
          ...session,
          lastActivityAt: nowIso,
          idleExpiresAt: nextIdleExpiresAt,
        },
      };
    }

    return { session };
  }
}
