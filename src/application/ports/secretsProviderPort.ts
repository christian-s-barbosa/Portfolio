export interface AppSecrets {
  readonly originVerifyCurrent: string;
  readonly originVerifyPrevious?: string;
  readonly ipHmacSecret: string;
  readonly turnstileSecretKey: string;
  readonly resendApiKey: string;
  readonly ownerNotificationEmail: string;
  readonly r2AccessKeyId: string;
  readonly r2SecretAccessKey: string;
}

export interface SecretsProviderPort {
  getSecrets(): Promise<AppSecrets>;
}
