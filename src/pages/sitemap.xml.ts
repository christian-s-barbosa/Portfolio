import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildSitemapXml } from '@/presentation/http/publicFormatters';

export const GET: APIRoute = async () => {
  const { useCases } = getContainer();
  const entries = await useCases.getSitemapEntries.execute();
  const xml = buildSitemapXml(entries);

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
