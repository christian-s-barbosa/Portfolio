import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildNoStoreNoIndexHeaders } from '@/presentation/http/cacheHeaders';

export const GET: APIRoute = async () => {
  const { useCases } = getContainer();
  const payload = await useCases.exportBackup.execute();
  const dateStamp = payload.exportedAt.slice(0, 10);

  const headers = new Headers(buildNoStoreNoIndexHeaders('application/json; charset=utf-8'));
  headers.set(
    'Content-Disposition',
    `attachment; filename="portfolio-backup-${dateStamp}.json"`,
  );

  return new Response(`${JSON.stringify(payload, null, 2)}\n`, {
    status: 200,
    headers,
  });
};
