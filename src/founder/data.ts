import { useEffect, useState } from 'preact/hooks';
import { ApiError, apiJson } from '../lib/api';
import { markId, type Mark } from '../lib/marks';
import type { Founder } from './useFounder';

export interface CodeEntry {
  code: string;
  pid: string;
  firstName: string;
  done: Record<string, string>;
}

export interface MyMark extends Mark {
  id: string;
  pending: boolean;
}

interface QueuedMark {
  id: string;
  pid: string;
  code: string;
  stageId: string;
  by: string;
  byName: string;
  clientAt: string;
}

const CODES_CACHE_KEY = 'crabquest:founder:codes';
const QUEUE_KEY = 'crabquest:founder:queue';

function loadCachedCodes(): Map<string, CodeEntry> | null {
  try {
    const raw = JSON.parse(localStorage.getItem(CODES_CACHE_KEY) ?? 'null') as CodeEntry[] | null;
    if (!raw) return null;
    return new Map(raw.map((c) => [c.code, c]));
  } catch {
    return null;
  }
}

function loadQueue(): QueuedMark[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]') as QueuedMark[];
  } catch {
    return [];
  }
}

function saveQueue(q: QueuedMark[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  } catch {
    /* ignore */
  }
}

let syncListeners: Array<() => void> = [];
function notifySync() {
  syncListeners.forEach((fn) => fn());
}

/** Sincroniza códigos + últimas marcações + fila offline do founder. */
export function useFounderData(founder: Founder) {
  const [codes, setCodes] = useState<Map<string, CodeEntry> | null>(() => loadCachedCodes());
  const [fromCache, setFromCache] = useState(true);
  const [serverMarks, setServerMarks] = useState<MyMark[]>([]);
  const [queued, setQueued] = useState<QueuedMark[]>(() => loadQueue());

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const flushAndSync = async () => {
      const q = loadQueue();
      if (q.length && navigator.onLine) {
        const remaining: QueuedMark[] = [];
        for (const item of q) {
          try {
            await apiJson('/api/founder', {
              method: 'POST',
              token: founder.token,
              body: JSON.stringify({
                action: 'mark',
                pid: item.pid,
                code: item.code,
                stageId: item.stageId,
                clientAt: item.clientAt,
              }),
            });
          } catch (e) {
            if (e instanceof ApiError && e.status === 403) {
              window.dispatchEvent(new Event('crabquest:founder-unauthorized'));
              return;
            }
            // Erro definitivo de validação descarta da fila; erro de rede mantém na fila.
            if (!(e instanceof ApiError) || e.code === 'unavailable' || e.status >= 500) {
              remaining.push(item);
            }
          }
        }
        saveQueue(remaining);
        if (alive) setQueued(remaining);
      }

      try {
        const res = await apiJson<{ codes: CodeEntry[]; myMarks: Omit<MyMark, 'pending'>[] }>('/api/founder?action=sync', {
          token: founder.token,
        });
        if (!alive) return;
        const m = new Map(res.codes.map((c) => [c.code, c]));
        setCodes(m);
        setFromCache(false);
        setServerMarks(res.myMarks.map((k) => ({ ...k, pending: false })));
        try {
          localStorage.setItem(CODES_CACHE_KEY, JSON.stringify(res.codes));
        } catch {
          /* ignore */
        }
      } catch (e) {
        if (e instanceof ApiError && e.status === 403) {
          window.dispatchEvent(new Event('crabquest:founder-unauthorized'));
          return;
        }
        if (alive) setFromCache(true);
      } finally {
        if (alive) timer = setTimeout(flushAndSync, 5000);
      }
    };

    const triggerNow = () => {
      if (alive) setQueued(loadQueue());
      clearTimeout(timer);
      flushAndSync();
    };

    syncListeners.push(triggerNow);
    flushAndSync();
    window.addEventListener('online', triggerNow);
    return () => {
      alive = false;
      clearTimeout(timer);
      syncListeners = syncListeners.filter((fn) => fn !== triggerNow);
      window.removeEventListener('online', triggerNow);
    };
  }, [founder.token]);

  const queuedIds = new Set(queued.map((q) => q.id));
  const pendingMarks: MyMark[] = queued.map((q) => ({
    id: q.id,
    pid: q.pid,
    code: q.code,
    stageId: q.stageId,
    by: q.by,
    byName: q.byName,
    at: null,
    clientAt: q.clientAt,
    undone: false,
    pending: true,
  }));
  const myMarks = [...pendingMarks, ...serverMarks.filter((m) => !queuedIds.has(m.id))].sort(
    (a, b) => new Date(b.clientAt).getTime() - new Date(a.clientAt).getTime(),
  );

  return { codes, fromCache, myMarks };
}

/** Marca a etapa; se estiver sem rede, guarda na fila local e envia depois. */
export async function markStage(founder: Founder, entry: CodeEntry, stageId: string) {
  const clientAt = new Date().toISOString();
  const id = markId(entry.code, stageId);

  if (!navigator.onLine) {
    const q = loadQueue().filter((x) => x.id !== id);
    q.unshift({ id, pid: entry.pid, code: entry.code, stageId, by: founder.email, byName: founder.name, clientAt });
    saveQueue(q);
    notifySync();
    return { queued: true };
  }

  try {
    await apiJson('/api/founder', {
      method: 'POST',
      token: founder.token,
      body: JSON.stringify({ action: 'mark', pid: entry.pid, code: entry.code, stageId, clientAt }),
    });
    notifySync();
    return { queued: false };
  } catch (e) {
    if (e instanceof ApiError && (e.code === 'unavailable' || e.status >= 500)) {
      const q = loadQueue().filter((x) => x.id !== id);
      q.unshift({ id, pid: entry.pid, code: entry.code, stageId, by: founder.email, byName: founder.name, clientAt });
      saveQueue(q);
      notifySync();
      return { queued: true };
    }
    throw e;
  }
}

export async function undoMark(founder: Founder, id: string) {
  const q = loadQueue();
  if (q.some((item) => item.id === id)) {
    saveQueue(q.filter((item) => item.id !== id));
    notifySync();
    return;
  }
  await apiJson('/api/founder', {
    method: 'POST',
    token: founder.token,
    body: JSON.stringify({ action: 'undo', id }),
  });
  notifySync();
}

export interface FoundParticipant {
  pid: string;
  code: string;
  firstName: string;
  name: string;
  email: string;
}

/** Resgate presencial: acha o cadastro pelo e-mail ou nome (precisa de rede). */
export async function findByEmail(founder: Founder, queryText: string): Promise<FoundParticipant[]> {
  const res = await apiJson<{ matches?: FoundParticipant[]; found?: FoundParticipant | null }>(
    `/api/founder?action=find&email=${encodeURIComponent(queryText.trim())}`,
    { token: founder.token },
  );
  if (res.matches) return res.matches;
  return res.found ? [res.found] : [];
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    addEventListener('online', on);
    addEventListener('offline', off);
    return () => {
      removeEventListener('online', on);
      removeEventListener('offline', off);
    };
  }, []);
  return online;
}
