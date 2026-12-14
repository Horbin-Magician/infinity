import type { DungeonDef } from '@/data';
import type { CitySystem } from './city/CitySystem';
import type { EventBus } from './EventBus';
import type { GridNav } from './nav/GridNav';
import type { RuleEngineState } from './systems/RuleSystem';
import type {
  EnemyEntity, EnemyProjectileEntity, FlareEntity, GrenadeEntity,
  InteractableEntity, LoreNoteEntry, PlayerState, QuestRuntimeState,
} from './types';

// A live view of the active area. Systems mutate its entities, while GameWorld
// owns transitions between areas, pausing, and settlement.
export interface RunContext {
  city: CitySystem | null;
  dungeon: DungeonDef;
  rules: RuleEngineState;
  interactables: InteractableEntity[];
  player: PlayerState;
  enemies: EnemyEntity[];
  enemyProjectiles: EnemyProjectileEntity[];
  grenades: GrenadeEntity[];
  flares: FlareEntity[];
  nav: GridNav;
  quest: QuestRuntimeState;
  events: EventBus;
  rng: () => number;
  alertEnemiesAt: (x: number, z: number, radius: number) => void;
  openNote: (note: LoreNoteEntry) => void;
  firstRun: boolean;
  enemyHpMultiplier: number;
  nextEntityId: (prefix?: string) => string;
}
