import { AppError, isAppError } from '@/domain/errors/appError';
import { computePublishedGsi1Sk } from '@/domain/project/projectRules';
import type { Project, ProjectStatus } from '@/domain/project/projectTypes';

export const DYNAMO_GSI1_NAME = 'GSI1';

export const dynamoKeys = {
  project(id: string): { readonly PK: string; readonly SK: string } {
    return { PK: `PROJECT#${id}`, SK: 'META' };
  },
  slugLock(slug: string): { readonly PK: string; readonly SK: string } {
    return { PK: `SLUG#${slug}`, SK: 'LOCK' };
  },
  projectGsi1(project: Pick<Project, 'id' | 'status' | 'projectDate' | 'publishedAt' | 'updatedAt'>): {
    readonly GSI1PK: string;
    readonly GSI1SK: string;
  } {
    const GSI1PK = `STATUS#${project.status}`;
    const GSI1SK =
      project.status === 'published'
        ? computePublishedGsi1Sk(project)
        : `${project.updatedAt}#${project.id}`;
    return { GSI1PK, GSI1SK };
  },
  statusGsi1Pk(status: ProjectStatus): string {
    return `STATUS#${status}`;
  },
  stagedUpload(uploadId: string): { readonly PK: string; readonly SK: string } {
    return { PK: `STAGED_UPLOAD#${uploadId}`, SK: 'META' };
  },
  cvCurrent(): { readonly PK: string; readonly SK: string } {
    return { PK: 'CONFIG#CV', SK: 'CURRENT' };
  },
  inboxPk(): string {
    return 'INBOX';
  },
  inboxMessage(id: string): { readonly PK: string; readonly SK: string } {
    return { PK: 'INBOX', SK: `MSG#${id}` };
  },
  ownerCredential(): { readonly PK: string; readonly SK: string } {
    return { PK: 'AUTH#OWNER', SK: 'CREDENTIAL' };
  },
  sessionsPk(): string {
    return 'SESSIONS#OWNER';
  },
  session(tokenHash: string): { readonly PK: string; readonly SK: string } {
    return { PK: 'SESSIONS#OWNER', SK: `SESSION#${tokenHash}` };
  },
  recoveryToken(tokenHash: string): { readonly PK: string; readonly SK: string } {
    return { PK: `RECOVERY#${tokenHash}`, SK: 'META' };
  },
  rateLimit(scope: string, key: string): { readonly PK: string; readonly SK: string } {
    switch (scope) {
      case 'login_global':
        return { PK: 'RL#login#global', SK: 'STATE' };
      case 'recovery_ip':
        return { PK: `RL#recovery#${key}`, SK: 'STATE' };
      case 'recovery_global':
        return { PK: 'RL#recovery#global', SK: 'STATE' };
      default:
        return { PK: `RL#${scope}#${key}`, SK: 'STATE' };
    }
  },
} as const;

export function isConditionalCheckFailed(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'ConditionalCheckFailedException'
  );
}

export function getTransactionCancellationReasons(
  error: unknown,
): readonly { readonly Code?: string }[] | null {
  if (
    typeof error !== 'object' ||
    error === null ||
    (error as { name?: unknown }).name !== 'TransactionCanceledException'
  ) {
    return null;
  }
  const reasons = (error as { CancellationReasons?: unknown }).CancellationReasons;
  return Array.isArray(reasons) ? (reasons as readonly { readonly Code?: string }[]) : [];
}

export function toDynamoServiceUnavailable(error: unknown): AppError {
  if (isAppError(error)) {
    return error;
  }
  return new AppError(
    'SERVICE_UNAVAILABLE',
    'Serviço de dados temporariamente indisponível. Tente novamente em instantes.',
    { cause: error },
  );
}
