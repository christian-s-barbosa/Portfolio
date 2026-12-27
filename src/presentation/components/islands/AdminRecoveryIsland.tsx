import { useId, useState, type JSX, type SyntheticEvent } from 'react';
import { adminApiClient, isAdminApiError } from '@/presentation/http/adminApiClient';

export interface AdminRecoveryIslandProps {
  readonly initialToken?: string;
}

export function AdminRecoveryIsland({ initialToken = '' }: AdminRecoveryIslandProps): JSX.Element {
  const emailId = useId();
  const newPasswordId = useId();
  const confirmPasswordId = useId();

  const hasToken = initialToken.trim().length > 0;
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);

  async function handleRequestRecovery(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);

    if (email.trim().length === 0) {
      setErrorMessage('Informe seu endereço de e-mail.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await adminApiClient.requestRecovery({ email: email.trim() });
      setStatusMessage(res.message);
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível solicitar a recuperação agora. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmRecovery(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);

    if (newPassword.length < 12) {
      setErrorMessage('A nova senha deve ter pelo menos 12 caracteres.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('A confirmação de senha não coincide com a nova senha.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await adminApiClient.confirmRecovery({
        rawToken: initialToken.trim(),
        newPassword,
      });
      setStatusMessage(res.message);
      setNewPassword('');
      setConfirmPassword('');
      setResetDone(true);
    } catch (error: unknown) {
      if (isAdminApiError(error)) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível redefinir a senha. Solicite um novo link.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Recuperação de acesso administrativo"
      className="mx-auto w-full max-w-md rounded-lg border border-border bg-surface p-6 sm:p-8"
    >
      <p className="font-mono text-xs font-medium text-fg-muted">/admin/recuperar</p>
      <h1 className="mt-2 text-2xl font-bold tracking-[-0.02em] text-fg">
        {hasToken ? 'Definir Nova Senha' : 'Recuperar Acesso'}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
        {hasToken
          ? 'Escolha uma nova senha com pelo menos 12 caracteres. Todas as sessões anteriores serão encerradas.'
          : 'Informe o e-mail do proprietário. Se estiver cadastrado, enviaremos um link de uso único válido por 30 minutos.'}
      </p>

      {errorMessage !== null && (
        <div
          role="alert"
          className="mt-5 rounded-md border border-danger bg-danger-bg px-4 py-3 text-sm text-danger"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage !== null && (
        <div
          role="status"
          className="mt-5 rounded-md border border-success bg-success-bg px-4 py-3 text-sm text-success"
        >
          {statusMessage}
        </div>
      )}

      {hasToken ? (
        !resetDone && (
          <form
            onSubmit={(e) => {
              void handleConfirmRecovery(e);
            }}
            noValidate
            className="mt-6 space-y-4"
          >
            <div>
              <label htmlFor={newPasswordId} className="block text-sm font-medium text-fg">
                Nova senha (mínimo 12 caracteres)
              </label>
              <input
                id={newPasswordId}
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={12}
                required
                disabled={submitting}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-fg disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-65"
              />
            </div>

            <div>
              <label htmlFor={confirmPasswordId} className="block text-sm font-medium text-fg">
                Confirmar nova senha
              </label>
              <input
                id={confirmPasswordId}
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={12}
                required
                disabled={submitting}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-fg disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-65"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting ? 'Redefinindo senha...' : 'Redefinir senha'}
            </button>
          </form>
        )
      ) : (
        <form
          onSubmit={(e) => {
            void handleRequestRecovery(e);
          }}
          noValidate
          className="mt-6 space-y-4"
        >
          <div>
            <label htmlFor={emailId} className="block text-sm font-medium text-fg">
              E-mail cadastrado
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={submitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu-email@dominio.dev"
              className="mt-1.5 block w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-muted disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-65"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
          >
            {submitting ? 'Enviando solicitação...' : 'Enviar link de recuperação'}
          </button>
        </form>
      )}

      <div className="mt-5 border-t border-border pt-4 text-center">
        <a
          href="/admin/login"
          className="inline-flex min-h-11 items-center text-sm font-medium text-accent-text transition-colors duration-150 hover:text-accent-text-hover"
        >
          Voltar para o login
        </a>
      </div>
    </section>
  );
}
