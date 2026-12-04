import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'preact/hooks';
import { computeProgress, type Stage } from '@shared/progress';
import { db } from '../lib/firebase';
import { doneMap, type Mark } from '../lib/marks';
import { useStages } from '../lib/stages';
import { updateSession, type Session } from './session';

// Etapas já comemoradas neste aparelho: celebra o que mudou mesmo se a
// marcação chegou com o app fechado, e nunca celebra a mesma etapa duas vezes.
const SEEN_KEY = 'crabquest:seen';

function loadSeen(pid: string): Set<string> | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? 'null') as { pid: string; ids: string[] } | null;
    return raw?.pid === pid ? new Set(raw.ids) : null;
  } catch {
    return null;
  }
}

function saveSeen(pid: string, ids: Iterable<string>) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify({ pid, ids: [...ids] }));
  } catch {
    /* sem storage: só perde a comemoração */
  }
}

export interface Progress {
  stages: Stage[] | null;
  done: Map<string, Date>;
  loaded: boolean;
  /** Etapa recém-concluída para comemorar (null = nada novo). */
  celebrate: Stage | null;
  dismissCelebration: () => void;
}

export function useProgress(session: Session): Progress {
  const stages = useStages();
  const [done, setDone] = useState<Map<string, Date>>(new Map());
  const [loaded, setLoaded] = useState(false);
  const [queue, setQueue] = useState<string[]>([]);
  const seen = useRef<Set<string> | null>(loadSeen(session.pid));

  // Marcações deste participante, em tempo real.
  useEffect(() => {
    let retry: ReturnType<typeof setTimeout> | undefined;
    let unsub = () => {};
    const listen = () => {
      unsub = onSnapshot(
        query(collection(db, 'marks'), where('pid', '==', session.pid)),
        (snap) => {
          const map = doneMap(snap.docs.map((d) => d.data() as Mark));
          setDone(map);
          setLoaded(true);
          if (snap.metadata.fromCache && !navigator.onLine) return;

          // Primeira vez neste aparelho: o que já estava feito não é novidade.
          if (!seen.current) {
            seen.current = new Set(map.keys());
            saveSeen(session.pid, map.keys());
            return;
          }
          const fresh = [...map.keys()].filter((id) => !seen.current!.has(id));
          // Marcação desfeita sai do "visto" para comemorar de novo se voltar.
          seen.current = new Set([...seen.current].filter((id) => map.has(id)));
          fresh.forEach((id) => seen.current!.add(id));
          saveSeen(session.pid, seen.current);
          if (fresh.length) setQueue((q) => [...q, ...fresh]);
        },
        () => {
          retry = setTimeout(listen, 2000);
        },
      );
    };
    listen();
    return () => {
      clearTimeout(retry);
      unsub();
    };
  }, [session.pid]);

  // Mantém código e nome em dia com o servidor (e no cache do aparelho).
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'participants', session.pid),
        (snap) => {
          if (snap.exists()) updateSession({ pid: session.pid, code: snap.get('code'), firstName: snap.get('firstName') });
        },
        () => {},
      ),
    [session.pid],
  );

  const celebrateId = queue[0];
  const celebrate = (celebrateId && stages?.find((s) => s.id === celebrateId && s.active)) || null;

  // Etapa inativa ou inexistente na fila: pula.
  useEffect(() => {
    if (celebrateId && stages && !celebrate) setQueue((q) => q.slice(1));
  }, [celebrateId, stages, celebrate]);

  return { stages, done, loaded: loaded && !!stages, celebrate, dismissCelebration: () => setQueue((q) => q.slice(1)) };
}

export function summarize(p: Progress) {
  return computeProgress(p.stages ?? [], p.done.keys());
}
