export interface ClockPort {
  now(): Date;
  nowEpochSec(): number;
}

export interface IdGeneratorPort {
  ulid(): string;
  uuid(): string;
  randomOpaqueTokenHex(bytes?: number): string;
  sha256Hex(value: string): string;
  hmacSha256Hex(value: string, secret: string): string;
}

export interface PasswordHasherPort {
  hash(plainPassword: string): Promise<{ hash: string; salt: string }>;
  verify(plainPassword: string, expectedHash: string, salt: string): Promise<boolean>;
}

export interface LoggerPort {
  info(event: string, context?: Readonly<Record<string, unknown>>): void;
  warn(event: string, context?: Readonly<Record<string, unknown>>): void;
  error(event: string, context?: Readonly<Record<string, unknown>>): void;
}
