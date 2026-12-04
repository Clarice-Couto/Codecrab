import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { useEffect, useState } from 'preact/hooks';
import { auth, functions } from '../lib/firebase';

export interface Session {
  pid: string;
  code: string;
  firstName: string;
}

export type SessionState =
  | { status: 'loading' }
  | { status: 'offline' } // sem rede e sem cadastro salvo no aparelho
  | { status: 'new' } // sessão anônima pronta, falta cadastrar
  | { status: 'ready'; session: Session };

// Guardamos a sessão no aparelho: recarregar sem rede ainda mostra o código.
const STORAGE_KEY = 'crabquest:session';

function loadCached(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function saveCached(s: Session) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* modo privado sem storage: segue só com o Firebase */
  }
}

let listeners: Array<(s: SessionState) => void> = [];
let current: SessionState = loadCached() ? { status: 'ready', session: loadCached()! } : { status: 'loading' };
let started = false;

function set(s: SessionState) {
  current = s;
  listeners.forEach((l) => l(s));
}

async function resolveUser(user: User) {
  const token = await user.getIdTokenResult();
  const pid = token.claims.pid as string | undefined;
  const cached = loadCached();
  if (pid && cached?.pid === pid) set({ status: 'ready', session: cached });
  else if (pid) set({ status: 'ready', session: { pid, code: cached?.code ?? '', firstName: cached?.firstName ?? '' } });
  else set({ status: 'new' });
}

function start() {
  if (started) return;
  started = true;
  onAuthStateChanged(auth, (user) => {
    if (user) {
      resolveUser(user).catch(() => {
        if (current.status === 'loading') set(loadCached() ? { status: 'ready', session: loadCached()! } : { status: 'offline' });
      });
      return;
    }
    signInAnonymously(auth).catch(() => {
      if (current.status === 'loading') set({ status: 'offline' });
    });
  });
}

export function retrySession() {
  set({ status: 'loading' });
  if (auth.currentUser) resolveUser(auth.currentUser).catch(() => set({ status: 'offline' }));
  else signInAnonymously(auth).catch(() => set({ status: 'offline' }));
}

export function useSession(): SessionState {
  const [state, setState] = useState(current);
  useEffect(() => {
    start();
    listeners.push(setState);
    setState(current);
    return () => {
      listeners = listeners.filter((l) => l !== setState);
    };
  }, []);
  return state;
}

/** Atualiza código/nome vindos do Firestore (fonte da verdade). */
export function updateSession(s: Session) {
  saveCached(s);
  if (current.status !== 'ready' || current.session.code !== s.code || current.session.firstName !== s.firstName) {
    set({ status: 'ready', session: s });
  }
}

async function establish(name: 'register' | 'recover', data: Record<string, unknown>) {
  const fn = httpsCallable<Record<string, unknown>, Session>(functions, name);
  const { data: session } = await fn(data);
  await auth.currentUser?.getIdToken(true); // pega o claim pid novo
  saveCached(session);
  set({ status: 'ready', session });
  return session;
}

export const registerParticipant = (data: {
  name: string;
  email: string;
  phone: string;
  consent: boolean;
  optIn: boolean;
}) => establish('register', data);

export const recoverParticipant = (data: { email: string; code: string }) => establish('recover', data);

/** Traduz erros das functions para algo que dá pra mostrar na tela. */
export function describeError(e: unknown): { message: string; code: string; fields?: Record<string, string> } {
  if (e instanceof FirebaseError) {
    const code = e.code.replace('functions/', '');
    const details = (e as FirebaseError & { details?: { errors?: Record<string, string> } }).details;
    if (code === 'unavailable' || code === 'deadline-exceeded' || (code === 'internal' && !navigator.onLine)) {
      return { code, message: 'Sem conexão agora. Confere a internet e tenta de novo, teus dados continuam aqui.' };
    }
    return { code, message: e.message, fields: details?.errors };
  }
  return { code: 'unknown', message: 'Algo deu errado. Tenta de novo.' };
}
