import { useState, type JSX } from 'react';
import type { ProjectSummary } from '@/domain/project/projectTypes';
import { ConfirmDialog } from '@/presentation/components/shared/ConfirmDialog';
import { adminApiClient, isAdminApiError } from '@/presentation/http/adminApiClient';
import { formatAreaLabel } from '@/presentation/http/publicFormatters';

export interface AdminProjectsViewProps {
  readonly projects: readonly ProjectSummary[];
  readonly loading: boolean;
  readonly onCreateNew: () => void;
  readonly onEdit: (projectId: string) => void;
  readonly onRefresh: () => Promise<void>;
  readonly onSessionExpired: () => void;
}

export function AdminProjectsView({
  projects,
  loading,
  onCreateNew,
  onEdit,
  onRefresh,
  onSessionExpired,
}: AdminProjectsViewProps): JSX.Element {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{
    readonly tone: 'success' | 'error';
    readonly text: string;
  } | null>(null);

  async function handleToggleStatus(project: ProjectSummary): Promise<void> {
    if (busyId !== null) return;
    setFeedback(null);
    setBusyId(project.id);
    const nextStatus = project.status === 'published' ? 'draft' : 'published';

    try {
      await adminApiClient.updateProject(project.id, { status: nextStatus });
      await onRefresh();
      setFeedback({
        tone: 'success',
        text:
          nextStatus === 'published'
            ? `Projeto "${project.title}" publicado com sucesso.`
            : `Projeto "${project.title}" movido para rascunho.`,
      });
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        if (error.isSessionExpired) {
          onSessionExpired();
          return;
        }
        setFeedback({ tone: 'error', text: error.message });
      } else {
        setFeedback({ tone: 'error', text: 'Não foi possível alterar o status do projeto.' });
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
      await adminApiClient.deleteProject(target.id);
      setDeleteTarget(null);
      await onRefresh();
      setFeedback({
        tone: 'success',
        text: `Projeto "${target.title}" excluído definitivamente.`,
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
        setFeedback({ tone: 'error', text: 'Não foi possível excluir o projeto.' });
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section aria-labelledby="admin-projects-heading">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 id="admin-projects-heading" className="text-2xl font-bold tracking-[-0.02em] text-fg">
            Projetos
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            Gerencie rascunhos, destaques da Home e estudos de caso publicados.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex min-h-11 items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-on-accent transition-colors duration-150 hover:bg-accent-hover"
        >
          <span>Novo projeto</span>
        </button>
      </div>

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
          Carregando projetos...
        </div>
      ) : projects.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-border bg-surface p-10 text-center">
          <h2 className="text-lg font-semibold text-fg">Nenhum projeto cadastrado</h2>
          <p className="mt-2 text-sm text-fg-secondary">
            Crie seu primeiro estudo de caso para publicar na vitrine do portfólio.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="mt-5 inline-flex min-h-11 items-center rounded-md bg-accent px-4 py-2 text-sm font-medium text-on-accent transition-colors duration-150 hover:bg-accent-hover"
          >
            Criar primeiro projeto
          </button>
        </div>
      ) : (
        <>
          {/* Tabela Desktop (>= 768px) */}
          <div className="mt-6 hidden overflow-hidden rounded-lg border border-border bg-surface md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-subtle text-xs uppercase tracking-wider text-fg-muted">
                  <th className="px-4 py-3 font-medium">Projeto</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Destaque</th>
                  <th className="px-4 py-3 font-medium">Atualizado</th>
                  <th className="px-4 py-3 font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {projects.map((project) => {
                  const isBusy = busyId === project.id;
                  return (
                    <tr key={project.id} className="align-middle">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-fg">{project.title}</p>
                        <p className="font-mono text-xs text-fg-muted">/projetos/{project.slug}</p>
                        {project.areas.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {project.areas.map((area) => (
                              <span
                                key={area}
                                className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-fg-secondary"
                              >
                                {formatAreaLabel(area)}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${
                            project.status === 'published'
                              ? 'border-success bg-success-bg text-success'
                              : 'border-warning bg-warning-bg text-warning'
                          }`}
                        >
                          {project.status === 'published' ? 'Publicado' : 'Rascunho'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-fg-secondary">
                        {project.featured ? 'Destaque' : '—'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-fg-muted tabular-nums">
                        {project.updatedAt.slice(0, 10)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onEdit(project.id)}
                            className="inline-flex min-h-9 items-center rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-fg transition-colors duration-150 hover:bg-surface-subtle"
                          >
                            Editar
                          </button>
                          <a
                            href={`/admin/projetos/${encodeURIComponent(project.id)}/preview`}
                            className="inline-flex min-h-9 items-center rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-fg transition-colors duration-150 hover:bg-surface-subtle"
                          >
                            Preview
                          </a>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              void handleToggleStatus(project);
                            }}
                            className="inline-flex min-h-9 items-center rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-fg transition-colors duration-150 hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-55"
                          >
                            {isBusy
                              ? 'Salvando...'
                              : project.status === 'published'
                                ? 'Ocultar'
                                : 'Publicar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(project)}
                            className="inline-flex min-h-9 items-center rounded-md bg-danger-solid px-3 py-1.5 text-xs font-medium text-on-danger transition-colors duration-150 hover:bg-danger-hover"
                          >
                            Excluir
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cards empilhados Mobile (< 768px, >= 360px sem rolagem horizontal) */}
          <div className="mt-6 flex flex-col gap-4 md:hidden">
            {projects.map((project) => {
              const isBusy = busyId === project.id;
              return (
                <article
                  key={project.id}
                  className="rounded-lg border border-border bg-surface p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-fg">{project.title}</h2>
                      <p className="truncate font-mono text-xs text-fg-muted">
                        /projetos/{project.slug}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded border px-2 py-0.5 text-xs font-medium ${
                        project.status === 'published'
                          ? 'border-success bg-success-bg text-success'
                          : 'border-warning bg-warning-bg text-warning'
                      }`}
                    >
                      {project.status === 'published' ? 'Publicado' : 'Rascunho'}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                    <span className="font-mono">{project.updatedAt.slice(0, 10)}</span>
                    {project.featured && (
                      <span className="rounded border border-border bg-surface-subtle px-2 py-0.5 font-mono text-fg-secondary">
                        Destaque Home
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(project.id)}
                      className="inline-flex min-h-11 items-center rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-fg hover:bg-surface-subtle"
                    >
                      Editar
                    </button>
                    <a
                      href={`/admin/projetos/${encodeURIComponent(project.id)}/preview`}
                      className="inline-flex min-h-11 items-center rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-fg hover:bg-surface-subtle"
                    >
                      Preview
                    </a>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        void handleToggleStatus(project);
                      }}
                      className="inline-flex min-h-11 items-center rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-fg hover:bg-surface-subtle disabled:opacity-55"
                    >
                      {isBusy
                        ? 'Salvando...'
                        : project.status === 'published'
                          ? 'Ocultar'
                          : 'Publicar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(project)}
                      className="inline-flex min-h-11 items-center rounded-md bg-danger-solid px-3.5 py-2 text-xs font-medium text-on-danger hover:bg-danger-hover"
                    >
                      Excluir
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Confirmar exclusão definitiva"
        description={
          deleteTarget !== null
            ? `Deseja excluir permanentemente "${deleteTarget.title}"? O registro e todas as mídias associadas serão removidos.`
            : ''
        }
        confirmLabel="Excluir definitivamente"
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
