import { useEffect, useId, useRef, useState, type JSX, type SyntheticEvent } from 'react';

export interface ContactFormIslandProps {
  readonly turnstileSiteKey: string;
}

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      theme: 'light' | 'dark';
      language: string;
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    },
  ): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

interface WindowWithTurnstile extends Window {
  turnstile?: TurnstileApi;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
  };
}

type FieldErrors = Partial<Record<'name' | 'email' | 'message' | 'turnstileToken', string>>;

const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let cachedTurnstilePromise: Promise<TurnstileApi | null> | null = null;

function getCurrentTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') {
    return 'light';
  }
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function loadTurnstileScript(): Promise<TurnstileApi | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }

  const win = window as WindowWithTurnstile;
  if (win.turnstile !== undefined) {
    return Promise.resolve(win.turnstile);
  }

  if (cachedTurnstilePromise !== null) {
    return cachedTurnstilePromise;
  }

  cachedTurnstilePromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
    );

    const onLoad = (): void => {
      const api = (window as WindowWithTurnstile).turnstile ?? null;
      if (api === null) {
        cachedTurnstilePromise = null;
      }
      resolve(api);
    };
    const onError = (): void => {
      cachedTurnstilePromise = null;
      const failedScript = document.querySelector<HTMLScriptElement>(
        `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
      );
      failedScript?.remove();
      resolve(null);
    };

    if (existing !== null) {
      existing.addEventListener('load', onLoad, { once: true });
      existing.addEventListener('error', onError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });
    document.head.appendChild(script);
  });

  return cachedTurnstilePromise;
}

function mapFirstFieldErrors(
  raw: Readonly<Record<string, readonly string[]>> | undefined,
): FieldErrors {
  if (raw === undefined) {
    return {};
  }
  const result: FieldErrors = {};
  const keys = ['name', 'email', 'message', 'turnstileToken'] as const;
  for (const key of keys) {
    const first = raw[key]?.[0];
    if (first !== undefined && first.length > 0) {
      result[key] = first;
    }
  }
  return result;
}

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Pré-validação client-side em TypeScript puro (espelha `contactInputSchema` do servidor
 * sem empacotar Zod v4 JIT no navegador, preservando 0 violações de CSP).
 */
function validateContactFormClient(input: {
  readonly name: string;
  readonly email: string;
  readonly message: string;
  readonly turnstileToken: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  const trimmedName = input.name.trim();
  const trimmedEmail = input.email.trim();
  const trimmedMessage = input.message.trim();
  const trimmedToken = input.turnstileToken.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Informe seu nome (mínimo de 2 caracteres).';
  } else if (trimmedName.length > 120) {
    errors.name = 'Nome deve ter no máximo 120 caracteres.';
  } else if (/[\r\n]/.test(trimmedName)) {
    errors.name = 'Nome não pode conter quebras de linha.';
  }

  if (trimmedEmail.length === 0 || trimmedEmail.length > 254 || !BASIC_EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'Informe um endereço de e-mail válido.';
  }

  if (trimmedMessage.length < 10) {
    errors.message = 'Escreva uma mensagem com pelo menos 10 caracteres.';
  } else if (trimmedMessage.length > 4000) {
    errors.message = 'Mensagem deve ter no máximo 4.000 caracteres.';
  }

  if (trimmedToken.length === 0) {
    errors.turnstileToken = 'Confirme a verificação anti-spam antes de enviar.';
  }

  return errors;
}

export function ContactFormIsland({ turnstileSiteKey }: ContactFormIslandProps): JSX.Element {
  const nameId = useId();
  const emailId = useId();
  const messageId = useId();
  const websiteId = useId();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getCurrentTheme());
  const [turnstileStatus, setTurnstileStatus] = useState<'loading' | 'ready' | 'error'>(
    turnstileSiteKey.trim().length > 0 ? 'loading' : 'error',
  );
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    setTheme(getCurrentTheme());

    const handleThemeChange = (event: Event): void => {
      const custom = event as CustomEvent<{ theme?: string }>;
      const next = custom.detail?.theme === 'dark' ? 'dark' : getCurrentTheme();
      setTheme(next);
    };

    window.addEventListener('portfolio:theme-change', handleThemeChange);
    return () => {
      window.removeEventListener('portfolio:theme-change', handleThemeChange);
    };
  }, []);

  useEffect(() => {
    if (turnstileSiteKey.trim().length === 0) {
      setTurnstileStatus('error');
      return;
    }

    let cancelled = false;
    setTurnstileStatus('loading');
    setTurnstileToken('');

    void loadTurnstileScript().then((api) => {
      if (cancelled || turnstileContainerRef.current === null) {
        return;
      }
      if (api === null) {
        setTurnstileStatus('error');
        return;
      }

      if (widgetIdRef.current !== null) {
        try {
          api.remove(widgetIdRef.current);
        } catch {
          // Widget já removido
        }
        widgetIdRef.current = null;
      }

      widgetIdRef.current = api.render(turnstileContainerRef.current, {
        sitekey: turnstileSiteKey,
        theme,
        language: 'pt-br',
        callback: (token: string) => {
          setTurnstileToken(token);
          setFieldErrors((prev) => {
            if (prev.turnstileToken === undefined) {
              return prev;
            }
            const next = { ...prev };
            delete next.turnstileToken;
            return next;
          });
        },
        'expired-callback': () => {
          setTurnstileToken('');
        },
        'error-callback': () => {
          setTurnstileToken('');
          setTurnstileStatus('error');
        },
      });
      setTurnstileStatus('ready');
    });

    return () => {
      cancelled = true;
      const api = (window as WindowWithTurnstile).turnstile;
      if (api !== undefined && widgetIdRef.current !== null) {
        try {
          api.remove(widgetIdRef.current);
        } catch {
          // Ignora cleanup de widget já removido
        }
        widgetIdRef.current = null;
      }
    };
  }, [turnstileSiteKey, theme]);

  function resetTurnstileWidget(): void {
    setTurnstileToken('');
    const api = (window as WindowWithTurnstile).turnstile;
    if (api !== undefined && widgetIdRef.current !== null) {
      try {
        api.reset(widgetIdRef.current);
      } catch {
        // Ignora erro de reset se widget indisponível
      }
    }
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setFormError(null);
    setSuccessMessage(null);

    const payload = {
      name,
      email,
      message,
      turnstileToken,
      website,
    };

    const nextErrors = validateContactFormClient(payload);
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError('Verifique os campos destacados abaixo antes de enviar.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (response.status === 201) {
        setName('');
        setEmail('');
        setMessage('');
        setWebsite('');
        setFieldErrors({});
        setFormError(null);
        setSuccessMessage(
          'Mensagem recebida com sucesso. Obrigado pelo contato — responderei assim que possível.',
        );
        resetTurnstileWidget();
        return;
      }

      let body: ApiErrorPayload | null = null;
      try {
        body = (await response.json()) as ApiErrorPayload;
      } catch {
        body = null;
      }

      if (response.status === 422) {
        const mapped = mapFirstFieldErrors(body?.error?.fieldErrors);
        setFieldErrors(mapped);
        if (body?.error?.code === 'ANTI_SPAM_FAILED') {
          resetTurnstileWidget();
        }
        setFormError(
          body?.error?.message ?? 'Verifique os campos informados e tente novamente.',
        );
        return;
      }

      if (response.status === 429) {
        const retryAfterRaw = response.headers.get('Retry-After');
        const retryAfterSec = retryAfterRaw !== null ? Number.parseInt(retryAfterRaw, 10) : NaN;
        const retryHint =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? ` Aguarde cerca de ${Math.max(1, Math.ceil(retryAfterSec / 60))} minuto(s) antes de tentar novamente.`
            : '';
        setFormError(
          `${body?.error?.message ?? 'Limite de envios atingido.'}${retryHint}`,
        );
        resetTurnstileWidget();
        return;
      }

      setFormError(
        body?.error?.message ??
          'Não foi possível enviar sua mensagem no momento. Seu texto foi mantido para nova tentativa.',
      );
      resetTurnstileWidget();
    } catch {
      setFormError(
        'Erro de conexão ao enviar sua mensagem. Seu texto foi mantido — tente novamente em instantes.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        void handleSubmit(e);
      }}
      noValidate
      aria-label="Formulário de contato"
      className="rounded-lg border border-border bg-surface p-6"
    >
      {formError !== null && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-md border border-danger bg-danger-bg px-4 py-3 text-sm text-danger"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 256 256"
            fill="none"
            stroke="currentColor"
            strokeWidth="18"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          >
            <circle cx="128" cy="128" r="96" />
            <line x1="128" y1="80" x2="128" y2="136" />
            <circle cx="128" cy="172" r="6" />
          </svg>
          <p>{formError}</p>
        </div>
      )}

      {successMessage !== null && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-md border border-success bg-success-bg px-4 py-3 text-sm text-success"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 256 256"
            fill="none"
            stroke="currentColor"
            strokeWidth="18"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          >
            <circle cx="128" cy="128" r="96" />
            <polyline points="88 136 116 164 172 104" />
          </svg>
          <p>{successMessage}</p>
        </div>
      )}

      {/* Campo honeypot invisível para mitigação passiva de bots */}
      <div className="sr-honeypot" aria-hidden="true">
        <label htmlFor={websiteId}>Website</label>
        <input
          id={websiteId}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor={nameId} className="block text-sm font-medium text-fg">
            Nome
          </label>
          <input
            id={nameId}
            name="name"
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            value={name}
            disabled={submitting}
            aria-invalid={fieldErrors.name !== undefined}
            aria-describedby={fieldErrors.name !== undefined ? `${nameId}-error` : undefined}
            onChange={(e) => setName(e.target.value)}
            placeholder="Seu nome completo"
            className={`mt-1.5 block w-full rounded-md border bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-muted disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-65 ${
              fieldErrors.name !== undefined ? 'border-danger' : 'border-border-strong'
            }`}
          />
          {fieldErrors.name !== undefined && (
            <p id={`${nameId}-error`} className="mt-1.5 text-xs text-danger">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={emailId} className="block text-sm font-medium text-fg">
            E-mail
          </label>
          <input
            id={emailId}
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            disabled={submitting}
            aria-invalid={fieldErrors.email !== undefined}
            aria-describedby={fieldErrors.email !== undefined ? `${emailId}-error` : undefined}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@empresa.com"
            className={`mt-1.5 block w-full rounded-md border bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-muted disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-65 ${
              fieldErrors.email !== undefined ? 'border-danger' : 'border-border-strong'
            }`}
          />
          {fieldErrors.email !== undefined && (
            <p id={`${emailId}-error`} className="mt-1.5 text-xs text-danger">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={messageId} className="block text-sm font-medium text-fg">
            Mensagem
          </label>
          <textarea
            id={messageId}
            name="message"
            rows={5}
            required
            maxLength={4000}
            value={message}
            disabled={submitting}
            aria-invalid={fieldErrors.message !== undefined}
            aria-describedby={fieldErrors.message !== undefined ? `${messageId}-error` : undefined}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Conte brevemente sobre o projeto, vaga ou dúvida técnica..."
            className={`mt-1.5 block w-full rounded-md border bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-muted disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-65 ${
              fieldErrors.message !== undefined ? 'border-danger' : 'border-border-strong'
            }`}
          />
          {fieldErrors.message !== undefined && (
            <p id={`${messageId}-error`} className="mt-1.5 text-xs text-danger">
              {fieldErrors.message}
            </p>
          )}
        </div>

        <div>
          <div
            ref={turnstileContainerRef}
            data-turnstile-site-key={turnstileSiteKey}
            className="min-h-16 rounded-md border border-border bg-surface-subtle p-3"
          >
            {turnstileStatus === 'loading' && (
              <p className="text-xs text-fg-muted">
                Carregando verificação anti-spam Cloudflare Turnstile...
              </p>
            )}
            {turnstileStatus === 'error' && (
              <p className="text-xs text-fg-muted">
                Verificação anti-spam indisponível neste ambiente. Recarregue a página ou use o e-mail direto ao lado.
              </p>
            )}
          </div>
          {fieldErrors.turnstileToken !== undefined && (
            <p className="mt-1.5 text-xs text-danger">{fieldErrors.turnstileToken}</p>
          )}
        </div>

        <p className="text-xs leading-relaxed text-fg-muted">
          <strong>Privacidade (LGPD):</strong> seu nome, e-mail e mensagem são utilizados
          exclusivamente para responder a este contato e descartados automaticamente após 12 meses
          (ou antes, mediante solicitação por e-mail).
        </p>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
        >
          <span>{submitting ? 'Enviando mensagem...' : 'Enviar mensagem'}</span>
        </button>
      </div>
    </form>
  );
}
