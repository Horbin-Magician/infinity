import { GridNav } from '@/core/nav/GridNav';
import type { EchoState, InteractableEntity, QuestRuntimeState } from '@/core/types';
import type { DungeonDef } from '@/data/index';

type Point = { x: number; z: number };
export type Destination = Point & {
  id: string;
  roomName: string;
  label: string;
  type: 'main' | 'exit' | 'echo';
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

export function missionCopy(dungeon: DungeonDef, quest: QuestRuntimeState) {
  const { mainQuest } = dungeon;
  const peaceful = quest.flags.manor_truth_revealed;
  if (quest.extractionActive) {
    if (quest.extractionRemainingSec > 0) {
      return {
        title: peaceful ? '等待超度完成' : '坚守至光柱开启',
        description: '剩余 ' + clockText(quest.extractionRemainingSec) + '。光柱开启后，进入撤离区即可回归。',
      };
    }
    return { title: '踏入光柱撤离', description: '光柱已开启，进入撤离区或靠近机关按 F 完成回归。' };
  }
  if (quest.mainReadyToExtract) {
    return {
      title: '前往撤离点启动回归',
      description: peaceful
        ? '带着书信回到正堂香案，按 F 发起超度，无需迎战新娘。'
        : '靠近撤离机关按 F，坚守 ' + dungeon.extractionHoldSec + ' 秒后进入光柱。',
    };
  }
  return {
    title: mainQuest.title,
    description: peaceful ? '已集齐书信。带齐铜钱去正堂香案可发起超度。' : mainQuest.description,
  };
}

export function milestones(items: InteractableEntity[], echo: EchoState | null): Destination[] {
  const result: Destination[] = [];
  for (const { id, kind, label, x, z, roomName, completed } of items) {
    if (completed) continue;
    if (kind === 'extraction') result.push({ id, label, x, z, roomName, type: 'exit' });
    if (kind === 'generator' || kind === 'brake_lock' || kind === 'copper_coin')
      result.push({ id, label, x, z, roomName, type: 'main' });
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

// Prefer reachable tiles. When the player seals a room, plot a route via
// a door they can reopen. Never mutate the simulation's collision grid.
export function planRoute(
  nav: GridNav, dungeon: DungeonDef, player: Point, targets: Destination[],
  canExit: boolean, pin: string | null,
): Route | null {
  const eligible = targets.filter(t => t.type !== 'exit' || canExit);
  const preferred = eligible.find(t => t.id === pin) ?? eligible.find(t => t.type === 'echo');
  const candidates = preferred ? [preferred] : eligible;

  function shortest(grid: GridNav): Route | null {
    let best: Route | null = null;
    for (const target of candidates) {
      const path = grid.findPath(player.x, player.z, target.x, target.z);
      if (!path.length) continue;
      const distance = measure(player, path);
      if (!best || best.distance > distance)
        best = { target, path, distance, viaClosedDoor: grid !== nav };
    }
    return best;
  }

  return shortest(nav) ?? shortest(new GridNav(dungeon.layout, dungeon.tileSize));
}

export function nextTurn(player: Point, route: Route): number {
  // Look slightly ahead so the arrow doesn't jitter at each tile boundary.
  const next = route.path.find(p => Math.hypot(p.x - player.x, p.z - player.z) >= 1.5)
    ?? route.target;
  return Math.atan2(next.z - player.z, next.x - player.x);
}
