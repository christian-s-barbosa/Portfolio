import type { APIRoute } from 'astro';
import { isAppError } from '@/domain/errors/appError';
import { getContainer } from '@/infrastructure/container';
import {
  NO_STORE_CACHE_CONTROL,
  NOINDEX_ROBOTS_HEADER,
} from '@/presentation/http/cacheHeaders';

export const GET: APIRoute = async () => {
  const { useCases } = getContainer();

  try {
    const { redirectUrl } = await useCases.resolveCvDownload.execute();
    return new Response(null, {
      status: 302,
      headers: {
        Location: redirectUrl,
        'Cache-Control': NO_STORE_CACHE_CONTROL,
        'X-Robots-Tag': NOINDEX_ROBOTS_HEADER,
      },
    });
  } catch (error: unknown) {
    if (isAppError(error) && error.code === 'NOT_FOUND') {
      return new Response('Currículo não disponível no momento.', {
        status: 404,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': NO_STORE_CACHE_CONTROL,
          'X-Robots-Tag': NOINDEX_ROBOTS_HEADER,
        },
      });
    }
    throw error;
  }
};
