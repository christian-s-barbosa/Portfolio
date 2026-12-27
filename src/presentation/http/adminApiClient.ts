import type { AdminAuthMeResponse } from '@/domain/auth/authTypes';
import type { ContactMessage } from '@/domain/contact/contactTypes';
import type { CvRecord } from '@/domain/cv/cvTypes';
import type { AppErrorCode } from '@/domain/errors/appError';
import type { Project, ProjectSummary } from '@/domain/project/projectTypes';
import type {
  ConfirmedCvResult,
  ConfirmedProjectMediaResult,
  UploadPurpose,
} from '@/domain/upload/uploadTypes';

export interface PresignUploadResponse {
  readonly uploadId: string;
  readonly uploadUrl: string;
  readonly requiredHeaders: Readonly<Record<string, string>>;
  readonly expiresInSec: number;
}

interface RawErrorEnvelope {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
    readonly details?: Readonly<Record<string, unknown>>;
  };
}

export class AdminApiError extends Error {
  readonly status: number;
  readonly code: AppErrorCode | 'NETWORK_ERROR';
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
  readonly details?: Readonly<Record<string, unknown>>;
  readonly retryAfterSec?: number;

  constructor(params: {
    readonly status: number;
    readonly code: AppErrorCode | 'NETWORK_ERROR';
    readonly message: string;
    readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
    readonly details?: Readonly<Record<string, unknown>>;
    readonly retryAfterSec?: number;
  }) {
    super(params.message);
    this.name = 'AdminApiError';
    this.status = params.status;
    this.code = params.code;
    if (params.fieldErrors !== undefined) {
      this.fieldErrors = params.fieldErrors;
    }
    if (params.details !== undefined) {
      this.details = params.details;
    }
    if (params.retryAfterSec !== undefined) {
      this.retryAfterSec = params.retryAfterSec;
    }
  }

  get isSessionExpired(): boolean {
    return (
      this.status === 401 &&
      (this.code === 'SESSION_EXPIRED' || this.code === 'UNAUTHENTICATED')
    );
  }
}

export function isAdminApiError(error: unknown): error is AdminApiError {
  return error instanceof AdminApiError;
}

async function parseErrorResponse(response: Response): Promise<AdminApiError> {
  let envelope: RawErrorEnvelope | null = null;
  try {
    envelope = (await response.json()) as RawErrorEnvelope;
  } catch {
    envelope = null;
  }

  const retryAfterHeader = response.headers.get('Retry-After');
  const parsedRetry =
    retryAfterHeader !== null ? Number.parseInt(retryAfterHeader, 10) : NaN;
  const retryAfterSec =
    Number.isFinite(parsedRetry) && parsedRetry > 0 ? parsedRetry : undefined;

  const code = (envelope?.error?.code as AppErrorCode | undefined) ?? 'INTERNAL_ERROR';
  const message =
    envelope?.error?.message ??
    (response.status === 401
      ? 'Sua sessão expirou. Faça login novamente para continuar.'
      : 'Não foi possível concluir a operação no servidor.');

  return new AdminApiError({
    status: response.status,
    code,
    message,
    ...(envelope?.error?.fieldErrors !== undefined
      ? { fieldErrors: envelope.error.fieldErrors }
      : {}),
    ...(envelope?.error?.details !== undefined ? { details: envelope.error.details } : {}),
    ...(retryAfterSec !== undefined ? { retryAfterSec } : {}),
  });
}

async function adminFetchJson<T>(
  url: string,
  options: {
    readonly method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    readonly body?: unknown;
  } = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const isMutation = method !== 'GET';

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  // Envia Content-Type: application/json em TODAS as mutações (inclusive DELETE e logout) para satisfazer csrfGuard
  if (isMutation) {
    headers['Content-Type'] = 'application/json';
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers,
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch {
    throw new AdminApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Erro de conexão com o servidor. Verifique sua rede e tente novamente.',
    });
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

/**
 * Executa PUT binário direto no bucket portfolio-staging do Cloudflare R2 via XMLHttpRequest
 * com reporte nativo de progresso (<progress>) e SEM setar Content-Length manualmente.
 */
export function uploadFileToR2WithProgress(params: {
  readonly uploadUrl: string;
  readonly file: File;
  readonly requiredHeaders: Readonly<Record<string, string>>;
  readonly onProgress?: (percent: number) => void;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', params.uploadUrl, true);

    for (const [headerName, headerValue] of Object.entries(params.requiredHeaders)) {
      if (headerName.toLowerCase() === 'content-length') {
        continue;
      }
      xhr.setRequestHeader(headerName, headerValue);
    }

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(100, Math.max(0, Math.round((event.loaded / event.total) * 100)));
        params.onProgress?.(pct);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        params.onProgress?.(100);
        resolve();
      } else {
        reject(
          new AdminApiError({
            status: xhr.status || 503,
            code: 'SERVICE_UNAVAILABLE',
            message: 'Falha ao enviar o arquivo para o armazenamento temporário. Tente novamente.',
          }),
        );
      }
    });

    xhr.addEventListener('error', () => {
      reject(
        new AdminApiError({
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Erro de rede durante o upload do arquivo. Tente novamente.',
        }),
      );
    });

    xhr.addEventListener('abort', () => {
      reject(
        new AdminApiError({
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Upload cancelado.',
        }),
      );
    });

    xhr.send(params.file);
  });
}

export const adminApiClient = {
  login(input: { readonly email: string; readonly password: string }) {
    return adminFetchJson<{ readonly authenticated: true; readonly expiresInSec: number }>(
      '/admin/api/auth/login',
      { method: 'POST', body: input },
    );
  },

  logout() {
    return adminFetchJson<{ readonly authenticated: false }>(
      '/admin/api/auth/logout',
      { method: 'POST', body: {} },
    );
  },

  getMe() {
    return adminFetchJson<AdminAuthMeResponse>('/admin/api/auth/me');
  },

  requestRecovery(input: { readonly email: string }) {
    return adminFetchJson<{ readonly message: string }>(
      '/admin/api/auth/recovery/request',
      { method: 'POST', body: input },
    );
  },

  confirmRecovery(input: { readonly rawToken: string; readonly newPassword: string }) {
    return adminFetchJson<{ readonly message: string }>(
      '/admin/api/auth/recovery/confirm',
      { method: 'POST', body: input },
    );
  },

  listProjects() {
    return adminFetchJson<{ readonly projects: readonly ProjectSummary[] }>(
      '/admin/api/projects',
    );
  },

  getProject(id: string) {
    return adminFetchJson<{ readonly project: Project }>(
      `/admin/api/projects/${encodeURIComponent(id)}`,
    );
  },

  createProject(payload: Record<string, unknown>) {
    return adminFetchJson<{ readonly project: Project }>('/admin/api/projects', {
      method: 'POST',
      body: payload,
    });
  },

  updateProject(id: string, payload: Record<string, unknown>) {
    return adminFetchJson<{ readonly project: Project }>(
      `/admin/api/projects/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: payload },
    );
  },

  deleteProject(id: string) {
    return adminFetchJson<void>(`/admin/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  presignUpload(input: { readonly purpose: UploadPurpose; readonly contentLength: number }) {
    return adminFetchJson<PresignUploadResponse>('/admin/api/uploads/presign', {
      method: 'POST',
      body: input,
    });
  },

  confirmUpload(input: {
    readonly uploadId: string;
    readonly purpose: UploadPurpose;
    readonly originalFileName?: string;
  }) {
    return adminFetchJson<ConfirmedCvResult | ConfirmedProjectMediaResult>(
      '/admin/api/uploads/confirm',
      { method: 'POST', body: input },
    );
  },

  async uploadTwoStep(params: {
    readonly purpose: UploadPurpose;
    readonly file: File;
    readonly onProgress?: (percent: number) => void;
  }): Promise<ConfirmedCvResult | ConfirmedProjectMediaResult> {
    const presigned = await this.presignUpload({
      purpose: params.purpose,
      contentLength: params.file.size,
    });

    await uploadFileToR2WithProgress({
      uploadUrl: presigned.uploadUrl,
      file: params.file,
      requiredHeaders: presigned.requiredHeaders,
      ...(params.onProgress !== undefined ? { onProgress: params.onProgress } : {}),
    });

    return this.confirmUpload({
      uploadId: presigned.uploadId,
      purpose: params.purpose,
      ...(params.purpose === 'cv' ? { originalFileName: params.file.name } : {}),
    });
  },

  getCv() {
    return adminFetchJson<{ readonly cv: CvRecord | null }>('/admin/api/cv');
  },

  deleteCv() {
    return adminFetchJson<void>('/admin/api/cv', { method: 'DELETE' });
  },

  listMessages() {
    return adminFetchJson<{
      readonly messages: readonly ContactMessage[];
      readonly unreadCount: number;
    }>('/admin/api/messages');
  },

  toggleMessageRead(id: string, read: boolean) {
    return adminFetchJson<{ readonly message: ContactMessage }>(
      `/admin/api/messages/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: { read } },
    );
  },

  deleteMessage(id: string) {
    return adminFetchJson<void>(`/admin/api/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  /**
   * Exportação de backup via fetch + Blob para interceptar 401 SESSION_EXPIRED
   * sem perder estado em memória no AdminAppIsland (EX-02).
   */
  async downloadBackupJson(): Promise<{ readonly fileName: string; readonly blob: Blob }> {
    let response: Response;
    try {
      response = await fetch('/admin/api/backup/export', {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
    } catch {
      throw new AdminApiError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Erro de rede ao exportar backup. Tente novamente.',
      });
    }

    if (!response.ok) {
      throw await parseErrorResponse(response);
    }

    const disposition = response.headers.get('Content-Disposition') ?? '';
    const match = /filename="([^"]+)"/i.exec(disposition);
    const fallbackDate = new Date().toISOString().slice(0, 10);
    const fileName = match?.[1] ?? `portfolio-backup-${fallbackDate}.json`;
    const blob = await response.blob();
    return { fileName, blob };
  },
};
