import { clamp, type Vec2 } from '../math/vec2';
import { GridSearch } from './GridSearch';

type TileType = 'floor' | 'wall' | 'viral' | 'extraction' | 'door';

export interface GridCoord {
  gx: number;
  gz: number;
}

export class GridNav {
  readonly width: number;
  readonly height: number;
  readonly tileSize: number;
  readonly tiles: TileType[];
  private readonly explored: Uint8Array;
  private exploredCount = 0;
  private readonly lastView = { x: NaN, z: NaN, angle: NaN, range: 0, topology: -1 };
  private search?: GridSearch;
  private readonly closedDoors = new Set<number>();
  private topologyChanges = 0;

  get explorationRevision(): number {
    return this.exploredCount;
  }

  get hasClosedDoors(): boolean {
    return this.closedDoors.size > 0;
  }

  get topologyRevision(): number {
    return this.topologyChanges;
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

  isWalkable(gx: number, gz: number, throughDoors = false): boolean {
    if (!this.inBounds(gx, gz)) return false;
    const idx = gz * this.width + gx;
    return this.tiles[idx] !== 'wall' && (throughDoors || !this.closedDoors.size || !this.closedDoors.has(idx));
  }

  // Wall removal invalidates the same visibility and path caches as a door.
  removeWall(gx: number, gz: number): void {
    if (gx <= 0 || gz <= 0 || gx >= this.width - 1 || gz >= this.height - 1) return;
    if (this.getTile(gx, gz) !== 'wall') return;
    this.tiles[gz * this.width + gx] = 'floor';
    this.topologyChanges++;
  }

  setDoorClosed(gx: number, gz: number, closed: boolean): void {
    if (!this.inBounds(gx, gz)) return;
    const idx = gz * this.width + gx;
    if (this.closedDoors.has(idx) === closed) return;
    this.topologyChanges++;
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
    return this.getTile(Math.floor(x / this.tileSize), Math.floor(z / this.tileSize));
  }

  markExplored(gx: number, gz: number): void {
    if (!this.inBounds(gx, gz)) return;
    const index = gz * this.width + gx;
    if (this.explored[index]) return;
    this.explored[index] = 1;
    this.exploredCount++;
  }

  isExplored(gx: number, gz: number): boolean {
    if (!this.inBounds(gx, gz)) return false;
    return this.explored[gz * this.width + gx] === 1;
  }

  // Nearby cells and the nine sight lines are monotonic discoveries. A newly
  // opened door can reveal cells even when the player hasn't moved or turned.
  exploreView(x: number, z: number, angle: number, range: number): void {
    const last = this.lastView;
    if (x === last.x && z === last.z && angle === last.angle && range === last.range &&
        this.topologyRevision === last.topology) return;
    const { gx, gz } = this.worldToGrid(x, z);
    if (gx !== Math.floor(last.x / this.tileSize) || gz !== Math.floor(last.z / this.tileSize)) {
      for (let row = gz - 2; row <= gz + 2; row++) {
        for (let col = gx - 2; col <= gx + 2; col++) this.markExplored(col, row);
      }
    }

    const halfAngle = 34 * Math.PI / 180;
    for (let i = -4; i <= 4; i++) {
      const a = angle + halfAngle * i / 4;
      this.wallDistance(x, z, Math.cos(a), Math.sin(a), range, true);
    }
    last.x = x;
    last.z = z;
    last.angle = angle;
    last.range = range;
    last.topology = this.topologyRevision;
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

  /** Visit each crossed tile once. At an exact corner enter the diagonal tile. */
  private wallDistance(x: number, z: number, dx: number, dz: number, limit: number, explore = false): number {
    const size = this.tileSize;
    let gx = Math.floor(x / size), gz = Math.floor(z / size);
    const stepX = Math.sign(dx), stepZ = Math.sign(dz);
    const strideX = size / Math.abs(dx), strideZ = size / Math.abs(dz);
    let nextX = dx ? ((gx + Number(dx > 0)) * size - x) / dx : Infinity;
    let nextZ = dz ? ((gz + Number(dz > 0)) * size - z) / dz : Infinity;
    let distance = 0;
    while (true) {
      if (explore) this.markExplored(gx, gz);
      if (!this.isWalkable(gx, gz)) return distance;
      distance = Math.min(nextX, nextZ);
      if (distance > limit) return Infinity;
      if (nextX === distance) {
        gx += stepX;
        nextX += strideX;
      }
      if (nextZ === distance) {
        gz += stepZ;
        nextZ += strideZ;
      }
    }
  }

  raycastWall(startX: number, startZ: number, dirX: number, dirZ: number, maxDist: number) {
    const len = Math.hypot(dirX, dirZ);
    if (!Number.isFinite(len) || len < 1e-6 || !(maxDist > 0)) return { hit: false, x: startX, z: startZ, distance: 0 };
    const dx = dirX / len, dz = dirZ / len;
    const wall = this.wallDistance(startX, startZ, dx, dz, maxDist);
    const hit = wall <= maxDist;
    const distance = hit ? wall : maxDist;
    // Door and building interactions map the contact point back to its tile.
    // Sample just inside the face, including for rays travelling west or north.
    const sample = hit ? distance + this.tileSize * 1e-9 : distance;
    return { hit, x: startX + dx * sample, z: startZ + dz * sample, distance };
  }

  hasLineOfSight(ax: number, az: number, bx: number, bz: number): boolean {
    const dx = bx - ax, dz = bz - az;
    const d = Math.hypot(dx, dz);
    return d < 0.05 || this.wallDistance(ax, az, dx / d, dz / d, d) >= d - 0.15;
  }

  /** Waypoints exclude the start. The HUD can preview reopening doors without mutating collision. */
  findPath(startX: number, startZ: number, goalX: number, goalZ: number, throughDoors = false): Vec2[] {
    const start = this.worldToGrid(startX, startZ);
    const goal = this.worldToGrid(goalX, goalZ);
    if (!this.inBounds(start.gx, start.gz) || !this.isWalkable(goal.gx, goal.gz, throughDoors)) return [];
    if (start.gx === goal.gx && start.gz === goal.gz) return [{ x: goalX, z: goalZ }];
    this.search ??= new GridSearch(this);
    return this.search.find(start, goal, throughDoors);
  }
}
