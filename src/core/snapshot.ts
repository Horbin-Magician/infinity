import { getConsumable, getEnemy } from '@/data';
import type { GameEventMap } from './EventBus';
import type { GameWorld } from './GameWorld';
import { isInPerfectReloadWindow } from './systems/CombatSystem';
import { nearbyThreat } from './systems/EnemyAISystem';
import { DASH_STAMINA_COST, parryDuration } from './systems/MovementSystem';
import { findNearbyInteractable } from './systems/InteractionSystem';
import type { EnemyEntity, PlayerState, QuestRuntimeState } from './types';

export type Toast = GameEventMap['toast'] & { id: number };
export type WorldSnapshot = ReturnType<typeof createSnapshot>;

function tenths(seconds: number) {
  return Math.round(seconds * 10) / 10;
}

function snapshotPlayer(p: PlayerState, enemies: EnemyEntity[]) {
  const slot = p.useItemSlot === null ? null : p.consumables[p.useItemSlot];
  const useTime = slot ? getConsumable(slot.id).useTime : 0;
  return {
    hp: Math.ceil(p.hp),
    maxHp: p.maxHp,
    shield: Math.ceil(p.shield),
    stamina: Math.round(p.stamina),
    maxStamina: p.maxStamina,
    spirit: Math.floor(p.spirit),
    maxSpirit: p.maxSpirit,
    sanity: Math.round(p.sanity),
    maxSanity: p.maxSanity,
    viralToxin: Math.round(p.viralToxin),
    isSneaking: p.isSneaking,
    nearbyThreat: nearbyThreat(p, enemies),
    dashCooldown: p.dashCooldown,
    dashReady: p.dashCooldown <= 0 && p.stamina >= DASH_STAMINA_COST,
    bloodlineId: p.bloodlineId,
    activeWeaponSlot: p.activeWeaponSlot,
    weapons: [
      { ...p.weapons[0] },
      p.weapons[1] ? { ...p.weapons[1] } : null,
    ] satisfies PlayerState['weapons'],
    reloadProgress:
      p.reloadDuration > 0
        ? 1 - p.reloadTimer / p.reloadDuration
        : 0,
    inPerfectReloadWindow: isInPerfectReloadWindow(p),
    perfectReloadUsed: p.perfectReloadUsed,
    consumables: p.consumables.map(s => s ? { ...s } : null) as PlayerState['consumables'],
    useItemProgress: useTime > 0 ? 1 - p.useItemTimer / useTime : 0,
    geneCharge: Math.round(p.geneCharge),
    geneLockTier: p.geneLockTier,
    geneActiveSec: tenths(p.geneActiveTimer),
    geneBacklashSec: tenths(p.geneBacklashTimer),
    techniqueId: p.techniqueId,
    techniqueCooldown: Math.ceil(p.techniqueCooldown),
    recallSec: Math.ceil(p.recall?.remaining ?? 0),
    hasteSec: Math.ceil(p.hasteTimer),
    stasisSec: Math.ceil(p.stasisTimer),
    activeSkillCooldown: tenths(p.activeSkillCooldown),
    eyeOfHeavenSec: tenths(p.eyeOfHeavenTimer),
    advisorHired: p.advisorHired,
    sonarCooldown: tenths(p.sonarCooldown),
    sonarActiveSec: tenths(p.sonarActiveTimer),
    isAiming: p.isAiming,
    isBlocking: p.isBlocking,
    parryWindowLeft: p.isBlocking ? p.parryWindowTimer /
      parryDuration((p.weapons[p.activeWeaponSlot] ?? p.weapons[0]).weaponId) : 0,
    traumas: [...p.traumas],
  };
}

function snapshotQuest(quest: QuestRuntimeState): QuestRuntimeState {
  return {
    ...quest,
    cityRecord: quest.cityRecord && { ...quest.cityRecord },
    lockdown: quest.lockdown && {
      ...quest.lockdown, hits: { ...quest.lockdown.hits },
      pulse: quest.lockdown.pulse && { ...quest.lockdown.pulse },
    },
    flags: { ...quest.flags },
    completedSideQuestIds: [...quest.completedSideQuestIds],
    discoveredNotes: [...quest.discoveredNotes],
    bossesKilled: [...quest.bossesKilled],
    sideQuestsEarnedInRun: { ...quest.sideQuestsEarnedInRun },
    pendingSafeBoxLoots: [...quest.pendingSafeBoxLoots],
  };
}

// The UI reads at a lower frequency than simulation. Copy changing state,
// retaining the immutable save and settlement objects until the next transaction.
export function createSnapshot(world: GameWorld, toasts: readonly Toast[]) {
  const nearby = world.city ? world.city.nearby() :
    world.player && world.quest && world.nav
      ? findNearbyInteractable(world.player, world.interactables, world.quest, world.nav)
      : null;

  const bossEntity = world.enemies.find((e) => getEnemy(e.defId).tier === 'boss');
  const activeBoss = bossEntity
    ? {
        id: bossEntity.id, x: bossEntity.x, z: bossEntity.z,
        name: getEnemy(bossEntity.defId).name,
        tell: bossEntity.tell && { ...bossEntity.tell },
        hp: bossEntity.hp,
        maxHp: bossEntity.maxHp,
      }
    : null;

  return {
    paused: world.paused,
    expedition: world.expedition ? { ...world.expedition } : null,
    echo: world.echo ? { ...world.echo, stages: world.echo.stages.map((stage) => ({ ...stage })) } : null,
    phase: world.phase,
    save: world.save,
    watchOpen: world.watchOpen,
    dungeonId: world.dungeon?.id ?? null,
    currentRoomName: world.getCurrentRoomName(),
    activeRules: world.rules?.activeRules ?? [],
    redCandle: world.rules?.redCandle
      ? { ...world.rules.redCandle }
      : { phase: 'calm' as const, timer: 0, violatedThisCycle: false },
    player: world.player ? snapshotPlayer(world.player, world.enemies) : null,
    quest: world.quest ? snapshotQuest(world.quest) : null,
    nearbyInteractable: nearby
      ? {
          id: nearby.entity.id,
          label: nearby.entity.label,
          kind: nearby.entity.kind,
          locked: nearby.locked,
          hint: nearby.hint,
        }
      : null,
    activeBoss,
    activeNoteModal: world.activeNoteModal,
    lastRunResult: world.lastRunResult,
    toasts: toasts.map((t) => ({
      id: t.id,
      level: t.level,
      text: t.text,
    })),
  };
}
