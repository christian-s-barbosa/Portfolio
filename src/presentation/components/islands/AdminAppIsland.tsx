import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type JSX,
  type SyntheticEvent,
} from 'react';
import type { ContactMessage } from '@/domain/contact/contactTypes';
import type { CvRecord } from '@/domain/cv/cvTypes';
import type { ProjectSummary } from '@/domain/project/projectTypes';
import { AdminBackupView } from '@/presentation/components/admin/AdminBackupView';
import { AdminCvView } from '@/presentation/components/admin/AdminCvView';
import { AdminInboxView } from '@/presentation/components/admin/AdminInboxView';
import { AdminProjectEditorView } from '@/presentation/components/admin/AdminProjectEditorView';
import { AdminProjectsView } from '@/presentation/components/admin/AdminProjectsView';
import { ConfirmDialog } from '@/presentation/components/shared/ConfirmDialog';
import { adminApiClient, isAdminApiError } from '@/presentation/http/adminApiClient';

type AdminTab = 'projects' | 'cv' | 'inbox' | 'backup';

interface PendingNavigation {
  readonly kind: 'tab' | 'close-editor' | 'logout';
  readonly nextTab?: AdminTab;
}

const THEME_STORAGE_KEY = 'portfolio:theme';

/**
 * Ilha única shell do painel /admin (Fase 4 — DESIGN.md 5.7):
 * - Coordena abas (Projetos, CV, Mensagens com contador, Backup) e editor de projetos;
 * - Aplica guarda de alterações não salvas (EX-12) em beforeunload e na troca de abas;
 * - Intercepta 401 SESSION_EXPIRED (EX-02) abrindo reautenticação inline sem desmontar o editor.
 */
export function AdminAppIsland(): JSX.Element {
  const reauthEmailId = useId();
  const reauthPassId = useId();

  const [activeTab, setActiveTab] = useState<AdminTab>('projects');
  const [editorMode, setEditorMode] = useState<{ readonly open: boolean; readonly projectId: string | null }>({
    open: false,
    projectId: null,
  });
  const [editorDirty, setEditorDirty] = useState(false);
  const [pendingNav, setPendingNav] = useState<PendingNavigation | null>(null);

  const [adminEmail, setAdminEmail] = useState('');
  const [projects, setProjects] = useState<readonly ProjectSummary[]>([]);
  const [cv, setCv] = useState<CvRecord | null>(null);
  const [messages, setMessages] = useState<readonly ContactMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const [isDarkTheme, setIsDarkTheme] = useState(false);

  // Modal de reautenticação inline (EX-02) preservando rascunho em memória
  const [reauthOpen, setReauthOpen] = useState(false);
  const [reauthEmail, setReauthEmail] = useState('');
  const [reauthPassword, setReauthPassword] = useState('');
  const [reauthSubmitting, setReauthSubmitting] = useState(false);
  const [reauthError, setReauthError] = useState<string | null>(null);
  const reauthDialogRef = useRef<HTMLDialogElement | null>(null);

  const handleSessionExpired = useCallback(() => {
    setReauthError(null);
    setReauthPassword('');
    setReauthOpen(true);
  }, []);

  const refreshProjects = useCallback(async (): Promise<void> => {
    const res = await adminApiClient.listProjects();
    setProjects(res.projects);
  }, []);

  const refreshMessages = useCallback(async (): Promise<void> => {
    const res = await adminApiClient.listMessages();
    setMessages(res.messages);
    setUnreadCount(res.unreadCount);
  }, []);

  const loadAll = useCallback(async (): Promise<void> => {
    setLoadingInitial(true);
    setGlobalError(null);
    try {
      const [meRes, projectsRes, cvRes, messagesRes] = await Promise.all([
        adminApiClient.getMe(),
        adminApiClient.listProjects(),
        adminApiClient.getCv(),
        adminApiClient.listMessages(),
      ]);
      setAdminEmail(meRes.email);
      setReauthEmail((prev) => (prev.length > 0 ? prev : meRes.email));
      setProjects(projectsRes.projects);
      setCv(cvRes.cv);
      setMessages(messagesRes.messages);
      setUnreadCount(messagesRes.unreadCount);
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        if (error.isSessionExpired) {
          handleSessionExpired();
          return;
        }
        setGlobalError(error.message);
      } else {
        setGlobalError('Não foi possível carregar os dados do painel administrativo.');
      }
    } finally {
      setLoadingInitial(false);
    }
  }, [handleSessionExpired]);

  useEffect(() => {
    setIsDarkTheme(document.documentElement.dataset.theme === 'dark');
    void loadAll();
  }, [loadAll]);

  // Guarda EX-12 contra fechamento/reload da aba com alterações não salvas
  useEffect(() => {
    if (!editorMode.open || !editorDirty) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [editorMode.open, editorDirty]);

  // Abre/fecha <dialog> de reautenticação inline
  useEffect(() => {
    const dialog = reauthDialogRef.current;
    if (dialog === null) return;
    if (reauthOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [reauthOpen]);

  function toggleTheme(): void {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    setIsDarkTheme(next === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignora bloqueio de storage
    }
  }

  async function executeLogout(): Promise<void> {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await adminApiClient.logout();
    } catch {
      // Logout é idempotente; redireciona para login mesmo em erro transitório
    } finally {
      window.location.assign('/admin/login');
    }
  }

  function requestNavigation(nav: PendingNavigation): void {
    if (editorMode.open && editorDirty) {
      setPendingNav(nav);
      return;
    }

    if (nav.kind === 'logout') {
      void executeLogout();
      return;
    }

    if (nav.kind === 'close-editor') {
      setEditorMode({ open: false, projectId: null });
      setEditorDirty(false);
      return;
    }

    if (nav.nextTab !== undefined) {
      setEditorMode({ open: false, projectId: null });
      setEditorDirty(false);
      setActiveTab(nav.nextTab);
    }
  }

  function confirmDiscardChanges(): void {
    const nav = pendingNav;
    setPendingNav(null);
    setEditorDirty(false);
    if (nav === null) return;

    if (nav.kind === 'logout') {
      void executeLogout();
      return;
    }

    setEditorMode({ open: false, projectId: null });
    if (nav.kind === 'tab' && nav.nextTab !== undefined) {
      setActiveTab(nav.nextTab);
    }
  }

  async function handleReauthSubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (reauthSubmitting) return;

    setReauthError(null);
    setReauthSubmitting(true);

    try {
      await adminApiClient.login({
        email: reauthEmail.trim(),
        password: reauthPassword,
      });
      setReauthPassword('');
      setReauthOpen(false);
      if (!editorMode.open) {
        void loadAll();
      }
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        setReauthError(error.message);
      } else {
        setReauthError('Não foi possível reautenticar. Tente novamente.');
      }
    } finally {
      setReauthSubmitting(false);
    }
  }

  const tabs: readonly { readonly id: AdminTab; readonly label: string }[] = [
    { id: 'projects', label: 'Projetos' },
    { id: 'cv', label: 'CV' },
    { id: 'inbox', label: unreadCount > 0 ? `Mensagens (${unreadCount})` : 'Mensagens' },
    { id: 'backup', label: 'Backup' },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-fg">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="truncate font-sans text-base font-semibold tracking-tight text-fg">
              Painel /admin
            </span>
            {editorMode.open && editorDirty && (
              <span className="rounded border border-warning bg-warning-bg px-2 py-0.5 text-xs font-medium text-warning">
                Alterações não salvas
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {adminEmail.length > 0 && (
              <span className="hidden font-mono text-xs text-fg-muted lg:inline">
                {adminEmail}
              </span>
            )}
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden min-h-11 items-center rounded-md px-3 text-sm font-medium text-fg-secondary transition-colors duration-150 hover:bg-surface-subtle hover:text-fg sm:inline-flex"
            >
              Ver site
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isDarkTheme}
              aria-label={isDarkTheme ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-fg-secondary transition-colors duration-150 hover:bg-surface-subtle hover:text-fg"
            >
              {isDarkTheme ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 256 256"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="18"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="128" cy="128" r="48" />
                  <line x1="128" y1="36" x2="128" y2="16" />
                  <line x1="128" y1="220" x2="128" y2="240" />
                  <line x1="36" y1="128" x2="16" y2="128" />
                  <line x1="220" y1="128" x2="240" y2="128" />
                  <line x1="63" y1="63" x2="49" y2="49" />
                  <line x1="193" y1="193" x2="207" y2="207" />
                  <line x1="63" y1="193" x2="49" y2="207" />
                  <line x1="193" y1="63" x2="207" y2="49" />
                </svg>
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 256 256"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="18"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M210 150A84 84 0 0 1 106 46a84 84 0 1 0 104 104Z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => requestNavigation({ kind: 'logout' })}
              className="inline-flex min-h-11 items-center rounded-md border border-border-strong bg-surface px-3.5 py-2 text-sm font-medium text-fg transition-colors duration-150 hover:bg-surface-subtle disabled:opacity-55"
            >
              {loggingOut ? 'Saindo...' : 'Sair'}
            </button>
          </div>
        </div>

        {/* Sub-barra horizontal de abas responsiva desde 360px */}
        <div className="border-t border-border bg-bg-alt">
          <div className="mx-auto max-w-6xl overflow-x-auto px-4 py-2 sm:px-6">
            <div role="tablist" aria-label="Seções do painel administrativo" className="flex items-center gap-2">
              {tabs.map((tab) => {
                const selected = !editorMode.open && activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => requestNavigation({ kind: 'tab', nextTab: tab.id })}
                    className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-md border px-4 py-2 text-sm font-medium transition-colors duration-150 ${
                      selected
                        ? 'border-accent bg-accent text-on-accent hover:bg-accent-hover'
                        : 'border-border bg-surface-subtle text-fg-secondary hover:border-border-strong hover:text-fg'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {globalError !== null && (
          <div
            role="alert"
            className="mb-6 rounded-md border border-danger bg-danger-bg px-4 py-3 text-sm text-danger"
          >
            {globalError}
          </div>
        )}

        {editorMode.open ? (
          <AdminProjectEditorView
            projectId={editorMode.projectId}
            onDirtyChange={setEditorDirty}
            onSaved={() => {
              void refreshProjects().catch((err: unknown) => {
                if (isAdminApiError(err) && err.isSessionExpired) {
                  handleSessionExpired();
                } else {
                  setGlobalError('Projeto salvo, mas não foi possível atualizar a lista.');
                }
              });
            }}
            onBack={() => requestNavigation({ kind: 'close-editor' })}
            onSessionExpired={handleSessionExpired}
          />
        ) : activeTab === 'projects' ? (
          <AdminProjectsView
            projects={projects}
            loading={loadingInitial}
            onCreateNew={() => {
              setEditorDirty(false);
              setEditorMode({ open: true, projectId: null });
            }}
            onEdit={(id) => {
              setEditorDirty(false);
              setEditorMode({ open: true, projectId: id });
            }}
            onRefresh={refreshProjects}
            onSessionExpired={handleSessionExpired}
          />
        ) : activeTab === 'cv' ? (
          <AdminCvView
            cv={cv}
            loading={loadingInitial}
            onCvChanged={setCv}
            onSessionExpired={handleSessionExpired}
          />
        ) : activeTab === 'inbox' ? (
          <AdminInboxView
            messages={messages}
            loading={loadingInitial}
            onRefresh={refreshMessages}
            onSessionExpired={handleSessionExpired}
          />
        ) : (
          <AdminBackupView onSessionExpired={handleSessionExpired} />
        )}
      </div>

      {/* Guarda de alterações não salvas (EX-12) */}
      <ConfirmDialog
        open={pendingNav !== null}
        title="Descartar alterações não salvas?"
        description="Você tem alterações não salvas no editor de projeto. Se sair agora, o conteúdo não salvo será perdido."
        confirmLabel="Descartar alterações"
        cancelLabel="Continuar editando"
        tone="danger"
        onCancel={() => setPendingNav(null)}
        onConfirm={confirmDiscardChanges}
      />

      {/* Modal de reautenticação inline em 401 SESSION_EXPIRED (EX-02) */}
      <dialog
        ref={reauthDialogRef}
        aria-label="Sessão expirada — faça login novamente"
        onCancel={(event) => {
          event.preventDefault();
        }}
        className="app-dialog max-w-md"
      >
        <div className="p-6">
          <h2 className="text-lg font-semibold text-fg">Sessão expirada</h2>
          <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
            Sua sessão administrativa expirou. Autentique-se novamente abaixo — suas alterações em andamento foram preservadas na tela.
          </p>

          {reauthError !== null && (
            <div
              role="alert"
              className="mt-4 rounded-md border border-danger bg-danger-bg px-3.5 py-2.5 text-sm text-danger"
            >
              {reauthError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              void handleReauthSubmit(e);
            }}
            className="mt-4 space-y-4"
          >
            <div>
              <label htmlFor={reauthEmailId} className="block text-sm font-medium text-fg">
                E-mail
              </label>
              <input
                id={reauthEmailId}
                type="email"
                required
                disabled={reauthSubmitting}
                value={reauthEmail}
                onChange={(e) => setReauthEmail(e.target.value)}
                className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2 text-sm text-fg"
              />
            </div>

            <div>
              <label htmlFor={reauthPassId} className="block text-sm font-medium text-fg">
                Senha
              </label>
              <input
                id={reauthPassId}
                type="password"
                required
                disabled={reauthSubmitting}
                value={reauthPassword}
                onChange={(e) => setReauthPassword(e.target.value)}
                className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2 text-sm text-fg"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <a
                href="/admin/login"
                className="inline-flex min-h-11 items-center rounded-md border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-fg hover:bg-surface-subtle"
              >
                Ir para /admin/login
              </a>
              <button
                type="submit"
                disabled={reauthSubmitting}
                aria-busy={reauthSubmitting}
                className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:bg-accent-hover disabled:opacity-55"
              >
                {reauthSubmitting ? 'Autenticando...' : 'Reautenticar'}
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
