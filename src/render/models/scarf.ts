import * as THREE from 'three';
import { detail } from './craft';

/** Light cloth that stays anchored to the collar and twists along the free hem. */
export function createScarf() {
  const cloth = new THREE.MeshStandardMaterial({
    color: 0xbb2513,
    roughness: 0.9,
    emissive: 0x661408,
    side: THREE.DoubleSide,
  });
  const scarf = new THREE.Group();
  scarf.name = 'scarf';
  const collar = detail(scarf, new THREE.TorusGeometry(0.24, 0.078, 6, 12), cloth, 0, 0, 0);
  collar.rotation.x = Math.PI / 2;
  const silk = detail(scarf, new THREE.PlaneGeometry(1, 1, 24, 4), cloth, 0.15, 0, 0.18);
  silk.name = 'silk';
  silk.frustumCulled = false;
  return scarf;
}

export function animateScarf(scarf: THREE.Group, elapsed: number) {
  const silk = scarf.getObjectByName('silk') as THREE.Mesh;
  const geometry = silk.geometry;
  const position = geometry.getAttribute('position'),
    uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i) - 0.5;
    const wave = u * 5.4 - elapsed * 2.4;
    position.setXYZ(
      i,
      u * (1.5 + Math.sin(v * 19) * 0.047),
      v * (0.16 - u * 0.06) + u * (0.19 * Math.sin(wave) - 0.1),
      u * (0.1 + 0.15 * Math.sin(wave + 0.7)) + v * Math.sin(wave) * 0.12
    );
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
}
