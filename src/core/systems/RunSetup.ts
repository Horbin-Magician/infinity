import { getBloodline, getWeapon, type DungeonDef, type SaveDataV1 } from '@/data';
import type { Vec2 } from '../math/vec2';
import { FIRST_HEARING_PULSE } from '../stride';
import type { PlayerState, QuestRuntimeState, WeaponRuntimeState } from '../types';
import { hasPassiveItemEffect } from './PassiveItemEffects';

export function createPlayer(save: SaveDataV1, spawnPos: Vec2): PlayerState {
  const bloodline = getBloodline(save.equippedBloodlineId);
  const passiveItemIds = save.equippedPassiveItemIds.filter((c): c is string => c !== null);

  let maxHp = 100 + bloodline.maxHpBonus;
  if (save.activeTraumas.includes('bio_infection')) {
    maxHp = Math.round(maxHp * 0.8);
  }

  let maxSanity = 100 + bloodline.maxSanityBonus;
  if (save.activeTraumas.includes('yin_curse')) {
    maxSanity = Math.round(maxSanity * 0.75);
  }

  let maxSpirit = 40 + bloodline.maxSpiritBonus;
  if (hasPassiveItemEffect({ passiveItemIds }, 'spirit_sanity_guard')) {
    maxSpirit += 35;
  }

  const makeWeaponRuntime = (id: string): WeaponRuntimeState => {
    const wDef = getWeapon(id);
    return {
      weaponId: wDef.id,
      ammoInMag: wDef.magazineSize,
      // One extra reserve magazine per difficulty for the longer encounters.
      reserveAmmo: wDef.magazineSize * (3 + save.cycle.difficulty),
    };
  };

  const initialShield = save.contracts.includes('courier') ? 45 : 0;
  const primaryWeapon = makeWeaponRuntime(save.equippedWeaponIds[0]);
  const secondaryWeapon = save.equippedWeaponIds[1]
    ? makeWeaponRuntime(save.equippedWeaponIds[1])
    : null;

  return {
    x: spawnPos.x,
    z: spawnPos.z,
    vx: 0,
    vz: 0,
    facingAngle: -Math.PI / 2,
    radius: 0.38,
    hp: maxHp,
    maxHp,
    shield: initialShield,
    shieldTimer: initialShield,
    stamina: 100,
    maxStamina: 100,
    spirit: maxSpirit,
    maxSpirit,
    sanity: maxSanity,
    maxSanity,
    viralToxin: 0,
    isSneaking: false,
    isMoving: false,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirZ: 0,
    pendingDash: null,
    invulnTimer: 0,
    dashKind: bloodline.dashOverride ?? 'roll',
    activeWeaponSlot: 0,
    weapons: [primaryWeapon, secondaryWeapon],
    fireCooldown: 0,
    pendingAttack: 0,
    reloadTimer: 0,
    reloadDuration: 0,
    perfectReloadUsed: false,
    consumables: save.equippedConsumables.map((s) =>
      s ? { id: s.id, count: s.count } : null
    ) as PlayerState['consumables'],
    useItemTimer: 0,
    useItemSlot: null,
    techniqueId: save.equippedTechniqueId,
    techniqueCooldown: 0,
    recall: null,
    hasteTimer: 0,
    stasisTimer: 0,
    catSaveUsed: false,
    canteen: save.contracts.includes('canteen'),
    activeSkillCooldown: 0,
    eyeOfHeavenTimer: 0,
    advisorHired: save.advisorHired,
    sonarCooldown: 0,
    sonarActiveTimer: 0,
    isAiming: false,
    isBlocking: false,
    parryWindowTimer: 0,
    geneCharge: 0,
    geneLockTier: save.geneLockTier,
    geneActiveTimer: 0,
    geneBacklashTimer: 0,
    geneTier2SaveUsed: false,
    footstepTimer: FIRST_HEARING_PULSE,
    bloodlineId: bloodline.id,
    passiveItemIds,
    traumas: [...save.activeTraumas],
    newTraumasThisRun: [],
  };
}

export function createQuest(def: DungeonDef): QuestRuntimeState {
  return {
    trackedRoute: null,
    committedRoute: null,
    branchRemainingSec: 0,
    mainObjectiveProgress: 0,
    mainObjectiveTarget: def.mainQuest.targetCount,
    mainReadyToExtract: false,
    extractionActive: false,
    extractionRemainingSec: def.extractionHoldSec,
    timeRemainingSec: def.timeLimitSec,
    flags: {},
    completedSideQuestIds: [],
    lettersCollected: 0,
    discoveredNotes: [],
    kills: 0,
    bossesKilled: [],
    pointsEarnedInRun: 0,
    sideQuestsEarnedInRun: { D: 0, C: 0, B: 0, A: 0, S: 0 },
    pendingSafeBoxLoots: [],
  };
}
