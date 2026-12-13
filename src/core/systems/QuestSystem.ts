import { hasPassiveItemEffect } from './PassiveItemEffects';
import { getBloodline, getWeapon, type DungeonDef, type SideQuestDef } from '@/data/index';
import type { EventBus } from '../EventBus';
import { dist } from '../math/vec2';
import type { GridCoord, GridNav } from '../nav/GridNav';
import type {
  InteractableEntity,
  LoreNoteEntry,
  PlayerState,
  QuestRuntimeState,
} from '../types';
import { addSideQuests } from './EconomySystem';

export const INTERACT_RANGE = 2.4;

const verbs: Partial<Record<InteractableEntity['kind'], string>> = {
  generator: '重启',
  copper_coin: '拾取',
  brake_lock: '解除',
  black_box: '取走',
  supply_crate: '搜索',
  lore_note: '阅读',
  clue_letter: '阅读',
  terminal: '接入',
  sample_case: '开启',
};

export interface QuestCallbacks {
  onSpawnExtractionWave: () => void;
  onOpenNote: (note: LoreNoteEntry) => void;
  onExtractionComplete: () => void;
}

export function createInteractables(dungeon: DungeonDef, nav: GridNav): InteractableEntity[] {
  const items: InteractableEntity[] = dungeon.interactables.map((item) => ({
    ...item,
    ...nav.gridToWorldCenter(item.gridX, item.gridZ),
    completed: false,
  }));

  // One straight stretch of D tiles is a single door. Its interaction point,
  // renderer, collision and line of sight must agree on the whole span.
  let doorSeq = 1;
  for (let gz = 0; gz < nav.height; gz++) {
    for (let gx = 0; gx < nav.width; gx++) {
      if (nav.getTile(gx, gz) !== 'door') continue;
      if (nav.getTile(gx - 1, gz) === 'door' || nav.getTile(gx, gz - 1) === 'door') continue;
      const dx = nav.getTile(gx + 1, gz) === 'door' ? 1 : 0;
      const dz = 1 - dx;
      const doorTiles: GridCoord[] = [{ gx, gz }];
      for (let i = 1; nav.getTile(gx + i * dx, gz + i * dz) === 'door'; i++) {
        doorTiles.push({ gx: gx + i * dx, gz: gz + i * dz });
      }
      const end = doorTiles.at(-1)!;
      items.push({
        id: `door_${doorSeq++}`,
        kind: 'door',
        label: dungeon.id === 'huaiyin_manor' ? '朱漆木门' : '气密隔离门',
        ...nav.gridToWorldCenter((gx + end.gx) / 2, (gz + end.gz) / 2),
        gridX: gx,
        gridZ: gz,
        doorTiles,
        doorOpen: true,
        roomName: dungeon.name,
        completed: false,
      });
    }
  }
  return items;
}

function overlapsDoor(player: PlayerState, item: InteractableEntity, nav: GridNav): boolean {
  const half = nav.tileSize / 2;
  return item.doorTiles?.some(({ gx, gz }) => {
    const tile = nav.gridToWorldCenter(gx, gz);
    const dx = Math.max(0, Math.abs(player.x - tile.x) - half);
    const dz = Math.max(0, Math.abs(player.z - tile.z) - half);
    return Math.hypot(dx, dz) < player.radius;
  }) ?? false;
}

export function findNearbyInteractable(
  player: PlayerState,
  interactables: readonly InteractableEntity[],
  quest: QuestRuntimeState,
  nav?: GridNav
): {
  entity: InteractableEntity;
  locked: boolean;
  hint: string;
} | null {
  let best: InteractableEntity | null = null;
  let bestDist = INTERACT_RANGE;

  for (const item of interactables) {
    if (
      item.completed &&
      item.kind !== 'extraction' &&
      item.kind !== 'lore_note' &&
      item.kind !== 'door'
    ) {
      continue;
    }
    if (item.kind === 'extraction' && quest.extractionActive && quest.extractionRemainingSec > 0) {
      continue;
    }
    const d = dist(player.x, player.z, item.x, item.z);
    if (d > bestDist) continue;
    if (nav && item.kind === 'door' && !item.doorOpen) {
      // Interacting with the door face is allowed, reaching through a wall is not.
      const hit = nav.raycastWall(player.x, player.z, item.x - player.x, item.z - player.z, d);
      const tile = nav.worldToGrid(hit.x, hit.z);
      if (!item.doorTiles?.some(({ gx, gz }) => gx === tile.gx && gz === tile.gz)) continue;
    } else if (nav && !nav.hasLineOfSight(player.x, player.z, item.x, item.z)) {
      continue;
    }
    bestDist = d;
    best = item;
  }

  if (!best) return null;

  let locked = false;
  let hint = `[F] ${verbs[best.kind] ?? '使用'} ${best.label}`;

  if (best.requiresFlag && !quest.flags[best.requiresFlag]) {
    locked = true;
    hint = '先到保安警卫室读取门禁密码';
  } else if (best.kind === 'door') {
    if (nav && best.doorOpen && overlapsDoor(player, best, nav)) {
      locked = true;
      hint = '退出门框后可关门';
    } else {
      hint = `[F] ${best.doorOpen ? '关闭' : '开启'} ${best.label}`;
    }
  } else if (best.kind === 'extraction') {
    if (!quest.mainReadyToExtract) {
      locked = true;
      hint = `完成主线后可撤离 · ${quest.mainObjectiveProgress}/${quest.mainObjectiveTarget}`;
    } else if (quest.extractionActive) {
      hint = '[F] 进入光柱撤离';
    } else if (quest.flags['manor_truth_revealed']) {
      hint = '[F] 焚信超度 · 避开新娘，8 秒后撤离';
    } else {
      hint = `[F] 启动撤离 · 坚守 ${quest.extractionRemainingSec} 秒`;
    }
  }

  return { entity: best, locked, hint };
}

export function performInteract(
  dungeon: DungeonDef,
  player: PlayerState,
  interactables: InteractableEntity[],
  quest: QuestRuntimeState,
  nav: GridNav,
  events: EventBus,
  callbacks: QuestCallbacks
): boolean {
  const nearby = findNearbyInteractable(player, interactables, quest, nav);
  if (!nearby) return false;

  const item = nearby.entity;
  if (nearby.locked) {
    events.emit('toast', { level: 'warning', text: nearby.hint });
    return false;
  }

  events.emit('interact', {
    id: item.id,
    kind: item.kind,
    x: item.x,
    z: item.z,
    label: item.label,
  });

  switch (item.kind) {
    case 'door': {
      const nextOpen = !item.doorOpen;
      item.doorOpen = nextOpen;
      for (const { gx, gz } of item.doorTiles ?? []) {
        nav.setDoorClosed(gx, gz, !nextOpen);
      }
      events.emit('door_toggle', { x: item.x, z: item.z, open: nextOpen });
      events.emit('sound_ripple', {
        x: item.x,
        z: item.z,
        radius: 5.5,
        source: 'environment',
        intensity: 0.6,
      });
      events.emit('toast', {
        level: 'info',
        text: nextOpen ? `${item.label}已开启` : `${item.label}已关闭，视线被阻断`,
      });
      return true;
    }

    case 'generator':
    case 'copper_coin':
    case 'brake_lock': {
      item.completed = true;
      quest.mainObjectiveProgress += 1;
      events.emit('sound_ripple', {
        x: item.x,
        z: item.z,
        radius: item.kind === 'copper_coin' ? 4 : 13,
        source: 'environment',
        intensity: 0.9,
      });
      if (quest.mainObjectiveProgress >= quest.mainObjectiveTarget) {
        quest.mainReadyToExtract = true;
        const doneMsg =
          item.kind === 'generator'
            ? '电力恢复，返回中央电梯大厅启动撤离'
            : item.kind === 'copper_coin'
              ? '铜钱已集齐，返回正堂香案镇煞'
              : '制动锁已解除，前往车头控制室接管列车';
        events.emit('toast', { level: 'success', text: doneMsg });
      } else {
        events.emit('toast', {
          level: 'info',
          text: `主线 ${quest.mainObjectiveProgress}/${quest.mainObjectiveTarget} · ${item.label}`,
        });
      }
      return true;
    }

    case 'terminal': {
      item.completed = true;
      if (item.setsFlag) quest.flags[item.setsFlag] = true;
      if (item.noteTitle && item.noteBody) {
        const entry: LoreNoteEntry = {
          id: item.id,
          title: item.noteTitle,
          body: item.noteBody,
          roomName: item.roomName,
        };
        recordNote(quest, entry);
        callbacks.onOpenNote(entry);
      }
      events.emit('toast', {
        level: 'success',
        text: '已获门禁密钥，可开启东区隔离室保险柜',
      });
      return true;
    }

    case 'sample_case': {
      item.completed = true;
      if (item.setsFlag) quest.flags[item.setsFlag] = true;
      quest.pendingSafeBoxLoots.push('T-01 原液样本');
      const sq = dungeon.sideQuests.find((q) => q.id === 'hive_t01_sample');
      if (sq) {
        completeSideQuest(quest, sq, events);
      }
      return true;
    }

    case 'black_box': {
      item.completed = true;
      if (item.setsFlag) quest.flags[item.setsFlag] = true;
      quest.pendingSafeBoxLoots.push('列车加密黑匣子');
      const sq = dungeon.sideQuests.find((q) => q.id === 'express_black_box');
      if (sq) {
        completeSideQuest(quest, sq, events);
      }
      return true;
    }

    case 'supply_crate': {
      item.completed = true;
      const pts = (item.lootPoints ?? 150) + (hasPassiveItemEffect(player, 'box_bonus') ? 45 : 0);
      const salvaged = getBloodline(player.bloodlineId).passiveEffects.includes('scavenger');
      if (salvaged) player.spirit = Math.min(player.maxSpirit, player.spirit + 25);
      if (player.canteen) player.sanity = Math.min(player.maxSanity, player.sanity + 10);
      const ammo = item.lootAmmo ?? 18;
      const healing = (item.lootHeal ?? 0) + (player.canteen ? 15 : 0);
      const restored = Math.min(player.maxHp - player.hp, healing);
      player.hp += restored;
      if (restored > 0) events.emit('heal', { x: player.x, z: player.z, amount: restored });
      quest.pointsEarnedInRun += pts;
      let resupplied = false;
      for (const w of player.weapons) {
        if (!w || !getWeapon(w.weaponId).magazineSize) continue;
        w.reserveAmmo += ammo;
        resupplied = true;
      }
      events.emit('toast', {
        level: 'success',
        text: `奖励点 +${pts}` + (resupplied ? ` · 备用弹药 +${ammo}` : '') +
          (restored ? ` · 生命 +${restored}` : '') +
          (salvaged ? ' · 回收灵力' : '') + (player.canteen ? ' · 享用热饭' : ''),
      });
      return true;
    }

    case 'clue_letter': {
      item.completed = true;
      quest.lettersCollected += 1;
      if (item.noteTitle && item.noteBody) {
        const entry: LoreNoteEntry = {
          id: item.id,
          title: item.noteTitle,
          body: item.noteBody,
          roomName: item.roomName,
        };
        recordNote(quest, entry);
        callbacks.onOpenNote(entry);
      }
      if (quest.lettersCollected >= 3) {
        quest.flags['manor_truth_revealed'] = true;
        events.emit('toast', {
          level: 'success',
          text: '书信已集齐，带齐铜钱可在正堂焚信超度',
        });
      } else {
        events.emit('toast', {
          level: 'info',
          text: `发现残缺书信 (${quest.lettersCollected}/3)`,
        });
      }
      return true;
    }

    case 'lore_note': {
      if (item.noteTitle && item.noteBody) {
        const entry: LoreNoteEntry = {
          id: item.id,
          title: item.noteTitle,
          body: item.noteBody,
          roomName: item.roomName,
        };
        recordNote(quest, entry);
        callbacks.onOpenNote(entry);
      }
      return true;
    }

    case 'extraction': {
      if (!quest.extractionActive) {
        // Peaceful exorcism branch in Huaiyin Manor when all 3 clue letters are collected!
        if (dungeon.id === 'huaiyin_manor' && quest.flags['manor_truth_revealed']) {
          quest.extractionActive = true;
          quest.extractionRemainingSec = 8;
          events.emit('extraction_start', { holdSec: 8 });
          const sq = dungeon.sideQuests.find((q) => q.id === 'manor_red_letters');
          if (sq) {
            completeSideQuest(quest, sq, events);
          }
          events.emit('toast', {
            level: 'success',
            text: '纸灰中传来沈晚晴的叹息。8 秒后生门大开。',
          });
          return true;
        }

        quest.extractionActive = true;
        quest.extractionRemainingSec = dungeon.extractionHoldSec;
        events.emit('extraction_start', { holdSec: dungeon.extractionHoldSec });
        const waveMsg =
          dungeon.id === 'abyss_hive'
            ? '电梯已启动，暴君·零号正在逼近'
            : dungeon.id === 'zero_express'
              ? '孤狼·K 登上列车，守住驾驶台'
              : '镇煞阵已启，冥婚新娘现身';
        events.emit('toast', { level: 'danger', text: waveMsg });
        callbacks.onSpawnExtractionWave();
      } else if (quest.extractionRemainingSec <= 0) {
        callbacks.onExtractionComplete();
      }
      return true;
    }

    default:
      return false;
  }
}

export function updateQuestTimers(
  dungeon: DungeonDef,
  player: PlayerState,
  nav: GridNav,
  quest: QuestRuntimeState,
  worldDt: number,
  events: EventBus,
  callbacks: QuestCallbacks
): { timedOut: boolean } {
  // Check boss kill side quests
  if (
    quest.bossesKilled.includes('tyrant_zero') &&
    !quest.completedSideQuestIds.includes('hive_kill_tyrant')
  ) {
    const sq = dungeon.sideQuests.find((q) => q.id === 'hive_kill_tyrant');
    if (sq) completeSideQuest(quest, sq, events);
  }
  if (
    quest.bossesKilled.includes('ghost_bride') &&
    !quest.completedSideQuestIds.includes('manor_slay_bride')
  ) {
    const sq = dungeon.sideQuests.find((q) => q.id === 'manor_slay_bride');
    if (sq) completeSideQuest(quest, sq, events);
  }
  if (
    quest.bossesKilled.includes('rival_wolf_k') &&
    !quest.completedSideQuestIds.includes('express_kill_rival')
  ) {
    quest.pendingSafeBoxLoots.push('孤狼战利品芯片');
    const sq = dungeon.sideQuests.find((q) => q.id === 'express_kill_rival');
    if (sq) completeSideQuest(quest, sq, events);
  }

  // Obliteration countdown
  quest.timeRemainingSec = Math.max(0, quest.timeRemainingSec - worldDt);
  if (quest.timeRemainingSec <= 0) {
    return { timedOut: true };
  }

  // Extraction holdout timer
  if (quest.extractionActive) {
    const prev = quest.extractionRemainingSec;
    quest.extractionRemainingSec = Math.max(0, quest.extractionRemainingSec - worldDt);
    if (prev > 0 && quest.extractionRemainingSec === 0) {
      events.emit('toast', {
        level: 'success',
        text: '踏入光柱，返回主神空间',
      });
    }
    if (quest.extractionRemainingSec === 0) {
      const tile = nav.getTileAtWorld(player.x, player.z);
      if (tile === 'extraction') {
        callbacks.onExtractionComplete();
      }
    }
  }

  return { timedOut: false };
}

export function completeSideQuest(
  quest: QuestRuntimeState,
  sq: SideQuestDef,
  events: EventBus
): void {
  if (quest.completedSideQuestIds.includes(sq.id)) return;
  quest.completedSideQuestIds.push(sq.id);
  quest.sideQuestsEarnedInRun = addSideQuests(
    quest.sideQuestsEarnedInRun,
    sq.rewardSideQuest.rank,
    sq.rewardSideQuest.count
  );
  events.emit('toast', {
    level: 'success',
    text: `${sq.name.replace('隐藏支线：', '')} · 撤离后 +${sq.rewardPoints} 点，${sq.rewardSideQuest.rank} 级支线 ×${sq.rewardSideQuest.count}`,
  });
}

function recordNote(quest: QuestRuntimeState, entry: LoreNoteEntry): void {
  if (!quest.discoveredNotes.some((n) => n.id === entry.id)) {
    quest.discoveredNotes.push(entry);
  }
}
