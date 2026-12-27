import type { EmailNotifierPort } from '@/application/ports/emailNotifierPort';
import type { SecretsProviderPort } from '@/application/ports/secretsProviderPort';
import { AppError } from '@/domain/errors/appError';

const RESEND_API_URL = 'https://api.resend.com/emails';
const EMAIL_REQUEST_TIMEOUT_MS = 8_000;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ResendEmailNotifierOptions {
  readonly fromEmail: string;
  readonly secretsProvider: SecretsProviderPort;
  readonly fetchFn?: typeof fetch;
}

export class ResendEmailNotifier implements EmailNotifierPort {
  private readonly fromEmail: string;
  private readonly secretsProvider: SecretsProviderPort;
  private readonly fetchFn: typeof fetch;

  constructor(options: ResendEmailNotifierOptions) {
    this.fromEmail = options.fromEmail;
    this.secretsProvider = options.secretsProvider;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async sendContactNotification(params: {
    readonly to: string;
    readonly fromName: string;
    readonly replyTo: string;
    readonly message: string;
    readonly receivedAt: string;
  }): Promise<void> {
    const safeName = escapeHtml(params.fromName);
    const safeReplyTo = escapeHtml(params.replyTo);
    const safeMessage = escapeHtml(params.message).replace(/\r?\n/g, '<br />');
    const safeReceivedAt = escapeHtml(params.receivedAt);

    const html = [
      '<h2>Nova mensagem recebida pelo portfólio</h2>',
      `<p><strong>Nome:</strong> ${safeName}</p>`,
      `<p><strong>E-mail:</strong> ${safeReplyTo}</p>`,
      `<p><strong>Recebida em:</strong> ${safeReceivedAt}</p>`,
      '<hr />',
      `<p>${safeMessage}</p>`,
    ].join('');

    const text = [
      'Nova mensagem recebida pelo portfólio',
      `Nome: ${params.fromName}`,
      `E-mail: ${params.replyTo}`,
      `Recebida em: ${params.receivedAt}`,
      '',
      params.message,
    ].join('\n');

    await this.sendEmail({
      to: params.to,
      replyTo: params.replyTo,
      subject: `[Portfolio] Novo contato de ${params.fromName.replace(/[\r\n]+/g, ' ').slice(0, 80)}`,
      html,
      text,
    });
  }

  async sendRecoveryLink(params: {
    readonly to: string;
    readonly recoveryUrl: string;
    readonly expiresInMinutes: number;
  }): Promise<void> {
    const safeUrl = escapeHtml(params.recoveryUrl);
    const html = [
      '<h2>Redefinição de senha do painel administrativo</h2>',
      `<p>Foi solicitada a recuperação de acesso ao painel do portfólio.</p>`,
      `<p>Use o link abaixo em até <strong>${params.expiresInMinutes} minutos</strong> (uso único):</p>`,
      `<p><a href="${safeUrl}">${safeUrl}</a></p>`,
      '<p>Se você não solicitou esta ação, ignore este e-mail.</p>',
    ].join('');

    const text = [
      'Redefinição de senha do painel administrativo',
      `Use o link abaixo em até ${params.expiresInMinutes} minutos (uso único):`,
      params.recoveryUrl,
      '',
      'Se você não solicitou esta ação, ignore este e-mail.',
    ].join('\n');

    await this.sendEmail({
      to: params.to,
      subject: '[Portfolio] Recuperação de acesso administrativo',
      html,
      text,
    });
  }

  private async sendEmail(payload: {
    readonly to: string;
    readonly replyTo?: string;
    readonly subject: string;
    readonly html: string;
    readonly text: string;
  }): Promise<void> {
    const secrets = await this.secretsProvider.getSecrets();

    let response: Response;
    try {
      response = await this.fetchFn(RESEND_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secrets.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.fromEmail,
          to: [payload.to],
          ...(payload.replyTo !== undefined ? { reply_to: payload.replyTo } : {}),
          subject: payload.subject,
          html: payload.html,
          text: payload.text,
        }),
        signal: AbortSignal.timeout(EMAIL_REQUEST_TIMEOUT_MS),
      });
    } catch (error: unknown) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'Falha ao conectar ao serviço de e-mail.',
        { cause: error },
      );
    }

    try {
      if (!response.ok) {
        throw new AppError(
          'SERVICE_UNAVAILABLE',
          `Serviço de e-mail respondeu HTTP ${response.status}.`,
        );
      }
    } finally {
      await response.body?.cancel().catch(() => {});
    }
  }
}
