import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { PasswordHasherPort } from '@/application/ports/systemPorts';

const SCRYPT_KEYLEN = 64;
const SCRYPT_SALT_BYTES = 16;
const SCRYPT_OPTIONS = {
  N: 16_384,
  r: 8,
  p: 1,
  maxmem: 32 * 1024 * 1024,
} as const;

function deriveKey(plainPassword: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(plainPassword, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS, (err, derivedKey) => {
      if (err !== null) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

export class ScryptPasswordHasher implements PasswordHasherPort {
  async hash(plainPassword: string): Promise<{ hash: string; salt: string }> {
    const salt = randomBytes(SCRYPT_SALT_BYTES).toString('hex');
    const derived = await deriveKey(plainPassword, salt);
    return {
      hash: derived.toString('hex'),
      salt,
    };
  }

  async verify(
    plainPassword: string,
    expectedHash: string,
    salt: string,
  ): Promise<boolean> {
    if (!/^[a-f0-9]+$/i.test(expectedHash) || expectedHash.length !== SCRYPT_KEYLEN * 2) {
      // Executa derivação dummy para manter tempo aproximadamente constante mesmo com hash inválido
      await deriveKey(plainPassword, salt || '0'.repeat(32));
      return false;
    }

    const derived = await deriveKey(plainPassword, salt);
    const expectedBuffer = Buffer.from(expectedHash, 'hex');
    if (derived.byteLength !== expectedBuffer.byteLength) {
      return false;
    }
    return timingSafeEqual(derived, expectedBuffer);
  }
}
