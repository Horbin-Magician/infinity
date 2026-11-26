import * as THREE from 'three';
import type { InteractableKind } from '@/data/schemas';
import { bevelBox, batchDetails, detail, tube } from './craft';
import { enableShadows } from './materials';

export function enrichProp(group: THREE.Group, kind: InteractableKind, theme?: string): void {
  const g = new THREE.Group();
  const mat = (color: number, metalness = 0.5) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.55 });
  const trim = mat(theme === 'huaiyin_manor' ? 0xab8d58 : 0xb0b8aa),
    dark = mat(0x26363d),
    brass = mat(0xb69a65, 0.7),
    ivory = mat(0xd1c6a6, 0.1),
    red = mat(0x782e32, 0.1);
  if (kind === 'generator') {
    // Ventilation louvers, inspection dial, recessed bolts and an insulated cable.
    for (let i = 0; i < 6; i++)
      detail(g, bevelBox(0.46, 0.035, 0.02), dark, 0, 0.25 + i * 0.055, 0.305);
    for (const x of [-0.4, 0.4])
      for (const y of [0.18, 0.6])
        detail(g, new THREE.SphereGeometry(0.025, 6, 4), trim, x, y, 0.31);
    const gauge = detail(
      g,
      new THREE.CylinderGeometry(0.085, 0.085, 0.025, 16),
      ivory,
      0.29,
      0.5,
      0.31
    );
    gauge.rotation.x = Math.PI / 2;
    const needle = detail(g, bevelBox(0.015, 0.06, 0.015), red, 0.3, 0.51, 0.33);
    needle.rotation.z = -0.45;
    tube(
      g,
      [
        [-0.45, 0.55, -0.3],
        [-0.6, 0.32, -0.33],
        [-0.56, 0.14, 0.2],
        [-0.35, 0.2, 0.32],
      ],
      0.026,
      dark
    );
  } else if (kind === 'supply_crate' || kind === 'black_box') {
    const small = kind === 'black_box',
      width = small ? 0.54 : 0.84,
      y = small ? 0.34 : 0.28;
    for (const side of [-1, 1]) {
      tube(
        g,
        [
          [(side * width) / 2, y + 0.08, -0.11],
          [side * (width / 2 + 0.07), y + 0.08, -0.11],
          [side * (width / 2 + 0.07), y - 0.03, 0.11],
          [(side * width) / 2, y - 0.03, 0.11],
        ],
        0.018,
        trim
      );
      for (const z of [-0.15, 0.15])
        detail(
          g,
          bevelBox(0.045, 0.018, 0.4),
          trim,
          side * width * 0.3,
          small ? 0.54 : 0.55,
          z * 0.2
        );
    }
    detail(g, bevelBox(width * 0.34, 0.14, 0.016), ivory, 0, y, small ? 0.208 : 0.29);
    for (let i = 0; i < 5; i++)
      detail(
        g,
        bevelBox(0.012 + (i % 2) * 0.01, 0.07, 0.018),
        dark,
        (i - 2) * 0.032,
        y,
        small ? 0.22 : 0.304
      );
  } else if (kind === 'terminal' || (kind === 'extraction' && theme !== 'huaiyin_manor')) {
    // Keep the existing animated screens and beacons independent.
    if (kind === 'terminal' || theme === 'abyss_hive') {
      for (let i = 0; i < 5; i++)
        detail(g, bevelBox(0.3, 0.025, 0.02), trim, 0, 0.25 + i * 0.07, 0.235);
      tube(
        g,
        [
          [-0.3, 0.75, -0.22],
          [-0.42, 0.52, -0.28],
          [-0.4, 0.12, -0.3],
          [-0.22, 0.1, -0.3],
        ],
        0.025,
        dark
      );
    }
  } else if (kind === 'sample_case') {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      detail(
        g,
        new THREE.CylinderGeometry(0.025, 0.025, 0.025, 6),
        trim,
        Math.cos(a) * 0.34,
        0.66,
        Math.sin(a) * 0.34
      );
    }
    for (let i = 0; i < 4; i++)
      detail(g, bevelBox(0.15, 0.018, 0.02), ivory, 0, 0.18 + i * 0.07, 0.405);
  } else if (kind === 'brake_lock') {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      detail(
        g,
        new THREE.CylinderGeometry(0.035, 0.035, 0.045, 6),
        trim,
        Math.cos(a) * 0.34,
        0.16,
        Math.sin(a) * 0.34
      );
    }
    tube(
      g,
      [
        [0.23, 0.7, 0],
        [0.35, 0.78, 0.16],
        [0.35, 0.3, 0.25],
        [0.1, 0.21, 0.25],
      ],
      0.028,
      brass
    );
  } else if (kind === 'altar' || (kind === 'extraction' && theme === 'huaiyin_manor')) {
    for (const side of [-1, 1]) {
      tube(
        g,
        [
          [side * 0.12, 0.98, 0],
          [side * 0.23, 1.08, 0],
          [side * 0.26, 0.97, 0],
          [side * 0.16, 0.91, 0],
        ],
        0.018,
        brass
      );
      detail(g, bevelBox(0.035, 0.5, 0.025), brass, side * 0.32, 0.42, 0.235);
    }
    for (let i = -1; i <= 1; i++)
      detail(
        g,
        new THREE.CylinderGeometry(0.007, 0.007, 0.3, 5),
        red,
        i * 0.045,
        1.16,
        0
      ).rotation.z = i * 0.1;
    const seal = detail(g, new THREE.TorusGeometry(0.14, 0.018, 5, 4), brass, 0, 0.45, 0.24);
    seal.rotation.z = Math.PI / 4;
  } else if (kind === 'door') {
    if (theme === 'huaiyin_manor') {
      for (const side of [-1, 1]) {
        const ring = detail(
          g,
          new THREE.TorusGeometry(0.075, 0.015, 5, 14),
          brass,
          side * 0.17,
          0.95,
          0.13
        );
        ring.rotation.x = 0.2;
        for (let i = 0; i < 4; i++)
          detail(
            g,
            new THREE.SphereGeometry(0.024, 6, 4),
            brass,
            side * 0.47,
            0.45 + i * 0.44,
            0.13
          );
      }
    } else
      for (const side of [-1, 1])
        tube(
          g,
          [
            [side * 0.52, 1.8, 0.14],
            [side * 0.32, 1.6, 0.14],
            [side * 0.32, 0.6, 0.14],
            [side * 0.52, 0.4, 0.14],
          ],
          0.025,
          trim
        );
  } else if (kind === 'clue_letter' || kind === 'lore_note') {
    const pivot = group.getObjectByName('spin_target');
    if (pivot) {
      const writing = new THREE.Group();
      writing.rotation.x = 0.35;
      for (let i = 0; i < 4; i++)
        detail(
          writing,
          bevelBox(0.19 - (i % 2) * 0.04, 0.008, 0.01),
          theme === 'huaiyin_manor' || kind === 'clue_letter' ? red : ivory,
          0,
          0.027,
          -0.14 + i * 0.035
        );
      batchDetails(writing);
      pivot.add(writing);
    }
  } else if (kind === 'copper_coin') {
    const pivot = group.getObjectByName('spin_target');
    if (pivot)
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        detail(
          pivot,
          bevelBox(0.045, 0.045, 0.012),
          red,
          Math.sin(a) * 0.19,
          Math.cos(a) * 0.19,
          0.06
        );
      }
  }
  batchDetails(g);
  const panel = kind === 'door' ? group.getObjectByName('door_panel') : undefined;
  if (panel) {
    g.position.y = -1.08;
    panel.add(g);
  } else group.add(g);
  enableShadows(g);
}
