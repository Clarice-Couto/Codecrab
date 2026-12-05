/** Marcação retornada pela API (/api/founder). */
export interface Mark {
  pid: string;
  code: string;
  stageId: string;
  by: string;
  byName: string;
  at: string | null;
  clientAt: string;
  undone: boolean;
  undoneBy?: string | null;
  undoneAt?: string | null;
}

export const markId = (code: string, stageId: string) => `${code}_${stageId}`;
