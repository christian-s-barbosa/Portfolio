import type { JSX } from 'react';

/**
 * Stub mínimo da ilha administrativa de login (F5.1) para validação de SSR + hashes CSP (`client:load`).
 * A implementação completa entra na F5.5.
 */
export function AdminLoginIsland(): JSX.Element {
  return (
    <section
      aria-label="Autenticação administrativa"
      className="mx-auto max-w-md rounded-lg border border-border bg-surface p-6"
    >
      <h1 className="text-2xl font-bold text-fg">Acesso administrativo</h1>
      <p className="mt-2 text-sm text-fg-secondary">
        Autenticação do painel /admin (implementação completa na F5.5).
      </p>
    </section>
  );
}
