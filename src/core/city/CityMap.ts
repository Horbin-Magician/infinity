import type { DungeonDef } from '@/data';
import { STRUCTURES, WARDS, type ShopKind } from '@/data/dungeons/city';
import { createRng } from '../math/vec2';
import type { GridNav } from '../nav/GridNav';

export const PLOT_WIDTH = 14;
export const PLOT_HEIGHT = 12;
export const CITY_WIDTH = PLOT_WIDTH * 9 + 2;
export const CITY_HEIGHT = PLOT_HEIGHT * 9 + 2;

export interface Building {
  id: number;
  ward: number;
  plot: number;
  name: string;
  shop?: ShopKind;
  tier: number;
  nest: boolean;
  gx: number;
  gz: number;
  w: number;
  h: number;
  doorX: number;
  walls: number[];
  hp: number;
  maxHp: number;
  flash: number;
}

export const lot = (ward: number, plot: number) => ward * 9 + plot;
export function district(gx: number, gz: number) {
  return Math.floor((gz - 1) / (PLOT_HEIGHT * 3)) * 3 + Math.floor((gx - 1) / (PLOT_WIDTH * 3));
}

export function buildCity(base: DungeonDef, seed: number) {
  const rng = createRng(seed ^ 0xcee7);
  const rows = Array.from({ length: CITY_HEIGHT }, (_, z) =>
    Array.from({ length: CITY_WIDTH }, (_, x): string =>
      !z || !x || z === CITY_HEIGHT - 1 || x === CITY_WIDTH - 1 ? '#' : '.'));
  const buildings: Building[] = [];
  const owners = new Int16Array(CITY_WIDTH * CITY_HEIGHT).fill(-1);
  const rooms: DungeonDef['rooms'] = [];
  const spawns: DungeonDef['spawns'] = [];
  for (const [ward, block] of WARDS.entries()) {
    const left = 1 + ward % 3 * PLOT_WIDTH * 3, top = 1 + Math.floor(ward / 3) * PLOT_HEIGHT * 3;
    rooms.push({ name: block.name, mapLabel: block.name, x: left, z: top, w: PLOT_WIDTH * 3, h: PLOT_HEIGHT * 3 });
    const nestPlot = [1, 2, 3, 5, 6][Math.floor(rng() * 5)]!;
    for (const [plot, name] of block.places.entries()) {
      const shop = plot === 0 ? block.shops[0] : plot === 8 ? block.shops[1] : undefined;
      const nest = plot === nestPlot;
      const tier = nest ? 3 : plot === 4 ? 2 : shop ? (ward + plot) % 2 : Math.floor(rng() * 3);
      const w = plot === 4 ? 10 : tier === 0 ? 6 : 7 + Math.floor(rng() * 4);
      const h = plot === 4 ? 7 : tier === 0 ? 5 : 6 + Math.floor(rng() * 2);
      const gx = left + plot % 3 * PLOT_WIDTH + Math.floor((PLOT_WIDTH - w) / 2);
      const gz = top + Math.floor(plot / 3) * PLOT_HEIGHT + Math.floor((PLOT_HEIGHT - h) / 2);
      const doorX = gx + Math.floor(w / 2);
      const id = lot(ward, plot);
      const walls: number[] = [];
      const hp = STRUCTURES[tier]!.hp;
      buildings.push({ id, ward, plot, name, shop, tier, nest, gx, gz, w, h, doorX, walls, hp, maxHp: hp, flash: 0 });
      const back = !nest && (plot === 4 || rng() < .36);
      const side = rng() < .5 ? 0 : w - 1;
      for (let z = 0; z < h; z++) {
        for (let x = 0; x < w; x++) {
          const index = (gz + z) * CITY_WIDTH + gx + x;
          if (z === h - 1 && (gx + x === doorX || (w > 7 && gx + x === doorX - 1))) continue;
          if (back && x === side && z === 2) continue;
          if (x && z && x !== w - 1 && z !== h - 1) {
            // The long return walls create cover without closing the central aisle.
            if (w < 9 || z !== 3 || Math.abs(x + gx - doorX) < 2) continue;
          }
          rows[gz + z]![gx + x] = '#';
          owners[index] = id;
          walls.push(index);
        }
      }
      if (nest || (plot === 6 && ward !== 4) || (plot === 2 && ward !== 4)) {
        spawns.push({ id: 'street_' + id, gridX: doorX, gridZ: gz + 2, roomName: block.name,
          enemyId: nest && ward !== 4 && rng() < .45 ? 'zombie_stalker' : 'zombie_normal', spawnTrigger: 'initial' });
      }
    }
  }
  const clock = buildings[lot(4, 4)]!;
  const def: DungeonDef = {
    ...base,
    theme: { ...base.theme, ambientColor: 0x89a9c4, ambientIntensity: .78, fogColor: 0x182839 },
    layout: rows.map(row => row.join('')), rooms, spawns, interactables: [], ambientLights: [],
    ruleIds: ['acoustic_horde'],
    playerSpawn: { gridX: clock.doorX, gridZ: clock.gz + clock.h + 2 },
  };
  return { def, buildings, owners };
}

export function demolish(building: Building, nav: GridNav, layout: string[]) {
  for (const index of building.walls) {
    const gx = index % nav.width, gz = Math.floor(index / nav.width);
    nav.removeWall(gx, gz);
    const row = layout[gz]!;
    layout[gz] = row.slice(0, gx) + '.' + row.slice(gx + 1);
  }
}
