import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { onLinkClick } from '../router';
import { PixelCrab } from '../ui/PixelCrab';
import { useFounder, type Founder } from './useFounder';

/** Login simples para founders e admin (nome + senha). */
export function Gate({ title, children }: { title: string; children: (founder: Founder, logout: () => void) => ComponentChildren }) {
  const { state, login, logout } = useFounder();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  if (state.status === 'loading') {
    return (
      <main class="screen center" aria-busy="true">
        <p class="mono">carregando…</p>
      </main>
    );
  }

  if (state.status === 'signed-out') {
    async function submit(e: Event) {
      e.preventDefault();
      setBusy(true);
      try {
        await login(name, '', password);
      } finally {
        setBusy(false);
      }
    }

    const otherHref = title === 'Admin' ? '/f' : '/admin';
    const otherLabel = title === 'Admin' ? 'Ir para painel de marcação (/f)' : 'Ir para painel admin (/admin)';

    return (
      <main class="screen">
        <div>
          <a class="pill" href="/" onClick={onLinkClick}>
            ← voltar para a trilha
          </a>
        </div>
        <div class="center" style={{ minHeight: '65dvh' }}>
          <PixelCrab size={72} />
          <span class="pill">{'// só founders'}</span>
          <h1>
            Crab Quest <b>{title}</b>
          </h1>
          <form class="stack" style={{ width: '100%', maxWidth: '340px', textAlign: 'left' }} onSubmit={submit}>
            <label class="field">
              <span class="field__label">seu nome</span>
              <input
                class="field__input"
                placeholder="Clarice"
                value={name}
                onInput={(e) => setName(e.currentTarget.value)}
                autofocus
                required
              />
            </label>
            <label class="field">
              <span class="field__label">senha</span>
              <input
                class="field__input"
                type="password"
                placeholder="••••••"
                value={password}
                onInput={(e) => setPassword(e.currentTarget.value)}
                required
              />
            </label>
            {state.error && (
              <div class="notice notice--error" role="alert">
                {state.error}
              </div>
            )}
            <button class="btn btn--primary btn--block" type="submit" disabled={busy || name.trim().length < 2 || !password}>
              {busy ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
          <a class="btn btn--ghost" href={otherHref} onClick={onLinkClick}>
            {otherLabel}
          </a>
        </div>
      </main>
    );
  }

  return <>{children(state.founder, logout)}</>;
}
