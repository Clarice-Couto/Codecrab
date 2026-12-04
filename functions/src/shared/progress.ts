export type StageColor = 'blue' | 'red' | 'yellow' | 'green';

export interface Stage {
  id: string;
  name: string;
  order: number;
  active: boolean;
  color: StageColor;
}

export const STAGE_COLORS: StageColor[] = ['blue', 'red', 'yellow', 'green'];

export function activeStages(stages: Stage[]): Stage[] {
  return stages.filter((s) => s.active).sort((a, b) => a.order - b.order);
}

/** "Apto" = concluiu todas as etapas ATIVAS (etapas inativas não contam). */
export function computeProgress(stages: Stage[], doneIds: Iterable<string>) {
  const active = activeStages(stages);
  const done = new Set(doneIds);
  const doneCount = active.filter((s) => done.has(s.id)).length;
  const total = active.length;
  return { active, done, doneCount, total, remaining: total - doneCount, apto: total > 0 && doneCount === total };
}
