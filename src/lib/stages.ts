import { useEffect, useState } from 'preact/hooks';
import { activeStages, type Stage } from '@shared/progress';
import { apiJson } from './api';

const CACHE_KEY = 'crabquest:stages';

function loadCached(): Stage[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Stage[]) : null;
  } catch {
    return null;
  }
}

/** Etapas em tempo real (com cache offline e refresh periódico). */
export function useStages(enabled = true): Stage[] | null {
  const [stages, setStages] = useState<Stage[] | null>(() => loadCached());

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      try {
        const res = await apiJson<{ stages: Stage[] }>('/api/stages');
        if (!alive) return;
        setStages(res.stages);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(res.stages));
        } catch {
          /* ignore */
        }
        timer = setTimeout(load, 20_000);
      } catch {
        if (alive) timer = setTimeout(load, 3000);
      }
    };

    load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [enabled]);

  return stages;
}

export function useActiveStages(enabled = true) {
  const stages = useStages(enabled);
  return stages ? activeStages(stages) : null;
}
