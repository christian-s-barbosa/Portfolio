import { useState, type JSX } from 'react';
import type { ContactMessage } from '@/domain/contact/contactTypes';
import { ConfirmDialog } from '@/presentation/components/shared/ConfirmDialog';
import { adminApiClient, isAdminApiError } from '@/presentation/http/adminApiClient';

export interface AdminInboxViewProps {
  readonly messages: readonly ContactMessage[];
  readonly loading: boolean;
  readonly onRefresh: () => Promise<void>;
  readonly onSessionExpired: () => void;
}

export function AdminInboxView({
  messages,
  loading,
  onRefresh,
  onSessionExpired,
}: AdminInboxViewProps): JSX.Element {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactMessage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{
    readonly tone: 'success' | 'error';
    readonly text: string;
  } | null>(null);

  async function handleToggleRead(message: ContactMessage): Promise<void> {
    if (busyId !== null) return;
    setBusyId(message.id);
    setFeedback(null);

    try {
      await adminApiClient.toggleMessageRead(message.id, !message.read);
      await onRefresh();
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        if (error.isSessionExpired) {
          onSessionExpired();
          return;
        }
        setFeedback({ tone: 'error', text: error.message });
      } else {
        setFeedback({ tone: 'error', text: 'Não foi possível atualizar o status da mensagem.' });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete(): Promise<void> {
    if (deleteTarget === null || deleting) return;
    setDeleting(true);
    setFeedback(null);
    const target = deleteTarget;

    try {
      await adminApiClient.deleteMessage(target.id);
      setDeleteTarget(null);
      await onRefresh();
      setFeedback({
        tone: 'success',
        text: `Mensagem de ${target.name} excluída permanentemente.`,
      });
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        if (error.isSessionExpired) {
          setDeleteTarget(null);
          onSessionExpired();
          return;
        }
        setFeedback({ tone: 'error', text: error.message });
      } else {
        setFeedback({ tone: 'error', text: 'Não foi possível excluir a mensagem.' });
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section aria-labelledby="admin-inbox-heading" className="max-w-4xl">
      <h1 id="admin-inbox-heading" className="text-2xl font-bold tracking-[-0.02em] text-fg">
        Caixa de Entrada
      </h1>
      <p className="mt-1 text-sm text-fg-secondary">
        Mensagens recebidas pelo formulário público (retenção máxima de 12 meses via TTL LGPD ou exclusão imediata abaixo).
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

      {loading ? (
        <div className="mt-6 rounded-lg border border-border bg-surface p-8 text-center text-sm text-fg-muted">
          Carregando mensagens...
        </div>
      ) : messages.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-border bg-surface p-10 text-center">
          <h2 className="text-lg font-semibold text-fg">Caixa de entrada vazia</h2>
          <p className="mt-2 text-sm text-fg-secondary">
            Quando visitantes enviarem mensagens pela página inicial, elas aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {messages.map((msg) => {
            const isBusy = busyId === msg.id;
            return (
              <article
                key={msg.id}
                className={`rounded-lg border border-border bg-surface p-5 ${
                  !msg.read ? 'border-l-4 border-l-accent' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {!msg.read && (
                      <span className="rounded border border-accent bg-accent px-2 py-0.5 text-xs font-medium text-on-accent">
                        Não lida
                      </span>
                    )}
                    <h2 className={`text-base text-fg ${!msg.read ? 'font-semibold' : 'font-medium'}`}>
                      {msg.name}
                    </h2>
                    <a
                      href={`mailto:${msg.email}`}
                      className="break-all font-mono text-xs text-accent-text hover:text-accent-text-hover"
                    >
                      {msg.email}
                    </a>
                  </div>
                  <span className="font-mono text-xs text-fg-muted tabular-nums">
                    {msg.createdAt.slice(0, 16).replace('T', ' ')} UTC
                  </span>
                </div>

                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-fg-secondary">
                  {msg.message}
                </p>

                {msg.emailDeliveryStatus !== 'sent' && (
                  <div
                    role="status"
                    className="mt-4 rounded-md border border-warning bg-warning-bg px-3.5 py-2.5 text-xs text-warning"
                  >
                    <strong>Aviso de entrega de e-mail:</strong>{' '}
                    {msg.emailDeliveryStatus === 'failed'
                      ? 'a notificação por e-mail falhou, mas a mensagem foi preservada com segurança aqui.'
                      : 'notificação por e-mail ainda pendente de confirmação.'}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      void handleToggleRead(msg);
                    }}
                    className="inline-flex min-h-11 items-center rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-fg hover:bg-surface-subtle disabled:opacity-55"
                  >
                    {isBusy
                      ? 'Atualizando...'
                      : msg.read
                        ? 'Marcar como não lida'
                        : 'Marcar como lida'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(msg)}
                    className="inline-flex min-h-11 items-center rounded-md bg-danger-solid px-3.5 py-2 text-xs font-medium text-on-danger hover:bg-danger-hover"
                  >
                    Excluir
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Excluir mensagem permanentemente"
        description={
          deleteTarget !== null
            ? `Deseja excluir a mensagem de "${deleteTarget.name}"? Esta ação é definitiva e não pode ser desfeita.`
            : ''
        }
        confirmLabel="Excluir mensagem"
        tone="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          void handleConfirmDelete();
        }}
      />
    </section>
  );
}
