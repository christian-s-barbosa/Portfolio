import { randomUUID } from 'node:crypto';
import { defineMiddleware } from 'astro:middleware';
import { getContainer } from '@/infrastructure/container';
import { extractOptionalClientIp } from '@/presentation/http/requestIp';
import { executeSecurityMiddleware } from '@/presentation/http/securityMiddleware';

export const onRequest = defineMiddleware(async (context, next) => {
  const container = getContainer();

  // Ordem 1 (requestContext): requestId e clientIp opcional disponíveis antes de qualquer rota/endpoint
  const requestId = randomUUID();
  context.locals.requestId = requestId;
  const clientIp = extractOptionalClientIp(context.request.headers);
  if (clientIp !== undefined) {
    context.locals.clientIp = clientIp;
  }

  const { response } = await executeSecurityMiddleware(
    context.url.pathname,
    next,
    {
      requestId,
      method: context.request.method,
      headers: context.request.headers,
      publicSiteUrl: container.env.PUBLIC_SITE_URL,
      nodeEnv: container.env.NODE_ENV,
      isStubMode: container.isStubMode,
      mediaPublicUrl: container.env.MEDIA_PUBLIC_URL,
      r2AccountId: container.env.R2_ACCOUNT_ID,
      logger: container.logger,
      validateAdminSession: container.useCases.validateAdminSession,
      onAdminSession: (session) => {
        context.locals.adminSession = session;
      },
    },
  );
  return response;
});
