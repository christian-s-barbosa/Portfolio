import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildPublicSsrHeaders } from '@/presentation/http/cacheHeaders';
import { buildSitemapXml } from '@/presentation/http/publicFormatters';

export const GET: APIRoute = async () => {
  const { useCases } = getContainer();
  const entries = await useCases.getSitemapEntries.execute();
  const xml = buildSitemapXml(entries);

  return new Response(xml, {
    status: 200,
    headers: buildPublicSsrHeaders('application/xml; charset=utf-8'),
  });
};
