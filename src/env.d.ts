/// <reference path="../.astro/types.d.ts" />

import type { AdminSession } from '@/domain/auth/authTypes';
import type { NormalizedClientIp } from '@/domain/security/ipNormalizer';

declare global {
  namespace App {
    interface Locals {
      requestId: string;
      clientIp?: NormalizedClientIp;
      adminSession?: AdminSession;
    }
  }
}
