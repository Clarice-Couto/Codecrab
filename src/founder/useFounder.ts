import { browserPopupRedirectResolver, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { clearIndexedDbPersistence, doc, getDoc, terminate } from 'firebase/firestore';
import { useEffect, useState } from 'preact/hooks';
import { auth, db } from '../lib/firebase';

export interface Founder {
  uid: string;
  email: string;
  name: string;
}

export type FounderState =
  | { status: 'loading' }
  | { status: 'signed-out'; error?: string }
  | { status: 'denied'; email: string }
  | { status: 'ready'; founder: Founder };

// Último founder confirmado neste aparelho: o painel abre mesmo sem rede.
const KEY = 'crabquest:founder';

async function resolve(user: User): Promise<FounderState> {
  if (user.isAnonymous || !user.email) return { status: 'signed-out' };
  const email = user.email.toLowerCase();
  try {
    const snap = await getDoc(doc(db, 'founders', email));
    if (!snap.exists() || snap.get('active') !== true) return { status: 'denied', email };
    const founder = { uid: user.uid, email, name: (snap.get('name') as string) || user.displayName || email };
    localStorage.setItem(KEY, JSON.stringify(founder));
    return { status: 'ready', founder };
  } catch {
    // Offline: confia no último founder confirmado neste aparelho.
    // (As regras do Firestore validam de novo quando a escrita sincroniza.)
    const cached = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Founder | null;
    if (cached?.uid === user.uid) return { status: 'ready', founder: cached };
    return { status: 'signed-out', error: 'Sem conexão para confirmar teu acesso. Tenta de novo com internet.' };
  }
}

export function useFounder() {
  const [state, setState] = useState<FounderState>({ status: 'loading' });

  useEffect(
    () =>
      onAuthStateChanged(auth, (user) => {
        if (!user) return setState({ status: 'signed-out' });
        resolve(user).then(setState);
      }),
    [],
  );

  async function login() {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      if (code.includes('popup-closed') || code.includes('cancelled')) return;
      setState({ status: 'signed-out', error: 'Não deu pra entrar com o Google. Tenta de novo.' });
    }
  }

  /** Sai e apaga o cache local (nomes e códigos) deste aparelho. */
  async function logout() {
    localStorage.removeItem(KEY);
    localStorage.removeItem('crabquest:founder:stage');
    await signOut(auth);
    await terminate(db);
    await clearIndexedDbPersistence(db).catch(() => {});
    location.reload();
  }

  return { state, login, logout };
}
