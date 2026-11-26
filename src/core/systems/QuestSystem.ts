import { type DungeonDef, type SideQuestDef } from '@/data/index';
import type { EventBus } from '../EventBus';
import { dist } from '../math/vec2';
import type { GridNav } from '../nav/GridNav';
import type {
  InteractableEntity,
  LoreNoteEntry,
  PlayerState,
  QuestRuntimeState,
} from '../types';
import { addSideQuests } from './EconomySystem';

export const INTERACT_RANGE = 2.4;

export interface QuestCallbacks {
  onSpawnExtractionWave: () => void;
  onOpenNote: (note: LoreNoteEntry) => void;
  onExtractionComplete: () => void;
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
    const d = dist(player.x, player.z, item.x, item.z);
    if (nav && item.kind !== 'door' && !nav.hasLineOfSight(player.x, player.z, item.x, item.z)) continue;
    if (d <= bestDist) {
      bestDist = d;
      best = item;
    }
  }

  if (!best) return null;

  let locked = false;
  let hint = `[F] 交互：${best.label}`;

  if (best.requiresFlag && !quest.flags[best.requiresFlag]) {
    locked = true;
    hint = `已锁定：需要先在【保安警卫室】终端读取门禁密码`;
  } else if (best.kind === 'door') {
    hint = best.doorOpen ? `[F] 关闭 ${best.label}（阻断追兵与视线）` : `[F] 开启 ${best.label}`;
  } else if (best.kind === 'extraction') {
    if (!quest.mainReadyToExtract) {
      locked = true;
      hint = `尚未达成主线条件 (${quest.mainObjectiveProgress}/${quest.mainObjectiveTarget})`;
    } else if (quest.extractionActive) {
      hint =
        quest.extractionRemainingSec > 0
          ? `撤离程序启动中... 剩余 ${Math.ceil(quest.extractionRemainingSec)} 秒`
          : `[F] 立即踏入主神光柱撤离！`;
    } else if (quest.flags['manor_truth_revealed']) {
      hint = `[F] 发动【红妆超度仪式】（持三封书信和平破局，免战新娘！）`;
    } else {
      hint = `[F] 启动${best.label}（开始坚守撤离）`;
    }
  } else if (best.kind === 'generator') {
    hint = `[F] 重启 ${best.label}`;
  } else if (best.kind === 'copper_coin') {
    hint = `[F] 拾取 ${best.label}`;
  } else if (best.kind === 'brake_lock') {
    hint = `[F] 解除 ${best.label}`;
  } else if (best.kind === 'black_box') {
    hint = `[F] 夺取 ${best.label}（隐藏支线）`;
  } else if (best.kind === 'supply_crate') {
    hint = `[F] 搜刮 ${best.label}`;
  } else if (best.kind === 'lore_note' || best.kind === 'clue_letter') {
    hint = `[F] 检视 ${best.label}`;
  } else if (best.kind === 'terminal') {
    hint = `[F] 接入 ${best.label}`;
  } else if (best.kind === 'sample_case') {
    hint = `[F] 开启保险柜并盗取【T-01 原液样本】`;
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
      if (!nextOpen && item.gridX !== undefined && item.gridZ !== undefined) {
        // Prevent closing a door directly on top of the player
        const pTile = nav.worldToGrid(player.x, player.z);
        if (pTile.gx === item.gridX && pTile.gz === item.gridZ) {
          events.emit('toast', { level: 'warning', text: '请先退离门框再关闭气密门！' });
          return false;
        }
      }
      item.doorOpen = nextOpen;
      if (item.gridX !== undefined && item.gridZ !== undefined) {
        nav.setDoorClosed(item.gridX, item.gridZ, !nextOpen);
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
        text: nextOpen ? `已开启 ${item.label}` : `已闭锁 ${item.label}（可阻挡视线与追兵）`,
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
            ? '3/3 备用发电机已全部重启！速回【中央电梯大厅】启动撤离！'
            : item.kind === 'copper_coin'
              ? '3/3 镇魂铜钱已集齐！速回【正堂香案】安放镇煞！'
              : '3/3 紧急制动锁已全部解除！速往【车头控制室】接管列车！';
        events.emit('toast', { level: 'success', text: doneMsg });
      } else {
        events.emit('toast', {
          level: 'info',
          text: `主线进度更新：${quest.mainObjectiveProgress}/${quest.mainObjectiveTarget}（${item.label}）`,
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
        text: '门禁密钥已写入主神腕表！东区隔离禁区保险柜已解锁。',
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
      const pts = item.lootPoints ?? 150;
      const ammo = item.lootAmmo ?? 18;
      quest.pointsEarnedInRun += pts;
      for (const w of player.weapons) {
        if (w) {
          w.reserveAmmo += ammo;
        }
      }
      events.emit('toast', {
        level: 'success',
        text: `搜刮成功：+${pts} 奖励点，全武器备用弹药 +${ammo} 发！`,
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
          text: '3/3 冥婚真相书信已集齐！携铜钱回【正堂香案】可直接发动【和平超度】，免去死战！',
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
            text: '你高诵沈晚晴真名焚信超度！怨灵执念尽散，生门开启——8 秒后平安回归！',
          });
          return true;
        }

        quest.extractionActive = true;
        quest.extractionRemainingSec = dungeon.extractionHoldSec;
        events.emit('extraction_start', { holdSec: dungeon.extractionHoldSec });
        const waveMsg =
          dungeon.id === 'abyss_hive'
            ? `中央电梯已启动！坚守 ${dungeon.extractionHoldSec} 秒——警报：【暴君·零号】正在逼近！`
            : dungeon.id === 'zero_express'
              ? `主神公告：敌对轮回者【孤狼·K】已降临车厢！坚守 ${dungeon.extractionHoldSec} 秒或将其斩杀！`
              : `正堂镇煞阵已启！坚守 ${dungeon.extractionHoldSec} 秒——【冥婚新娘】现身！`;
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
        text: '主神回归光柱已降临！踏入撤离区域即可完成结算回归！',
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

function completeSideQuest(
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
    text: `达成【${sq.name}】！奖励 ${sq.rewardSideQuest.rank} 级支线剧情 ×${sq.rewardSideQuest.count} + ${sq.rewardPoints} 奖励点！`,
  });
}

function recordNote(quest: QuestRuntimeState, entry: LoreNoteEntry): void {
  if (!quest.discoveredNotes.some((n) => n.id === entry.id)) {
    quest.discoveredNotes.push(entry);
  }
}
