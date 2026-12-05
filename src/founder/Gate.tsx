import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { PixelCrab } from '../ui/PixelCrab';
import { useFounder, type Founder } from './useFounder';

/** Login com senha dos founders (funciona em qualquer navegador, sem popup Google). */
export function Gate({ title, children }: { title: string; children: (founder: Founder, logout: () => void) => ComponentChildren }) {
  const { state, login, logout } = useFounder();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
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
        await login(name, email, password);
      } finally {
        setBusy(false);
      }
    }

    return (
      <main class="screen center">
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
              required
            />
          </label>
          <label class="field">
            <span class="field__label">e-mail (opcional)</span>
            <input
              class="field__input"
              type="email"
              placeholder="claricecouto2007@gmail.com"
              value={email}
              onInput={(e) => setEmail(e.currentTarget.value)}
            />
          </label>
          <label class="field">
            <span class="field__label">senha dos founders</span>
            <input
              class="field__input"
              type="password"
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
      </main>
    );
  }

  return <>{children(state.founder, logout)}</>;
}
