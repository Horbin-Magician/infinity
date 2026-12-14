import type {
  InteractableKind,
  RouteId,
  SideQuestCurrency,
  SideQuestRank,
  TraumaId,
} from '@/data/schemas';

export type GamePhase = 'title' | 'hub' | 'dungeon' | 'result';

export interface WeaponRuntimeState {
  weaponId: string;
  ammoInMag: number;
  reserveAmmo: number;
}

export interface ConsumableSlotRuntime {
  id: string;
  count: number;
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facingAngle: number;
  radius: number;

  hp: number;
  maxHp: number;
  shield: number;
  shieldTimer: number;
  stamina: number;
  maxStamina: number;
  spirit: number;
  maxSpirit: number;
  sanity: number;
  maxSanity: number;
  viralToxin: number; // 0..100

  isSneaking: boolean;
  isMoving: boolean;

  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
  pendingDash: { x: number; z: number; remaining: number } | null;
  invulnTimer: number;
  dashKind: 'roll' | 'blood_mist' | 'spirit_step';

  activeWeaponSlot: 0 | 1;
  weapons: [WeaponRuntimeState, WeaponRuntimeState | null];
  fireCooldown: number;
  pendingAttack: number;
  reloadTimer: number;
  reloadDuration: number;
  perfectReloadUsed: boolean;

  consumables: [
    ConsumableSlotRuntime | null,
    ConsumableSlotRuntime | null,
    ConsumableSlotRuntime | null,
    ConsumableSlotRuntime | null,
  ];
  useItemTimer: number;
  useItemSlot: number | null;

  techniqueId: string | null;
  techniqueCooldown: number;
  recall: { x: number; z: number; remaining: number } | null;
  hasteTimer: number;
  stasisTimer: number;
  catSaveUsed: boolean;
  canteen: boolean;
  activeSkillCooldown: number;
  eyeOfHeavenTimer: number;
  advisorHired: boolean;
  sonarCooldown: number;
  sonarActiveTimer: number;

  isAiming: boolean;
  isBlocking: boolean;
  parryWindowTimer: number;

  geneCharge: number; // 0..100
  geneLockTier: 1 | 2;
  geneActiveTimer: number;
  geneBacklashTimer: number;
  geneTier2SaveUsed: boolean;

  /** Normalized left-to-left gait cycle once locomotion has started. */
  stridePhase?: number;
  /** In-world hearing pulses have their own cadence, independent of the boots. */
  footstepTimer: number;
  bloodlineId: string;
  passiveItemIds: string[];
  traumas: TraumaId[];
  newTraumasThisRun: TraumaId[];
}

export interface EnemyEntity {
  id: string;
  defId: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facingAngle: number;
  radius: number;
  hp: number;
  maxHp: number;
  state: 'idle' | 'alert' | 'chase' | 'windup' | 'stunned';
  alertTargetX: number;
  alertTargetZ: number;
  searchRemaining?: number;
  attackCooldown: number;
  windupTimer: number;
  stunTimer: number;
  slowTimer: number;
  path: Array<{ x: number; z: number }>;
  repathTimer: number;
  stepTimer: number;
  specialCooldown: number;
  tell?: {
    kind: 'rush' | 'blink' | 'shot';
    x: number;
    z: number;
    remaining: number;
    duration: number;
  };
  rangedCooldown: number;
  dashCooldown: number;
  geneActiveTimer: number;
  geneUsed: boolean;
  visibleToPlayer: boolean;
  nearMissAwarded: boolean;
  hitFlashTimer: number;
}

export interface EnemyProjectileEntity {
  id: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  damageType: 'physical' | 'piercing' | 'fire' | 'occult' | 'mental';
  lifeTimer: number;
  fromEnemyId: string;
  reflected: boolean;
}

export interface GrenadeEntity {
  id: string;
  x: number;
  z: number;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  fuseTimer: number;
  maxFuse: number;
  damage: number;
  radius: number;
}

export interface FlareEntity {
  id: string;
  x: number;
  z: number;
  radius: number;
  remainingSec: number;
}

export interface InteractableEntity {
  id: string;
  kind: InteractableKind;
  label: string;
  x: number;
  z: number;
  gridX?: number;
  gridZ?: number;
  doorOpen?: boolean;
  doorTiles?: Array<{ gx: number; gz: number }>;
  roomName: string;
  completed: boolean;
  requiresFlag?: string;
  setsFlag?: string;
  noteTitle?: string;
  noteBody?: string;
  lootPoints?: number;
  lootAmmo?: number;
  lootHeal?: number;
}

export interface LoreNoteEntry {
  shopId?: number;
  entrance?: string;
  lostWard?: number;
  id: string;
  title: string;
  body: string;
  roomName: string;
}

export interface RedCandleState {
  phase: 'calm' | 'warning' | 'active';
  timer: number;
  violatedThisCycle: boolean;
}

export interface CityRecord {
  signed: number;
  finds: number;
  deliveries: number;
  cores: number;
  demolished: number;
  incidents: number;
  entrance?: string;
}

export interface HiveLockdown {
  active: string | null;
  /** Districts in signing order. This list is fixed for the entire descent. */
  contacts: readonly number[];
  broken: number;
  layers: number;
  hits: Record<string, number>;
  delay: number;
  pulse: { x: number; z: number; remaining: number } | null;
}

export interface QuestRuntimeState {
  cityRecord?: CityRecord;
  lockdown?: HiveLockdown;
  fatalHit?: Readonly<{ id: string; name: string; damage: number }>;
  trackedRoute: RouteId | null;
  committedRoute: RouteId | null;
  branchRemainingSec: number;
  mainObjectiveProgress: number;
  mainObjectiveTarget: number;
  mainReadyToExtract: boolean;
  extractionActive: boolean;
  extractionRemainingSec: number;
  timeRemainingSec: number;
  flags: Record<string, boolean>;
  completedSideQuestIds: string[];
  lettersCollected: number;
  discoveredNotes: LoreNoteEntry[];
  kills: number;
  bossesKilled: string[];
  pointsEarnedInRun: number;
  sideQuestsEarnedInRun: SideQuestCurrency;
  pendingSafeBoxLoots: string[];
}

export interface EchoStage {
  id: string;
  label: string;
  roomName: string;
  x: number;
  z: number;
  fragment: string;
}

export interface EchoState {
  status: 'available' | 'active' | 'complete' | 'expired';
  title: string;
  progress: number;
  durationSec: number;
  remainingSec: number;
  rewardPoints: number;
  stages: EchoStage[];
}

export interface RunResult {
  route: RouteId | null;
  newEnding: boolean;
  anomalyName: string;
  seed: number;
  outcome: 'extracted' | 'died' | 'timeout' | 'abandoned';
  dungeonId: string;
  dungeonName: string;
  mainRewardPoints: number;
  echo: EchoState | null;
  echoRewardPoints: number;
  zeroKillRewardPoints: number;
  safeBoxOverflow: string[];
  newBestTime: boolean;
  combatAndLootPoints: number;
  sideQuestsCompleted: Array<{
    id: string;
    name: string;
    points: number;
    rank: SideQuestRank;
    count: number;
  }>;
  deathPenaltyPoints: number;
  netPointsDelta: number;
  newTraumas: TraumaId[];
  kills: number;
  durationSec: number;
  reviveShortfall: number;
  reincarnationReset: boolean;
}
