import { ENTRANCES } from '@/data/dungeons/city';
import { buildCity } from './city/CityMap';
import { updateLockdown } from './systems/HiveLockdown';
import { CitySystem } from './city/CitySystem';
import {
  ANOMALIES,
  createExpedition,
  type ExpeditionState,
} from './systems/ExpeditionSystem';
import { createEcho, updateEcho } from './systems/EchoSystem';
import { drawWorld } from './systems/CycleSystem';
import { settleRun } from './systems/SettlementSystem';
import {
  getBloodline,
  DUNGEON_MAP,
  getEnemy,
  getWeapon,
  type DungeonDef,
  type EnemySpawn,
  type RouteId,
  type SaveDataV1,
  type TraumaId,
} from '@/data/index';
import { EventBus } from './EventBus';
import { clearOneShotInputs, createEmptyInput, type InputState } from './InputState';
import { createRng } from './math/vec2';
import { GridNav } from './nav/GridNav';
import { SaveManager, type KeyValueStorage } from './save/SaveManager';
import {
  buyBloodline, chooseTechnique, signContract,
  buyPassiveItem,
  buyConsumable,
  buyWeapon,
  equipBloodline,
  equipPassiveItem,
  equipWeapon,
  hireAdvisor,
  type EconomyActionResult,
  repairAllTraumas,
  repairTrauma,
  storeConsumableToSafeBox,
  unlockGeneLockTier2,
  withdrawOrSellSafeBoxItem,
} from './systems/EconomySystem';
import { hasPassiveItemEffect } from './systems/PassiveItemEffects';
import {
  isInPerfectReloadWindow,
  updateCombat,
  updateEnemyProjectiles,
  type CombatContext,
} from './systems/CombatSystem';
import { alertEnemiesInRadius, nearbyThreat, updateEnemies } from './systems/EnemyAISystem';
import { getTimeScales, tryActivateGeneLock, updateGeneLock } from './systems/GeneLockSystem';
import { FIRST_HEARING_PULSE } from './stride';
import { DASH_STAMINA_COST, parryDuration, updatePlayerMovement } from './systems/MovementSystem';
import {
  createInteractables,
  findNearbyInteractable,
  performInteract,
  updateQuestTimers,
  type QuestCallbacks,
} from './systems/QuestSystem';
import { refreshExtraction, routeBriefing } from './systems/RouteSystem';
import {
  checkRedCandleActionViolation,
  createRuleEngineState,
  updateRuleSystem,
  type RuleEngineState,
} from './systems/RuleSystem';
import type {
  EchoState,
  EnemyEntity,
  EnemyProjectileEntity,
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

export class GameWorld {
  readonly events = new EventBus();
  private readonly saveManager: SaveManager;
  private rng: () => number;
  private nextIdCounter = 1;
  private toastIdCounter = 1;

  paused = false;
  expedition: ExpeditionState | null = null;
  echo: EchoState | null = null;
  phase: GamePhase = 'title';
  save: SaveDataV1;
  watchOpen = false;
  activeNoteModal: LoreNoteEntry | null = null;
  lastRunResult: RunResult | null = null;

  dungeon: DungeonDef | null = null;
  city: CitySystem | null = null;
  private underground: DungeonDef | null = null;
  nav: GridNav | null = null;
  player: PlayerState | null = null;
  enemies: EnemyEntity[] = [];
  enemyProjectiles: EnemyProjectileEntity[] = [];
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
    this.rng = createRng(options?.seed ?? Date.now());

    this.events.on('enemy_death', e => this.city?.onKill(e));
    this.events.on('toast', (payload) => {
      const last = this.toasts.at(-1);
      if (last?.text === payload.text && last.level === payload.level) {
        last.remainingSec = 4.5;
        return;
      }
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

  canPersistSave(): boolean {
    return this.saveManager.canPersist();
  }

  enterHub(startFresh = false): void {
    if (startFresh) {
      this.save = this.saveManager.reset();
      this.lastRunResult = null;
    }
    this.returnToHub();
    if (this.saveManager.hasUnreadableSave) {
      this.events.emit('toast', {
        level: 'warning',
        text: '本地存档无法读取，已保留原档。本次进度请在「修复与储物」导出。',
      });
    }
  }

  private prepareWorld(): void {
    const { cycle } = this.save;
    if (cycle.dungeonId !== null) return;
    const dungeonId = drawWorld(cycle.difficulty, this.rng).id;
    this.save = this.saveManager.save({ ...this.save, cycle: { ...cycle, dungeonId } });
  }

  returnToHub(): void {
    this.prepareWorld();
    this.phase = 'hub';
    this.watchOpen = false;
    this.activeNoteModal = null;
    this.clearDungeonRuntime();
  }

  returnToTitle(): boolean {
    if (this.phase !== 'hub') return false;
    this.lastRunResult = null;
    this.toasts = [];
    this.phase = 'title';
    return true;
  }

  toggleWatch(force?: boolean): void {
    if (this.phase !== 'dungeon') return;
    if (this.paused || this.activeNoteModal) return;
    this.watchOpen = force ?? !this.watchOpen;
    if (this.watchOpen) this.cancelBufferedActions();
  }

  private cancelBufferedActions(): void {
    if (!this.player) return;
    this.player.pendingDash = null;
    this.player.pendingAttack = 0;
    this.player.parryWindowTimer = 0;
    this.player.isBlocking = this.player.isAiming = false;
  }

  closeNoteModal(): void {
    this.activeNoteModal = null;
  }

  // --- Main God's Space Economy Commands ---

  private applyTransaction(
    result: EconomyActionResult,
    feedback: 'success' | 'info' | 'repair' = 'success'
  ): boolean {
    if (result.ok) {
      this.save = this.saveManager.save(result.save);
      if (feedback === 'repair') this.events.emit('god_pillar', { kind: 'repair' });
    }
    this.events.emit('toast', {
      level: !result.ok ? 'warning' : feedback === 'info' ? 'info' : 'success',
      text: result.message,
    });
    return result.ok;
  }

  commandChooseTechnique(id: string | null): boolean {
    return this.applyTransaction(chooseTechnique(this.save, id));
  }

  commandSignContract(id: string): boolean {
    return this.applyTransaction(signContract(this.save, id));
  }

  commandBuyBloodline(bloodlineId: string): boolean {
    return this.applyTransaction(buyBloodline(this.save, bloodlineId));
  }

  commandEquipBloodline(bloodlineId: string): boolean {
    return this.applyTransaction(equipBloodline(this.save, bloodlineId), 'info');
  }

  commandBuyWeapon(weaponId: string): boolean {
    return this.applyTransaction(buyWeapon(this.save, weaponId));
  }

  commandEquipWeapon(weaponId: string, slot: 0 | 1): boolean {
    return this.applyTransaction(equipWeapon(this.save, weaponId, slot), 'info');
  }

  commandBuyConsumable(consumableId: string): boolean {
    return this.applyTransaction(buyConsumable(this.save, consumableId));
  }

  commandBuyPassiveItem(passiveItemId: string): boolean {
    return this.applyTransaction(buyPassiveItem(this.save, passiveItemId));
  }

  commandEquipPassiveItem(passiveItemId: string | null, slot: 0 | 1): boolean {
    return this.applyTransaction(equipPassiveItem(this.save, passiveItemId, slot), 'info');
  }

  commandHireAdvisor(): boolean {
    return this.applyTransaction(hireAdvisor(this.save));
  }

  commandUnlockGeneLockTier2(): boolean {
    return this.applyTransaction(unlockGeneLockTier2(this.save), 'repair');
  }

  commandStoreToSafeBox(slotIndex: 0 | 1 | 2 | 3): boolean {
    return this.applyTransaction(storeConsumableToSafeBox(this.save, slotIndex), 'info');
  }

  commandWithdrawOrSellSafeBox(safeBoxIndex: number): boolean {
    return this.applyTransaction(withdrawOrSellSafeBoxItem(this.save, safeBoxIndex));
  }

  commandRepairTrauma(traumaId: TraumaId): boolean {
    return this.applyTransaction(repairTrauma(this.save, traumaId), 'repair');
  }

  commandRepairAllTraumas(): boolean {
    return this.applyTransaction(repairAllTraumas(this.save), 'repair');
  }

  exportSaveJson(): string {
    return this.saveManager.exportJson(this.save);
  }

  importSaveJson(raw: string): boolean {
    const res = this.saveManager.importJson(raw);
    if (res.ok) {
      this.save = res.save;
      if (this.phase === 'hub') this.prepareWorld();
      this.lastRunResult = null;
      this.toasts = [];
      this.events.emit('toast', { level: 'success', text: '存档已导入' });
      return true;
    }
    this.events.emit('toast', { level: 'danger', text: res.error });
    return false;
  }

  // --- Dungeon Lifecycle ---

  retryDungeon(): boolean {
    const last = this.lastRunResult;
    if (this.phase !== 'result' || !last || last.outcome === 'extracted' || last.reincarnationReset) return false;
    // The receipt already charged the revival. Follow the normal world draw
    // and loadout path, retaining only the preference on a matching world.
    const route = this.quest?.committedRoute ?? this.quest?.trackedRoute;
    this.returnToHub();
    this.startDungeon();
    if (route && this.dungeon?.id === last.dungeonId) this.trackRoute(route);
    this.togglePause(true);
    return true;
  }

  startDungeon(): void {
    const { dungeonId, difficulty } = this.save.cycle;
    if (this.phase !== 'hub' || !dungeonId) return;
    const world = DUNGEON_MAP.get(dungeonId);
    if (!world || world.difficulty !== difficulty) return;
    const seed = Math.floor(this.rng() * 0xffffffff);
    this.expedition = createExpedition(seed, this.save.runCount === 0);
    this.paused = false;
    const anomaly = ANOMALIES[this.expedition.anomalyIndex]!;
    const def = structuredClone(world);
    def.briefingTeaser = routeBriefing(def, this.save);
    def.timeLimitSec = Math.round(def.timeLimitSec * anomaly.time);
    for (const item of def.interactables) {
      if (item.kind === 'supply_crate')
        item.lootAmmo = Math.round((item.lootAmmo ?? 18) * anomaly.ammo);
    }
    const surface = def.id === 'abyss_hive' ? buildCity(def, seed) : null;
    this.underground = surface ? def : null;
    this.dungeon = surface?.def ?? def;
    this.nav = new GridNav(this.dungeon.layout, this.dungeon.tileSize);
    this.enemies = [];
    this.enemyProjectiles = [];
    this.grenades = [];
    this.flares = [];
    this.watchOpen = false;
    this.activeNoteModal = null;
    this.toasts = [];
    this.lastRunResult = null;
    this.worldTimeScale = 1;
    this.playerTimeScale = 1;
    this.runElapsedSec = 0;

    // Build player from SaveDataV1 + Bloodline + PassiveItems + Traumas
    const bloodline = getBloodline(this.save.equippedBloodlineId);
    const passiveItemIds = this.save.equippedPassiveItemIds.filter((c): c is string => c !== null);
    const { gridX, gridZ } = this.dungeon.playerSpawn;
    const spawnPos = this.nav.gridToWorldCenter(gridX, gridZ);

    let maxHp = 100 + bloodline.maxHpBonus;
    if (this.save.activeTraumas.includes('bio_infection')) {
      maxHp = Math.round(maxHp * 0.8);
    }

    let maxSanity = 100 + bloodline.maxSanityBonus;
    if (this.save.activeTraumas.includes('yin_curse')) {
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
        reserveAmmo: wDef.magazineSize * (3 + difficulty),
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
      shield: this.save.contracts.includes('courier') ? 45 : 0,
      shieldTimer: this.save.contracts.includes('courier') ? 45 : 0,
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
      consumables: this.save.equippedConsumables.map((s) =>
        s ? { id: s.id, count: s.count } : null
      ) as PlayerState['consumables'],
      useItemTimer: 0,
      useItemSlot: null,
      techniqueId: this.save.equippedTechniqueId,
      techniqueCooldown: 0,
      recall: null,
      hasteTimer: 0,
      stasisTimer: 0,
      catSaveUsed: false,
      canteen: this.save.contracts.includes('canteen'),
      activeSkillCooldown: 0,
      eyeOfHeavenTimer: 0,
      advisorHired: this.save.advisorHired,
      sonarCooldown: 0,
      sonarActiveTimer: 0,
      isAiming: false,
      isBlocking: false,
      parryWindowTimer: 0,
      geneCharge: 0,
      geneLockTier: this.save.geneLockTier,
      geneActiveTimer: 0,
      geneBacklashTimer: 0,
      geneTier2SaveUsed: false,
      footstepTimer: FIRST_HEARING_PULSE,
      bloodlineId: bloodline.id,
      passiveItemIds,
      traumas: [...this.save.activeTraumas],
      newTraumasThisRun: [],
    };

    // Initialize quest & rules
    this.quest = {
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

    this.rules = createRuleEngineState(this.dungeon.ruleIds);
    this.phase = 'dungeon';
    if (surface) {
      this.city = new CitySystem(surface, seed, {
        player: this.player, nav: this.nav, events: this.events, quest: this.quest,
        open: note => { this.activeNoteModal = note; this.cancelBufferedActions(); },
        wave: (at, count, fast) => this.cityWave(at, count, fast),
        noise: ({ x, z }, radius) => {
          alertEnemiesInRadius(this.enemies, x, z, radius, true);
          this.events.emit('sound_ripple', { x, z, radius, source: 'environment', intensity: .9 });
        },
      }, anomaly.ammo);
      this.interactables = this.city.points;
      this.echo = null;
    } else {
      this.interactables = createInteractables(def, this.nav);
      this.echo = createEcho(def.id, seed, this.interactables, this.nav, spawnPos);
    }
    this.spawnEnemiesByTrigger('initial');
    this.events.emit('god_pillar', { kind: 'enter' });
    if (!surface) this.events.emit('toast', {
      level: 'info',
      text: `${def.name} · Tab 切换路线，靠近目标按 F`,
    });
  }

  buyInCity(index: number) {
    const id = this.activeNoteModal?.shopId;
    if (!this.city || this.phase !== 'dungeon' || id === undefined) return '店铺已关闭';
    return this.city.buy(id, index);
  }

  // Commit a one-way transfer only after the player confirms the gate at
  // their feet. Keep the same quest, player, seed and clock across maps.
  descend(): boolean {
    const city = this.city, def = this.underground, p = this.player, q = this.quest;
    const gate = ENTRANCES.find(e => e.id === this.activeNoteModal?.entrance);
    if (this.phase !== 'dungeon' || !city || !def || !p || !q || !gate || !city.available(gate) ||
        city.nearby()?.entity.label !== gate.name || !this.expedition) return false;
    city.stats.entrance = gate.id;
    q.lockdown = {
      active: null, broken: 0, hits: {}, pulse: null, delay: 2,
      contacts: Object.freeze([...city.signatures]),
      layers: city.stats.signed === 9 ? 2 : 3,
    };
    this.city = null;
    this.underground = null;
    this.dungeon = def;
    this.nav = new GridNav(def.layout, def.tileSize);
    const spawn = this.nav.gridToWorldCenter(gate.spawn[0], gate.spawn[1]);
    Object.assign(p, spawn, { vx: 0, vz: 0, isMoving: false, dashTimer: 0, recall: null, footstepTimer: FIRST_HEARING_PULSE });
    this.cancelBufferedActions();
    p.invulnTimer = Math.max(1, p.invulnTimer);
    if (gate.id === 'metro') q.flags.emergencyVent = true;
    if (gate.id === 'medical') {
      p.hp = p.maxHp;
      q.flags.hive_access_code = true;
    }
    if (gate.id === 'freight') {
      p.shield += 60;
      p.shieldTimer = Math.max(p.shieldTimer, 90);
      for (const w of p.weapons) if (w && getWeapon(w.weaponId).magazineSize) w.reserveAmmo += 48;
    }
    this.enemies = [];
    this.grenades = [];
    this.enemyProjectiles = [];
    this.flares = [];
    this.toasts = [];
    this.interactables = createInteractables(def, this.nav);
    this.echo = createEcho(def.id, this.expedition.seed, this.interactables, this.nav, spawn);
    this.rules = createRuleEngineState(def.ruleIds);
    this.spawnEnemiesByTrigger('initial');
    this.activeNoteModal = null;
    this.events.emit('god_pillar', { kind: 'enter' });
    this.events.emit('toast', { level: 'info', text: '蜂巢地下七层 · ' + gate.benefit });
    this.events.emit('toast', { level: 'warning', text: '“七号还活着。” 系统封锁中，接入任意两座共振柱。' });
    return true;
  }

  private cityWave(at: { x: number; z: number }, count: number, fast: boolean) {
    const nav = this.nav!, city = this.city!, p = this.player!;
    const spawns: EnemySpawn[] = [];
    for (let i = 0; i < 36 && spawns.length < count && this.enemies.length + spawns.length < 46; i++) {
      const angle = city.rng() * Math.PI * 2;
      const { gx, gz } = nav.worldToGrid(at.x + 14 * Math.cos(angle), at.z + 14 * Math.sin(angle));
      const pos = nav.gridToWorldCenter(gx, gz);
      if (!nav.isWalkable(gx, gz) || Math.hypot(pos.x - p.x, pos.z - p.z) < 8 ||
          spawns.some(s => s.gridX === gx && s.gridZ === gz)) continue;
      spawns.push({ id: 'street_wave', gridX: gx, gridZ: gz, roomName: city.location(pos),
        enemyId: fast && !spawns.length ? 'zombie_stalker' : 'zombie_normal', spawnTrigger: 'side_quest' });
    }
    this.spawnEnemiesByTrigger('side_quest', spawns, at);
  }

  trackRoute(id: RouteId): boolean {
    if (this.phase !== 'dungeon' || !this.quest || this.quest.committedRoute || this.activeNoteModal) return false;
    this.quest.trackedRoute = id;
    refreshExtraction(this.quest);
    return true;
  }

  startEcho(): boolean {
    if (
      this.phase !== 'dungeon' ||
      !this.player ||
      !this.quest ||
      this.quest.extractionActive ||
      this.quest.committedRoute ||
      this.activeNoteModal ||
      this.echo?.status !== 'available'
    ) return false;

    this.echo.status = 'active';
    this.events.emit('echo', { status: 'active', progress: 0, x: this.player.x, z: this.player.z });
    this.events.emit('toast', {
      level: 'info',
      text: `追迹开始 · 前往${this.echo.stages[0]!.roomName}，靠近标记收录回声。`,
    });
    return true;
  }

  private spawnEnemiesByTrigger(trigger: EnemySpawn['spawnTrigger'], wave?: EnemySpawn[], investigate?: { x: number; z: number }): void {
    if (!this.dungeon || !this.nav) return;
    for (const sp of wave ?? this.dungeon.spawns) {
      if (sp.spawnTrigger !== trigger) continue;
      const eDef = getEnemy(sp.enemyId);
      let pos = this.nav.gridToWorldCenter(sp.gridX, sp.gridZ);
      // Keep hand-authored encounters in their rooms, vary only reachable nearby floor cells.
      if (
        !this.city && trigger === 'initial' &&
        (this.save.runCount > 0 || Math.hypot(pos.x - this.player!.x, pos.z - this.player!.z) < 9)
      ) {
        const room = this.dungeon.rooms.find(r => r.name === sp.roomName)!;
        const candidates = [];
        for (let dz = -2; dz <= 2; dz++)
          for (let dx = -2; dx <= 2; dx++) {
            const gx = sp.gridX + dx,
              gz = sp.gridZ + dz;
            const candidate = this.nav.gridToWorldCenter(gx, gz);
            if (
              this.nav.getTile(gx, gz) === 'floor' &&
              gx >= room.x && gx < room.x + room.w && gz >= room.z && gz < room.z + room.h &&
              !this.enemies.some(e => e.x === candidate.x && e.z === candidate.z) &&
              !this.interactables.some(i => i.gridX === gx && i.gridZ === gz) &&
              this.nav.hasLineOfSight(pos.x, pos.z, candidate.x, candidate.z) &&
              Math.hypot(candidate.x - this.player!.x, candidate.z - this.player!.z) >= 9
            )
              candidates.push(candidate);
          }
        if (candidates.length) pos = candidates[Math.floor(this.rng() * candidates.length)]!;
      }
      const hpMult = this.expedition ? ANOMALIES[this.expedition.anomalyIndex]!.hp : 1;
      this.enemies.push({
        id: `${sp.id}_${this.nextIdCounter++}`,
        defId: eDef.id,
        x: pos.x,
        z: pos.z,
        vx: 0,
        vz: 0,
        facingAngle: Math.PI / 2,
        radius: eDef.radius,
        hp: Math.round(eDef.maxHp * hpMult),
        maxHp: Math.round(eDef.maxHp * hpMult),
        state: trigger === 'initial' ? 'idle' : eDef.tier === 'boss' ? 'chase' : 'alert',
        alertTargetX: investigate?.x ?? this.player?.x ?? pos.x,
        alertTargetZ: investigate?.z ?? this.player?.z ?? pos.z,
        searchRemaining: investigate ? 10 : undefined,
        attackCooldown: 0.4,
        windupTimer: 0,
        stunTimer: 0,
        slowTimer: 0,
        path: [],
        repathTimer: 0,
        stepTimer: 0.5,
        specialCooldown: 3.0,
        rangedCooldown: 1.2,
        dashCooldown: 2.0,
        geneActiveTimer: 0,
        geneUsed: false,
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
      city: this.city,
      enemies: this.enemies,
      enemyProjectiles: this.enemyProjectiles,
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
          const res = checkRedCandleActionViolation(
            this.rules,
            this.createCombatContext(),
            this.events
          );
          if (res.playerDied) {
            this.finishRun('died');
          }
        }
      },
      nextEntityId: () => `ent_${this.nextIdCounter++}`,
    };
  }

  togglePause(force?: boolean): void {
    if (this.phase !== 'dungeon') return;
    this.paused = force ?? !this.paused;
    if (this.paused) {
      this.watchOpen = false;
      this.cancelBufferedActions();
    }
  }

  // --- Main Fixed-Step Tick ---

  tick(rawDt: number, input: InputState): void {
    const dt = Math.max(0, Math.min(rawDt, 0.05));

    // Freeze the countdown and unread notifications beneath blocking overlays.
    if (this.activeNoteModal || this.paused) {
      clearOneShotInputs(input);
      return;
    }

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

    this.runElapsedSec += dt;
    // The watch remains slow motion, but no held combat input leaks through its UI.
    if (this.watchOpen) {
      clearOneShotInputs(input);
      input = { ...createEmptyInput(), aimX: input.aimX, aimZ: input.aimZ };
    }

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

    // Player movement (with footsteps alerting nearby enemies!)
    // Apply the new stance before reading RMB, even when both buttons
    // arrive on the same frame. Never carry a parry into the next slot.
    if (input.switchWeaponPressed && this.player.weapons[1]) {
      const p = this.player;
      p.activeWeaponSlot = p.activeWeaponSlot === 0 ? 1 : 0;
      p.reloadTimer = p.reloadDuration = p.pendingAttack = p.parryWindowTimer = 0;
      p.fireCooldown = .15;
    }
    const acousticRule = this.rules.activeRules.includes('acoustic_horde');
    updatePlayerMovement(this.player, input, this.nav, playerDt, this.events, (x, z, r) => {
      if (!this.city?.quietStreets) alertEnemiesInRadius(this.enemies, x, z, r, acousticRule);
    }, !!this.city);

    // Interact (F)
    const questCallbacks: QuestCallbacks = {
      spawnWave: trigger => this.spawnEnemiesByTrigger(trigger),
      alertEnemiesAt: (x, z, radius) => alertEnemiesInRadius(this.enemies, x, z, radius, acousticRule),
      onOpenNote: (note) => {
        this.activeNoteModal = note;
        this.cancelBufferedActions();
      },
      onExtractionComplete: () => this.finishRun('extracted'),
    };

    if (input.interactPressed && this.city) {
      this.city.interact(input.sneak || this.player.isSneaking);
    } else if (input.interactPressed) {
      performInteract(
        this.dungeon,
        this.player,
        this.interactables,
        this.quest,
        this.nav,
        this.events,
        questCallbacks
      );
    }

    if (this.phase !== 'dungeon' || this.activeNoteModal) {
      clearOneShotInputs(input);
      return;
    }

    // Combat & Consumables
    const combatCtx = this.createCombatContext();
    if (this.echo?.status === 'active') {
      updateEcho(this.echo, worldDt, this.player, this.nav, this.events, combatCtx.alertEnemiesAt);
    }
    updateCombat(combatCtx, input, playerDt, worldDt);

    if (this.phase !== 'dungeon') {
      clearOneShotInputs(input);
      return;
    }

    this.city?.tick(worldDt, input.fireDown || input.firePressed);

    // Enemies AI & Rival Projectiles
    const candle = this.rules.redCandle;
    const stillness = (candle.phase === 'active' && !candle.violatedThisCycle) ||
      (this.dungeon.id === 'huaiyin_manor' && this.quest.committedRoute === 'alternate');
    const enemyRes = updateEnemies(combatCtx, worldDt, this.events, stillness);
    if (enemyRes.playerDied) {
      this.finishRun('died');
      clearOneShotInputs(input);
      return;
    }

    const projRes = updateEnemyProjectiles(combatCtx, worldDt);
    if (projRes.playerDied) {
      this.finishRun('died');
      clearOneShotInputs(input);
      return;
    }

    // World Rules (viral air, red candle, sanity erosion)
    const ruleRes = updateRuleSystem(this.rules, combatCtx, this.nav, worldDt, this.events);
    if (ruleRes.playerDied || (this.quest.lockdown && updateLockdown(combatCtx, this.dungeon, this.interactables, worldDt))) {
      this.finishRun('died');
      clearOneShotInputs(input);
      return;
    }

    // Quest & Countdown timers
    const questRes = updateQuestTimers(
      this.dungeon,
      this.player,
      this.nav,
      this.interactables,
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

  finishRun(outcome: RunResult['outcome']): void {
    if (this.phase !== 'dungeon' || !this.dungeon || !this.expedition || !this.player || !this.quest) return;

    const { result, nextSave } = settleRun({
      outcome,
      save: this.save,
      dungeon: this.dungeon,
      expedition: this.expedition,
      player: this.player,
      quest: this.quest,
      echo: this.echo,
      elapsedSec: this.runElapsedSec,
    });
    this.save = this.saveManager.save(nextSave);
    this.lastRunResult = result;
    this.watchOpen = false;
    this.activeNoteModal = null;
    this.paused = false;
    this.phase = 'result';
    if (outcome === 'extracted') this.events.emit('god_pillar', { kind: 'extract' });
  }

  getCurrentRoomName(): string {
    if (!this.dungeon || !this.nav || !this.player) return '主神空间';
    if (this.city) return this.city.location(this.player);
    const { gx, gz } = this.nav.worldToGrid(this.player.x, this.player.z);
    for (const r of this.dungeon.rooms) {
      if (gx >= r.x && gx < r.x + r.w && gz >= r.z && gz < r.z + r.h) {
        return r.name;
      }
    }
    // Check 1-tile doorway threshold so stepping on a door doesn't flash the dungeon name
    for (const r of this.dungeon.rooms) {
      if (gx >= r.x - 1 && gx <= r.x + r.w && gz >= r.z - 1 && gz <= r.z + r.h) {
        return `${r.name} · 门廊`;
      }
    }
    return '连接通道';
  }

  getSnapshot(): WorldSnapshot {
    const nearby = this.city ? this.city.nearby() :
      this.player && this.quest
        ? findNearbyInteractable(this.player, this.interactables, this.quest, this.nav ?? undefined)
        : null;

    const bossEntity = this.enemies.find((e) => getEnemy(e.defId).tier === 'boss');
    const activeBoss = bossEntity
      ? {
          name: getEnemy(bossEntity.defId).name,
          tell: bossEntity.tell && { ...bossEntity.tell },
          hp: bossEntity.hp,
          maxHp: bossEntity.maxHp,
        }
      : null;

    return {
      paused: this.paused,
      expedition: this.expedition ? { ...this.expedition } : null,
      echo: this.echo ? { ...this.echo, stages: this.echo.stages.map((stage) => ({ ...stage })) } : null,
      phase: this.phase,
      save: this.save,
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
            spirit: Math.floor(this.player.spirit),
            maxSpirit: this.player.maxSpirit,
            sanity: Math.round(this.player.sanity),
            maxSanity: this.player.maxSanity,
            viralToxin: Math.round(this.player.viralToxin),
            isSneaking: this.player.isSneaking,
            nearbyThreat: nearbyThreat(this.player, this.enemies),
            dashCooldown: this.player.dashCooldown,
            dashReady: this.player.dashCooldown <= 0 && this.player.stamina >= DASH_STAMINA_COST,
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
            perfectReloadUsed: this.player.perfectReloadUsed,
            consumables: this.player.consumables.map((s) =>
              s ? { ...s } : null
            ) as PlayerState['consumables'],
            useItemProgress: this.player.useItemTimer > 0 ? 1 - this.player.useItemTimer / 1.2 : 0,
            geneCharge: Math.round(this.player.geneCharge),
            geneLockTier: this.player.geneLockTier,
            geneActiveSec: Number(this.player.geneActiveTimer.toFixed(1)),
            geneBacklashSec: Number(this.player.geneBacklashTimer.toFixed(1)),
            techniqueId: this.player.techniqueId,
            techniqueCooldown: Math.ceil(this.player.techniqueCooldown),
            recallSec: Math.ceil(this.player.recall?.remaining ?? 0),
            hasteSec: Math.ceil(this.player.hasteTimer),
            stasisSec: Math.ceil(this.player.stasisTimer),
            activeSkillCooldown: Number(this.player.activeSkillCooldown.toFixed(1)),
            eyeOfHeavenSec: Number(this.player.eyeOfHeavenTimer.toFixed(1)),
            advisorHired: this.player.advisorHired,
            sonarCooldown: Number(this.player.sonarCooldown.toFixed(1)),
            sonarActiveSec: Number(this.player.sonarActiveTimer.toFixed(1)),
            isAiming: this.player.isAiming,
            isBlocking: this.player.isBlocking,
            parryWindowLeft: this.player.isBlocking ? this.player.parryWindowTimer /
              parryDuration((this.player.weapons[this.player.activeWeaponSlot] ?? this.player.weapons[0]).weaponId) : 0,
            passiveItemIds: [...this.player.passiveItemIds],
            traumas: [...this.player.traumas],
            newTraumasThisRun: [...this.player.newTraumasThisRun],
          }
        : null,
      quest: this.quest
        ? {
            ...this.quest,
            cityRecord: this.quest.cityRecord && { ...this.quest.cityRecord },
            lockdown: this.quest.lockdown && {
              ...this.quest.lockdown, hits: { ...this.quest.lockdown.hits },
              pulse: this.quest.lockdown.pulse && { ...this.quest.lockdown.pulse },
            },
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
      toasts: this.toasts.map((t) => ({
        id: t.id,
        level: t.level,
        text: t.text,
      })),
    };
  }

  private clearDungeonRuntime(): void {
    this.paused = false;
    this.expedition = null;
    this.echo = null;
    this.toasts = [];
    this.worldTimeScale = 1;
    this.playerTimeScale = 1;
    this.dungeon = null;
    this.city = null;
    this.underground = null;
    this.nav = null;
    this.player = null;
    this.enemies = [];
    this.enemyProjectiles = [];
    this.grenades = [];
    this.flares = [];
    this.interactables = [];
    this.quest = null;
    this.rules = null;
  }
}
