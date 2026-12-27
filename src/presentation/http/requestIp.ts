import { AppError } from '@/domain/errors/appError';
import {
  parseViewerAddress,
  type NormalizedClientIp,
} from '@/domain/security/ipNormalizer';

const DEV_LOOPBACK_IP: NormalizedClientIp = {
  rawIp: '127.0.0.1',
  rateLimitKeyIp: '127.0.0.1',
};

/**
 * Extrai opcionalmente o IP do visitante a partir de `CloudFront-Viewer-Address`
 * sem falhar em rotas públicas (onde o Default Behavior `*` não encaminha o cabeçalho).
 */
export function extractOptionalClientIp(headers: Headers): NormalizedClientIp | undefined {
  const viewerAddress = headers.get('cloudfront-viewer-address');
  const parsed = parseViewerAddress(viewerAddress);
  return parsed ?? undefined;
}

/**
 * Exige IP do cliente nos endpoints com rate limit/lockout (`/api/contact`, `/admin/api/auth/*`):
 * - `production`: fail-closed (`400 BAD_REQUEST`) caso `CloudFront-Viewer-Address` falte ou seja inválido;
 * - `development`/`test`: fallback determinístico `127.0.0.1`.
 */
export function requireClientIp(
  clientIp: NormalizedClientIp | undefined,
  nodeEnv: 'development' | 'test' | 'production',
): NormalizedClientIp {
  if (clientIp !== undefined) {
    return clientIp;
  }

  if (nodeEnv === 'production') {
    throw new AppError(
      'BAD_REQUEST',
      'Não foi possível identificar a origem da requisição.',
    );
  }

  return DEV_LOOPBACK_IP;
}
