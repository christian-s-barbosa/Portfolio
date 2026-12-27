import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildNoStoreNoIndexHeaders } from '@/presentation/http/cacheHeaders';
import { parseJsonBodySafe } from '@/presentation/http/publicFormatters';
import { requireClientIp } from '@/presentation/http/requestIp';

export const POST: APIRoute = async ({ request, locals }) => {
  const { env, useCases } = getContainer();
  const payload = await parseJsonBodySafe(request);
  const clientIp = requireClientIp(locals.clientIp, env.NODE_ENV);

  const result = await useCases.submitContactMessage.execute({
    payload,
    clientIp,
  });

  return new Response(
    JSON.stringify({
      id: result.id,
      receivedAt: result.receivedAt,
      message: 'Mensagem recebida com sucesso.',
    }),
    {
      status: 201,
      headers: buildNoStoreNoIndexHeaders('application/json; charset=utf-8'),
    },
  );
};
