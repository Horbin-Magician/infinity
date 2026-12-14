import * as THREE from 'three';
import { expect, it } from 'vitest';
import { disposeModel } from '@/render/models/materials';
import { animateScarf, createScarf } from '@/render/models/scarf';

it('keeps the wind strips near the knot and takes the short turn across the yaw seam', () => {
  const scarf = createScarf();
  scarf.rotation.y = Math.PI - 0.01;
  animateScarf(scarf, 1);
  scarf.rotation.y = -Math.PI + 0.01;
  animateScarf(scarf, 1.016);
  const geometry = (scarf.getObjectByName('silk') as THREE.Mesh).geometry;
  const uv = geometry.getAttribute('uv');
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    if (uv.getX(i) === 0) expect(new THREE.Vector3().fromBufferAttribute(pos, i).length()).toBeLessThan(0.08);
    if (uv.getX(i) === 1) expect(pos.getX(i)).toBeGreaterThan(1);
  }
  disposeModel(scarf);
});
