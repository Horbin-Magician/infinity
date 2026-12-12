import * as THREE from 'three';
import { batchDetails, detail } from './craft';

function lanternShade(): THREE.BufferGeometry {
  // A hot lower core seen through crimson paper, with alternating bamboo ribs.
  const silhouette = [
    [0.105, -0.32, 0x871513], [0.234, -0.243, 0xff421f],
    [0.29, -0.11, 0xff8b3c], [0.305, 0.025, 0xff471a],
    [0.28, 0.175, 0xee2111], [0.21, 0.266, 0xc1180f], [0.118, 0.31, 0x781409],
  ] as const;
  const silk = new THREE.LatheGeometry(silhouette.map(([r, y]) => new THREE.Vector2(r, y)), 36);
  const p = silk.getAttribute('position');
  const tint = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) {
    const rib = Math.floor(i / silhouette.length) % 3 === 0;
    const color = new THREE.Color(silhouette[i % silhouette.length]![2]);
    if (rib) {
      color.multiplyScalar(0.43);
      p.setXYZ(i, p.getX(i) * 0.92, p.getY(i), p.getZ(i) * 0.92);
    }
    tint.setXYZ(i, color.r, color.g, color.b);
  }
  silk.setAttribute('color', tint);
  return silk;
}

/** Wall local origin directly below the fixture. Only the suspended pieces overhang the aisle. */
export function lampHousing(theme: string): THREE.Group {
  const unit = new THREE.Group();
  const manor = theme === 'huaiyin_manor', rail = theme === 'zero_express';
  const metal = new THREE.MeshStandardMaterial({
    color: manor || rail ? 0xe1a34e : 0x6d8883, metalness: 0.48, roughness: 0.46,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: manor ? 0x9b2518 : 0x2e3234,
    emissive: manor ? 0x500500 : 0, roughness: 0.62,
  });
  const light = new THREE.MeshBasicMaterial({
    color: manor ? 0xffffff : rail ? 0xffebae : 0x99ffdc,
    vertexColors: manor, toneMapped: false,
  });
  if (manor) {
    const y = 1.94, z = 0.23;
    detail(unit, new THREE.BoxGeometry(0.065, 0.07, 0.41), metal, 0, 2.37, 0.112);
    detail(unit, new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6), dark, 0, 2.31, z);
    detail(unit, lanternShade(), light, 0, y, z);
    for (const s of [-1, 1]) {
      detail(unit, new THREE.CylinderGeometry(0.129, 0.129, 0.071, 12), metal, 0, y + s * 0.314, z);
      detail(unit, new THREE.CylinderGeometry(0.085, 0.085, 0.036, 12), dark, 0, y + s * 0.367, z);
      // The gathered cloth narrows at the knot and hangs lower between supports.
      const sash = new THREE.PlaneGeometry(0.65, 0.148, 12, 4);
      const p = sash.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / 0.65 + 0.5, v = p.getY(i) / 0.148;
        const bend = Math.sin(Math.PI * u);
        p.setXYZ(i, p.getX(i), p.getY(i) * (0.42 + bend) - 0.19 * bend,
          0.055 * bend + 0.028 * Math.cos(7 * v));
      }
      sash.computeVertexNormals();
      detail(unit, sash, dark, s * 0.4, 2.32, 0.055);
      const tassel = detail(unit, new THREE.CylinderGeometry(0.018, 0.036, 0.235, 6), dark, s * 0.052, 1.40, z);
      tassel.rotation.z = s * 0.2;
    }
    detail(unit, new THREE.OctahedronGeometry(0.06), metal, 0, 1.51, z);
    detail(unit, new THREE.CylinderGeometry(0.022, 0.049, 0.35, 7), dark, 0, 1.31, z);
  } else if (rail) {
    // The headlamp leans back into its brass hood so the lens reads from above.
    detail(unit, new THREE.BoxGeometry(0.91, 0.86, 0.16), dark, 0, 2.04, -0.01);
    for (const [r, d, offset, mat] of [
      [0.287, 0.20, 0.05, dark], [0.25, 0.09, 0.17, metal],
      [0.21, 0.064, 0.21, dark], [0.17, 0.043, 0.25, light],
    ] as const)
      detail(unit, new THREE.CylinderGeometry(r, r, d, 16), mat, 0, 2.22 + offset * 0.65, offset * 0.75)
        .rotation.x = 0.86;
    for (const s of [-1, 1]) {
      detail(unit, new THREE.BoxGeometry(0.445, 0.095, 0.04), metal, s * 0.198, 1.886, 0.089)
        .rotation.z = s * 0.45;
      detail(unit, new THREE.BoxGeometry(0.039, 0.77, 0.04), metal, s * 0.439, 2.04, 0.077);
    }
  } else {
    detail(unit, new THREE.BoxGeometry(1.03, 0.14, 0.27), dark, 0, 2.38, 0.021);
    detail(unit, new THREE.BoxGeometry(0.87, 0.086, 0.154), light, 0, 2.425, 0.106);
    for (const s of [-1, 1])
      detail(unit, new THREE.BoxGeometry(0.098, 0.17, 0.295), metal, s * 0.46, 2.4, 0.042);
  }
  batchDetails(unit);
  return unit;
}
