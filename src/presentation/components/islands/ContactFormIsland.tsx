import type { JSX } from 'react';

export interface ContactFormIslandProps {
  readonly turnstileSiteKey: string;
}

/**
 * Stub mínimo da ilha pública de contato (F5.1) para validação de SSR + hashes CSP (`client:visible`).
 * A implementação completa entra na F5.4.
 */
export function ContactFormIsland({ turnstileSiteKey }: ContactFormIslandProps): JSX.Element {
  return (
    <section
      aria-label="Formulário de contato"
      data-turnstile-site-key={turnstileSiteKey}
      className="rounded-lg border border-border bg-surface p-6"
    >
      <p className="text-sm text-fg-secondary">
        Formulário de contato (ilha React hidratada sob demanda).
      </p>
    </section>
  );
}
