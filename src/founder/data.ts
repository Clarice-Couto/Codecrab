import { collection, doc, onSnapshot, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, addDoc, getDocs, limit } from 'firebase/firestore';
import { useEffect, useState } from 'preact/hooks';
import { normalizeEmail } from '@shared/validation';
import { db } from '../lib/firebase';
import { markId, type Mark } from '../lib/marks';
import type { Founder } from './useFounder';

export interface CodeEntry {
  code: string;
  pid: string;
  firstName: string;
  done: Record<string, Timestamp>;
}

/**
 * Índice código → primeiro nome + etapas feitas. Fica no cache do aparelho
 * (IndexedDB), então a prévia antes de confirmar funciona sem rede.
 */
export function useCodes() {
  const [codes, setCodes] = useState<Map<string, CodeEntry> | null>(null);
  const [fromCache, setFromCache] = useState(true);
  useEffect(() => {
    let retry: ReturnType<typeof setTimeout> | undefined;
    let unsub = () => {};
    const listen = () => {
      unsub = onSnapshot(
        collection(db, 'codes'),
        { includeMetadataChanges: true },
        (snap) => {
          const m = new Map<string, CodeEntry>();
          snap.forEach((d) => m.set(d.id, { code: d.id, ...(d.data() as Omit<CodeEntry, 'code'>) }));
          setCodes(m);
          setFromCache(snap.metadata.fromCache);
        },
        () => {
          retry = setTimeout(listen, 3000);
        },
      );
    };
    listen();
    return () => {
      clearTimeout(retry);
      unsub();
    };
  }, []);
  return { codes, fromCache };
}

export interface MyMark extends Mark {
  id: string;
  pending: boolean; // ainda na fila do aparelho (sem confirmação do servidor)
}

/** Marcações feitas por este founder, com estado da fila offline. */
export function useMyMarks(email: string) {
  const [marks, setMarks] = useState<MyMark[]>([]);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'marks'), where('by', '==', email)),
        { includeMetadataChanges: true },
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as Mark), pending: d.metadata.hasPendingWrites }));
          list.sort((a, b) => (b.clientAt?.toMillis() ?? 0) - (a.clientAt?.toMillis() ?? 0));
          setMarks(list);
        },
        () => {},
      ),
    [email],
  );
  return marks;
}

/**
 * Marca a etapa. Não espera o servidor: com rede cai em ~1 s; sem rede fica
 * na fila do Firestore e sincroniza sozinho. O retorno resolve no servidor.
 */
export function markStage(founder: Founder, entry: CodeEntry, stageId: string) {
  return setDoc(doc(db, 'marks', markId(entry.code, stageId)), {
    pid: entry.pid,
    code: entry.code,
    stageId,
    by: founder.email,
    byName: founder.name,
    at: serverTimestamp(),
    clientAt: Timestamp.now(),
    undone: false,
    undoneBy: null,
    undoneAt: null,
  });
}

export function undoMark(founder: Founder, id: string) {
  return updateDoc(doc(db, 'marks', id), { undone: true, undoneBy: founder.email, undoneAt: serverTimestamp() });
}

/** Resgate presencial: acha o cadastro pelo e-mail (precisa de rede). */
export async function findByEmail(founder: Founder, email: string) {
  const snap = await getDocs(query(collection(db, 'participants'), where('email', '==', normalizeEmail(email)), limit(1)));
  const d = snap.docs[0];
  if (!d) return null;
  addDoc(collection(db, 'audit'), { type: 'rescue', actor: founder.email, pid: d.id, at: serverTimestamp() }).catch(() => {});
  return { pid: d.id, code: d.get('code') as string, firstName: d.get('firstName') as string, name: d.get('name') as string };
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
