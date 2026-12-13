import * as THREE from 'three';
import { makeDial, makeShield } from './sigils';
import type { PlayerState } from '@/core/types';

function createShadowMap(): THREE.DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot((x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1);
    const i = (y * size + x) * 4;
    data[i + 3] = Math.round(Math.pow(Math.max(0, 1 - r), 1.6) * 160);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.userData.shared = true;
  map.needsUpdate = true;
  return map;
}

/** One soft footprint per registry. Only opacity belongs to the fading actor. */
export class ContactShadows {
  private readonly plane = new THREE.PlaneGeometry(3, 2.2);
  private readonly map = createShadowMap();

  constructor() {
    this.plane.userData.shared = true;
  }

  add(group: THREE.Group, radius: number): void {
    const material = new THREE.MeshBasicMaterial({
      map: this.map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    });
    const shadow = new THREE.Mesh(this.plane, material);
    shadow.name = 'contact_shadow';
    shadow.scale.set(radius, radius, 1);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    group.add(shadow);
  }

  dispose(): void {
    this.map.dispose();
    this.plane.dispose();
  }
}

export function addPlayerEffects(group: THREE.Group): void {
  const aura = makeDial('GENE');
  aura.scale.setScalar(1.08);
  const guard = makeDial('GUARD');
  guard.scale.setScalar(.94);
  group.add(aura, guard, makeShield());
}

export function updatePlayerEffects(group: THREE.Group, player: PlayerState | null, elapsed: number): void {
  for (const name of ['gene_aura', 'energy_shield', 'guard_arc']) {
    const fx = group.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | undefined;
    if (!fx) continue;
    const power = !player ? 0 : name === 'gene_aura' ? player.geneActiveTimer :
      name === 'energy_shield' ? player.shield / 60 : player.isBlocking ? (player.parryWindowTimer > 0 ? 1 : .08) : 0;
    fx.visible = power > 0;
    if (!fx.visible) continue;
    fx.material.uniforms.phase!.value = elapsed;
    fx.material.uniforms.strength!.value = Math.min(1, power);
  }
}
