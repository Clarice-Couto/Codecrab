import { useEffect, useRef, useState } from 'preact/hooks';
import type { Stage, StageColor } from '@shared/progress';
import { Byline, LockupSlot } from '../ui/Brand';
import { CodeHeader } from '../ui/CodeHeader';
import { PixelCrab } from '../ui/PixelCrab';
import { PuzzlePiece } from '../ui/PuzzlePiece';
import { logoutParticipant, type Session } from './session';
import { summarize, useProgress } from './useProgress';

const CORE: Record<StageColor, string> = {
  blue: 'var(--blue)',
  red: 'var(--red)',
  yellow: 'var(--yellow)',
  green: 'var(--green)',
};
const PASTEL: Record<StageColor, string> = {
  blue: 'var(--blue-pastel)',
  red: 'var(--red-pastel)',
  yellow: 'var(--yellow-pastel)',
  green: 'var(--green-pastel)',
};

const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Recife' });

function reducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function Celebration({ stage, remaining, onClose }: { stage: Stage; remaining: number; onClose: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    if (!reducedMotion()) navigator.vibrate?.([60, 40, 120]);
    const t = setTimeout(onClose, 4500);
    return () => clearTimeout(t);
  }, [stage.id]);

  return (
    <div class="celebrate" role="alertdialog" aria-modal="true" aria-labelledby="celebrate-title" onClick={onClose}>
      <div class={`celebrate__card celebrate__card--${stage.color}`}>
        <PixelCrab size={88} mood="party" />
        <p class="pixel celebrate__level">LEVEL UP!</p>
        <h2 id="celebrate-title">
          Etapa <b>concluída!</b>
        </h2>
        <p class="pill pill--dark">✓ {stage.name}</p>
        <p class="celebrate__left">{remaining === 0 ? 'Era a última. Trilha completa!' : `Faltam ${remaining}. Bora!`}</p>
        <button ref={btn} class="btn btn--primary" onClick={onClose}>
          Continuar
        </button>
      </div>
    </div>
  );
}

function Victory({ firstName }: { firstName: string }) {
  return (
    <section class="victory" aria-labelledby="victory-title">
      <PixelCrab size={96} mood="party" label="Caranguejo comemorando" />
      <p class="pixel victory__level">LEVEL UP!</p>
      <h1 id="victory-title">
        Trilha <b>completa,</b> {firstName}!
      </h1>
      <p class="victory__text">
        Você está <b>apto a concorrer</b> ao ingresso gratuito para o próximo evento do GDG. O sorteio acontece depois do
        evento, e a CodeCrab fala com quem for sorteado pelo e-mail ou WhatsApp do cadastro.
      </p>
      <p class="pill pill--green">✓ apto ao sorteio</p>
    </section>
  );
}

export function Trail({ session }: { session: Session }) {
  const progress = useProgress(session);
  const [confirmExit, setConfirmExit] = useState(false);
  const { active, doneCount, total, remaining, apto } = summarize(progress);
  const nextId = active.find((s) => !progress.done.has(s.id))?.id;

  return (
    <>
      <CodeHeader code={session.code} done={progress.loaded ? doneCount : undefined} total={progress.loaded ? total : undefined} />
      <main class="screen">
        {!progress.loaded ? (
          <div class="center" aria-busy="true">
            <PixelCrab size={64} mood="walk" />
            <p class="mono">carregando a trilha…</p>
          </div>
        ) : apto ? (
          <Victory firstName={session.firstName} />
        ) : (
          <header class="stack">
            <LockupSlot />
            <h1>
              Oi, <b>{session.firstName}!</b>
            </h1>
            <p>
              Em cada ambiente, ache um founder da CodeCrab e <b>mostre o código lá de cima</b>.{' '}
              {doneCount === 0 ? 'Bora começar?' : `Faltam ${remaining}.`}
            </p>
            <div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={doneCount} aria-label="Progresso na trilha">
              {active.map((s) => (
                <span key={s.id} class="progress__seg" style={{ background: progress.done.has(s.id) ? CORE[s.color] : undefined }} />
              ))}
            </div>
          </header>
        )}

        {progress.loaded && total === 0 && (
          <div class="bubble bubble--yellow">A trilha ainda não abriu. Volta daqui a pouco!</div>
        )}

        {progress.loaded && total > 0 && (
          <ol class="trail" aria-label="Etapas da trilha">
            {active.map((s, i) => {
              const at = progress.done.get(s.id);
              const isDone = !!at;
              return (
                <li key={s.id} class={`trail__item ${isDone ? 'is-done' : ''} ${s.id === nextId ? 'is-next' : ''}`}>
                  <PuzzlePiece
                    fill={isDone ? CORE[s.color] : PASTEL[s.color]}
                    notch={i > 0}
                    knob={i < active.length - 1}
                    class={isDone ? `piece--done piece--${s.color}` : ''}
                  >
                    <span class="piece__num mono">{String(i + 1).padStart(2, '0')}</span>
                    <span class="piece__name">{s.name}</span>
                    {isDone ? (
                      <span class="piece__status mono">
                        ✓ <span class="sr-only">concluída às </span>
                        {timeFmt.format(at)}
                      </span>
                    ) : (
                      <span class="piece__status piece__status--todo mono">
                        <span aria-hidden="true">○</span> pendente
                      </span>
                    )}
                  </PuzzlePiece>
                  {s.id === nextId && (
                    <div class="trail__crab" aria-hidden="true">
                      <PixelCrab size={44} mood="walk" />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        <div class="center" style={{ minHeight: 'auto', paddingTop: '8px' }}>
          {confirmExit ? (
            <div class="row">
              <button class="btn btn--danger btn--small" onClick={logoutParticipant}>
                Confirmar saída
              </button>
              <button class="btn btn--ghost btn--small" onClick={() => setConfirmExit(false)}>
                cancelar
              </button>
            </div>
          ) : (
            <button class="btn btn--ghost btn--small muted" onClick={() => setConfirmExit(true)}>
              Sair / trocar cadastro
            </button>
          )}
        </div>

        <Byline />
      </main>

      {progress.celebrate && (
        <Celebration stage={progress.celebrate} remaining={remaining} onClose={progress.dismissCelebration} />
      )}
    </>
  );
}
