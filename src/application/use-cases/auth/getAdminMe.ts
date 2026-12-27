import type { AuthRepository } from '@/application/ports/authRepository';
import type { AdminAuthMeResponse, AdminSession } from '@/domain/auth/authTypes';
import { AppError } from '@/domain/errors/appError';

export class GetAdminMeUseCase {
  constructor(private readonly authRepository: AuthRepository) {}

  async execute(input: { readonly session: AdminSession }): Promise<AdminAuthMeResponse> {
    const credential = await this.authRepository.getOwnerCredential();
    if (credential === null) {
      throw new AppError('UNAUTHENTICATED', 'Credencial administrativa não configurada.');
    }

    const effectiveExpiresEpoch = Math.min(
      input.session.idleExpiresAt,
      input.session.absoluteExpiresAt,
    );

    return {
      authenticated: true,
      email: credential.email,
      sessionExpiresAt: new Date(effectiveExpiresEpoch * 1000).toISOString(),
    };
  }
}
