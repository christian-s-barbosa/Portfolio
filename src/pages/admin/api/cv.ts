import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import {
  buildNoStoreNoIndexHeaders,
  NO_STORE_CACHE_CONTROL,
  NOINDEX_ROBOTS_HEADER,
} from '@/presentation/http/cacheHeaders';

export const GET: APIRoute = async () => {
  const { useCases } = getContainer();
  const cv = await useCases.getAdminCv.execute();

  return new Response(JSON.stringify({ cv }), {
    status: 200,
    headers: buildNoStoreNoIndexHeaders('application/json; charset=utf-8'),
  });
};

export const DELETE: APIRoute = async () => {
  const { useCases } = getContainer();
  await useCases.deleteCv.execute();

  return new Response(null, {
    status: 204,
    headers: {
      'Cache-Control': NO_STORE_CACHE_CONTROL,
      'X-Robots-Tag': NOINDEX_ROBOTS_HEADER,
    },
  });
};
