import type { AuthRepository } from '@/application/ports/authRepository';
import type { IdGeneratorPort } from '@/application/ports/systemPorts';

export class LogoutAdminUseCase {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly idGenerator: IdGeneratorPort,
  ) {}

  /**
   * Idempotente: remove a sessão se o cookie estiver presente e nunca falha
   * mesmo se a sessão já estiver expirada ou ausente.
   */
  async execute(input: { readonly rawSessionToken?: string | null }): Promise<void> {
    const raw = input.rawSessionToken?.trim();
    if (raw === undefined || raw.length === 0) {
      return;
    }
    const tokenHash = this.idGenerator.sha256Hex(raw);
    await this.authRepository.deleteSession(tokenHash);
  }
}
