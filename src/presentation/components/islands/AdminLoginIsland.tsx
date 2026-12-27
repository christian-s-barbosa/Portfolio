import { useId, useState, type JSX, type SyntheticEvent } from 'react';
import { adminApiClient, isAdminApiError } from '@/presentation/http/adminApiClient';

export function AdminLoginIsland(): JSX.Element {
  const emailId = useId();
  const passwordId = useId();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setErrorMessage(null);

    if (email.trim().length === 0 || password.length === 0) {
      setErrorMessage('Informe e-mail e senha para entrar.');
      return;
    }

    setSubmitting(true);
    try {
      await adminApiClient.login({ email: email.trim(), password });
      window.location.assign('/admin');
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        if (error.status === 429 && error.retryAfterSec !== undefined) {
          const minutes = Math.max(1, Math.ceil(error.retryAfterSec / 60));
          setErrorMessage(
            `${error.message} Aguarde aproximadamente ${minutes} minuto(s) antes de tentar novamente.`,
          );
        } else {
          setErrorMessage(error.message);
        }
      } else {
        setErrorMessage('Não foi possível autenticar no momento. Tente novamente.');
      }
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Autenticação administrativa"
      className="mx-auto w-full max-w-md rounded-lg border border-border bg-surface p-6 sm:p-8"
    >
      <p className="font-mono text-xs font-medium text-fg-muted">/admin/login</p>
      <h1 className="mt-2 text-2xl font-bold tracking-[-0.02em] text-fg">
        Acesso do Proprietário
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
        Sessão protegida (24h absoluta / 2h inativa) com bloqueio temporário após 5 tentativas inválidas.
      </p>

      {errorMessage !== null && (
        <div
          role="alert"
          className="mt-5 rounded-md border border-danger bg-danger-bg px-4 py-3 text-sm text-danger"
        >
          {errorMessage}
        </div>
      )}

      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        noValidate
        className="mt-6 space-y-4"
      >
        <div>
          <label htmlFor={emailId} className="block text-sm font-medium text-fg">
            E-mail
          </label>
          <input
            id={emailId}
            name="email"
            type="email"
            autoComplete="username"
            required
            disabled={submitting}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu-email@dominio.dev"
            className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-muted disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-65"
          />
        </div>

        <div>
          <label htmlFor={passwordId} className="block text-sm font-medium text-fg">
            Senha
          </label>
          <input
            id={passwordId}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            disabled={submitting}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-muted disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-65"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
        >
          {submitting ? 'Autenticando...' : 'Entrar no painel'}
        </button>
      </form>

      <div className="mt-5 border-t border-border pt-4 text-center">
        <a
          href="/admin/recuperar"
          className="inline-flex min-h-11 items-center text-sm font-medium text-accent-text transition-colors duration-150 hover:text-accent-text-hover"
        >
          Esqueci minha senha (recuperar acesso)
        </a>
      </div>
    </section>
  );
}
