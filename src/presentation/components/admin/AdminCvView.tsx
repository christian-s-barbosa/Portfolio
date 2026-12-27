import { useState, type ChangeEvent, type JSX } from 'react';
import type { CvRecord } from '@/domain/cv/cvTypes';
import { ConfirmDialog } from '@/presentation/components/shared/ConfirmDialog';
import { adminApiClient, isAdminApiError } from '@/presentation/http/adminApiClient';
import { formatFileSize } from '@/presentation/http/publicFormatters';

export interface AdminCvViewProps {
  readonly cv: CvRecord | null;
  readonly loading: boolean;
  readonly onCvChanged: (cv: CvRecord | null) => void;
  readonly onSessionExpired: () => void;
}

export function AdminCvView({
  cv,
  loading,
  onCvChanged,
  onSessionExpired,
}: AdminCvViewProps): JSX.Element {
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{
    readonly tone: 'success' | 'error';
    readonly text: string;
  } | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file === undefined) return;

    setFeedback(null);
    setUploadProgress(0);

    try {
      const result = await adminApiClient.uploadTwoStep({
        purpose: 'cv',
        file,
        onProgress: (pct) => setUploadProgress(pct),
      });

      if (result.kind === 'cv') {
        onCvChanged(result.cv);
        setFeedback({
          tone: 'success',
          text: `Currículo "${result.cv.fileName}" atualizado e publicado com sucesso.`,
        });
      }
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        if (error.isSessionExpired) {
          onSessionExpired();
          return;
        }
        setFeedback({ tone: 'error', text: error.message });
      } else {
        setFeedback({ tone: 'error', text: 'Não foi possível enviar o currículo PDF.' });
      }
    } finally {
      setUploadProgress(null);
    }
  }

  async function handleConfirmDelete(): Promise<void> {
    if (deleting) return;
    setDeleting(true);
    setFeedback(null);

    try {
      await adminApiClient.deleteCv();
      onCvChanged(null);
      setConfirmDeleteOpen(false);
      setFeedback({
        tone: 'success',
        text: 'Currículo removido. O botão de download foi ocultado no site público.',
      });
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        if (error.isSessionExpired) {
          setConfirmDeleteOpen(false);
          onSessionExpired();
          return;
        }
        setFeedback({ tone: 'error', text: error.message });
      } else {
        setFeedback({ tone: 'error', text: 'Não foi possível remover o currículo.' });
      }
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section aria-labelledby="admin-cv-heading" className="max-w-3xl">
      <h1 id="admin-cv-heading" className="text-2xl font-bold tracking-[-0.02em] text-fg">
        Currículo (CV em PDF)
      </h1>
      <p className="mt-1 text-sm text-fg-secondary">
        Envie um arquivo PDF de até 5 MB validado por assinatura real (%PDF-). Quando ausente, o botão de CV é ocultado automaticamente na Home.
      </p>

      {feedback !== null && (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          className={`mt-5 rounded-md border px-4 py-3 text-sm ${
            feedback.tone === 'error'
              ? 'border-danger bg-danger-bg text-danger'
              : 'border-success bg-success-bg text-success'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {uploadProgress !== null && (
        <div className="mt-5 space-y-1.5">
          <p className="font-mono text-xs text-fg-muted">Enviando PDF ({uploadProgress}%)...</p>
          <progress className="upload-progress" value={uploadProgress} max={100} />
        </div>
      )}

      <div className="mt-6 rounded-lg border border-border bg-surface p-6">
        {loading ? (
          <p className="text-sm text-fg-muted">Carregando informações do currículo...</p>
        ) : cv !== null ? (
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-fg">{cv.fileName}</p>
              <p className="mt-1 font-mono text-xs text-fg-muted">
                {formatFileSize(cv.sizeBytes)} · Atualizado em {cv.updatedAt.slice(0, 10)}
              </p>
              <a
                href="/cv"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-xs font-medium text-accent-text hover:text-accent-text-hover"
              >
                Abrir link público (/cv)
              </a>
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:bg-accent-hover">
                <span>Substituir PDF</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="sr-only"
                  onChange={(e) => {
                    void handleFileChange(e);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex min-h-11 items-center rounded-md bg-danger-solid px-4 py-2 text-sm font-medium text-on-danger hover:bg-danger-hover"
              >
                Remover
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-base font-semibold text-fg">Nenhum currículo publicado</p>
              <p className="mt-1 text-sm text-fg-secondary">
                Faça upload do seu PDF para habilitar o botão de download no portfólio.
              </p>
            </div>
            <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:bg-accent-hover">
              <span>Enviar PDF</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                onChange={(e) => {
                  void handleFileChange(e);
                }}
              />
            </label>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Remover currículo atual"
        description="Deseja remover o PDF do currículo vigente? O botão Baixar CV deixará de aparecer no site público."
        confirmLabel="Remover currículo"
        tone="danger"
        busy={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          void handleConfirmDelete();
        }}
      />
    </section>
  );
}
