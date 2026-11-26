import {
  getBloodline,
  getDungeon,
  getEnemy,
  getWeapon,
  type DungeonDef,
  type SaveDataV1,
  type TraumaId,
} from '@/data/index';
import { EventBus } from './EventBus';
import { clearOneShotInputs, type InputState } from './InputState';
import { createRng } from './math/vec2';
import { GridNav } from './nav/GridNav';
import { createDefaultSave, SaveManager, type KeyValueStorage } from './save/SaveManager';
import {
  buyBloodline,
  buyConsumable,
  buyWeapon,
  equipBloodline,
  equipWeapon,
  mergeSideQuests,
  repairAllTraumas,
  repairTrauma,
} from './systems/EconomySystem';
import { isInPerfectReloadWindow, updateCombat, type CombatContext } from './systems/CombatSystem';
import { alertEnemiesInRadius, updateEnemies } from './systems/EnemyAISystem';
import { getTimeScales, tryActivateGeneLock, updateGeneLock } from './systems/GeneLockSystem';
import { updatePlayerMovement } from './systems/MovementSystem';
import {
  findNearbyInteractable,
  performInteract,
  updateQuestTimers,
  type QuestCallbacks,
} from './systems/QuestSystem';
import {
  checkRedCandleActionViolation,
  createRuleEngineState,
  updateRuleSystem,
  type RuleEngineState,
} from './systems/RuleSystem';
import type {
  EnemyEntity,
  FlareEntity,
  GamePhase,
  GrenadeEntity,
  InteractableEntity,
  LoreNoteEntry,
  PlayerState,
  QuestRuntimeState,
  RunResult,
  WeaponRuntimeState,
  WorldSnapshot,
} from './types';

const DEATH_REVIVE_FEE = 500;

export class GameWorld {
  readonly events = new EventBus();
  private readonly saveManager: SaveManager;
  private rng: () => number;
  private nextIdCounter = 1;
  private toastIdCounter = 1;

  phase: GamePhase = 'title';
  save: SaveDataV1;
  watchOpen = false;
  activeNoteModal: LoreNoteEntry | null = null;
  lastRunResult: RunResult | null = null;

  dungeon: DungeonDef | null = null;
  nav: GridNav | null = null;
  player: PlayerState | null = null;
  enemies: EnemyEntity[] = [];
  grenades: GrenadeEntity[] = [];
  flares: FlareEntity[] = [];
  interactables: InteractableEntity[] = [];
  quest: QuestRuntimeState | null = null;
  rules: RuleEngineState | null = null;

  worldTimeScale = 1.0;
  playerTimeScale = 1.0;
  private runElapsedSec = 0;
  private toasts: Array<{
    id: number;
    level: 'info' | 'success' | 'warning' | 'danger';
    text: string;
    remainingSec: number;
  }> = [];

  constructor(options?: { storage?: KeyValueStorage | null; seed?: number }) {
    this.saveManager = new SaveManager(options?.storage);
    this.save = this.saveManager.load();
    this.rng = createRng(options?.seed ?? 20260701);

    this.events.on('toast', (payload) => {
      this.toasts.push({
        id: this.toastIdCounter++,
        level: payload.level,
        text: payload.text,
        remainingSec: 4.5,
      });
      if (this.toasts.length > 5) {
        this.toasts.shift();
      }
    });
  }

  hasExistingSave(): boolean {
    return this.saveManager.hasSave();
  }

  isDebtMode(): boolean {
    return this.save.points < 0;
  }

  enterHub(startFresh = false): void {
    if (startFresh) {
      this.save = this.saveManager.reset();
    } else {
      this.save = this.saveManager.save(this.save);
    }
    this.phase = 'hub';
    this.watchOpen = false;
    this.activeNoteModal = null;
    this.clearDungeonRuntime();
  }

  returnToHub(): void {
    this.phase = 'hub';
    this.watchOpen = false;
    this.activeNoteModal = null;
    this.clearDungeonRuntime();
  }

  toggleWatch(force?: boolean): void {
    if (this.phase !== 'dungeon') return;
    this.watchOpen = force !== undefined ? force : !this.watchOpen;
  }

  closeNoteModal(): void {
    this.activeNoteModal = null;
  }

  // --- Main God's Space Economy Commands ---

  commandBuyBloodline(bloodlineId: string): boolean {
    const res = buyBloodline(this.save, bloodlineId);
    this.save = res.ok ? this.saveManager.save(res.save) : res.save;
    this.events.emit('toast', { level: res.ok ? 'success' : 'warning', text: res.message });
    return res.ok;
  }

  commandEquipBloodline(bloodlineId: string): boolean {
    const res = equipBloodline(this.save, bloodlineId);
    this.save = res.ok ? this.saveManager.save(res.save) : res.save;
    this.events.emit('toast', { level: res.ok ? 'info' : 'warning', text: res.message });
    return res.ok;
  }

  commandBuyWeapon(weaponId: string): boolean {
    const res = buyWeapon(this.save, weaponId);
    this.save = res.ok ? this.saveManager.save(res.save) : res.save;
    this.events.emit('toast', { level: res.ok ? 'success' : 'warning', text: res.message });
    return res.ok;
  }

  commandEquipWeapon(weaponId: string, slot: 0 | 1): boolean {
    const res = equipWeapon(this.save, weaponId, slot);
    this.save = res.ok ? this.saveManager.save(res.save) : res.save;
    this.events.emit('toast', { level: res.ok ? 'info' : 'warning', text: res.message });
    return res.ok;
  }

  commandBuyConsumable(consumableId: string): boolean {
    const res = buyConsumable(this.save, consumableId);
    this.save = res.ok ? this.saveManager.save(res.save) : res.save;
    this.events.emit('toast', { level: res.ok ? 'success' : 'warning', text: res.message });
    return res.ok;
  }

  commandRepairTrauma(traumaId: TraumaId): boolean {
    const res = repairTrauma(this.save, traumaId);
    if (res.ok) {
      this.save = this.saveManager.save(res.save);
      this.events.emit('god_pillar', { kind: 'repair' });
    }
    this.events.emit('toast', { level: res.ok ? 'success' : 'warning', text: res.message });
    return res.ok;
  }

  commandRepairAllTraumas(): boolean {
    const res = repairAllTraumas(this.save);
    if (res.ok) {
      this.save = this.saveManager.save(res.save);
      this.events.emit('god_pillar', { kind: 'repair' });
    }
    this.events.emit('toast', { level: res.ok ? 'success' : 'warning', text: res.message });
    return res.ok;
  }

  exportSaveJson(): string {
    return this.saveManager.exportJson(this.save);
  }

  importSaveJson(raw: string): boolean {
    const res = this.saveManager.importJson(raw);
    if (res.ok) {
      this.save = res.save;
      this.events.emit('toast', { level: 'success', text: '存档导入成功！' });
      return true;
    }
    this.events.emit('toast', { level: 'danger', text: res.error });
    return false;
  }

  // --- Dungeon Lifecycle ---

  startDungeon(dungeonId: string): void {
    const def = getDungeon(dungeonId);
    this.dungeon = def;
    this.nav = new GridNav(def.layout, def.tileSize);
    this.enemies = [];
    this.grenades = [];
    this.flares = [];
    this.interactables = [];
    this.watchOpen = false;
    this.activeNoteModal = null;
    this.lastRunResult = null;
    this.runElapsedSec = 0;

    // Build player from SaveDataV1 + Bloodline + Traumas
    const bloodline = getBloodline(this.save.equippedBloodlineId);
    const spawnPos = this.nav.gridToWorldCenter(def.playerSpawn.gridX, def.playerSpawn.gridZ);

    let maxHp = 100 + bloodline.maxHpBonus;
    if (this.save.activeTraumas.includes('bio_infection')) {
      maxHp = Math.round(maxHp * 0.8);
    }

    let maxSanity = 100 + bloodline.maxSanityBonus;
    if (this.save.activeTraumas.includes('yin_curse')) {
      maxSanity = Math.round(maxSanity * 0.75);
    }

    const maxSpirit = 40 + bloodline.maxSpiritBonus;

    const makeWeaponRuntime = (id: string): WeaponRuntimeState => {
      const wDef = getWeapon(id);
      return {
        weaponId: wDef.id,
        ammoInMag: wDef.magazineSize,
        reserveAmmo: wDef.magazineSize > 0 ? wDef.magazineSize * 4 : 0,
      };
    };

    const primaryWeapon = makeWeaponRuntime(this.save.equippedWeaponIds[0]);
    const secondaryWeapon = this.save.equippedWeaponIds[1]
      ? makeWeaponRuntime(this.save.equippedWeaponIds[1])
      : null;

    this.player = {
      x: spawnPos.x,
      z: spawnPos.z,
      vx: 0,
      vz: 0,
      facingAngle: -Math.PI / 2,
      radius: 0.38,
      hp: maxHp,
      maxHp,
      shield: 0,
      shieldTimer: 0,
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
      invulnTimer: 0,
      dashKind: bloodline.dashOverride ?? 'roll',
      activeWeaponSlot: 0,
      weapons: [primaryWeapon, secondaryWeapon],
      fireCooldown: 0,
      reloadTimer: 0,
      reloadDuration: 0,
      perfectReloadUsed: false,
      consumables: this.save.equippedConsumables.map((s) =>
        s ? { id: s.id, count: s.count } : null
      ) as PlayerState['consumables'],
      useItemTimer: 0,
      useItemSlot: null,
      activeSkillCooldown: 0,
      eyeOfHeavenTimer: 0,
      geneCharge: 0,
      geneActiveTimer: 0,
      geneBacklashTimer: 0,
      footstepTimer: 0,
      bloodlineId: bloodline.id,
      traumas: [...this.save.activeTraumas],
      newTraumasThisRun: [],
    };

    // Build interactables
    for (const item of def.interactables) {
      const pos = this.nav.gridToWorldCenter(item.gridX, item.gridZ);
      this.interactables.push({
        id: item.id,
        kind: item.kind,
        label: item.label,
        x: pos.x,
        z: pos.z,
        roomName: item.roomName,
        completed: false,
        requiresFlag: item.requiresFlag,
        setsFlag: item.setsFlag,
        noteTitle: item.noteTitle,
        noteBody: item.noteBody,
        lootPoints: item.lootPoints,
        lootAmmo: item.lootAmmo,
      });
    }

    // Spawn initial enemies
    this.spawnEnemiesByTrigger('initial');

    // Initialize quest & rules
    this.quest = {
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

    this.rules = createRuleEngineState(def.ruleIds);
    this.phase = 'dungeon';
    this.events.emit('god_pillar', { kind: 'enter' });
    this.events.emit('toast', {
      level: 'info',
      text: `已传送降临【${def.name}】——${def.mainQuest.title}`,
    });
  }

  private spawnEnemiesByTrigger(trigger: 'initial' | 'extraction' | 'side_quest'): void {
    if (!this.dungeon || !this.nav) return;
    for (const sp of this.dungeon.spawns) {
      if (sp.spawnTrigger !== trigger) continue;
      const eDef = getEnemy(sp.enemyId);
      const pos = this.nav.gridToWorldCenter(sp.gridX, sp.gridZ);
      this.enemies.push({
        id: `${sp.id}_${this.nextIdCounter++}`,
        defId: eDef.id,
        x: pos.x,
        z: pos.z,
        vx: 0,
        vz: 0,
        facingAngle: Math.PI / 2,
        radius: eDef.radius,
        hp: eDef.maxHp,
        maxHp: eDef.maxHp,
        state: trigger === 'extraction' ? 'chase' : 'idle',
        alertTargetX: this.player?.x ?? pos.x,
        alertTargetZ: this.player?.z ?? pos.z,
        attackCooldown: 0.4,
        windupTimer: 0,
        stunTimer: 0,
        slowTimer: 0,
        path: [],
        repathTimer: 0,
        stepTimer: 0.5,
        specialCooldown: 3.0,
        visibleToPlayer: false,
        nearMissAwarded: false,
        hitFlashTimer: 0,
      });
    }
  }

  private createCombatContext(): CombatContext {
    if (!this.player || !this.nav || !this.quest || !this.rules) {
      throw new Error('CombatContext requested outside active dungeon');
    }
    const acousticRule = this.rules.activeRules.includes('acoustic_horde');
    return {
      player: this.player,
      enemies: this.enemies,
      grenades: this.grenades,
      flares: this.flares,
      nav: this.nav,
      quest: this.quest,
      events: this.events,
      rng: this.rng,
      alertEnemiesAt: (x, z, radius) => {
        alertEnemiesInRadius(this.enemies, x, z, radius, acousticRule);
      },
      onPlayerActionForRules: (action) => {
        if (action === 'fire' && this.rules) {
          const res = checkRedCandleActionViolation(this.rules, this.createCombatContext(), this.events);
          if (res.playerDied) {
            this.finishRun('died');
          }
        }
      },
      nextEntityId: () => `ent_${this.nextIdCounter++}`,
    };
  }

  // --- Main Fixed-Step Tick ---

  tick(rawDt: number, input: InputState): void {
    const dt = Math.min(rawDt, 0.05);

    // Tick toast lifetimes regardless of phase
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i]!.remainingSec -= dt;
      if (this.toasts[i]!.remainingSec <= 0) {
        this.toasts.splice(i, 1);
      }
    }

    if (
      this.phase !== 'dungeon' ||
      !this.player ||
      !this.nav ||
      !this.quest ||
      !this.dungeon ||
      !this.rules
    ) {
      clearOneShotInputs(input);
      return;
    }

    // Pause simulation while reading a lore note modal
    if (this.activeNoteModal) {
      clearOneShotInputs(input);
      return;
    }

    this.runElapsedSec += dt;

    // Gene Lock activation (G)
    if (input.geneLockPressed) {
      tryActivateGeneLock(this.player, this.events);
    }

    // Time scaling (Watch slow-mo 15%, Gene Lock 50% world / 130% player)
    const scales = getTimeScales(this.player, this.watchOpen);
    this.worldTimeScale = scales.worldTimeScale;
    this.playerTimeScale = scales.playerTimeScale;

    const worldDt = dt * this.worldTimeScale;
    const playerDt = dt * this.playerTimeScale;

    // Gene Lock timers run on real dt so 6s feels like 6s
    if (!this.watchOpen) {
      updateGeneLock(this.player, dt, this.events);
    }

    // Player movement
    updatePlayerMovement(this.player, input, this.nav, playerDt, this.events);

    // Interact (F)
    const questCallbacks: QuestCallbacks = {
      onSpawnExtractionWave: () => this.spawnEnemiesByTrigger('extraction'),
      onOpenNote: (note) => {
        this.activeNoteModal = note;
      },
      onExtractionComplete: () => this.finishRun('extracted'),
    };

    if (input.interactPressed) {
      performInteract(
        this.dungeon,
        this.player,
        this.interactables,
        this.quest,
        this.events,
        questCallbacks
      );
    }

    if (this.phase !== 'dungeon') {
      clearOneShotInputs(input);
      return;
    }

    // Combat & Consumables
    const combatCtx = this.createCombatContext();
    updateCombat(combatCtx, input, playerDt, worldDt);

    if (this.phase !== 'dungeon') {
      clearOneShotInputs(input);
      return;
    }

    // Enemies AI
    const enemyRes = updateEnemies(combatCtx, worldDt, this.events);
    if (enemyRes.playerDied) {
      this.finishRun('died');
      clearOneShotInputs(input);
      return;
    }

    // World Rules (viral air, red candle, sanity erosion)
    const ruleRes = updateRuleSystem(this.rules, combatCtx, this.nav, worldDt, this.events);
    if (ruleRes.playerDied) {
      this.finishRun('died');
      clearOneShotInputs(input);
      return;
    }

    // Quest & Countdown timers
    const questRes = updateQuestTimers(
      this.dungeon,
      this.player,
      this.nav,
      this.quest,
      worldDt,
      this.events,
      questCallbacks
    );
    if (questRes.timedOut) {
      this.finishRun('timeout');
    }

    clearOneShotInputs(input);
  }

  finishRun(outcome: 'extracted' | 'died' | 'timeout'): void {
    if (this.phase !== 'dungeon' || !this.dungeon || !this.player || !this.quest) return;

    const wasDebtMode = this.isDebtMode();
    const debtMultiplier = wasDebtMode && outcome === 'extracted' ? 2 : 1;

    const mainCompleted = outcome === 'extracted';
    const mainRewardPoints = mainCompleted ? this.dungeon.mainQuest.rewardPoints : 0;

    const completedSideDetails = this.quest.completedSideQuestIds
      .map((id) => this.dungeon!.sideQuests.find((sq) => sq.id === id))
      .filter((sq): sq is NonNullable<typeof sq> => Boolean(sq))
      .map((sq) => ({
        id: sq.id,
        name: sq.name,
        points: sq.rewardPoints,
        rank: sq.rewardSideQuest.rank,
        count: sq.rewardSideQuest.count,
      }));

    const sidePoints = mainCompleted
      ? completedSideDetails.reduce((sum, s) => sum + s.points, 0)
      : 0;
    const combatPoints = mainCompleted
      ? this.quest.pointsEarnedInRun
      : Math.round(this.quest.pointsEarnedInRun * 0.35);

    const deathPenaltyPoints = outcome === 'extracted' ? 0 : DEATH_REVIVE_FEE;
    const rawGain = (mainRewardPoints + sidePoints + combatPoints) * debtMultiplier;
    const netPointsDelta = rawGain - deathPenaltyPoints;

    // Persist remaining consumables back to save
    const remainingConsumables = this.player.consumables.map((s) =>
      s && s.count > 0 ? { id: s.id, count: s.count } : null
    ) as SaveDataV1['equippedConsumables'];

    const mergedTraumas = Array.from(
      new Set([...this.save.activeTraumas, ...this.player.newTraumasThisRun])
    );

    const nextPoints = this.save.points + netPointsDelta;
    let nextDebtStrikes = this.save.debtStrikes;
    let reincarnationReset = false;

    if (outcome === 'extracted') {
      if (nextPoints >= 0) nextDebtStrikes = 0;
      this.events.emit('god_pillar', { kind: 'extract' });
    } else if (wasDebtMode) {
      nextDebtStrikes += 1;
      if (nextDebtStrikes >= 2) {
        reincarnationReset = true;
      }
    }

    const earnedSideQuests = mainCompleted
      ? this.quest.sideQuestsEarnedInRun
      : { D: 0, C: 0, B: 0, A: 0, S: 0 };

    const mergedCompletedSq = Array.from(
      new Set([
        ...this.save.completedSideQuestIds,
        ...(mainCompleted ? this.quest.completedSideQuestIds : []),
      ])
    );

    const nextSafeBox = Array.from(
      new Set([...this.save.safeBoxItemIds, ...this.quest.pendingSafeBoxLoots])
    ).slice(0, 4);

    if (reincarnationReset) {
      const fresh = createDefaultSave(this.save.reincarnatorName);
      fresh.completedSideQuestIds = mergedCompletedSq;
      this.save = this.saveManager.save(fresh);
    } else {
      this.save = this.saveManager.save({
        ...this.save,
        runCount: this.save.runCount + 1,
        points: nextPoints,
        debtStrikes: nextDebtStrikes,
        sideQuests: mergeSideQuests(this.save.sideQuests, earnedSideQuests),
        equippedConsumables: remainingConsumables,
        activeTraumas: mergedTraumas,
        completedSideQuestIds: mergedCompletedSq,
        safeBoxItemIds: nextSafeBox,
      });
    }

    this.lastRunResult = {
      outcome,
      dungeonId: this.dungeon.id,
      dungeonName: this.dungeon.name,
      mainQuestCompleted: mainCompleted,
      mainRewardPoints,
      combatAndLootPoints: combatPoints,
      sideQuestsCompleted: mainCompleted ? completedSideDetails : [],
      deathPenaltyPoints,
      debtMultiplier,
      netPointsDelta,
      newTraumas: [...this.player.newTraumasThisRun],
      kills: this.quest.kills,
      durationSec: Math.round(this.runElapsedSec),
      triggeredDebtMode: !reincarnationReset && nextPoints < 0,
      reincarnationReset,
    };

    this.watchOpen = false;
    this.activeNoteModal = null;
    this.phase = 'result';
  }

  getCurrentRoomName(): string {
    if (!this.dungeon || !this.nav || !this.player) return '主神空间';
    const { gx, gz } = this.nav.worldToGrid(this.player.x, this.player.z);
    for (const r of this.dungeon.rooms) {
      if (gx >= r.x && gx < r.x + r.w && gz >= r.z && gz < r.z + r.h) {
        return r.name;
      }
    }
    return this.dungeon.name;
  }

  getSnapshot(): WorldSnapshot {
    const nearby =
      this.player && this.quest
        ? findNearbyInteractable(this.player, this.interactables, this.quest)
        : null;

    const bossEntity = this.enemies.find((e) => getEnemy(e.defId).tier === 'boss');
    const activeBoss = bossEntity
      ? {
          name: getEnemy(bossEntity.defId).name,
          hp: bossEntity.hp,
          maxHp: bossEntity.maxHp,
        }
      : null;

    return {
      phase: this.phase,
      save: this.save,
      debtModeActive: this.isDebtMode(),
      watchOpen: this.watchOpen,
      dungeonId: this.dungeon?.id ?? null,
      dungeonName: this.dungeon?.name ?? null,
      currentRoomName: this.getCurrentRoomName(),
      worldTimeScale: this.worldTimeScale,
      playerTimeScale: this.playerTimeScale,
      activeRules: this.rules?.activeRules ?? [],
      redCandle: this.rules?.redCandle
        ? { ...this.rules.redCandle }
        : { phase: 'calm', timer: 0, violatedThisCycle: false },
      player: this.player
        ? {
            hp: Math.ceil(this.player.hp),
            maxHp: this.player.maxHp,
            shield: Math.ceil(this.player.shield),
            stamina: Math.round(this.player.stamina),
            maxStamina: this.player.maxStamina,
            spirit: Math.round(this.player.spirit),
            maxSpirit: this.player.maxSpirit,
            sanity: Math.round(this.player.sanity),
            maxSanity: this.player.maxSanity,
            viralToxin: Math.round(this.player.viralToxin),
            isSneaking: this.player.isSneaking,
            bloodlineId: this.player.bloodlineId,
            activeWeaponSlot: this.player.activeWeaponSlot,
            weapons: [
              { ...this.player.weapons[0] },
              this.player.weapons[1] ? { ...this.player.weapons[1] } : null,
            ],
            reloadProgress:
              this.player.reloadDuration > 0
                ? 1 - this.player.reloadTimer / this.player.reloadDuration
                : 0,
            inPerfectReloadWindow: isInPerfectReloadWindow(this.player),
            consumables: this.player.consumables.map((s) =>
              s ? { ...s } : null
            ) as PlayerState['consumables'],
            useItemProgress:
              this.player.useItemTimer > 0 ? 1 - this.player.useItemTimer / 1.2 : 0,
            geneCharge: Math.round(this.player.geneCharge),
            geneActiveSec: Number(this.player.geneActiveTimer.toFixed(1)),
            geneBacklashSec: Number(this.player.geneBacklashTimer.toFixed(1)),
            activeSkillCooldown: Number(this.player.activeSkillCooldown.toFixed(1)),
            eyeOfHeavenSec: Number(this.player.eyeOfHeavenTimer.toFixed(1)),
            traumas: [...this.player.traumas],
            newTraumasThisRun: [...this.player.newTraumasThisRun],
          }
        : null,
      quest: this.quest
        ? {
            ...this.quest,
            flags: { ...this.quest.flags },
            completedSideQuestIds: [...this.quest.completedSideQuestIds],
            discoveredNotes: [...this.quest.discoveredNotes],
            bossesKilled: [...this.quest.bossesKilled],
            sideQuestsEarnedInRun: { ...this.quest.sideQuestsEarnedInRun },
            pendingSafeBoxLoots: [...this.quest.pendingSafeBoxLoots],
          }
        : null,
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
      activeNoteModal: this.activeNoteModal,
      lastRunResult: this.lastRunResult,
      toasts: this.toasts.map((t) => ({ id: t.id, level: t.level, text: t.text })),
    };
  }

  private clearDungeonRuntime(): void {
    this.dungeon = null;
    this.nav = null;
    this.player = null;
    this.enemies = [];
    this.grenades = [];
    this.flares = [];
    this.interactables = [];
    this.quest = null;
    this.rules = null;
  }
}
