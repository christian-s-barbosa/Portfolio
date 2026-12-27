import type { AntiSpamVerifierPort } from '@/application/ports/antiSpamVerifierPort';
import type { EmailNotifierPort } from '@/application/ports/emailNotifierPort';
import type { MessageRepository } from '@/application/ports/messageRepository';
import type { RateLimitRepository } from '@/application/ports/rateLimitRepository';
import type { SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import type {
  ClockPort,
  IdGeneratorPort,
  LoggerPort,
} from '@/application/ports/systemPorts';
import {
  contactInputSchema,
  isHoneypotTriggered,
} from '@/domain/contact/contactSchemas';
import {
  CONTACT_RETENTION_SECONDS,
  type ContactMessage,
} from '@/domain/contact/contactTypes';
import { AppError, isAppError } from '@/domain/errors/appError';
import type { NormalizedClientIp } from '@/domain/security/ipNormalizer';

const CONTACT_LIMIT_PER_HOUR = 5;
const CONTACT_WINDOW_SEC = 3600;

export interface SubmitContactCommand {
  readonly payload: unknown;
  readonly clientIp: NormalizedClientIp;
}

export interface SubmitContactResult {
  readonly id: string;
  readonly receivedAt: string;
}

function toSafeErrorSummary(error: unknown): string {
  if (isAppError(error)) {
    return error.code.slice(0, 120);
  }
  if (error instanceof Error) {
    return (error.name || 'EmailDeliveryError').slice(0, 120);
  }
  return 'EmailDeliveryError';
}

function mapZodFieldErrors(
  issues: readonly { readonly path: readonly PropertyKey[]; readonly message: string }[],
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join('.') || 'form';
    const list = fieldErrors[key];
    if (list === undefined) {
      fieldErrors[key] = [issue.message];
    } else {
      list.push(issue.message);
    }
  }
  return fieldErrors;
}

export class SubmitContactMessageUseCase {
  constructor(
    private readonly messageRepository: MessageRepository,
    private readonly rateLimitRepository: RateLimitRepository,
    private readonly antiSpamVerifier: AntiSpamVerifierPort,
    private readonly emailNotifier: EmailNotifierPort,
    private readonly secretsProvider: SecretsProviderPort,
    private readonly clock: ClockPort,
    private readonly idGenerator: IdGeneratorPort,
    private readonly logger: LoggerPort,
  ) {}

  async execute(command: SubmitContactCommand): Promise<SubmitContactResult> {
    const parsed = contactInputSchema.safeParse(command.payload);
    if (!parsed.success) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Verifique os campos do formulário antes de enviar.',
        { fieldErrors: mapZodFieldErrors(parsed.error.issues) },
      );
    }

    const input = parsed.data;
    const nowDate = this.clock.now();
    const nowIso = nowDate.toISOString();
    const nowEpochSec = this.clock.nowEpochSec();

    // Honeypot preenchido: descarta silenciosamente retornando 201 falso para bots
    if (isHoneypotTriggered(input.website)) {
      return {
        id: this.idGenerator.ulid(),
        receivedAt: nowIso,
      };
    }

    const secrets = await this.secretsProvider.getSecrets();
    const ipHmac = this.idGenerator.hmacSha256Hex(
      command.clientIp.rateLimitKeyIp,
      secrets.ipHmacSecret,
    );

    const rl = await this.rateLimitRepository.consumeFixedWindow({
      scope: 'contact',
      key: ipHmac,
      limit: CONTACT_LIMIT_PER_HOUR,
      windowSec: CONTACT_WINDOW_SEC,
      nowEpochSec,
    });

    if (!rl.allowed) {
      throw new AppError(
        'RATE_LIMITED',
        'Limite de envios atingido. Tente novamente mais tarde.',
        { retryAfterSec: rl.retryAfterSec },
      );
    }

    // Turnstile recebe rawIp (IPv4/IPv6 completo sem porta nem /64)
    const turnstileOk = await this.antiSpamVerifier.verifyTurnstileToken(
      input.turnstileToken,
      command.clientIp.rawIp,
    );

    if (!turnstileOk) {
      throw new AppError(
        'ANTI_SPAM_FAILED',
        'Não foi possível validar a verificação anti-spam. Tente novamente.',
      );
    }

    const message: ContactMessage = {
      id: this.idGenerator.ulid(),
      name: input.name,
      email: input.email,
      message: input.message,
      read: false,
      emailDeliveryStatus: 'pending',
      createdAt: nowIso,
      expiresAt: nowEpochSec + CONTACT_RETENTION_SECONDS,
    };

    // Persistência obrigatória antes de confirmar recebimento (RB-06)
    await this.messageRepository.create(message);

    // Notificação por e-mail best-effort: falha no Resend não descarta a mensagem (EX-09)
    try {
      await this.emailNotifier.sendContactNotification({
        to: secrets.ownerNotificationEmail,
        fromName: input.name,
        replyTo: input.email,
        message: input.message,
        receivedAt: nowIso,
      });

      try {
        await this.messageRepository.updateEmailDelivery(message.id, 'sent');
      } catch (updateErr: unknown) {
        this.logger.warn('contact.email_status_update_failed', {
          messageId: message.id,
          targetStatus: 'sent',
          errorName: updateErr instanceof Error ? updateErr.name : 'UnknownError',
        });
      }
    } catch (emailErr: unknown) {
      const safeSummary = toSafeErrorSummary(emailErr);
      this.logger.warn('contact.email_notification_failed', {
        messageId: message.id,
        errorSummary: safeSummary,
      });

      try {
        await this.messageRepository.updateEmailDelivery(
          message.id,
          'failed',
          safeSummary,
        );
      } catch (updateErr: unknown) {
        this.logger.warn('contact.email_status_update_failed', {
          messageId: message.id,
          targetStatus: 'failed',
          errorName: updateErr instanceof Error ? updateErr.name : 'UnknownError',
        });
      }
    }

    return {
      id: message.id,
      receivedAt: nowIso,
    };
  }
}
