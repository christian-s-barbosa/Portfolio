import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import type { ClockPort, IdGeneratorPort } from '@/application/ports/systemPorts';

const CROCKFORD_BASE32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ULID_TIME_LEN = 10;
const ULID_RANDOM_LEN = 16;

function encodeTimeBase32(timestampMs: number): string {
  let remaining = timestampMs;
  const chars = new Array<string>(ULID_TIME_LEN);
  for (let i = ULID_TIME_LEN - 1; i >= 0; i -= 1) {
    const mod = remaining % 32;
    chars[i] = CROCKFORD_BASE32[mod]!;
    remaining = Math.floor(remaining / 32);
  }
  return chars.join('');
}

function generateRandomBase32Array(): number[] {
  const bytes = randomBytes(ULID_RANDOM_LEN);
  const values = new Array<number>(ULID_RANDOM_LEN);
  for (let i = 0; i < ULID_RANDOM_LEN; i += 1) {
    values[i] = bytes[i]! & 0x1f; // 5 bits uniformes (0..31)
  }
  return values;
}

function incrementBase32Array(values: number[]): boolean {
  for (let i = values.length - 1; i >= 0; i -= 1) {
    const next = values[i]! + 1;
    if (next < 32) {
      values[i] = next;
      return true;
    }
    values[i] = 0;
  }
  return false;
}

export class SystemClock implements ClockPort {
  now(): Date {
    return new Date();
  }

  nowEpochSec(): number {
    return Math.floor(Date.now() / 1000);
  }
}

export class CryptoIdGenerator implements IdGeneratorPort {
  private lastTimestampMs = -1;
  private lastRandomValues: number[] = [];

  ulid(): string {
    const nowMs = Date.now();
    if (nowMs <= this.lastTimestampMs && this.lastRandomValues.length === ULID_RANDOM_LEN) {
      const incremented = incrementBase32Array(this.lastRandomValues);
      if (!incremented) {
        this.lastTimestampMs += 1;
        this.lastRandomValues = generateRandomBase32Array();
      }
    } else {
      this.lastTimestampMs = nowMs;
      this.lastRandomValues = generateRandomBase32Array();
    }

    const timePart = encodeTimeBase32(this.lastTimestampMs);
    const randomPart = this.lastRandomValues
      .map((idx) => CROCKFORD_BASE32[idx]!)
      .join('');
    return `${timePart}${randomPart}`;
  }

  uuid(): string {
    return randomUUID();
  }

  randomOpaqueTokenHex(bytes = 32): string {
    return randomBytes(bytes).toString('hex');
  }

  sha256Hex(value: string): string {
    return createHash('sha256').update(value, 'utf8').digest('hex');
  }

  hmacSha256Hex(value: string, secret: string): string {
    return createHmac('sha256', secret).update(value, 'utf8').digest('hex');
  }
}
