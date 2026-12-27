import type { APIRoute } from 'astro';
import { getContainer } from '@/infrastructure/container';
import { buildNoStoreNoIndexHeaders } from '@/presentation/http/cacheHeaders';

export const GET: APIRoute = async () => {
  const { useCases } = getContainer();
  const messages = await useCases.listInboxMessages.execute();
  const unreadCount = messages.filter((msg) => !msg.read).length;

  return new Response(JSON.stringify({ messages, unreadCount }), {
    status: 200,
    headers: buildNoStoreNoIndexHeaders('application/json; charset=utf-8'),
  });
};
