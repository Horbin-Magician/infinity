import * as THREE from 'three';
import type { GridNav } from '@/core/nav/GridNav';
import { addManorRoofs } from './manorRoof';
import { batchDetails, bevelBox, detail, tube } from './craft';

/** A wall-face kit, entirely on the solid side of the navigation boundary. */
function wallKit(theme: string, width: number, variant: number): THREE.Group {
  const g = new THREE.Group();
  const manor = theme === 'huaiyin_manor',
    train = theme === 'zero_express';
  const material = (color: number, metalness = 0.2, roughness = 0.65) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const structure = material(manor ? 0x70342c : train ? 0x3f4848 : 0x35585a, manor ? 0.1 : 0.45);
  const trim = material(manor ? 0xc79452 : train ? 0xc59551 : 0x8eaaa4, 0.55, 0.45);
  const recess = material(manor ? 0x1c171f : train ? 0x171d23 : 0x10262d);
  const glow = new THREE.MeshStandardMaterial({
    color: manor ? 0xb24927 : train ? 0xd4b579 : 0x77d9b0,
    emissive: manor ? 0xa42313 : train ? 0xc27727 : 0x3adba1,
    emissiveIntensity: manor ? 0.19 : 0.72,
  });
  // Local +Z points into the passage; all geometry remains at z <= 0.
  detail(g, new THREE.BoxGeometry(width, 0.19, 0.14), structure, 0, 0.1, -0.08);
  detail(g, new THREE.BoxGeometry(width, 0.11, 0.18), trim, 0, 2.24, -0.1);
  for (const side of [-1, 1]) {
    detail(g, bevelBox(0.12, 2.18, 0.18), structure, side * (width / 2 - 0.08), 1.16, -0.1);
    detail(g, new THREE.BoxGeometry(0.18, 0.12, 0.22), trim, side * (width / 2 - 0.1), 0.24, -0.12);
  }
  if (manor) {
    // Paper screens behind a stepped lattice, with brass scroll brackets under the beam.
    const box = (w: number, h: number, x: number, y: number, mat: THREE.Material) =>
      detail(g, new THREE.BoxGeometry(w, h, 0.034), mat, x, y, -0.025);
    detail(g, new THREE.BoxGeometry(width - 0.22, 1.3, 0.04), variant ? glow : recess, 0, 1.41, -0.072);
    for (const side of [-1, 1]) {
      const x = (width / 2 - 0.18) * side;
      box(0.067, 1.96, x, 1.23, structure);
      box(0.27, 0.075, x - side * 0.04, 2.12, trim);
      box(0.18, 0.09, x, 2.04, structure);
      box(0.074, 0.61, x * 0.66, 0.53, structure);
      for (const edge of [-1, 1]) {
        const y = 1.41 + edge * 0.46;
        box(0.30, 0.036, x - side * 0.16, y, trim);
        box(0.036, 0.18, x - side * 0.3, y + edge * 0.075, trim);
        box(0.036, 0.32, x - side * 0.15, y - edge * 0.03, trim);
        box(0.15, 0.036, x - side * 0.08, y - edge * 0.19, trim);
      }
      box(0.039, 1.21, x * 0.38, 1.41, structure);
    }
    for (const y of [0.77, 1.41, 2.04]) box(width - 0.16, 0.065, 0, y, structure);
    for (const side of [-1, 1]) {
      box(0.036, 1.22, 0.085 * side, 1.41, trim);
      box(width - 0.35, 0.027, 0, 1.41 + side * 0.10, trim);
    }
    detail(g, new THREE.TorusGeometry(0.26, 0.03, 4, 4), trim, 0, 1.41, -0.028);
  } else if (train) {
    // Rounded carriage window with inset glass and a brass oval frame.
    detail(g, bevelBox(width - 0.35, 1.15, 0.08), trim, 0, 1.45, -0.07);
    detail(g, bevelBox(width - 0.46, 1.02, 0.05), variant ? glow : recess, 0, 1.45, -0.043);
    // Ribbed carriage shoulder, exposed brass roof conduit and riveted service covers.
    detail(g, new THREE.BoxGeometry(width, 0.12, 0.47), structure, 0, 2.46, -0.31);
    const rail = detail(g, new THREE.CylinderGeometry(0.043, 0.043, width, 8), trim, 0, 2.55, -0.18);
    rail.rotation.z = Math.PI / 2;
    for (const side of [-1, 1]) {
      detail(g, new THREE.BoxGeometry(0.09, 0.15, 0.49), recess, side * 0.6, 2.485, -0.30);
      detail(g, new THREE.CylinderGeometry(0.04, 0.038, 0.032, 6), trim, side * 0.6, 2.57, -0.45);
    }
    for (let i = -2; i <= 2; i++)
      detail(g, new THREE.BoxGeometry(0.043, 0.055, 0.18), recess, i * 0.105, 2.51, -0.37);
    detail(g, bevelBox(0.035, 1.01, 0.025), trim, 0, 1.45, -0.014);
    detail(g, bevelBox(width - 0.45, 0.035, 0.025), trim, 0, 1.44, -0.014);
    detail(g, bevelBox(width - 0.28, 0.06, 0.12), trim, 0, 0.85, -0.07);
    for (let i = -2; i <= 2; i++)
      detail(g, new THREE.BoxGeometry(0.06, 0.39, 0.08), structure, (i * (width - 0.4)) / 5, 0.51, -0.05);
    if (variant === 1) {
      detail(g, bevelBox(0.28, 0.13, 0.1), glow, 0, 2.1, -0.06);
      for (const side of [-1, 1])
        detail(g, new THREE.SphereGeometry(0.035, 6, 4), trim, side * 0.24, 2.1, -0.04);
    }
  } else {
    // The conduits sit on the cap, visible from directly overhead as well as from the sides.
    detail(g, new THREE.BoxGeometry(width, 0.055, 0.49), recess, 0, 2.44, -0.32);
    for (const offset of [-0.26, -0.43]) {
      const pipe = detail(g, new THREE.CylinderGeometry(0.079, 0.079, width, 7), structure, 0, 2.49, offset);
      pipe.rotation.z = Math.PI / 2;
    }
    for (const sign of [-1, 1])
      detail(g, new THREE.BoxGeometry(0.081, 0.13, 0.48), trim, sign * 0.49, 2.51, -0.35);
    detail(g, new THREE.BoxGeometry(0.32, 0.05, 0.19), variant ? glow : structure, 0, 2.55, -0.36);
    // Recessed armor, service conduit, louvers and a restrained status strip.
    detail(g, bevelBox(width - 0.3, 1.22, 0.1), structure, 0, 1.43, -0.08);
    // Flat inlays sit inside the bevelled outer frame. Rounding the inset
    // edges and subpixel LEDs multiplies their cost across the entire lab.
    detail(g, new THREE.BoxGeometry(width - 0.48, 0.84, 0.04), recess, 0, 1.48, -0.02);
    if (variant === 1)
      for (let i = 0; i < 6; i++)
        detail(g, new THREE.BoxGeometry(width - 0.55, 0.055, 0.04), trim, 0, 1.17 + i * 0.12, -0.025);
    else {
      const inset = detail(g, new THREE.BoxGeometry(0.12, 0.62, 0.035), trim, -0.35, 1.45, -0.022);
      inset.rotation.z = -0.35;
      detail(g, new THREE.BoxGeometry(0.48, 0.025, 0.03), glow, 0.08, 1.66, -0.014);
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
          new THREE.OctahedronGeometry(0.035),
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
  if (theme === 'huaiyin_manor') addManorRoofs(root, nav);
  return root;
}
