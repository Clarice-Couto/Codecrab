import { useEffect, useState } from 'preact/hooks';
import { ApiError, apiJson } from '../lib/api';

export interface Founder {
  uid: string;
  email: string;
  name: string;
  token: string;
}

export type FounderState =
  | { status: 'loading' }
  | { status: 'signed-out'; error?: string }
  | { status: 'ready'; founder: Founder };

const KEY = 'crabquest:founder';

function loadCached(): Founder | null {
  try {
    const raw = localStorage.getItem(KEY);
    const f = raw ? (JSON.parse(raw) as Partial<Founder>) : null;
    if (f?.token && f.name && f.email) return f as Founder;
    return null;
  } catch {
    return null;
  }
}

export function useFounder() {
  const [state, setState] = useState<FounderState>(() => {
    const cached = loadCached();
    return cached ? { status: 'ready', founder: cached } : { status: 'signed-out' };
  });

  useEffect(() => {
    const onUnauthorized = () => {
      localStorage.removeItem(KEY);
      setState({ status: 'signed-out', error: 'Sessão expirada. Entre novamente.' });
    };
    window.addEventListener('crabquest:founder-unauthorized', onUnauthorized);
    return () => window.removeEventListener('crabquest:founder-unauthorized', onUnauthorized);
  }, []);

  async function login(name: string, email: string, password: string) {
    try {
      const res = await apiJson<{ token: string; founder: { uid: string; name: string; email: string } }>('/api/founder', {
        method: 'POST',
        body: JSON.stringify({ action: 'login', name, email, password }),
      });
      const founder: Founder = { ...res.founder, token: res.token };
      localStorage.setItem(KEY, JSON.stringify(founder));
      setState({ status: 'ready', founder });
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Não deu pra entrar. Tenta de novo.';
      setState({ status: 'signed-out', error: msg });
    }
  }

  function logout() {
    localStorage.removeItem(KEY);
    localStorage.removeItem('crabquest:founder:stage');
    localStorage.removeItem('crabquest:founder:codes');
    location.reload();
  }

  return { state, login, logout };
}
