import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildNoStoreNoIndexHeaders } from '@/presentation/http/cacheHeaders';
import { serializeAdminSessionCookie } from '@/presentation/http/cookies';
import { parseJsonBodySafe } from '@/presentation/http/publicFormatters';
import { requireClientIp } from '@/presentation/http/requestIp';

export const POST: APIRoute = async ({ request, locals }) => {
  const { env, useCases } = getContainer();
  const payload = await parseJsonBodySafe(request);
  const clientIp = requireClientIp(locals.clientIp, env.NODE_ENV);

  const result = await useCases.loginAdmin.execute({
    payload,
    clientIp,
  });

  const headers = new Headers(buildNoStoreNoIndexHeaders('application/json; charset=utf-8'));
  headers.append(
    'Set-Cookie',
    serializeAdminSessionCookie({
      rawSessionToken: result.rawSessionToken,
      maxAgeSec: result.expiresInSec,
      secure: env.NODE_ENV === 'production',
    }),
  );

  return new Response(
    JSON.stringify({
      authenticated: true,
      expiresInSec: result.expiresInSec,
    }),
    { status: 200, headers },
  );
};
