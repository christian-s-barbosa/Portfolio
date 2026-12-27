export interface AntiSpamVerifierPort {
  verifyTurnstileToken(token: string, rawClientIp: string): Promise<boolean>;
}
