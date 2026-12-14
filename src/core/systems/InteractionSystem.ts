import type { DungeonDef } from '@/data';
import { distSq } from '../math/vec2';
import type { GridCoord, GridNav } from '../nav/GridNav';
import type { InteractableEntity, PlayerState, QuestRuntimeState } from '../types';
import {
  canExorcise, isSealed, RITUAL_SECONDS, SCAN_SECONDS, SIGNAL_SECONDS, trackedRoute,
} from './RouteSystem';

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
  nav: GridNav
): {
  entity: InteractableEntity;
  locked: boolean;
  hint: string;
} | null {
  let best: InteractableEntity | null = null;
  let bestDistSq = INTERACT_RANGE * INTERACT_RANGE;

  for (const item of interactables) {
    if (item.kind === 'resonator' && (!quest.lockdown || quest.committedRoute || quest.lockdown.active === item.id)) continue;
    if (quest.committedRoute) {
      if (['challenge', 'generator', 'copper_coin', 'brake_lock', 'relay', 'clue_letter'].includes(item.kind)) continue;
      if (item.kind === 'extraction' && !quest.extractionActive) continue;
      if (item.kind === 'escape' && quest.committedRoute !== 'alternate') continue;
    }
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
    const d = distSq(player.x, player.z, item.x, item.z);
    if (d > bestDistSq) continue;
    if (item.kind === 'door' && !item.doorOpen) {
      // Interacting with the door face is allowed, reaching through a wall is not.
      const hit = nav.raycastWall(player.x, player.z, item.x - player.x, item.z - player.z, Math.sqrt(d));
      const tile = nav.worldToGrid(hit.x, hit.z);
      if (!item.doorTiles?.some(({ gx, gz }) => gx === tile.gx && gz === tile.gz)) continue;
    } else if (!nav.hasLineOfSight(player.x, player.z, item.x, item.z)) {
      continue;
    }
    bestDistSq = d;
    best = item;
  }

  if (!best) return null;

  let locked = false;
  let hint = `[F] ${verbs[best.kind] ?? '使用'} ${best.label}`;

  if (isSealed(quest) && ['challenge', 'relay', 'extraction', 'escape'].includes(best.kind)) {
    locked = true;
    hint = '蜂巢封锁中 · 先让两座共振柱过载';
  } else if (best.kind === 'resonator') {
    hint = '[F] 接入' + best.label + ' · 将消杀引到柱上';
  } else if (best.requiresFlag && !quest.flags[best.requiresFlag]) {
    locked = true;
    hint = '先到保安警卫室读取门禁密码';
  } else if (best.kind === 'door') {
    if (best.doorOpen && overlapsDoor(player, best, nav)) {
      locked = true;
      hint = '退出门框后可关门';
    } else {
      hint = `[F] ${best.doorOpen ? '关闭' : '开启'} ${best.label}`;
    }
  } else if (best.kind === 'altar') {
    hint = '[F] 取朱砂 · 本局凡铁伤害的 40% 转为灵异';
  } else if (best.kind === 'challenge') {
    hint = trackedRoute(quest) === 'hunt'
      ? `[F] ${best.label} · 锁定决斗，必须击败首领`
      : '[F] 查看首领挑战';
  } else if (best.kind === 'relay') {
    const scan = best.id === 'hive_scan';
    locked = !(scan ? quest.flags.has_t01_sample : quest.flags.has_black_box);
    hint = locked
      ? scan ? '需先从高危隔离禁区取样' : '需先从重甲货舱取黑匣子'
      : scan ? `[F] 锁定冷链转运 · 圈内扫描 ${SCAN_SECONDS} 秒` : `[F] 广播 · ${SIGNAL_SECONDS} 秒内赶回末节守车`;
  } else if (best.kind === 'escape') {
    locked = !quest.flags.scanned && !quest.flags.broadcasting;
    hint = locked ? best.id === 'hive_escape' ? '等待冷链检验站授权' : '等待信号调度车广播'
      : `[F] ${best.label} · 立即撤离`;
  } else if (best.kind === 'extraction') {
    if (!quest.mainReadyToExtract) {
      locked = true;
      hint = quest.mainObjectiveProgress >= quest.mainObjectiveTarget
        ? '常规路线已就绪 · 按 Tab 切回常规路线后启动'
        : quest.flags.manor_truth_revealed
          ? '三封书信已集齐 · 按 Tab 切换至焚信还名'
          : `常规路线 ${quest.mainObjectiveProgress}/${quest.mainObjectiveTarget} · Tab 查看其他出路`;
    } else if (quest.extractionActive) {
      hint = '[F] 进入光柱撤离';
    } else if (canExorcise(quest)) {
      hint = `[F] 焚信超度 · 无需迎战，${RITUAL_SECONDS} 秒后撤离`;
    } else {
      hint = `[F] 唤醒首领 · 周旋 ${quest.extractionRemainingSec} 秒或击败它`;
    }
  }

  return { entity: best, locked, hint };
}
