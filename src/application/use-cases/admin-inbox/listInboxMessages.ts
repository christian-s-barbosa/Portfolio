import type { MessageRepository } from '@/application/ports/messageRepository';
import type { ClockPort } from '@/application/ports/systemPorts';
import type { ContactMessage } from '@/domain/contact/contactTypes';

export class ListInboxMessagesUseCase {
  constructor(
    private readonly messageRepository: MessageRepository,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<readonly ContactMessage[]> {
    return this.messageRepository.listActiveDesc(this.clock.nowEpochSec());
  }
}
