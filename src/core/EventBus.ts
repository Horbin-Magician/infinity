import type { DamageType, RuleId, TraumaId } from '@/data/schemas';
import type { EchoState } from './types';

export interface GameEventMap {
  telephone: { strength: number };
  masonry: { heavy: boolean };
  purge_lock: { x: number; z: number };
  heartbeat: { synced: boolean };
  novelty: { cue: 'cat' | 'duck' | 'bell' };
  echo: {
    status: EchoState['status'];
    progress: number;
    x: number;
    z: number;
  };
  fire: {
    /** Only the first ray triggers sound, pose and camera feedback. */
    ray: 'primary' | 'extra' | 'echo';
    x: number;
    z: number;
    endX: number;
    endZ: number;
    weaponId: string;
    damageType: DamageType;
    isCrit: boolean;
  };
  melee_swing: {
    x: number;
    z: number;
    angle: number;
    range: number;
    arcDeg: number;
    weaponId: string;
    damageType: DamageType;
    contacts: number;
    bonus?: 'interrupt' | 'refund';
  };
  hit: {
    x: number;
    z: number;
    amount: number;
    damageType: DamageType;
    isCrit: boolean;
    resisted: boolean;
    weakness: boolean;
    target: 'player' | 'enemy';
    /** Bearing of an incoming impact. Environmental damage has no direction. */
    fromAngle?: number;
    guarded?: boolean;
  };
  enemy_death: {
    id: string;
    enemyDefId: string;
    name: string;
    x: number;
    z: number;
    rewardPoints: number;
    isBoss: boolean;
  };
  footfall: {
    foot: 'L' | 'R';
    sneak: boolean;
    muffled: boolean;
    speed: number;
  };
  sound_ripple: {
    x: number;
    z: number;
    radius: number;
    source: 'player' | 'enemy' | 'environment' | 'hallucination';
    intensity: number;
    step?: 'run' | 'sneak';
  };
  explosion: {
    x: number;
    z: number;
    radius: number;
  };
  flare_deployed: {
    x: number;
    z: number;
    radius: number;
  };
  seal_cast: {
    x: number;
    z: number;
    radius: number;
  };
  dash: {
    x: number;
    z: number;
    toX: number;
    toZ: number;
    kind: 'roll' | 'blood_mist' | 'spirit_step';
  };
  landing: { x: number; z: number; angle: number; kind: 'roll' | 'blood_mist' | 'spirit_step' };
  reload: {
    weaponId: string;
    state: 'start' | 'perfect' | 'complete';
  };
  heal: {
    x: number;
    z: number;
    amount: number;
  };
  gene_lock_start: {
    x: number;
    z: number;
    tier: 1 | 2;
  };
  gene_lock_end: {
    backlashSec: number;
  };
  sonar_pulse: {
    x: number;
    z: number;
    radius: number;
  };
  parry: {
    x: number;
    z: number;
    reflected: boolean;
  };
  evade: { x: number; z: number; angle: number };
  shield_hit: { x: number; z: number; absorbed: number; broken: boolean; fromAngle?: number };
  gong: { x: number; z: number };
  boss_warning: { kind: 'rush' | 'blink' | 'shot' };
  boss_arrival: {
    kind: 'rush' | 'blink';
    x: number;
    z: number;
    origin?: { x: number; z: number };
  };
  door_toggle: {
    x: number;
    z: number;
    open: boolean;
  };
  enemy_fire: {
    x: number;
    z: number;
    endX: number;
    endZ: number;
  };
  rule_warning: {
    ruleId: RuleId;
    message: string;
    countdownSec: number;
  };
  rule_violation: {
    ruleId: RuleId;
    message: string;
    mitigatedBySubstitute: boolean;
  };
  trauma_gained: {
    traumaId: TraumaId;
    name: string;
  };
  interact: {
    id: string;
    kind: string;
    x: number;
    z: number;
    label: string;
  };
  extraction_start: {
    holdSec: number;
  };
  god_pillar: {
    kind: 'repair' | 'extract' | 'enter';
  };
  toast: {
    level: 'info' | 'success' | 'warning' | 'danger';
    text: string;
  };
}

export type GameEventType = keyof GameEventMap;
type Listener<K extends GameEventType> = (payload: GameEventMap[K]) => void;

export class EventBus {
  private listeners = new Map<GameEventType, Set<Listener<never>>>();

  on<K extends GameEventType>(type: K, listener: Listener<K>): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener as Listener<never>);
    return () => {
      set?.delete(listener as Listener<never>);
    };
  }

  emit<K extends GameEventType>(type: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(type);
    if (!set) return;
    for (const listener of set) {
      (listener as Listener<K>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
