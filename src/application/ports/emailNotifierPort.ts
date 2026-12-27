export interface EmailNotifierPort {
  sendContactNotification(params: {
    readonly to: string;
    readonly fromName: string;
    readonly replyTo: string;
    readonly message: string;
    readonly receivedAt: string;
  }): Promise<void>;
  sendRecoveryLink(params: {
    readonly to: string;
    readonly recoveryUrl: string;
    readonly expiresInMinutes: number;
  }): Promise<void>;
}
