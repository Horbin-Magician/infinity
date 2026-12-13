import { VALIDATED_DUNGEONS, type DungeonDef, type SaveDataV1 } from '@/data';

type Cycle = SaveDataV1['cycle'];

// A tier can contain several worlds, but the sequence must start at 1 and have no gaps.
export const MAX_DIFFICULTY = Math.max(...VALIDATED_DUNGEONS.map(d => d.difficulty));
if (new Set(VALIDATED_DUNGEONS.map(d => d.difficulty)).size !== MAX_DIFFICULTY) {
  throw new Error('World difficulties must be consecutive starting at 1');
}

export function drawWorld(
  difficulty: number,
  rng: () => number,
  worlds: readonly DungeonDef[] = VALIDATED_DUNGEONS,
): DungeonDef {
  const pool = worlds.filter(d => d.difficulty === difficulty);
  if (!pool.length) throw new Error(`No worlds for difficulty ${difficulty}`);
  // A guaranteed draw should not change seeded encounters.
  return pool.length === 1 ? pool[0]! : pool[Math.floor(rng() * pool.length)]!;
}

// Leave the destination unset until the next pre-departure briefing.
export function nextCycleState(cycle: Cycle, step: 'advance' | 'redraw' | 'reset'): Cycle {
  const difficulty = cycle.difficulty + Number(step === 'advance');
  if (step === 'reset' || difficulty > MAX_DIFFICULTY) {
    return { number: cycle.number + 1, difficulty: 1, dungeonId: null };
  }
  return { ...cycle, difficulty, dungeonId: null };
}
