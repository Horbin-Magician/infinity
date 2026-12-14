import type { GridNav } from '@/core/nav/GridNav';
import { isSealed, routeObjectives, trackedRoute } from '@/core/systems/RouteSystem';
import type { EnemyEntity, EchoState, InteractableEntity, QuestRuntimeState } from '@/core/types';
import type { DungeonDef } from '@/data/index';

type Point = { x: number; z: number };
export type Destination = Point & {
  id: string;
  roomName: string;
  label: string;
  type: 'main' | 'exit' | 'echo' | 'alternate' | 'escape' | 'hunt' | 'supply' | 'waypoint';
  urgent?: boolean;
};
export type Route = {
  target: Destination;
  path: Point[];
  distance: number;
  viaClosedDoor: boolean;
};

export function clockText(seconds: number): string {
  const sec = Math.max(0, Math.ceil(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  return pad(Math.floor(sec / 60)) + ':' + pad(sec % 60);
}

export function missionCopy(dungeon: DungeonDef, q: QuestRuntimeState) {
  const id = trackedRoute(q);
  const story = dungeon.routes[id];
  const goal = (title: string, description = story.description) => ({ title, description });
  if (isSealed(q) || q.lockdown?.active) return goal(q.lockdown?.active ? '让消杀命中共振柱' : '让两座共振柱过载',
    '任选两座共振柱。按 F 接入，在金圈内等待锁定，看到红圈后走出红圈。消杀命中柱心能破一层保护，若同时命中感染者则破两层。');
  if (q.extractionActive) {
    if (q.extractionRemainingSec <= 0) return goal('踏入光柱撤离', '光柱已开启，进入撤离区或靠近机关按 F 回归。');
    const peaceful = id === 'alternate';
    return goal(peaceful ? '等待超度完成' : '周旋或击败首领',
      '剩余 ' + clockText(q.extractionRemainingSec) + (peaceful
        ? '。纸人已经停步，留在正堂等生门开启。' : '。可以离开光柱周旋，击败首领能提前开启光柱。'));
  }
  if (id === 'hunt') {
    if (q.committedRoute) return goal('击败首领', '决斗已开始，雷达标记了首领的位置。击败后按导航前往光柱。');
    return goal(story.name + ' · 前往引战');
  }
  if (id === 'alternate') {
    if (dungeon.id === 'huaiyin_manor') return q.flags.manor_truth_revealed
      ? goal('返回正堂焚信', '三封书信已集齐。回正堂按 F 焚信超度，无需迎战新娘。')
      : goal('焚信还名 · 收集书信');
    if (dungeon.id === 'zero_express') {
      if (q.flags.broadcasting) return goal('赶回守车脱钩', '往西走，甲板顺风。到守车拉杆旁按 F 撤离。超时可重新广播。');
      return goal(q.flags.has_black_box ? '到调度车广播' : '全员返程 · 取黑匣子');
    }
    if (q.flags.scanned) return goal('前往冷链装卸台', '靠近冷链车厢按 F，随样本一起离开蜂巢。');
    if (q.committedRoute) return goal(q.flags.inScanCircle ? '留在检验圈内' : '扫描暂停 · 返回圈内');
    return goal(q.flags.has_t01_sample ? '前往冷链检验站' : q.flags.hive_access_code ? '到东区取样' : '冷链转运 · 取密钥');
  }
  if (q.mainObjectiveProgress >= q.mainObjectiveTarget)
    return goal('前往撤离点启动回归', '按 F 启动机关。撑过 ' + dungeon.extractionHoldSec + ' 秒或击败首领，进入光柱。');
  const action = { generators: '重启机组', copper_coins: '收集镇魂钱', brake_locks: '解除制动锁' };
  return goal(story.name + ' · ' + action[dungeon.mainQuest.objectiveKind]);
}

export function milestones(
  items: InteractableEntity[], echo: EchoState | null, quest: QuestRuntimeState, boss?: Pick<EnemyEntity, 'id' | 'x' | 'z'>
): Destination[] {
  const result: Destination[] = [];
  for (const { id, kind, label, x, z, roomName } of routeObjectives(items, quest)) {
    const type = kind === 'resonator' ? 'main' : kind === 'extraction' ? 'exit' : kind === 'escape' ? 'escape'
      : kind === 'challenge' ? 'hunt' : trackedRoute(quest) === 'alternate' ? 'alternate' : 'main';
    result.push({ id, label, x, z, roomName, type, urgent: !!quest.committedRoute });
  }
  if (quest.committedRoute === 'hunt' && boss && !quest.extractionActive) {
    result.push({ id: boss.id, x: boss.x, z: boss.z, label: '决斗目标', roomName: '首领位置', type: 'hunt', urgent: true });
  }
  const next = echo?.status === 'active' && echo.stages[echo.progress];
  if (next) result.push({ ...next, id: 'echo/' + next.id, type: 'echo' });
  return result;
}

export function measure(from: Point, path: Point[]) {
  let distance = 0;
  let previous = from;
  for (const next of path) {
    distance += Math.hypot(next.x - previous.x, next.z - previous.z);
    previous = next;
  }
  return distance;
}

// Snap map clicks to the same walkable centers that A* and door collision use.
export function waypointAt(nav: GridNav, dungeon: DungeonDef, x: number, z: number): Destination | null {
  const { gx, gz } = nav.worldToGrid(x, z);
  if (!nav.isWalkable(gx, gz)) return null;
  const room = dungeon.rooms.find(r => gx >= r.x && gx < r.x + r.w && gz >= r.z && gz < r.z + r.h);
  return {
    id: 'waypoint', type: 'waypoint', label: '自定路标',
    roomName: room?.name ?? '通道', ...nav.gridToWorldCenter(gx, gz),
  };
}

// Prefer reachable tiles. When the player seals a room, plot a route via
// a door they can reopen. Never mutate the simulation's collision grid.
export function planRoute(
  nav: GridNav, player: Point, targets: Destination[],
  canExit: boolean, pin: string | null,
): Route | null {
  const eligible = targets.filter(t => t.type !== 'exit' || canExit);
  const preferred = eligible.find(t => t.id === pin)
    ?? eligible.find(t => t.urgent)
    ?? eligible.find(t => t.type === 'echo');
  const candidates = preferred ? [preferred] : eligible;

  function shortest(viaClosedDoor: boolean): Route | null {
    let best: Route | null = null;
    for (const target of candidates) {
      const path = nav.findPath(player.x, player.z, target.x, target.z, viaClosedDoor);
      if (!path.length) continue;
      const distance = measure(player, path);
      if (!best || best.distance > distance)
        best = { target, path, distance, viaClosedDoor };
    }
    return best;
  }

  return shortest(false) ?? (nav.hasClosedDoors ? shortest(true) : null);
}

export function nextTurn(player: Point, route: Route): number {
  // Look slightly ahead so the arrow doesn't jitter at each tile boundary.
  const next = route.path.find(p => Math.hypot(p.x - player.x, p.z - player.z) >= 1.5)
    ?? route.target;
  return Math.atan2(next.z - player.z, next.x - player.x);
}
