import type { MessageRepository } from '@/application/ports/messageRepository';
import { AppError } from '@/domain/errors/appError';

export class DeleteInboxMessageUseCase {
  constructor(private readonly messageRepository: MessageRepository) {}

  async execute(input: { readonly id: string }): Promise<void> {
    const id = input.id.trim();
    if (id.length === 0) {
      throw new AppError('NOT_FOUND', 'Mensagem não encontrada.');
    }

    const deleted = await this.messageRepository.deleteById(id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Mensagem não encontrada.');
    }
  }
}
