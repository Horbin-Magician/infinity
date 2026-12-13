import * as THREE from 'three';
import type { EnemyEntity, PlayerState } from '@/core/types';
import { getEnemy } from '@/data';

export function meterHeight(key: string) {
  return key === 'enemy_tyrant' || key === 'enemy_bride' ? 2.65 : key === 'enemy_stalker' ? 1.03 : 1.95;
}

// One screen-aligned strip per visible, wounded actor. Use the original
// anchor's depth for occlusion, even when the strip moves up a few pixels.
export class EnemyMeters {
  private readonly rect: THREE.InstancedBufferAttribute;
  private readonly life: THREE.InstancedBufferAttribute;
  private readonly previous = new WeakMap<EnemyEntity, number>();
  private readonly pixel = new THREE.Vector2();
  private readonly point = new THREE.Vector3();
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  constructor(capacity = 128) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0,
    ], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.rect = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.life = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
    geo.setAttribute('rect', this.rect.setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('life', this.life.setUsage(THREE.DynamicDrawUsage));
    geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { pixel: { value: this.pixel } },
      transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: /* glsl */ `
        attribute vec4 rect;
        attribute vec2 life;
        uniform vec2 pixel;
        varying vec2 uvBar, health;
        varying float width;
        void main() {
          uvBar = position.xy;
          width = rect.w;
          health = life;
          vec2 p = rect.xy + position.xy * vec2(width, 3.);
          gl_Position = vec4(p * pixel, rect.z, 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 uvBar, health;
        varying float width;
        void main() {
          float x = uvBar.x * width;
          float y = uvBar.y * 3.;
          float edge = min(width - abs(x), 3. - abs(y));
          float progress = .5 + x / (2. * (width - 1.));
          vec3 ink = vec3(.012, .009, .014);
          vec3 red = mix(vec3(.60,.034,.023), vec3(1.,.153,.075), smoothstep(-2.,2.,y));
          vec3 fill = progress <= health.x ? red : progress <= health.y ? vec3(1.,.64,.19) : ink;
          gl_FragColor = vec4(mix(ink, fill, smoothstep(.8,1.4,edge)), .94);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
    this.mesh.visible = false;
  }

  update(camera: THREE.PerspectiveCamera, height: number, player: Pick<PlayerState, 'x' | 'z'>,
         enemies: readonly EnemyEntity[], dt: number, reduced: boolean) {
    const w = height * camera.aspect / 2, h = height / 2;
    this.pixel.set(1 / w, 1 / h);
    const p = this.point.set(player.x, 2.03, player.z).project(camera);
    const head = p.y * h + 5, center = p.x * w;
    const foot = p.set(player.x, .1, player.z).project(camera).y * h - 5;
    const guard = (head - foot) * .32;
    const width = THREE.MathUtils.clamp(Math.round(height * .019), 15, 28);
    let count = 0;
    for (const e of enemies) {
      if (!e.visibleToPlayer || e.hp <= 0) {
        this.previous.delete(e);
        continue;
      }
      const ratio = THREE.MathUtils.clamp(e.hp / Math.max(e.maxHp, 1), 0, 1);
      const trail = reduced ? ratio : THREE.MathUtils.damp(this.previous.get(e) ?? ratio, ratio, 8, dt);
      this.previous.set(e, Math.max(ratio, trail));
      if (ratio === 1 && !e.hitFlashTimer) continue;
      const def = getEnemy(e.defId);
      p.set(e.x, meterHeight(def.visualKey), e.z).project(camera);
      const half = def.tier === 'boss' ? Math.round(1.45 * width) : width;
      const x = Math.round(p.x * w), base = Math.round(p.y * h);
      if (Math.abs(x) > w + half || Math.abs(base) > h + 3 || Math.abs(p.z) > 1) continue;
      // Prefer the actor's own anchor. Never draw across the traveller or
      // detach a bar far enough to misidentify the foe underneath it.
      let y = base;
      if (Math.abs(x - center) < half + guard && y > foot) y = Math.max(y, Math.ceil(head));
      for (let i = 0; i < count && y <= base + half; i++) {
        if (Math.abs(x - this.rect.getX(i)) < half + this.rect.getW(i) + 2 &&
            Math.abs(y - this.rect.getY(i)) < 8) {
          y = this.rect.getY(i) + 8;
          i = -1;
        }
      }
      if (y > base + half || (y > foot && y < head && Math.abs(x - center) < half + guard)) continue;
      this.rect.setXYZW(count, x, y, p.z, half);
      this.life.setXY(count, Math.max(.035, ratio), trail);
      if (++count === this.rect.count) break;
    }
    this.mesh.visible = count > 0;
    this.mesh.geometry.instanceCount = count;
    if (!count) return;
    for (const attr of [this.rect, this.life]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, count * attr.itemSize);
      attr.needsUpdate = true;
    }
  }
}
