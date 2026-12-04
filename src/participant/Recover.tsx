import { useState } from 'preact/hooks';
import { CODE_LENGTH, normalizeCode } from '@shared/code';
import { navigate, onLinkClick } from '../router';
import { Byline } from '../ui/Brand';
import { describeError, recoverParticipant } from './session';

export function Recover() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(ev: Event) {
    ev.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await recoverParticipant({ email, code });
      navigate('/', true);
    } catch (err) {
      setError(describeError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main class="screen">
      <a class="pill" href="/" onClick={onLinkClick}>
        ← voltar
      </a>
      <h1 class="hero__title">
        <b>Bem-vindo</b> de volta!
      </h1>
      <p>Entra com o e-mail do cadastro e o teu código de 4 caracteres.</p>

      <form class="stack" onSubmit={submit} noValidate>
        <label class="field">
          <span class="field__label">e-mail</span>
          <input
            class="field__input"
            type="email"
            inputMode="email"
            autocomplete="email"
            autocapitalize="off"
            spellcheck={false}
            value={email}
            onInput={(e) => setEmail(e.currentTarget.value)}
          />
        </label>
        <label class="field">
          <span class="field__label">código</span>
          <input
            class="field__input field__input--code"
            value={code}
            onInput={(e) => setCode(normalizeCode(e.currentTarget.value).slice(0, CODE_LENGTH))}
            autocapitalize="characters"
            autocomplete="off"
            autocorrect="off"
            spellcheck={false}
            maxLength={CODE_LENGTH}
            placeholder="K7PX"
          />
        </label>

        {error && (
          <div class="notice notice--error" role="alert">
            {error}
          </div>
        )}

        <button class="btn btn--primary btn--block" type="submit" disabled={busy || code.length !== CODE_LENGTH || !email}>
          {busy ? 'Conferindo…' : 'Entrar na trilha →'}
        </button>
      </form>

      <div class="bubble bubble--yellow">
        <b>Não lembra o código?</b> Procura um founder da CodeCrab no evento. Ele acha teu cadastro pelo e-mail.
      </div>

      <Byline />
    </main>
  );
}
