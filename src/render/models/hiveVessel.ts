import * as THREE from 'three';
import type { GridNav } from '@/core/nav/GridNav';
import { batchDetails, contourHull, detail, tube } from './craft';

/** Pick one illuminated tank per long run and one on each isolated two-tile pier. */
export function vesselSites(nav: GridNav): Set<string> {
  const cells = new Set<string>();
  for (let z = 0; z < nav.height - 1; z++) {
    let run = 0;
    for (let x = 0; x < nav.width; x++) {
      if (nav.getTile(x, z) !== 'wall' || nav.getTile(x, z + 1) === 'door' || !nav.isWalkable(x, z + 1)) {
        run = 0;
        continue;
      }
      run++;
      const pier = run === 2 && nav.getTile(x + 1, z) !== 'wall';
      if (pier || run % 7 === 3) cells.add(`${x},${z}`);
    }
  }
  return cells;
}

/** Replaces one solid wall cell, including the backing and its shadow. All pieces fit in 1.5 m. */
export function buildVessel(): THREE.Group {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x263c41, roughness: 0.44, metalness: 0.52 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x87928b, roughness: 0.36, metalness: 0.63 });
  const umber = new THREE.MeshStandardMaterial({ color: 0x091e22, roughness: 0.71 });
  const mint = new THREE.MeshBasicMaterial({ color: 0x89ffdb, toneMapped: false });
  const fluid = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

  detail(g, new THREE.BoxGeometry(1.48, 2.48, 0.24), iron, 0, 1.24, -0.62);
  detail(g, new THREE.BoxGeometry(1.46, 0.3, 1.43), iron, 0, 0.15, 0);
  for (const s of [-1, 1]) {
    detail(g, new THREE.BoxGeometry(0.19, 2.46, 0.59), iron, s * 0.64, 1.24, -0.18);
    detail(g, new THREE.CylinderGeometry(0.048, 0.049, 2.25, 8), steel, s * 0.66, 1.39, 0.21);
    tube(g, [[s * 0.61, 2.17, 0.04], [s * 0.55, 2.8, 0.28], [s * 0.2, 2.74, 0.17]], 0.041, umber);
    tube(g, [[s * 0.69, 1.19, 0.24], [s * 0.52, 1.03, 0.46], [s * 0.41, 0.29, 0.42]], 0.041, iron);
    detail(g, new THREE.BoxGeometry(0.085, 1.86, 0.1), iron, s * 0.51, 1.32, 0.39);
    for (const y of [0.56, 2.12]) {
      detail(g, new THREE.BoxGeometry(0.14, 0.23, 0.12), steel, s * 0.51, y, 0.39);
      detail(g, new THREE.BoxGeometry(0.055, 0.035, 0.04), mint, s * 0.51, y, 0.45);
    }
  }
  for (const y of [0.35, 2.37]) {
    detail(g, new THREE.CylinderGeometry(0.65, 0.65, 0.29, 18), iron, 0, y, 0.06);
    detail(g, new THREE.CylinderGeometry(0.66, 0.66, 0.052, 18), steel, 0, y, 0.06);
    const seal = y < 1 ? 0.52 : 2.2;
    detail(g, new THREE.CylinderGeometry(0.563, 0.563, 0.065, 20), mint, 0, seal, 0.06);
  }
  for (const [r, y, mat] of [[0.46, 2.53, umber], [0.35, 2.55, mint], [0.29, 2.57, iron]] as const)
    detail(g, new THREE.CylinderGeometry(r, r, 0.04, 16), mat, 0, y, 0.06);
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * i / 5;
    detail(g, new THREE.CylinderGeometry(0.049, 0.052, 0.07, 6), steel,
      Math.sin(a) * 0.54, 2.52, 0.06 + Math.cos(a) * 0.54);
  }

  // A luminous concave backing gives the suspended silhouette depth without glass sorting.
  const back = new THREE.CylinderGeometry(0.54, 0.54, 1.72, 18, 6, true, Math.PI / 2, Math.PI);
  const pos = back.getAttribute('position');
  const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const low = new THREE.Color(0x0f504d), high = new THREE.Color(0x62edc2);
  for (let i = 0; i < pos.count; i++) {
    const c = low.clone().lerp(high, (0.1 - pos.getZ(i)) * (1.3 - pos.getY(i) ** 2));
    colors.setXYZ(i, c.r, c.g, c.b);
  }
  fluid.side = THREE.BackSide;
  back.setAttribute('color', colors);
  detail(g, back, fluid, 0, 1.36, 0.17);
  // Grade the light from pale mint at the centre to a deep green at the rim.
  const lens = new THREE.RingGeometry(0, 0.563, 20, 4);
  const lensPos = lens.getAttribute('position');
  const light = new THREE.BufferAttribute(new Float32Array(lensPos.count * 3), 3);
  for (let i = 0; i < lensPos.count; i++) {
    const radius = Math.hypot(lensPos.getX(i), lensPos.getY(i));
    const c = high.clone().lerp(low, Math.min(1, radius * 1.65));
    light.setXYZ(i, c.r, c.g, c.b);
  }
  lens.setAttribute('color', light);
  detail(g, lens, fluid, 0, 0.556, 0.06).rotation.x = Math.PI / 2;
  const body = contourHull([
    [-0.31, 0.02, 0.02, -0.13], [-0.13, 0.105, 0.085, -0.105],
    [0.01, 0.08, 0.085, -0.12], [0.18, 0.175, 0.12, -0.04],
    [0.28, 0.14, 0.1, 0.045], [0.32, 0.051, 0.05, 0.098],
  ], 9);
  detail(g, body, umber, 0, 1.38, 0.24);
  detail(g, new THREE.SphereGeometry(0.113, 9, 7), umber, 0.135, 1.75, 0.3).scale.y = 1.27;
  tube(g, [[-0.09, 1.58, 0.28], [-0.32, 1.32, 0.24], [-0.37, 1.05, 0.21]], 0.035, umber);
  tube(g, [[0.096, 1.61, 0.29], [0.078, 1.34, 0.34], [-0.15, 1.18, 0.4]], 0.044, umber);
  for (let i = 0; i < 6; i++) {
    const x = i * 0.047 - 0.18, curl = 0.055 * Math.sin(i * 2);
    tube(g, [[x, 1.56, 0.26], [x - 0.07, 1.37, 0.26],
      [x + curl, 1.15, 0.27], [x + 0.13 + curl, 0.91, 0.29],
      [x - 0.03, 0.67 + 0.035 * (i % 3), 0.26]], 0.009 + (i % 3) * 0.01, umber);
  }
  for (let i = 0; i < 13; i++) {
    const x = (i % 2 ? -1 : 1) * (0.26 + 0.145 * Math.cos(i * 2.4));
    detail(g, new THREE.SphereGeometry(0.011 + (i % 3) * 0.007, 5, 4), mint, x, 0.61 + i * 0.116, 0.32);
  }
  // Thin specular streaks on the convex front catch the eye even at gameplay distance.
  for (const x of [-0.41, 0.37])
    detail(g, new THREE.BoxGeometry(0.022, x < 0 ? 0.84 : 0.46, 0.019), mint, x, 1.52, 0.45);
  batchDetails(g);
  return g;
}
