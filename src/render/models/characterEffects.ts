import * as THREE from 'three';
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
  const aura = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.018, 6, 40), new THREE.MeshBasicMaterial({
    color: 0xe8c984, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  aura.name = 'gene_aura'; aura.rotation.x = Math.PI / 2; aura.position.y = 0.12; aura.visible = false;
  const shield = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 12), new THREE.MeshBasicMaterial({
    color: 0x70bccf, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending,
    wireframe: true,
  }));
  shield.name = 'energy_shield'; shield.position.y = 0.9; shield.scale.y = 1.3; shield.visible = false;
  group.add(aura, shield);
}

export function updatePlayerEffects(group: THREE.Group, player: PlayerState | null, elapsed: number): void {
  const aura = group.getObjectByName('gene_aura') as THREE.Mesh | undefined;
  const shield = group.getObjectByName('energy_shield');
  if (aura) {
    aura.visible = !!player && player.geneActiveTimer > 0;
    aura.scale.setScalar(1 + Math.sin(elapsed * 10) * 0.035);
  }
  if (shield) shield.visible = !!player && player.shield > 0;
}
