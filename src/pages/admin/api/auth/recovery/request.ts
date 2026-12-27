import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildNoStoreNoIndexHeaders } from '@/presentation/http/cacheHeaders';
import { parseJsonBodySafe } from '@/presentation/http/publicFormatters';
import { requireClientIp } from '@/presentation/http/requestIp';

export const POST: APIRoute = async ({ request, locals }) => {
  const { env, useCases } = getContainer();
  const payload = await parseJsonBodySafe(request);
  const clientIp = requireClientIp(locals.clientIp, env.NODE_ENV);

  await useCases.requestPasswordRecovery.execute({
    payload,
    clientIp,
  });

  return new Response(
    JSON.stringify({
      message:
        'Se o endereço de e-mail estiver cadastrado, enviaremos um link de recuperação com validade de 30 minutos.',
    }),
    {
      status: 200,
      headers: buildNoStoreNoIndexHeaders('application/json; charset=utf-8'),
    },
  );
};
