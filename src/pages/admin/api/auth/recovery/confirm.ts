import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildNoStoreNoIndexHeaders } from '@/presentation/http/cacheHeaders';
import { serializeClearAdminSessionCookie } from '@/presentation/http/cookies';
import { parseJsonBodySafe } from '@/presentation/http/publicFormatters';
import { requireClientIp } from '@/presentation/http/requestIp';

export const POST: APIRoute = async ({ request, locals }) => {
  const { env, useCases } = getContainer();
  const payload = await parseJsonBodySafe(request);
  const clientIp = requireClientIp(locals.clientIp, env.NODE_ENV);

  await useCases.confirmPasswordRecovery.execute({
    payload,
    clientIp,
  });

  const headers = new Headers(buildNoStoreNoIndexHeaders('application/json; charset=utf-8'));
  headers.append(
    'Set-Cookie',
    serializeClearAdminSessionCookie({
      secure: env.NODE_ENV === 'production',
    }),
  );

  return new Response(
    JSON.stringify({
      message: 'Senha redefinida com sucesso. Faça login com a nova senha.',
    }),
    { status: 200, headers },
  );
};
