import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildRobotsTxt } from '@/presentation/http/publicFormatters';

export const GET: APIRoute = () => {
  const { siteConfig } = getContainer();
  const body = buildRobotsTxt(siteConfig.publicSiteUrl);

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
