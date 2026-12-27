import type { APIRoute } from 'astro';
import { AppError } from '@/domain/errors/appError';
import { getContainer } from '@/infrastructure/container';
import { buildNoStoreNoIndexHeaders } from '@/presentation/http/cacheHeaders';

export const GET: APIRoute = async ({ locals }) => {
  if (locals.adminSession === undefined) {
    throw new AppError('UNAUTHENTICATED', 'Sessão administrativa obrigatória.');
  }

  const { useCases } = getContainer();
  const result = await useCases.getAdminMe.execute({
    session: locals.adminSession,
  });

  return new Response(JSON.stringify(result), {
    status: 200,
    headers: buildNoStoreNoIndexHeaders('application/json; charset=utf-8'),
  });
};
