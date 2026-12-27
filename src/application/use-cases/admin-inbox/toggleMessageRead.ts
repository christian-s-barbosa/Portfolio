import { z } from 'zod';
import type { MessageRepository } from '@/application/ports/messageRepository';
import type { ClockPort } from '@/application/ports/systemPorts';
import type { ContactMessage } from '@/domain/contact/contactTypes';
import { AppError } from '@/domain/errors/appError';

const toggleReadSchema = z.object({
  read: z.boolean(),
});

export class ToggleMessageReadUseCase {
  constructor(
    private readonly messageRepository: MessageRepository,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: {
    readonly id: string;
    readonly payload: unknown;
  }): Promise<ContactMessage> {
    const id = input.id.trim();
    if (id.length === 0) {
      throw new AppError('NOT_FOUND', 'Mensagem não encontrada.');
    }

    const parsed = toggleReadSchema.safeParse(input.payload);
    if (!parsed.success) {
      throw new AppError('VALIDATION_ERROR', 'Informe o estado de leitura (booleano).', {
        fieldErrors: { read: ['Valor booleano obrigatório.'] },
      });
    }

    const updated = await this.messageRepository.updateReadStatus(
      id,
      parsed.data.read,
      this.clock.nowEpochSec(),
    );
    if (updated === null) {
      throw new AppError('NOT_FOUND', 'Mensagem não encontrada.');
    }

    return updated;
  }
}
