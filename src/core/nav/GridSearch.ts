import type { Vec2 } from '../math/vec2';
import type { GridCoord, GridNav } from './GridNav';

const STEPS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
] as const;

// Exact cost on an empty eight-way grid. Obstacles can only lengthen the path.
function estimate(dx: number, dz: number): number {
  const x = Math.abs(dx), z = Math.abs(dz);
  return Math.max(x, z) + (Math.SQRT2 - 1) * Math.min(x, z);
}

/** One reusable A* workspace per grid. Only the returned waypoints escape a search. */
export class GridSearch {
  private readonly cost: Float64Array;
  private readonly score: Float64Array;
  private readonly parent: Int32Array;
  private readonly heap: Int32Array;
  // Zero is unseen, positive values are one-based heap slots, -1 is closed.
  private readonly slot: Int32Array;
  private size = 0;

  constructor(private readonly grid: GridNav) {
    const count = grid.width * grid.height;
    this.cost = new Float64Array(count);
    this.score = new Float64Array(count);
    this.parent = new Int32Array(count);
    this.slot = new Int32Array(count);
    this.heap = new Int32Array(count + 1);
  }

  // Break ties toward the goal, then by tile index for deterministic replays.
  private before(a: number, b: number): boolean {
    return this.score[a]! < this.score[b]! || (this.score[a] === this.score[b] &&
      (this.cost[a]! > this.cost[b]! || (this.cost[a] === this.cost[b] && a < b)));
  }

  private promote(node: number): void {
    let i = this.slot[node] || ++this.size;
    while (i > 1) {
      const parent = i >> 1;
      const other = this.heap[parent]!;
      if (!this.before(node, other)) break;
      this.heap[i] = other;
      this.slot[other] = i;
      i = parent;
    }
    this.heap[i] = node;
    this.slot[node] = i;
  }

  private pop(): number {
    const first = this.heap[1]!;
    const last = this.heap[this.size--]!;
    this.slot[first] = -1;
    if (!this.size) return first;
    let i = 1;
    while (i * 2 <= this.size) {
      let child = i * 2;
      if (child < this.size && this.before(this.heap[child + 1]!, this.heap[child]!)) child++;
      const other = this.heap[child]!;
      if (!this.before(other, last)) break;
      this.heap[i] = other;
      this.slot[other] = i;
      i = child;
    }
    this.heap[i] = last;
    this.slot[last] = i;
    return first;
  }

  find(start: GridCoord, goal: GridCoord, throughDoors: boolean): Vec2[] {
    const { grid, cost, score, parent, slot } = this;
    const { width } = grid;
    const source = start.gz * width + start.gx;
    const target = goal.gz * width + goal.gx;
    this.size = 0;
    slot.fill(0);
    cost[source] = 0;
    score[source] = estimate(goal.gx - start.gx, goal.gz - start.gz);
    this.promote(source);

    while (this.size) {
      const current = this.pop();
      if (current === target) {
        const path: Vec2[] = [];
        for (let i = current; i !== source; i = parent[i]!) {
          path.push(grid.gridToWorldCenter(i % width, Math.floor(i / width)));
        }
        return path.reverse();
      }
      const x = current % width, z = Math.floor(current / width);
      for (const [dx, dz] of STEPS) {
        const nx = x + dx, nz = z + dz;
        if (!grid.isWalkable(nx, nz, throughDoors)) continue;
        const next = nz * width + nx;
        if (slot[next] === -1) continue;
        const diagonal = dx !== 0 && dz !== 0;
        const candidate = cost[current]! + (diagonal ? Math.SQRT2 : 1);
        if (slot[next] && candidate >= cost[next]!) continue;
        if (diagonal && (!grid.isWalkable(nx, z, throughDoors) || !grid.isWalkable(x, nz, throughDoors))) continue;
        parent[next] = current;
        cost[next] = candidate;
        score[next] = candidate + estimate(goal.gx - nx, goal.gz - nz);
        this.promote(next);
      }
    }
    return [];
  }
}
