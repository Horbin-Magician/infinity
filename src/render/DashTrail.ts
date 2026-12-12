import * as THREE from 'three';
import type { PlayerState } from '@/core/types';

const SEGMENTS = 24;
const LENGTH = 2.45;
const FADE = 0.15;
const ink = {
  roll: [0xff421c, 0x941809, 0xffc564],
  blood_mist: [0xf71d46, 0x73051b, 0xff9378],
  spirit_step: [0x45e3b2, 0x0b6556, 0xe3ffb3],
} as const;

// The same stroke splits into uneven bristles near the dry end.
const bristles = [
  { width: 0.21, spread: 0, lift: 0, end: 1, accent: false },
  { width: 0.067, spread: -0.16, lift: -0.066, end: 0.88, accent: false },
  { width: 0.035, spread: 0.155, lift: 0.032, end: 0.78, accent: true },
  { width: 0.025, spread: -0.22, lift: 0.08, end: 0.69, accent: false },
];
const vertices = (SEGMENTS + 1) * bristles.length * 2;

/** One ribbon mesh, with its spine sampled from actual post-collision positions. */
export class DashTrail {
  readonly root = new THREE.Group();
  private readonly position = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3);
  private readonly color = new THREE.BufferAttribute(new Float32Array(vertices * 4), 4);
  private readonly material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
    depthWrite: false, toneMapped: false,
  });
  private readonly dye = new THREE.Color();
  private readonly tip = new THREE.Color();
  private palette?: PlayerState['dashKind'];
  private readonly previous = new THREE.Vector2(NaN, NaN);
  private readonly path = Array.from({ length: 64 }, () => new THREE.Vector2());
  private count = 0;
  private dashing = false;
  private life = 0;
  private strength = 0;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.position.setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', this.color.setUsage(THREE.DynamicDrawUsage));
    const indices: number[] = [];
    const stride = bristles.length * 2;
    for (let i = 0; i < vertices - stride; i += 2) {
      indices.push(i, i + 1, i + stride, i + 1, i + stride + 1, i + stride);
    }
    geometry.setIndex(indices);
    const ribbon = new THREE.Mesh(geometry, this.material);
    ribbon.frustumCulled = false;
    ribbon.renderOrder = 3;
    this.root.name = 'dash_trail';
    this.root.add(ribbon);
    this.root.visible = false;
  }

  update(player: PlayerState, dt: number, reduced: boolean): void {
    const { x, z } = player;
    if (reduced || !Number.isFinite(this.previous.x)) {
      this.previous.set(x, z);
      this.dashing = this.root.visible = false;
      this.count = this.life = 0;
      return;
    }
    if (dt <= 0) return;
    const active = player.dashTimer > 0;
    const landing = this.dashing && this.count > 1;
    const travel = Math.hypot(x - this.previous.x, z - this.previous.y);
    // Even a full-speed mist step is under 2 m per simulation tick. Never
    // bridge a teleport or continue the previous roll across a new one.
    const jump = travel > 2;
    if ((active && !this.dashing) || jump) {
      this.count = this.life = 0;
    }
    if ((active || landing) && travel > 0.001 && !jump) {
      if (!this.count) this.path[this.count++]!.copy(this.previous);
      // Keep the live endpoint, but space out earlier samples even in slow motion.
      if (this.count > 1 && this.path[this.count - 1]!.distanceTo(this.path[this.count - 2]!) < 0.07) this.count--;
      this.count = Math.min(this.count + 1, this.path.length);
      this.path[this.count - 1]!.set(x, z);
      this.draw(player.dashKind);
      this.life = FADE;
    } else {
      this.life = Math.max(0, this.life - dt);
      if (!this.life) this.count = 0;
    }
    this.root.visible = this.life > 0 && this.strength > 0;
    this.material.opacity = this.strength * (this.life / FADE) ** 1.5;
    this.dashing = active;
    this.previous.set(x, z);
  }

  private draw(kind: PlayerState['dashKind']) {
    let length = 0;
    for (let i = 1; i < this.count; i++) length += this.path[i - 1]!.distanceTo(this.path[i]!);
    const gap = Math.min(0.28, length * 0.4);
    const span = Math.min(LENGTH, length - gap);
    this.strength = THREE.MathUtils.smoothstep(span, 0.1, 0.8);
    if (!this.strength) return;

    const tint = this.palette !== kind;
    if (tint) this.tip.setHex(ink[kind][1]);
    let segment = this.count - 1;
    let covered = 0;
    let index = 0;
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      const distance = gap + span * t;
      let a = this.path[segment]!, b = this.path[segment - 1]!;
      let step = a.distanceTo(b);
      while (segment > 1 && covered + step < distance) {
        covered += step;
        segment--;
        a = b;
        b = this.path[segment - 1]!;
        step = a.distanceTo(b);
      }
      const nx = (b.y - a.y) / Math.max(step, 1e-6);
      const nz = (a.x - b.x) / Math.max(step, 1e-6);
      const x = a.x - nz * (distance - covered);
      const z = a.y + nx * (distance - covered);
      const arc = Math.sin(t * Math.PI);
      const height = 0.59 - 0.37 * t + 0.08 * arc;
      for (let j = 0; j < bristles.length; j++) {
        const brush = bristles[j]!;
        const taper = Math.max(0, 1 - t / brush.end) * Math.min(1, t * 12);
        const spread = arc * (brush.spread + 0.065 * Math.sin(7 * t));
        const width = brush.width * Math.sqrt(taper) * (1 + 0.12 * Math.sin(i * 4 + j));
        if (tint) this.dye.setHex(ink[kind][brush.accent ? 2 : 0]).lerp(this.tip, t * t);
        for (let edge = -1; edge <= 1; edge += 2) {
          const lateral = (spread + edge * width * 0.5) * this.strength;
          this.position.setXYZ(index, x + nx * lateral, height + brush.lift * arc + lateral * 0.26, z + nz * lateral);
          if (tint) this.color.setXYZW(index, this.dye.r, this.dye.g, this.dye.b, taper * 0.91);
          index++;
        }
      }
    }
    this.position.needsUpdate = true;
    if (tint) {
      this.palette = kind;
      this.color.needsUpdate = true;
    }
  }
}
