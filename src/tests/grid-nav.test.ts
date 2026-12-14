import { describe, expect, it } from 'vitest';
import { GridNav } from '@/core/nav/GridNav';
import { createRng } from '@/core/math/vec2';

describe('Grid traversal', () => {
  it.each([
    [1, 0, 3, 2], [-1, 0, 1, 2], [0, 1, 2, 3], [0, -1, 2, 1],
  ] as const)('reports the correct blocking tile along (%d, %d)', (dx, dz, gx, gz) => {
    const grid = new GridNav(['.....', '..#..', '.#.#.', '..#..', '.....'], 2);
    const result = grid.raycastWall(5, 5, dx * 4, dz * 4, 8);
    expect(result.hit).toBe(true);
    expect(result.distance).toBeCloseTo(1);
    expect(grid.worldToGrid(result.x, result.z)).toEqual({ gx, gz });
    expect(grid.raycastWall(5, 5, dx, dz, .9)).toMatchObject({ hit: false, distance: .9 });
  });

  it('stops at a thin corner intersection and handles a stationary ray', () => {
    const grid = new GridNav(['.#.', '...', '...'], 1);
    expect(grid.raycastWall(.5, .5, 0, 0, 10)).toEqual({ x: .5, z: .5, hit: false, distance: 0 });
    expect(grid.hasLineOfSight(.5, .5, 2.5, 2.5)).toBe(true);
    expect(grid.hasLineOfSight(.5, .5, 2.5, 2.49)).toBe(false);
    expect(grid.raycastWall(1, 1, -1, 0, 2).distance).toBe(1);
  });

  it('tracks new discoveries independently of changed collision', () => {
    const grid = new GridNav(['...', '.#.', '...'], 1);
    grid.markExplored(0, 1);
    grid.markExplored(0, 1);
    grid.markExplored(-1, 0);
    grid.removeWall(1, 1);
    expect(grid.explorationRevision).toBe(1);
    expect(grid.topologyRevision).toBe(1);
    expect(grid.isExplored(1, 1)).toBe(false);
  });

  it('reuses searches without leaking routes, cutting corners or ignoring new walls', () => {
    const grid = new GridNav(['.D.', '#.#', '...'], 1);
    const route = () => grid.findPath(.5, .5, 2.5, 2.5);
    const original = route();
    expect(original).toHaveLength(4);
    grid.setDoorClosed(1, 0, true);
    expect(route()).toEqual([]);
    expect(grid.findPath(.5, .5, 2.5, 2.5, true)).toEqual(original);
    expect(route()).toEqual([]);
    grid.setDoorClosed(1, 0, false);
    const next = route();
    expect(next).toEqual(original);
    next.shift();
    expect(route()).toEqual(original);
  });

  it('updates both search and line of sight when a wall is demolished', () => {
    const grid = new GridNav(['..#..', '..#..', '..#..'], 1);
    const path = () => grid.findPath(.5, 1.5, 4.5, 1.5);
    expect(path()).toEqual([]);
    expect(grid.hasLineOfSight(.5, 1.5, 4.5, 1.5)).toBe(false);
    grid.removeWall(2, 1);
    expect(path()).toHaveLength(4);
    expect(grid.hasLineOfSight(.5, 1.5, 4.5, 1.5)).toBe(true);
  });

  it('reveals a new corridor to a stationary player when a door opens or the reach changes', () => {
    const grid = new GridNav(['#######', '...D...', '#######'], 1);
    grid.setDoorClosed(3, 1, true);
    const look = (range: number) => grid.exploreView(.5, 1.5, 0, range);
    look(5);
    expect(grid.isExplored(4, 1)).toBe(false);
    const previous = grid.explorationRevision;
    look(5);
    expect(grid.explorationRevision).toBe(previous);
    grid.setDoorClosed(3, 1, false);
    look(5);
    expect(grid.isExplored(4, 1)).toBe(true);
    expect(grid.isExplored(6, 1)).toBe(false);
    look(6);
    expect(grid.isExplored(6, 1)).toBe(true);
  });

  it('matches shortest-path costs on seeded maps, including unreachable goals', () => {
    const random = createRng(134);
    const size = 9;
    for (let run = 0; run < 12; run++) {
      const rows = Array.from({ length: size }, () =>
        Array.from({ length: size }, () => random() < .26 ? '#' : '.').join(''));
      rows[0] = '.' + rows[0]!.slice(1);
      const grid = new GridNav(rows, 1);
      // Independent reference: relax all eight edges until no cost changes.
      const costs = new Float64Array(size * size).fill(Infinity);
      costs[0] = 0;
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < costs.length; i++) {
          const x = i % size, z = Math.floor(i / size);
          for (let nx = x - 1; nx <= x + 1; nx++) for (let nz = z - 1; nz <= z + 1; nz++) {
            if (!grid.isWalkable(nx, nz) || !grid.isWalkable(nx, z) || !grid.isWalkable(x, nz)) continue;
            const to = nz * size + nx;
            const cost = costs[i]! + Math.hypot(nx - x, nz - z);
            if (cost >= costs[to]!) continue;
            costs[to] = cost;
            changed = true;
          }
        }
      }
      for (let i = 1; i < costs.length; i++) {
        const path = grid.findPath(.5, .5, i % size + .5, Math.floor(i / size) + .5);
        if (!Number.isFinite(costs[i])) {
          expect(path).toEqual([]);
          continue;
        }
        let total = 0, x = .5, z = .5;
        for (const point of path) {
          total += Math.hypot(point.x - x, point.z - z);
          ({ x, z } = point);
        }
        expect(total).toBeCloseTo(costs[i]!);
      }
    }
  });
});
