import type { ContactMessage, EmailDeliveryStatus } from '@/domain/contact/contactTypes';

export interface MessageRepository {
  create(message: ContactMessage): Promise<void>;
  updateEmailDelivery(
    id: string,
    status: EmailDeliveryStatus,
    errorSummary?: string,
  ): Promise<void>;
  listActiveDesc(nowEpochSec: number): Promise<readonly ContactMessage[]>;
  findById(id: string, nowEpochSec: number): Promise<ContactMessage | null>;
  updateReadStatus(
    id: string,
    read: boolean,
    nowEpochSec: number,
  ): Promise<ContactMessage | null>;
  deleteById(id: string): Promise<boolean>;
}
