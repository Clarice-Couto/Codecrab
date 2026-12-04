import { useState } from 'preact/hooks';
import { isValidEmail, isValidName, maskPhoneBR, normalizePhoneBR } from '@shared/validation';
import { useActiveStages } from '../lib/stages';
import { onLinkClick } from '../router';
import { Byline, LockupSlot } from '../ui/Brand';
import { PixelCrab } from '../ui/PixelCrab';
import { describeError, registerParticipant } from './session';

type Fields = 'name' | 'email' | 'phone' | 'consent';

function validate(v: { name: string; email: string; phone: string; consent: boolean }) {
  const e: Partial<Record<Fields, string>> = {};
  if (!isValidName(v.name)) e.name = 'Coloca teu nome.';
  if (!isValidEmail(v.email)) e.email = 'Esse e-mail não parece válido.';
  if (!normalizePhoneBR(v.phone)) e.phone = 'Coloca o WhatsApp com DDD.';
  if (!v.consent) e.consent = 'Pra participar, precisa aceitar.';
  return e;
}

export function Register({ canRead }: { canRead: boolean }) {
  const stages = useActiveStages(canRead);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [optIn, setOptIn] = useState(false); // LGPD: começa desmarcado
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [formError, setFormError] = useState<{ message: string; duplicate?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(ev: Event) {
    ev.preventDefault();
    const e = validate({ name, email, phone, consent });
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) {
      document.getElementById(`f-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      await registerParticipant({ name, email, phone, consent, optIn });
    } catch (err) {
      const d = describeError(err);
      if (d.fields) setErrors(d.fields as Partial<Record<Fields, string>>);
      setFormError({ message: d.message, duplicate: d.code === 'already-exists' });
    } finally {
      setBusy(false);
    }
  }

  const err = (f: Fields) =>
    errors[f] ? (
      <span class="field__error" id={`e-${f}`}>
        {errors[f]}
      </span>
    ) : null;

  return (
    <main class="screen">
      <LockupSlot />

      <header class="hero">
        <div class="hero__crab">
          <PixelCrab size={72} mood="walk" />
        </div>
        <span class="pill pill--yellow">{stages?.length ? `{ 1 trilha · ${stages.length} ambientes }` : '{ crab quest }'}</span>
        <h1 class="hero__title">
          O DevFest virou <b>jogo.</b> Bora?
        </h1>
        <p class="hero__lead">
          Ache os founders da CodeCrab pelos ambientes do evento, complete a trilha e concorra a um{' '}
          <b>ingresso gratuito para o próximo evento do GDG</b>.
        </p>
      </header>

      <form class="stack" onSubmit={submit} noValidate>
        <label class="field">
          <span class="field__label">nome</span>
          <input
            id="f-name"
            class="field__input"
            value={name}
            onInput={(e) => setName(e.currentTarget.value)}
            autocomplete="name"
            autocapitalize="words"
            maxLength={80}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'e-name' : undefined}
          />
          {err('name')}
        </label>

        <label class="field">
          <span class="field__label">e-mail</span>
          <input
            id="f-email"
            class="field__input"
            type="email"
            inputMode="email"
            autocomplete="email"
            autocapitalize="off"
            spellcheck={false}
            value={email}
            onInput={(e) => setEmail(e.currentTarget.value)}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'e-email' : undefined}
          />
          {err('email')}
        </label>

        <label class="field">
          <span class="field__label">whatsapp (com DDD)</span>
          <input
            id="f-phone"
            class="field__input"
            type="tel"
            inputMode="tel"
            autocomplete="tel-national"
            placeholder="(81) 99999-9999"
            value={phone}
            onInput={(e) => setPhone(maskPhoneBR(e.currentTarget.value))}
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? 'e-phone' : undefined}
          />
          {err('phone')}
        </label>

        <label class="check">
          <input
            id="f-consent"
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.currentTarget.checked)}
            aria-invalid={!!errors.consent}
            aria-describedby={errors.consent ? 'e-consent' : undefined}
          />
          <span>
            Li e aceito a{' '}
            <a href="/privacidade" onClick={onLinkClick}>
              política de privacidade
            </a>
            . <small class="muted">(obrigatório)</small>
            <br />
            {err('consent')}
          </span>
        </label>

        <label class="check">
          <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.currentTarget.checked)} />
          <span>Quero receber novidades da CodeCrab. (opcional)</span>
        </label>

        {formError && (
          <div class="notice notice--error" role="alert">
            {formError.message}
            {formError.duplicate && (
              <p class="notice__more">
                Já tem teu código?{' '}
                <a href="/entrar" onClick={onLinkClick}>
                  Entra com e-mail + código →
                </a>
                <br />
                Não lembra? Procura um founder da CodeCrab, que ele te ajuda.
              </p>
            )}
          </div>
        )}

        <button class="btn btn--primary btn--block" type="submit" disabled={busy}>
          {busy ? 'Gerando teu código…' : 'Bora! →'}
        </button>

        <a class="btn btn--ghost" href="/entrar" onClick={onLinkClick}>
          Já me cadastrei
        </a>
      </form>

      <Byline />
    </main>
  );
}
