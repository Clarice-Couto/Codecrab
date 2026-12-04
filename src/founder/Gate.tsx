import type { ComponentChildren } from 'preact';
import { PixelCrab } from '../ui/PixelCrab';
import { useFounder, type Founder } from './useFounder';

/** Login Google + allowlist, compartilhado pelo painel (/f) e pelo admin. */
export function Gate({ title, children }: { title: string; children: (founder: Founder, logout: () => void) => ComponentChildren }) {
  const { state, login, logout } = useFounder();

  if (state.status === 'loading') {
    return (
      <main class="screen center" aria-busy="true">
        <p class="mono">carregando…</p>
      </main>
    );
  }

  if (state.status === 'signed-out' || state.status === 'denied') {
    return (
      <main class="screen center">
        <PixelCrab size={72} />
        <span class="pill">{'// só founders'}</span>
        <h1>
          Crab Quest <b>{title}</b>
        </h1>
        {state.status === 'denied' && (
          <div class="notice notice--error" role="alert">
            {state.email} não está na lista de founders.
          </div>
        )}
        {state.status === 'signed-out' && state.error && (
          <div class="notice notice--error" role="alert">
            {state.error}
          </div>
        )}
        {state.status === 'denied' ? (
          <button class="btn btn--primary btn--block" onClick={logout}>
            Sair e trocar de conta
          </button>
        ) : (
          <button class="btn btn--primary btn--block" onClick={login}>
            Entrar com Google
          </button>
        )}
      </main>
    );
  }

  return <>{children(state.founder, logout)}</>;
}
