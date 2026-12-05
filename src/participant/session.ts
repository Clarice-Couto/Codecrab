import { useEffect, useState } from 'preact/hooks';
import { ApiError, apiJson } from '../lib/api';

export interface Session {
  pid: string;
  code: string;
  firstName: string;
  token: string;
}

export type SessionState =
  | { status: 'loading' }
  | { status: 'offline' }
  | { status: 'new' }
  | { status: 'ready'; session: Session };

// Guardamos a sessão no aparelho: recarregar sem rede ainda mostra o código.
const STORAGE_KEY = 'crabquest:session';

function loadCached(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<Session>) : null;
    if (parsed?.pid && parsed.code && parsed.token) return parsed as Session;
    return null;
  } catch {
    return null;
  }
}

function saveCached(s: Session) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* modo privado sem storage */
  }
}

let listeners: Array<(s: SessionState) => void> = [];
let current: SessionState = loadCached() ? { status: 'ready', session: loadCached()! } : { status: 'new' };

function set(s: SessionState) {
  current = s;
  listeners.forEach((l) => l(s));
}

export function retrySession() {
  const cached = loadCached();
  set(cached ? { status: 'ready', session: cached } : { status: 'new' });
}

export function logoutParticipant() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('crabquest:progress');
    localStorage.removeItem('crabquest:seen');
  } catch {
    /* ignore */
  }
  set({ status: 'new' });
}

export function useSession(): SessionState {
  const [state, setState] = useState(current);
  useEffect(() => {
    listeners.push(setState);
    setState(current);
    return () => {
      listeners = listeners.filter((l) => l !== setState);
    };
  }, []);
  return state;
}

export async function registerParticipant(data: {
  name: string;
  email: string;
  phone: string;
  consent: boolean;
  optIn: boolean;
}) {
  const session = await apiJson<Session>('/api/participant', {
    method: 'POST',
    body: JSON.stringify({ action: 'register', ...data }),
  });
  saveCached(session);
  set({ status: 'ready', session });
  return session;
}

export async function recoverParticipant(data: { email: string; code: string }) {
  const session = await apiJson<Session>('/api/participant', {
    method: 'POST',
    body: JSON.stringify({ action: 'recover', ...data }),
  });
  saveCached(session);
  set({ status: 'ready', session });
  return session;
}

/** Traduz erros da API para algo que dá pra mostrar na tela. */
export function describeError(e: unknown): { message: string; code: string; fields?: Record<string, string> } {
  if (e instanceof ApiError) {
    if (e.code === 'unavailable' || !navigator.onLine) {
      return { code: e.code, message: 'Sem conexão agora. Confere a internet e tenta de novo, teus dados continuam aqui.' };
    }
    return { code: e.code, message: e.message, fields: e.fields };
  }
  return { code: 'unknown', message: 'Algo deu errado. Tenta de novo.' };
}
