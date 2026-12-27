import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildNoStoreNoIndexHeaders } from '@/presentation/http/cacheHeaders';
import { parseJsonBodySafe } from '@/presentation/http/publicFormatters';

export const POST: APIRoute = async ({ request }) => {
  const { useCases } = getContainer();
  const payload = await parseJsonBodySafe(request);
  const result = await useCases.confirmUpload.execute(payload);

  return new Response(JSON.stringify(result), {
    status: 200,
    headers: buildNoStoreNoIndexHeaders('application/json; charset=utf-8'),
  });
};
