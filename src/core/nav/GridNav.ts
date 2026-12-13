import { clamp } from '../math/vec2';

export type TileType = 'floor' | 'wall' | 'viral' | 'extraction' | 'door';

export interface GridCoord {
  gx: number;
  gz: number;
}

export class GridNav {
  readonly width: number;
  readonly height: number;
  readonly tileSize: number;
  readonly tiles: TileType[];
  readonly explored: Uint8Array;
  private readonly closedDoors = new Set<number>();
  private doorChanges = 0;

  get doorRevision(): number {
    return this.doorChanges;
  }

  constructor(layout: string[], tileSize: number) {
    this.height = layout.length;
    this.width = layout[0]?.length ?? 0;
    this.tileSize = tileSize;
    this.tiles = new Array<TileType>(this.width * this.height).fill('wall');
    this.explored = new Uint8Array(this.width * this.height);

    for (let z = 0; z < this.height; z++) {
      const row = layout[z] ?? '';
      for (let x = 0; x < this.width; x++) {
        const ch = row[x] ?? '#';
        const idx = z * this.width + x;
        switch (ch) {
          case '#':
            this.tiles[idx] = 'wall';
            break;
          case 'V':
            this.tiles[idx] = 'viral';
            break;
          case 'E':
            this.tiles[idx] = 'extraction';
            break;
          case 'D':
            this.tiles[idx] = 'door';
            break;
          default:
            this.tiles[idx] = 'floor';
            break;
        }
      }
    }
  }

  inBounds(gx: number, gz: number): boolean {
    return gx >= 0 && gx < this.width && gz >= 0 && gz < this.height;
  }

  getTile(gx: number, gz: number): TileType {
    if (!this.inBounds(gx, gz)) return 'wall';
    return this.tiles[gz * this.width + gx] ?? 'wall';
  }

  isWalkable(gx: number, gz: number): boolean {
    if (!this.inBounds(gx, gz)) return false;
    const idx = gz * this.width + gx;
    if (this.tiles[idx] === 'wall') return false;
    if (this.closedDoors.has(idx)) return false;
    return true;
  }

  // Wall removal invalidates the same visibility and path caches as a door.
  removeWall(gx: number, gz: number): void {
    if (gx <= 0 || gz <= 0 || gx >= this.width - 1 || gz >= this.height - 1) return;
    if (this.getTile(gx, gz) !== 'wall') return;
    this.tiles[gz * this.width + gx] = 'floor';
    this.doorChanges++;
  }

  setDoorClosed(gx: number, gz: number, closed: boolean): void {
    if (!this.inBounds(gx, gz)) return;
    const idx = gz * this.width + gx;
    if (this.closedDoors.has(idx) === closed) return;
    this.doorChanges++;
    if (closed) this.closedDoors.add(idx);
    else this.closedDoors.delete(idx);
  }

  isDoorClosed(gx: number, gz: number): boolean {
    if (!this.inBounds(gx, gz)) return false;
    return this.closedDoors.has(gz * this.width + gx);
  }

  worldToGrid(x: number, z: number): GridCoord {
    return {
      gx: Math.floor(x / this.tileSize),
      gz: Math.floor(z / this.tileSize),
    };
  }

  gridToWorldCenter(gx: number, gz: number): { x: number; z: number } {
    return {
      x: (gx + 0.5) * this.tileSize,
      z: (gz + 0.5) * this.tileSize,
    };
  }

  getTileAtWorld(x: number, z: number): TileType {
    const { gx, gz } = this.worldToGrid(x, z);
    return this.getTile(gx, gz);
  }

  markExplored(gx: number, gz: number): void {
    if (!this.inBounds(gx, gz)) return;
    this.explored[gz * this.width + gx] = 1;
  }

  isExplored(gx: number, gz: number): boolean {
    if (!this.inBounds(gx, gz)) return false;
    return this.explored[gz * this.width + gx] === 1;
  }

  /** Slide along each surface in order, even on a long frame during a dash. */
  moveCircle(x: number, z: number, radius: number, dx: number, dz: number): { x: number; z: number } {
    // Keep the center outside the solid tiles. Once inside, resolving from the
    // endpoint alone can choose the far face of a wall or the seam between tiles.
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / Math.max(radius * 0.5, this.tileSize * 0.05)));
    for (let i = 0; i < steps; i++) {
      const next = this.resolveCircleCollision(x + dx / steps, z + dz / steps, radius);
      x = next.x;
      z = next.z;
    }
    return { x, z };
  }

  /**
   * Resolve circle vs wall tiles (AABB) collision cleanly with corner slide.
   */
  resolveCircleCollision(x: number, z: number, radius: number): { x: number; z: number } {
    let rx = x;
    let rz = z;
    const minGx = Math.floor((rx - radius) / this.tileSize) - 1;
    const maxGx = Math.floor((rx + radius) / this.tileSize) + 1;
    const minGz = Math.floor((rz - radius) / this.tileSize) - 1;
    const maxGz = Math.floor((rz + radius) / this.tileSize) + 1;

    for (let gz = minGz; gz <= maxGz; gz++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        if (this.isWalkable(gx, gz)) continue;
        const boxMinX = gx * this.tileSize;
        const boxMaxX = (gx + 1) * this.tileSize;
        const boxMinZ = gz * this.tileSize;
        const boxMaxZ = (gz + 1) * this.tileSize;

        const closestX = clamp(rx, boxMinX, boxMaxX);
        const closestZ = clamp(rz, boxMinZ, boxMaxZ);
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          // A corner covered by a neighboring solid is part of a flat wall.
          // Its radial push would otherwise catch the player at every seam.
          if (dx && dz && (!this.isWalkable(gx + Math.sign(dx), gz) ||
            !this.isWalkable(gx, gz + Math.sign(dz)))) continue;
          const d = Math.sqrt(distSq);
          if (d > 1e-5) {
            const push = radius - d;
            rx += (dx / d) * push;
            rz += (dz / d) * push;
          } else {
            // Center inside wall tile: push out along smallest overlap axis
            const left = Math.abs(rx - boxMinX);
            const right = Math.abs(boxMaxX - rx);
            const top = Math.abs(rz - boxMinZ);
            const bottom = Math.abs(boxMaxZ - rz);
            const minPen = Math.min(left, right, top, bottom);
            if (minPen === left) rx = boxMinX - radius;
            else if (minPen === right) rx = boxMaxX + radius;
            else if (minPen === top) rz = boxMinZ - radius;
            else rz = boxMaxZ + radius;
          }
        }
      }
    }

    const maxWorldX = this.width * this.tileSize - radius;
    const maxWorldZ = this.height * this.tileSize - radius;
    return {
      x: clamp(rx, radius, maxWorldX),
      z: clamp(rz, radius, maxWorldZ),
    };
  }

  /**
   * Raycast against wall tiles using DDA stepping.
   * Returns hit coordinates and distance along ray.
   */
  raycastWall(
    startX: number,
    startZ: number,
    dirX: number,
    dirZ: number,
    maxDist: number
  ): { hit: boolean; x: number; z: number; distance: number } {
    const len = Math.hypot(dirX, dirZ);
    if (len < 1e-6) {
      return { hit: false, x: startX, z: startZ, distance: 0 };
    }
    const dx = dirX / len;
    const dz = dirZ / len;
    const stepSize = this.tileSize * 0.14;
    let traveled = 0;

    while (traveled < maxDist) {
      traveled = Math.min(maxDist, traveled + stepSize);
      const px = startX + dx * traveled;
      const pz = startZ + dz * traveled;
      const { gx, gz } = this.worldToGrid(px, pz);
      if (!this.isWalkable(gx, gz)) {
        return { hit: true, x: px, z: pz, distance: traveled };
      }
    }
    return {
      hit: false,
      x: startX + dx * maxDist,
      z: startZ + dz * maxDist,
      distance: maxDist,
    };
  }

  hasLineOfSight(ax: number, az: number, bx: number, bz: number): boolean {
    const dx = bx - ax;
    const dz = bz - az;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return true;
    const res = this.raycastWall(ax, az, dx / d, dz / d, d);
    return !res.hit || res.distance >= d - 0.15;
  }

  /**
   * A* pathfinding on the 2D tile grid (8-directional with no diagonal corner cutting).
   * Returns an array of world-space waypoints excluding the start tile.
   */
  findPath(startX: number, startZ: number, goalX: number, goalZ: number): Array<{ x: number; z: number }> {
    const start = this.worldToGrid(startX, startZ);
    const goal = this.worldToGrid(goalX, goalZ);

    if (!this.inBounds(start.gx, start.gz) || !this.inBounds(goal.gx, goal.gz)) return [];
    if (start.gx === goal.gx && start.gz === goal.gz) return [{ x: goalX, z: goalZ }];
    if (!this.isWalkable(goal.gx, goal.gz)) return [];

    const total = this.width * this.height;
    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);

    const startIdx = start.gz * this.width + start.gx;
    const goalIdx = goal.gz * this.width + goal.gx;

    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(goal.gx - start.gx, goal.gz - start.gz);

    const open: number[] = [startIdx];
    inOpen[startIdx] = 1;

    const dirs: ReadonlyArray<[number, number, number]> = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, Math.SQRT2],
      [1, -1, Math.SQRT2],
      [-1, 1, Math.SQRT2],
      [-1, -1, Math.SQRT2],
    ];

    // Each grid cell is closed at most once. Long detours on the expanded
    // decks can visit more than 512 cells before reaching an open door.
    while (open.length > 0) {
      // Find lowest fScore in open list
      let bestPos = 0;
      let current = open[0]!;
      let bestF = fScore[current]!;
      for (let i = 1; i < open.length; i++) {
        const idx = open[i]!;
        const f = fScore[idx]!;
        if (f < bestF) {
          bestF = f;
          current = idx;
          bestPos = i;
        }
      }

      if (current === goalIdx) {
        const path: Array<{ x: number; z: number }> = [];
        let node = current;
        while (node !== -1 && node !== startIdx) {
          const gx = node % this.width;
          const gz = Math.floor(node / this.width);
          path.push(this.gridToWorldCenter(gx, gz));
          node = cameFrom[node]!;
        }
        path.reverse();
        return path;
      }

      open.splice(bestPos, 1);
      inOpen[current] = 0;
      closed[current] = 1;

      const cx = current % this.width;
      const cz = Math.floor(current / this.width);

      for (const [ox, oz, cost] of dirs) {
        const nx = cx + ox;
        const nz = cz + oz;
        if (!this.isWalkable(nx, nz)) continue;
        // Prevent corner cutting on diagonals
        if (ox !== 0 && oz !== 0) {
          if (!this.isWalkable(cx + ox, cz) || !this.isWalkable(cx, cz + oz)) continue;
        }
        const nIdx = nz * this.width + nx;
        if (closed[nIdx]) continue;

        const tentativeG = gScore[current]! + cost;
        if (tentativeG < gScore[nIdx]!) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(goal.gx - nx, goal.gz - nz);
          if (!inOpen[nIdx]) {
            open.push(nIdx);
            inOpen[nIdx] = 1;
          }
        }
      }
    }

    return [];
  }
}
