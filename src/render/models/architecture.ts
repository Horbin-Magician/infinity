import * as THREE from 'three';
import type { GridNav } from '@/core/nav/GridNav';
import { batchDetails, bevelBox, detail, tube } from './craft';

/** A wall-face kit, entirely on the solid side of the navigation boundary. */
function wallKit(theme: string, width: number, variant: number): THREE.Group {
  const g = new THREE.Group();
  const manor = theme === 'huaiyin_manor',
    train = theme === 'zero_express';
  const material = (color: number, metalness = 0.2, roughness = 0.65) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const structure = material(manor ? 0x512a29 : train ? 0x35514e : 0x3f5361, manor ? 0.1 : 0.45);
  const trim = material(manor ? 0xa18152 : train ? 0xb19764 : 0x99a6a5, 0.55, 0.45);
  const recess = material(manor ? 0x211c23 : train ? 0x172a30 : 0x1b2935);
  const glow = new THREE.MeshStandardMaterial({
    color: manor ? 0xc17e58 : train ? 0xd4b579 : 0x88c4cf,
    emissive: manor ? 0xa44326 : train ? 0x9d6426 : 0x3c879b,
    emissiveIntensity: 0.55,
  });
  // Local +Z points into the passage; all geometry remains at z <= 0.
  detail(g, bevelBox(width, 0.19, 0.14), structure, 0, 0.1, -0.08);
  detail(g, bevelBox(width, 0.11, 0.18), trim, 0, 2.24, -0.1);
  for (const side of [-1, 1]) {
    detail(g, bevelBox(0.12, 2.18, 0.18), structure, side * (width / 2 - 0.08), 1.16, -0.1);
    detail(g, bevelBox(0.18, 0.12, 0.22), trim, side * (width / 2 - 0.1), 0.24, -0.12);
  }
  if (manor) {
    detail(g, bevelBox(width - 0.28, 1.12, 0.06), recess, 0, 1.46, -0.08);
    // Geometric Chinese lattice over recessed timber panels.
    for (let i = -2; i <= 2; i++)
      detail(g, bevelBox(0.035, 1.04, 0.04), trim, (i * (width - 0.4)) / 5, 1.46, -0.025);
    for (const y of [1.0, 1.28, 1.64, 1.94])
      detail(g, bevelBox(width - 0.35, 0.035, 0.04), structure, 0, y, -0.025);
    const diamond = detail(g, new THREE.TorusGeometry(0.2, 0.025, 4, 4), trim, 0, 1.46, -0.025);
    diamond.rotation.z = Math.PI / 4;
    // Layered ceramic roof tiles contained within the wall footprint.
    for (let i = 0; i < 8; i++) {
      const tile = detail(
        g,
        new THREE.CylinderGeometry(0.085, 0.085, 0.48, 6, 1, true, 0, Math.PI),
        structure,
        (i - 3.5) * (width / 8),
        2.38,
        -0.23
      );
      tile.rotation.x = Math.PI / 2;
      tile.rotation.z = Math.PI / 2;
    }
    detail(g, bevelBox(width, 0.065, 0.46), recess, 0, 2.31, -0.24);
    if (variant === 1) {
      const lantern = detail(g, new THREE.SphereGeometry(0.16, 10, 8), glow, 0, 1.88, -0.18);
      lantern.scale.set(1, 1.3, 0.7);
      for (const y of [1.67, 2.09])
        detail(g, new THREE.CylinderGeometry(0.12, 0.12, 0.05, 8), trim, 0, y, -0.18);
      detail(g, bevelBox(0.025, 0.2, 0.025), trim, 0, 1.55, -0.17);
    }
  } else if (train) {
    // Rounded carriage window with inset glass and a brass oval frame.
    detail(g, bevelBox(width - 0.35, 1.15, 0.08), trim, 0, 1.45, -0.07);
    detail(g, bevelBox(width - 0.46, 1.02, 0.08), recess, 0, 1.45, -0.025);
    detail(g, bevelBox(0.035, 1.01, 0.025), trim, 0, 1.45, -0.014);
    detail(g, bevelBox(width - 0.45, 0.035, 0.025), trim, 0, 1.44, -0.014);
    detail(g, bevelBox(width - 0.28, 0.06, 0.12), trim, 0, 0.85, -0.07);
    for (let i = -2; i <= 2; i++)
      detail(g, bevelBox(0.06, 0.39, 0.08), structure, (i * (width - 0.4)) / 5, 0.51, -0.05);
    if (variant === 1) {
      detail(g, bevelBox(0.28, 0.13, 0.1), glow, 0, 2.1, -0.06);
      for (const side of [-1, 1])
        detail(g, new THREE.SphereGeometry(0.035, 6, 4), trim, side * 0.24, 2.1, -0.04);
    }
  } else {
    // Recessed armor, service conduit, louvers and a restrained status strip.
    detail(g, bevelBox(width - 0.3, 1.22, 0.1), structure, 0, 1.43, -0.08);
    detail(g, bevelBox(width - 0.48, 0.84, 0.04), recess, 0, 1.48, -0.02);
    if (variant === 1)
      for (let i = 0; i < 6; i++)
        detail(g, bevelBox(width - 0.55, 0.055, 0.04), trim, 0, 1.17 + i * 0.12, -0.025);
    else {
      const inset = detail(g, bevelBox(0.12, 0.62, 0.035), trim, -0.35, 1.45, -0.022);
      inset.rotation.z = -0.35;
      detail(g, bevelBox(0.48, 0.025, 0.03), glow, 0.08, 1.66, -0.014);
    }
    tube(
      g,
      [
        [-width / 2, 0.55, -0.09],
        [-0.3, 0.55, -0.09],
        [0, 0.73, -0.09],
        [width / 2, 0.73, -0.09],
      ],
      0.045,
      trim
    );
    for (const side of [-1, 1])
      for (const y of [0.92, 2.03])
        detail(
          g,
          new THREE.SphereGeometry(0.035, 6, 4),
          trim,
          side * (width / 2 - 0.23),
          y,
          -0.035
        );
  }
  batchDetails(g);
  return g;
}

/** Instanced facade kits: extra craft costs a fixed number of draws, not one per wall. */
export function buildArchitecture(nav: GridNav, theme: string, excludedFaces: ReadonlySet<string> = new Set()): THREE.Group {
  const root = new THREE.Group();
  root.name = 'dungeon_architecture';
  const transforms: THREE.Matrix4[][] = [[], []];
  const dummy = new THREE.Object3D();
  const directions: Array<[number, number, number]> = [
    [0, 1, 0],
    [1, 0, Math.PI / 2],
    [0, -1, Math.PI],
    [-1, 0, -Math.PI / 2],
  ];
  for (let gz = 0; gz < nav.height; gz++)
    for (let gx = 0; gx < nav.width; gx++) {
      if (nav.getTile(gx, gz) !== 'wall') continue;
      const p = nav.gridToWorldCenter(gx, gz);
      for (const [dx, dz, angle] of directions) {
        if (excludedFaces.has(`${gx},${gz},${dx},${dz}`)) continue;
        if (!nav.inBounds(gx + dx, gz + dz) || nav.getTile(gx + dx, gz + dz) === 'wall') continue;
        dummy.position.set(
          p.x + dx * (nav.tileSize / 2 + 0.012),
          0,
          p.z + dz * (nav.tileSize / 2 + 0.012)
        );
        dummy.rotation.set(0, angle, 0);
        dummy.updateMatrix();
        transforms[(gx + gz) % 3 === 0 ? 1 : 0]!.push(dummy.matrix.clone());
      }
    }
  for (let variant = 0; variant < 2; variant++) {
    const matrices = transforms[variant]!;
    if (!matrices.length) continue;
    const kit = wallKit(theme, nav.tileSize, variant);
    for (const child of kit.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      child.updateMatrix();
      child.geometry.applyMatrix4(child.matrix);
      const inst = new THREE.InstancedMesh(child.geometry, child.material, matrices.length);
      matrices.forEach((m, i) => inst.setMatrixAt(i, m));
      // The enclosing wall already supplies the silhouette shadow.
      inst.castShadow = false;
      inst.receiveShadow = true;
      root.add(inst);
    }
  }
  return root;
}
