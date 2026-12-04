import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'preact/hooks';
import { activeStages, type Stage } from '@shared/progress';
import { db } from './firebase';

/** Etapas em tempo real (config/stages). null = ainda carregando. */
export function useStages(enabled = true): Stage[] | null {
  const [stages, setStages] = useState<Stage[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let unsub = () => {};
    let retry: ReturnType<typeof setTimeout> | undefined;
    const listen = () => {
      unsub = onSnapshot(
        doc(db, 'config', 'stages'),
        (snap) => setStages((snap.get('stages') as Stage[] | undefined) ?? []),
        // Ex.: sessão ainda sendo criada (permissão) ou rede caiu: tenta de novo.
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
  }, [enabled]);
  return stages;
}

export function useActiveStages(enabled = true) {
  const stages = useStages(enabled);
  return stages ? activeStages(stages) : null;
}
