import * as THREE from 'three';
import { bevelBox, plate, cloth, detail, tube, batchDetails } from './craft';
import { enableShadows } from './materials';

/** Secondary shapes that identify each faction at combat-camera distance. */
export function enrichEnemy(group: THREE.Group, kind: string): void {
  const rig = group.userData.enemyAnim as {
    bodyRoot: THREE.Group;
    head?: THREE.Group;
    leftArm?: THREE.Group;
    rightArm?: THREE.Group;
  };
  if (!rig) return;
  const root = new THREE.Group(),
    head = new THREE.Group();
  const mat = (color: number, metalness = 0, roughness = 0.65) =>
    new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      side: THREE.DoubleSide,
    });
  const ivory = mat(0xc8bda3),
    brass = mat(0xb89b65, 0.65, 0.42),
    dark = mat(0x202c32, 0.3),
    red = mat(0x692633),
    ink = mat(0x272a29),
    jade = mat(0x4b9481, 0.2);
  if (kind === 'enemy_zombie') {
    // Split lapels, torn coat tails, exposed rib cage and a broken goggle strap.
    const coat = mat(0xb9c4aa),
      flesh = mat(0x829072);
    for (const side of [-1, 1]) {
      const lapel = detail(
        root,
        plate(
          [
            [-0.09, 0.19],
            [0.1, 0.13],
            [0.03, -0.17],
            [-0.1, -0.07],
          ],
          0.024
        ),
        coat,
        0.24,
        1,
        side * 0.14
      );
      lapel.rotation.y = Math.PI / 2;
      const tail = detail(root, cloth(0.26, 0.43, 3, 0.06), coat, -0.08, 0.55, side * 0.2);
      tail.rotation.y = -Math.PI / 2;
      tube(
        root,
        [
          [0.23, 1.02, side * 0.02],
          [0.28, 0.98, side * 0.08],
          [0.26, 0.92, side * 0.12],
        ],
        0.02,
        ivory
      );
      detail(head, bevelBox(0.04, 0.09, 0.12), dark, 0.16, 0.05, side * 0.07);
      detail(head, bevelBox(0.045, 0.045, 0.07), jade, 0.184, 0.06, side * 0.07);
      const hand = side < 0 ? rig.leftArm : rig.rightArm;
      if (hand)
        for (let i = 0; i < 3; i++)
          tube(
            hand,
            [
              [0.56, -0.06, (i - 1) * 0.03],
              [0.64, -0.04, (i - 1) * 0.035],
              [0.67, -0.09, (i - 1) * 0.035],
            ],
            0.012,
            flesh
          );
    }
    for (let i = 0; i < 3; i++)
      detail(root, bevelBox(0.02, 0.025, 0.025), ink, 0.28, 0.73 + i * 0.09, -0.02);
  } else if (kind === 'enemy_stalker') {
    // Overlapping carapace plates, ribbed flanks and hooked mandibles.
    for (let i = 0; i < 5; i++) {
      const shell = detail(
        root,
        new THREE.SphereGeometry(0.17 - i * 0.012, 8, 6),
        i % 2 ? red : dark,
        0.16 - i * 0.14,
        0.45,
        0
      );
      shell.scale.set(0.55, 0.6, 1.25);
      for (const side of [-1, 1])
        tube(
          root,
          [
            [0.21 - i * 0.13, 0.44, side * 0.13],
            [0.17 - i * 0.13, 0.36, side * 0.2],
            [0.1 - i * 0.13, 0.29, side * 0.16],
          ],
          0.017,
          ivory
        );
    }
    for (const side of [-1, 1])
      tube(
        head,
        [
          [0.08, -0.03, side * 0.12],
          [0.24, -0.07, side * 0.15],
          [0.3, -0.02, side * 0.06],
        ],
        0.026,
        ivory
      );
  } else if (kind === 'enemy_tyrant') {
    const restraint = mat(0xa2a28e, 0.45),
      hazard = mat(0xb29146, 0.35);
    for (const side of [-1, 1]) {
      const plateMesh = detail(
        root,
        plate(
          [
            [-0.2, 0.26],
            [0.21, 0.2],
            [0.16, -0.18],
            [-0.12, -0.26],
          ],
          0.08
        ),
        restraint,
        0.36,
        1.75,
        side * 0.33
      );
      plateMesh.rotation.y = Math.PI / 2;
      plateMesh.rotation.x = side * 0.23;
      tube(
        root,
        [
          [-0.43, 1.91, side * 0.22],
          [-0.63, 2.08, side * 0.32],
          [-0.6, 1.37, side * 0.53],
          [0.06, 1.1, side * 0.42],
        ],
        0.046,
        dark
      );
      for (let i = 0; i < 3; i++)
        detail(root, bevelBox(0.045, 0.07, 0.11), hazard, 0.412, 1.85 - i * 0.1, side * 0.32);
    }
    for (let i = -1; i <= 1; i++)
      detail(head, bevelBox(0.06, 0.13, 0.04), restraint, 0.2, -0.12, i * 0.08);
    if (rig.leftArm)
      for (const z of [-0.12, 0, 0.12])
        detail(rig.leftArm, new THREE.OctahedronGeometry(0.055), brass, 0.55, -0.39, z);
  } else if (kind === 'enemy_wraith') {
    // Ink sigils and pleated shoulder flaps, with a readable funerary paper silhouette.
    for (const side of [-1, 1]) {
      const flap = detail(root, cloth(0.22, 0.5, 3, 0.08), ivory, 0.23, 1.04, side * 0.12);
      flap.rotation.y = Math.PI / 2;
      for (let i = 0; i < 4; i++)
        detail(
          root,
          bevelBox(0.016, 0.018, 0.1 - i * 0.012),
          red,
          0.246,
          1.17 - i * 0.09,
          side * 0.12
        );
    }
    for (let i = 0; i < 5; i++) {
      const stroke = detail(
        head,
        bevelBox(0.008, 0.012, 0.075 - (i % 2) * 0.03),
        red,
        0.219,
        0.13 - i * 0.045,
        0
      );
      stroke.rotation.x = i % 2 ? 0.35 : -0.2;
    }
    const mouth = detail(head, bevelBox(0.02, 0.035, 0.028), ink, 0.173, -0.13, 0);
    mouth.rotation.x = 0.1;
  } else if (kind === 'enemy_bride') {
    // Phoenix feather crest, jade beads, and golden embroidered skirt panels.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const feather = detail(
          head,
          plate(
            [
              [-0.025, -0.1],
              [0.025, -0.07],
              [0.05, 0.15],
              [0, 0.24],
              [-0.04, 0.12],
            ],
            0.015
          ),
          brass,
          0.02,
          0.33 + i * 0.025,
          side * (0.17 + i * 0.08)
        );
        feather.rotation.x = side * (0.35 + i * 0.2);
        const z = side * (0.2 + i * 0.05);
        tube(
          head,
          [
            [0.12, 0.24, z],
            [0.15, 0.06, z],
            [0.16, -0.12 - i * 0.025, z],
          ],
          0.009,
          brass
        );
        detail(head, new THREE.SphereGeometry(0.023, 6, 6), jade, 0.16, -0.13 - i * 0.025, z);
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      tube(
        root,
        [
          [Math.cos(a) * 0.3, 1.14, Math.sin(a) * 0.3],
          [Math.cos(a) * 0.45, 0.72, Math.sin(a) * 0.45],
          [Math.cos(a) * 0.62, 0.27, Math.sin(a) * 0.62],
        ],
        0.012,
        brass
      );
      const flower = detail(
        root,
        new THREE.TorusGeometry(0.055, 0.012, 4, 8),
        brass,
        Math.cos(a) * 0.53,
        0.5,
        Math.sin(a) * 0.53
      );
      flower.rotation.y = Math.PI / 2 - a;
      flower.rotation.z = Math.PI / 4;
    }
  } else if (kind === 'enemy_automaton') {
    // Furnace grille, pressure gauge, copper plumbing and raised rivet seams.
    for (let i = -2; i <= 2; i++)
      detail(root, bevelBox(0.035, 0.23 - Math.abs(i) * 0.035, 0.018), dark, 0.4, 0.96, i * 0.05);
    for (const side of [-1, 1]) {
      tube(
        root,
        [
          [-0.32, 1.51, side * 0.22],
          [-0.42, 1.2, side * 0.39],
          [-0.16, 0.72, side * 0.41],
          [0.16, 0.68, side * 0.3],
        ],
        0.032,
        brass
      );
      for (let i = 0; i < 5; i++)
        detail(
          root,
          new THREE.SphereGeometry(0.024, 6, 4),
          brass,
          0.23,
          0.71 + i * 0.13,
          side * 0.29
        );
    }
    const gauge = detail(
      root,
      new THREE.CylinderGeometry(0.095, 0.095, 0.04, 16),
      ivory,
      0.35,
      1.25,
      0.12
    );
    gauge.rotation.z = Math.PI / 2;
    const needle = detail(root, bevelBox(0.045, 0.065, 0.012), ink, 0.38, 1.26, 0.12);
    needle.rotation.x = 0.65;
    for (const side of [-1, 1])
      detail(
        head,
        new THREE.CylinderGeometry(0.04, 0.04, 0.05, 8),
        dark,
        -0.01,
        0.12,
        side * 0.23
      ).rotation.x = Math.PI / 2;
  } else if (kind === 'enemy_rival') {
    const silver = mat(0x879693, 0.65),
      crimson = mat(0x8f3047);
    for (const side of [-1, 1]) {
      const plateMesh = detail(
        root,
        plate(
          [
            [-0.1, 0.15],
            [0.1, 0.12],
            [0.07, -0.1],
            [-0.04, -0.16],
          ],
          0.03
        ),
        silver,
        0.22,
        1.02,
        side * 0.12
      );
      plateMesh.rotation.y = Math.PI / 2;
      tube(
        head,
        [
          [0.13, 0.08, side * 0.14],
          [0.23, -0.02, side * 0.1],
          [0.2, -0.13, side * 0.04],
        ],
        0.026,
        silver
      );
    }
    const scarf = detail(root, cloth(0.2, 0.62, 3, -0.2), crimson, -0.35, 1.02, -0.26);
    scarf.rotation.y = -Math.PI / 2;
    scarf.rotation.z = -0.55;
    for (let i = 0; i < 3; i++)
      detail(root, bevelBox(0.08, 0.14, 0.06), dark, 0.19, 0.72, (i - 1) * 0.12);
  }
  batchDetails(root);
  batchDetails(head);
  rig.bodyRoot.add(root);
  rig.head?.add(head);
  enableShadows(rig.bodyRoot);
}
