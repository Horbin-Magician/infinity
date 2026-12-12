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
  private readonly texture: THREE.CanvasTexture;
  readonly mesh: THREE.Mesh;

  private readonly worldWidth: number;
  private readonly worldHeight: number;
  private readonly scaleX: number;
  private readonly scaleZ: number;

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
    this.scaleX = canvasW / this.worldWidth;
    this.scaleZ = canvasH / this.worldHeight;

    this.texture = new THREE.CanvasTexture(this.canvas);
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
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);

    // 1. Base unexplored darkness
    const shroud = this.theme === 'huaiyin_manor' ? '5,3,3' : this.theme === 'zero_express' ? '5,4,3' : '3,5,6';
    ctx.fillStyle = redCandleDark ? 'rgba(4, 2, 5, 0.96)' : `rgba(${shroud},0.88)`;
    ctx.fillRect(0, 0, w, h);

    // 2. Explored tiles become semi-transparent dim shroud
    const tileW = nav.tileSize * this.scaleX + 0.8;
    const tileH = nav.tileSize * this.scaleZ + 0.8;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = redCandleDark ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.63)';
    for (let gz = 0; gz < nav.height; gz++) {
      for (let gx = 0; gx < nav.width; gx++) {
        if (!nav.isExplored(gx, gz)) continue;
        ctx.fillRect(gx * nav.tileSize * this.scaleX, gz * nav.tileSize * this.scaleZ, tileW, tileH);
      }
    }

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
