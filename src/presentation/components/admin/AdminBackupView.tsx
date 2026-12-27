import { useState, type JSX } from 'react';
import { adminApiClient, isAdminApiError } from '@/presentation/http/adminApiClient';

export interface AdminBackupViewProps {
  readonly onSessionExpired: () => void;
}

export function AdminBackupView({ onSessionExpired }: AdminBackupViewProps): JSX.Element {
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState<{
    readonly tone: 'success' | 'error';
    readonly text: string;
  } | null>(null);

  async function handleExport(): Promise<void> {
    if (exporting) return;
    setExporting(true);
    setFeedback(null);

    try {
      const { fileName, blob } = await adminApiClient.downloadBackupJson();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 1000);

      setFeedback({
        tone: 'success',
        text: `Backup exportado com sucesso (${fileName}).`,
      });
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        if (error.isSessionExpired) {
          onSessionExpired();
          return;
        }
        setFeedback({ tone: 'error', text: error.message });
      } else {
        setFeedback({ tone: 'error', text: 'Não foi possível exportar o backup agora.' });
      }
    } finally {
      setExporting(false);
    }
  }

  return (
    <section aria-labelledby="admin-backup-heading" className="max-w-3xl">
      <h1 id="admin-backup-heading" className="text-2xl font-bold tracking-[-0.02em] text-fg">
        Exportação de Backup
      </h1>
      <p className="mt-1 text-sm text-fg-secondary">
        Gera um arquivo JSON versionado (<code className="font-mono">schemaVersion 1.0</code>) contendo 100% dos projetos (rascunhos e publicados com manifesto de mídias) e mensagens ativas.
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

      <div className="mt-6 rounded-lg border border-border bg-surface p-6">
        <div
          role="note"
          className="rounded-md border border-warning bg-warning-bg px-4 py-3 text-xs leading-relaxed text-warning"
        >
          <strong>Aviso LGPD:</strong> o arquivo exportado contém dados pessoais de mensagens de contato (nome, e-mail e texto). Armazene em local privado e descarte cópias antigas quando não forem mais necessárias.
        </div>

        <div className="mt-5">
          <button
            type="button"
            disabled={exporting}
            aria-busy={exporting}
            onClick={() => {
              void handleExport();
            }}
            className="inline-flex min-h-11 items-center rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
          >
            {exporting ? 'Gerando backup JSON...' : 'Exportar JSON v1.0'}
          </button>
        </div>
      </div>
    </section>
  );
}
