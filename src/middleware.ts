import { randomUUID } from 'node:crypto';
import { defineMiddleware } from 'astro:middleware';
import { getContainer } from '@/infrastructure/container';
import { executeSecurityMiddleware } from '@/presentation/http/securityMiddleware';

export const onRequest = defineMiddleware(async (context, next) => {
  const container = getContainer();
  // Ordem 1 (requestContext): requestId disponível antes de qualquer rota/endpoint/middleware
  const requestId = randomUUID();
  context.locals.requestId = requestId;

  const { response } = await executeSecurityMiddleware(
    context.url.pathname,
    next,
    {
      requestId,
      nodeEnv: container.env.NODE_ENV,
      isStubMode: container.isStubMode,
      mediaPublicUrl: container.env.MEDIA_PUBLIC_URL,
      r2AccountId: container.env.R2_ACCOUNT_ID,
      logger: container.logger,
    },
  );
  return response;
});
