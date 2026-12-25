export const EMAIL_DELIVERY_STATUSES = ['pending', 'sent', 'failed'] as const;
export type EmailDeliveryStatus = (typeof EMAIL_DELIVERY_STATUSES)[number];

export const CONTACT_RETENTION_DAYS = 365;
export const CONTACT_RETENTION_SECONDS = CONTACT_RETENTION_DAYS * 24 * 60 * 60;

export interface ContactInput {
  readonly name: string;
  readonly email: string;
  readonly message: string;
  readonly turnstileToken: string;
  readonly website?: string | undefined;
}

export interface ContactMessage {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly message: string;
  readonly read: boolean;
  readonly emailDeliveryStatus: EmailDeliveryStatus;
  readonly emailDeliveryError?: string;
  readonly createdAt: string;
  readonly expiresAt: number;
}
