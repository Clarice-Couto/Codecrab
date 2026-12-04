import type { Timestamp } from 'firebase/firestore';

/** Documento marks/{code}_{stageId}. */
export interface Mark {
  pid: string;
  code: string;
  stageId: string;
  by: string; // e-mail do founder
  byName: string;
  at: Timestamp | null; // hora do servidor (null enquanto está na fila offline)
  clientAt: Timestamp; // hora em que o founder confirmou no aparelho
  undone: boolean;
  undoneBy?: string | null;
  undoneAt?: Timestamp | null;
}

export const markId = (code: string, stageId: string) => `${code}_${stageId}`;

/** Etapas concluídas (ignora marcações desfeitas) → hora da conclusão. */
export function doneMap(marks: Mark[]): Map<string, Date> {
  const m = new Map<string, Date>();
  for (const k of marks) {
    if (k.undone) continue;
    m.set(k.stageId, (k.at ?? k.clientAt)?.toDate?.() ?? new Date());
  }
  return m;
}
