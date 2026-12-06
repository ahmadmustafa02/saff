/** A shared garden grows one step for every day both friends pray all five on time. */
export const STAGES = [
  { key: 'seed', name: 'Seed', short: 'Seed', day: 0 },
  { key: 'sprout', name: 'Sprout', short: 'Sprout', day: 3 },
  { key: 'sapling', name: 'Sapling', short: 'Sapling', day: 7 },
  { key: 'tree', name: 'Tree', short: 'Tree', day: 30 },
  { key: 'blossoming', name: 'Blossoming', short: 'Bloom', day: 40 },
  { key: 'garden', name: 'Garden', short: 'Garden', day: 100 },
  { key: 'orchard', name: 'Orchard', short: 'Orchard', day: 365 },
] as const;

export type StageKey = (typeof STAGES)[number]['key'];

export function stageFor(days: number) {
  let index = 0;
  for (let i = 0; i < STAGES.length; i++) if (days >= STAGES[i].day) index = i;
  const stage = STAGES[index];
  const next = STAGES[index + 1] ?? null;
  const progress = next ? (days - stage.day) / (next.day - stage.day) : 1;
  return { index, stage, next, progress: Math.max(0, Math.min(1, progress)), daysToNext: next ? next.day - days : 0 };
}
