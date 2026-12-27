import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import {
  buildNoStoreNoIndexHeaders,
  NO_STORE_CACHE_CONTROL,
  NOINDEX_ROBOTS_HEADER,
} from '@/presentation/http/cacheHeaders';
import { parseJsonBodySafe } from '@/presentation/http/publicFormatters';

export const PATCH: APIRoute = async ({ params, request }) => {
  const { useCases } = getContainer();
  const id = params.id ?? '';
  const payload = await parseJsonBodySafe(request);
  const message = await useCases.toggleMessageRead.execute({ id, payload });

  return new Response(JSON.stringify({ message }), {
    status: 200,
    headers: buildNoStoreNoIndexHeaders('application/json; charset=utf-8'),
  });
};

export const DELETE: APIRoute = async ({ params }) => {
  const { useCases } = getContainer();
  const id = params.id ?? '';
  await useCases.deleteInboxMessage.execute({ id });

  return new Response(null, {
    status: 204,
    headers: {
      'Cache-Control': NO_STORE_CACHE_CONTROL,
      'X-Robots-Tag': NOINDEX_ROBOTS_HEADER,
    },
  });
};
