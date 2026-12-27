import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildNoStoreNoIndexHeaders } from '@/presentation/http/cacheHeaders';
import {
  extractAdminSessionCookie,
  serializeClearAdminSessionCookie,
} from '@/presentation/http/cookies';

export const POST: APIRoute = async ({ request }) => {
  const { env, useCases } = getContainer();
  const rawSessionToken = extractAdminSessionCookie(request.headers.get('cookie'));

  await useCases.logoutAdmin.execute({ rawSessionToken });

  const headers = new Headers(buildNoStoreNoIndexHeaders('application/json; charset=utf-8'));
  headers.append(
    'Set-Cookie',
    serializeClearAdminSessionCookie({
      secure: env.NODE_ENV === 'production',
    }),
  );

  return new Response(JSON.stringify({ authenticated: false }), {
    status: 200,
    headers,
  });
};
