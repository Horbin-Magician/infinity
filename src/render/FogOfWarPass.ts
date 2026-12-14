import * as THREE from 'three';
import type { GridNav } from '@/core/nav/GridNav';
import type { FlareEntity, PlayerState } from '@/core/types';
import {
  CLOSE_SENSE_RADIUS,
  FLASHLIGHT_HALF_ANGLE_RAD,
  FLASHLIGHT_RANGE,
} from '@/core/systems/EnemyAISystem';

/**
 * Dynamic 2D visibility-polygon Fog of War rendered onto an offscreen canvas
 * and projected right above the dungeon floor.
 * - Unexplored areas: pitch dark
 * - Explored but outside flashlight cone: dim cold silhouette
 * - Inside flashlight cone / near active flares: fully illuminated
 */
export class FogOfWarPass {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly explored: HTMLCanvasElement;
  private readonly tiles: ImageData;
  private readonly texture: THREE.CanvasTexture;
  readonly mesh: THREE.Mesh;

  private readonly worldWidth: number;
  private readonly worldHeight: number;
  private readonly scaleX: number;
  private readonly scaleZ: number;
  private lastGrid?: GridNav;
  private lastTopology = -1;
  private lastExploration = -1;
  private lastDark = false;
  private lastX = NaN;
  private lastZ = NaN;
  private lastAngle = NaN;
  private readonly lights: number[] = [];

  constructor(nav: GridNav, private readonly theme = 'abyss_hive') {
    this.worldWidth = nav.width * nav.tileSize;
    this.worldHeight = nav.height * nav.tileSize;

    const canvasW = 256;
    const canvasH = Math.round((this.worldHeight / this.worldWidth) * canvasW);

    this.canvas = document.createElement('canvas');
    this.canvas.width = canvasW;
    this.canvas.height = canvasH;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D context for FogOfWarPass');
    }
    this.ctx = ctx;
    this.explored = document.createElement('canvas');
    this.explored.width = nav.width;
    this.explored.height = nav.height;
    this.tiles = ctx.createImageData(nav.width, nav.height);
    this.scaleX = canvasW / this.worldWidth;
    this.scaleZ = canvasH / this.worldHeight;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;

    const geo = new THREE.PlaneGeometry(this.worldWidth, this.worldHeight);
    const mat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(this.worldWidth / 2, 0.08, this.worldHeight / 2);
    this.mesh.renderOrder = 8;
  }

  update(nav: GridNav, player: PlayerState, flares: readonly FlareEntity[], redCandleDark: boolean): void {
    // Only the spatial state affects the mask. Flare life ticks and tiny
    // residual camera damping should not send an identical texture to the GPU.
    const changed = nav !== this.lastGrid || nav.explorationRevision !== this.lastExploration;
    if (changed) {
      this.lastExploration = nav.explorationRevision;
      for (let z = 0; z < nav.height; z++) {
        for (let x = 0; x < nav.width; x++) {
          this.tiles.data[4 * (z * nav.width + x) + 3] = nav.isExplored(x, z) ? 255 : 0;
        }
      }
    }
    let lightsChanged = this.lights.length !== flares.length * 3;
    this.lights.length = flares.length * 3;
    for (let i = 0; i < flares.length; i++) {
      const { x, z, radius } = flares[i]!;
      const j = 3 * i;
      if (this.lights[j] === x && this.lights[j + 1] === z && this.lights[j + 2] === radius) continue;
      this.lights[j] = x;
      this.lights[j + 1] = z;
      this.lights[j + 2] = radius;
      lightsChanged = true;
    }
    if (!changed && !lightsChanged && nav.topologyRevision === this.lastTopology &&
        redCandleDark === this.lastDark && player.x === this.lastX && player.z === this.lastZ &&
        Math.abs(player.facingAngle - this.lastAngle) < .00001) return;
    this.lastGrid = nav;
    this.lastTopology = nav.topologyRevision;
    this.lastDark = redCandleDark;
    this.lastX = player.x;
    this.lastZ = player.z;
    this.lastAngle = player.facingAngle;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);

    // 1. Base unexplored darkness
    const shroud = this.theme === 'huaiyin_manor' ? '17,9,15' : this.theme === 'zero_express' ? '18,12,10' : '6,17,19';
    ctx.fillStyle = redCandleDark ? 'rgba(4, 2, 5, 0.96)' : `rgba(${shroud},0.88)`;
    ctx.fillRect(0, 0, w, h);

    // A bilinearly sampled cell mask gives a soft boundary without brighter
    // seams at overlapping edges. Upload the tiny source only on exploration.
    if (changed) this.explored.getContext('2d')!.putImageData(this.tiles, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = redCandleDark ? 0.22 : 0.67;
    ctx.drawImage(this.explored, 0, 0, w, h);
    ctx.globalAlpha = 1;

    const px = player.x * this.scaleX;
    const pz = player.z * this.scaleZ;

    // 3. Close personal awareness circle around player
    const closeR = (redCandleDark ? 1.8 : CLOSE_SENSE_RADIUS + 0.7) * this.scaleX;
    const closeGrad = ctx.createRadialGradient(px, pz, closeR * 0.25, px, pz, closeR);
    closeGrad.addColorStop(0, 'rgba(0,0,0,1)');
    closeGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = closeGrad;
    ctx.beginPath();
    ctx.arc(px, pz, closeR, 0, Math.PI * 2);
    ctx.fill();

    // 4. Flashlight raycasted visibility cone (clipped by walls!)
    const coneRange = redCandleDark ? FLASHLIGHT_RANGE * 0.42 : FLASHLIGHT_RANGE;
    const rayCount = 36;
    const coneGrad = ctx.createRadialGradient(px, pz, 2, px, pz, coneRange * this.scaleX);
    coneGrad.addColorStop(0, 'rgba(0,0,0,1)');
    coneGrad.addColorStop(0.72, 'rgba(0,0,0,0.92)');
    coneGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = coneGrad;

    ctx.beginPath();
    ctx.moveTo(px, pz);
    for (let i = 0; i <= rayCount; i++) {
      const t = i / rayCount;
      const ang =
        player.facingAngle - FLASHLIGHT_HALF_ANGLE_RAD + t * FLASHLIGHT_HALF_ANGLE_RAD * 2;
      const hit = nav.raycastWall(player.x, player.z, Math.cos(ang), Math.sin(ang), coneRange);
      ctx.lineTo(hit.x * this.scaleX, hit.z * this.scaleZ);
    }
    ctx.closePath();
    ctx.fill();

    // 5. Active Flares illuminate circular zones
    for (const flare of flares) {
      const fx = flare.x * this.scaleX;
      const fz = flare.z * this.scaleZ;
      const fr = flare.radius * this.scaleX;
      const fGrad = ctx.createRadialGradient(fx, fz, fr * 0.2, fx, fz, fr);
      fGrad.addColorStop(0, 'rgba(0,0,0,1)');
      fGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(fx, fz, fr, 0, Math.PI * 2);
      ctx.fill();
    }

    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
