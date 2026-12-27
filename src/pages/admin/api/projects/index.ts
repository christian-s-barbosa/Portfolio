import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildNoStoreNoIndexHeaders } from '@/presentation/http/cacheHeaders';
import { parseJsonBodySafe } from '@/presentation/http/publicFormatters';

export const GET: APIRoute = async () => {
  const { useCases } = getContainer();
  const projects = await useCases.listAdminProjects.execute();

  return new Response(JSON.stringify({ projects }), {
    status: 200,
    headers: buildNoStoreNoIndexHeaders('application/json; charset=utf-8'),
  });
};

export const POST: APIRoute = async ({ request }) => {
  const { useCases } = getContainer();
  const payload = await parseJsonBodySafe(request);
  const { project } = await useCases.createProject.execute(payload);

  return new Response(JSON.stringify({ project }), {
    status: 201,
    headers: buildNoStoreNoIndexHeaders('application/json; charset=utf-8'),
  });
};
