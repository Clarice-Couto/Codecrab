import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CODE_LENGTH, isValidCode, normalizeCode } from '@shared/code';
import { computeProgress, type Stage } from '@shared/progress';
import { useActiveStages } from '../lib/stages';
import { PixelCrab } from '../ui/PixelCrab';
import { findByEmail, markStage, undoMark, useCodes, useMyMarks, useOnline, type CodeEntry } from './data';
import { useFounder, type Founder } from './useFounder';

const STAGE_KEY = 'crabquest:founder:stage';
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Recife' });

function buzz(pattern: number[]) {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(pattern);
}

export default function FounderApp() {
  const { state, login, logout } = useFounder();

  useEffect(() => {
    document.body.classList.add('theme-dark');
    return () => document.body.classList.remove('theme-dark');
  }, []);

  if (state.status === 'loading') {
    return (
      <main class="screen center" aria-busy="true">
        <p class="mono">carregando painel…</p>
      </main>
    );
  }

  if (state.status === 'signed-out' || state.status === 'denied') {
    return (
      <main class="screen center">
        <PixelCrab size={72} />
        <span class="pill">{'// painel dos founders'}</span>
        <h1>
          Crab Quest <b>Founders</b>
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
          <button class="btn btn--light btn--block" onClick={logout}>
            Sair e trocar de conta
          </button>
        ) : (
          <button class="btn btn--light btn--block" onClick={login}>
            Entrar com Google
          </button>
        )}
      </main>
    );
  }

  return <Panel founder={state.founder} onLogout={logout} />;
}

function Panel({ founder, onLogout }: { founder: Founder; onLogout: () => void }) {
  const stages = useActiveStages();
  const [stageId, setStageId] = useState<string | null>(() => localStorage.getItem(STAGE_KEY));
  const [view, setView] = useState<'mark' | 'pick' | 'rescue'>('mark');
  const stage = stages?.find((s) => s.id === stageId) ?? null;

  function pick(id: string) {
    localStorage.setItem(STAGE_KEY, id);
    setStageId(id);
    setView('mark');
  }

  if (!stages) {
    return (
      <main class="screen center" aria-busy="true">
        <p class="mono">carregando etapas…</p>
      </main>
    );
  }

  if (!stage || view === 'pick') {
    return (
      <main class="screen">
        <TopBar founder={founder} onLogout={onLogout} />
        <h1>
          Onde você <b>está?</b>
        </h1>
        <div class="stage-grid">
          {stages.map((s, i) => (
            <button key={s.id} class={`btn stage-btn stage-btn--${s.color} ${s.id === stageId ? 'is-current' : ''}`} onClick={() => pick(s.id)}>
              <span class="mono">{String(i + 1).padStart(2, '0')}</span> {s.name}
            </button>
          ))}
        </div>
        {stages.length === 0 && <div class="notice notice--info">Nenhuma etapa ativa. Configure no /admin.</div>}
      </main>
    );
  }

  if (view === 'rescue') return <Rescue founder={founder} onBack={() => setView('mark')} />;

  return <MarkScreen founder={founder} stage={stage} stages={stages} onPick={() => setView('pick')} onRescue={() => setView('rescue')} onLogout={onLogout} />;
}

function TopBar({ founder, onLogout }: { founder: Founder; onLogout: () => void }) {
  const online = useOnline();
  return (
    <div class="topbar">
      <span class={`status-dot ${online ? 'is-on' : 'is-off'}`}>{online ? 'online' : 'offline'}</span>
      <span class="mono topbar__who">{founder.name}</span>
      <button class="btn btn--ghost btn--small" onClick={onLogout}>
        sair
      </button>
    </div>
  );
}

type Feedback = { kind: 'ok' | 'queued' | 'already' | 'error'; title: string; detail?: string } | null;

function MarkScreen({
  founder,
  stage,
  stages,
  onPick,
  onRescue,
  onLogout,
}: {
  founder: Founder;
  stage: Stage;
  stages: Stage[];
  onPick: () => void;
  onRescue: () => void;
  onLogout: () => void;
}) {
  const { codes, fromCache } = useCodes();
  const myMarks = useMyMarks(founder.email);
  const online = useOnline();
  const [code, setCode] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [confirmUndo, setConfirmUndo] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const entry: CodeEntry | null | undefined = isValidCode(code) ? (codes?.get(code) ?? null) : undefined;
  const pending = myMarks.filter((m) => m.pending).length;
  const recent = myMarks.slice(0, 8);

  // Etapas feitas: servidor (codes.done) + o que eu marquei e ainda está na fila.
  const doneIds = useMemo(() => {
    if (!entry) return new Set<string>();
    const s = new Set(Object.keys(entry.done ?? {}));
    for (const m of myMarks) if (m.code === entry.code) m.undone ? s.delete(m.stageId) : s.add(m.stageId);
    return s;
  }, [entry, myMarks]);
  const already = !!entry && doneIds.has(stage.id);
  const prog = computeProgress(stages, doneIds);

  function reset() {
    setCode('');
    setTimeout(() => input.current?.focus(), 50);
  }

  function confirm() {
    if (!entry || already) return;
    const write = markStage(founder, entry, stage.id);
    const after = prog.doneCount + 1;
    buzz([40, 30, 80]);
    setFeedback({
      kind: navigator.onLine ? 'ok' : 'queued',
      title: `${entry.firstName} · ${stage.name}`,
      detail: navigator.onLine
        ? `${after}/${prog.total} etapas${after === prog.total ? ' · trilha completa!' : ''}`
        : 'Sem rede: ficou na fila e envia sozinho quando voltar.',
    });
    write.catch(() => {
      buzz([200]);
      setFeedback({ kind: 'error', title: `Não salvou: ${entry.firstName} · ${stage.name}`, detail: 'O servidor recusou. Confere o código e tenta de novo.' });
    });
    reset();
  }

  useEffect(() => {
    if (!feedback || feedback.kind === 'error') return;
    const t = setTimeout(() => setFeedback(null), 2200);
    return () => clearTimeout(t);
  }, [feedback]);

  const stageName = (id: string) => stages.find((s) => s.id === id)?.name ?? id;

  return (
    <main class="screen founder">
      <TopBar founder={founder} onLogout={onLogout} />

      <button class={`here here--${stage.color}`} onClick={onPick} aria-label={`Ambiente atual: ${stage.name}. Toque para trocar.`}>
        <span class="mono here__label">{'// você está em'}</span>
        <span class="here__name">{stage.name}</span>
        <span class="mono here__swap">trocar ⇄</span>
      </button>

      {(pending > 0 || (!online && fromCache)) && (
        <div class="notice notice--info" role="status">
          {pending > 0 ? `${pending} marcação(ões) na fila, envia quando a rede voltar.` : 'Offline: usando a lista salva no aparelho.'}
        </div>
      )}

      <label class="field">
        <span class="field__label">código do participante</span>
        <input
          ref={input}
          class="field__input code-input"
          value={code}
          onInput={(e) => {
            setFeedback((f) => (f?.kind === 'error' ? f : null));
            setCode(normalizeCode(e.currentTarget.value).slice(0, CODE_LENGTH));
          }}
          onKeyDown={(e) => e.key === 'Enter' && confirm()}
          autocapitalize="characters"
          autocomplete="off"
          autocorrect="off"
          spellcheck={false}
          enterKeyHint="done"
          maxLength={CODE_LENGTH}
          placeholder="____"
          autofocus
          aria-describedby="code-help"
        />
      </label>

      <div id="code-help" aria-live="polite">
        {code.length === CODE_LENGTH && !isValidCode(code) && (
          <div class="notice notice--error">Código inválido. Não existe 0, O, 1, I nem L.</div>
        )}
        {codes === null && isValidCode(code) && <div class="notice notice--info">Carregando lista de códigos…</div>}
        {entry === null && codes !== null && (
          <div class="notice notice--error">
            Código {code} não encontrado.
            {!online && ' Você está offline: cadastros muito recentes podem não ter chegado.'}
          </div>
        )}
        {entry && (
          <div class="preview">
            <p class="preview__name">{entry.firstName}</p>
            <p class="mono preview__count">
              {prog.doneCount}/{prog.total} etapas
            </p>
            <ul class="chips" aria-label="Etapas">
              {prog.active.map((s, i) => (
                <li key={s.id} class={`chip ${doneIds.has(s.id) ? 'is-done' : ''} ${s.id === stage.id ? 'is-here' : ''}`}>
                  {doneIds.has(s.id) ? '✓' : '○'} {String(i + 1).padStart(2, '0')}
                  <span class="sr-only">
                    {s.name} {doneIds.has(s.id) ? 'concluída' : 'pendente'}
                  </span>
                </li>
              ))}
            </ul>
            {already ? (
              <>
                <div class="notice notice--ok">✓ {stage.name} já está concluída para {entry.firstName}.</div>
                <button class="btn btn--light btn--block" onClick={reset}>
                  Próximo código
                </button>
              </>
            ) : (
              <button class="btn btn--go btn--block btn--huge" onClick={confirm}>
                ✓ Confirmar {stage.name}
              </button>
            )}
          </div>
        )}
      </div>

      {feedback && (
        <div class={`flash flash--${feedback.kind}`} role={feedback.kind === 'error' ? 'alert' : 'status'} onClick={() => setFeedback(null)}>
          <p class="flash__title">
            {feedback.kind === 'error' ? '✕ ' : feedback.kind === 'queued' ? '⏳ ' : '✓ '}
            {feedback.title}
          </p>
          {feedback.detail && <p>{feedback.detail}</p>}
        </div>
      )}

      {recent.length > 0 && (
        <section class="recent" aria-labelledby="recent-title">
          <h2 id="recent-title" class="mono">
            {'// suas últimas marcações'}
          </h2>
          <ul>
            {recent.map((m) => (
              <li key={m.id} class={m.undone ? 'is-undone' : ''}>
                <span class="mono recent__code">{m.code}</span>
                <span class="recent__what">
                  {codes?.get(m.code)?.firstName ?? ''} · {stageName(m.stageId)}
                  <small class="mono">
                    {' '}
                    {m.clientAt ? timeFmt.format(m.clientAt.toDate()) : ''}
                    {m.pending ? ' · na fila' : ''}
                    {m.undone ? ' · desfeita' : ''}
                  </small>
                </span>
                {!m.undone &&
                  (confirmUndo === m.id ? (
                    <button
                      class="btn btn--danger btn--small"
                      onClick={() => {
                        undoMark(founder, m.id).catch(() => setFeedback({ kind: 'error', title: 'Não deu pra desfazer', detail: 'Tenta de novo.' }));
                        setConfirmUndo(null);
                      }}
                    >
                      confirmar
                    </button>
                  ) : (
                    <button class="btn btn--ghost btn--small" onClick={() => setConfirmUndo(m.id)}>
                      desfazer
                    </button>
                  ))}
              </li>
            ))}
          </ul>
        </section>
      )}

      <button class="btn btn--ghost" onClick={onRescue}>
        Participante esqueceu o código? Buscar por e-mail
      </button>
    </main>
  );
}

function Rescue({ founder, onBack }: { founder: Founder; onBack: () => void }) {
  const [email, setEmail] = useState('');
  const [result, setResult] = useState<Awaited<ReturnType<typeof findByEmail>> | 'none' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function search(e: Event) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setResult((await findByEmail(founder, email)) ?? 'none');
    } catch {
      setError('Precisa de internet para buscar por e-mail.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main class="screen founder">
      <button class="pill" onClick={onBack}>
        ← voltar
      </button>
      <h1>
        Buscar <b>por e-mail</b>
      </h1>
      <p>Confere o nome com a pessoa antes de dizer o código.</p>
      <form class="stack" onSubmit={search}>
        <input
          class="field__input"
          type="email"
          inputMode="email"
          autocapitalize="off"
          spellcheck={false}
          aria-label="E-mail do participante"
          value={email}
          onInput={(e) => setEmail(e.currentTarget.value)}
        />
        <button class="btn btn--light btn--block" disabled={busy || !email}>
          {busy ? 'Buscando…' : 'Buscar'}
        </button>
      </form>
      {error && <div class="notice notice--error">{error}</div>}
      {result === 'none' && <div class="notice notice--error">Nenhum cadastro com esse e-mail.</div>}
      {result && result !== 'none' && (
        <div class="preview">
          <p class="preview__name">{result.name}</p>
          <p class="mono">código</p>
          <p class="mono rescue__code">{result.code}</p>
          <p>A pessoa entra em "Já me cadastrei" com o e-mail + esse código.</p>
        </div>
      )}
    </main>
  );
}
