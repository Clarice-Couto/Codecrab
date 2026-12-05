import { useEffect, useRef, useState } from 'preact/hooks';
import { computeProgress, type Stage } from '@shared/progress';
import { apiJson } from '../lib/api';
import type { Session } from './session';

const SEEN_KEY = 'crabquest:seen';
const PROGRESS_CACHE_KEY = 'crabquest:progress';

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
    /* ignore */
  }
}

function loadCachedProgress(pid: string): { stages: Stage[]; done: Record<string, string> } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_CACHE_KEY) ?? 'null') as {
      pid: string;
      stages: Stage[];
      done: Record<string, string>;
    } | null;
    return raw?.pid === pid ? raw : null;
  } catch {
    return null;
  }
}

function toDoneMap(raw: Record<string, string>): Map<string, Date> {
  const m = new Map<string, Date>();
  for (const [id, iso] of Object.entries(raw)) {
    m.set(id, new Date(iso));
  }
  return m;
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
  const cached = loadCachedProgress(session.pid);
  const [stages, setStages] = useState<Stage[] | null>(cached?.stages ?? null);
  const [done, setDone] = useState<Map<string, Date>>(() => (cached ? toDoneMap(cached.done) : new Map()));
  const [loaded, setLoaded] = useState(!!cached);
  const [queue, setQueue] = useState<string[]>([]);
  const seen = useRef<Set<string> | null>(loadSeen(session.pid));

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const sync = async () => {
      try {
        const res = await apiJson<{ stages: Stage[]; done: Record<string, string> }>(
          `/api/participant?pid=${encodeURIComponent(session.pid)}&code=${encodeURIComponent(session.code)}`,
          { headers: { 'x-participant-token': session.token } },
        );
        if (!alive) return;
        const map = toDoneMap(res.done);
        setStages(res.stages);
        setDone(map);
        setLoaded(true);

        try {
          localStorage.setItem(PROGRESS_CACHE_KEY, JSON.stringify({ pid: session.pid, stages: res.stages, done: res.done }));
        } catch {
          /* ignore */
        }

        if (!seen.current) {
          seen.current = new Set(map.keys());
          saveSeen(session.pid, map.keys());
        } else {
          const fresh = [...map.keys()].filter((id) => !seen.current!.has(id));
          seen.current = new Set([...seen.current].filter((id) => map.has(id)));
          fresh.forEach((id) => seen.current!.add(id));
          saveSeen(session.pid, seen.current);
          if (fresh.length) setQueue((q) => [...q, ...fresh]);
        }
      } catch {
        /* mantém cache offline e tenta novamente no próximo ciclo */
      } finally {
        if (alive) timer = setTimeout(sync, 5000);
      }
    };

    const onWake = () => {
      if (document.visibilityState === 'visible') {
        clearTimeout(timer);
        sync();
      }
    };

    sync();
    window.addEventListener('focus', onWake);
    document.addEventListener('visibilitychange', onWake);
    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener('focus', onWake);
      document.removeEventListener('visibilitychange', onWake);
    };
  }, [session.pid, session.code, session.token]);

  const celebrateId = queue[0];
  const celebrate = (celebrateId && stages?.find((s) => s.id === celebrateId && s.active)) || null;

  useEffect(() => {
    if (celebrateId && stages && !celebrate) setQueue((q) => q.slice(1));
  }, [celebrateId, stages, celebrate]);

  return { stages, done, loaded: loaded && !!stages, celebrate, dismissCelebration: () => setQueue((q) => q.slice(1)) };
}

export function summarize(p: Progress) {
  return computeProgress(p.stages ?? [], p.done.keys());
}
