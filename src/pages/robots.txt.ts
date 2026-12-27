import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildPublicSsrHeaders } from '@/presentation/http/cacheHeaders';
import { buildRobotsTxt } from '@/presentation/http/publicFormatters';

export const GET: APIRoute = () => {
  const { env } = getContainer();
  const body = buildRobotsTxt(env.PUBLIC_SITE_URL);

  return new Response(body, {
    status: 200,
    headers: buildPublicSsrHeaders('text/plain; charset=utf-8'),
  });
};
