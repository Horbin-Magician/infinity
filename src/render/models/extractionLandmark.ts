import * as THREE from "three";
import type { GridNav } from "@/core/nav/GridNav";
import { batchDetails, bevelBox, detail } from "./craft";
import { finishMaterial } from "./surfaceFinish";

/** Flush thresholds keep actor feet and navigation aligned with the original floor. */
export function buildExtractionLandmark(
  nav: GridNav,
  theme: string,
): THREE.Group {
  const root = new THREE.Group();
  root.name = "extraction_landmark";
  let minX = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxZ = -Infinity;
  for (let z = 0; z < nav.height; z++)
    for (let x = 0; x < nav.width; x++)
      if (nav.getTile(x, z) === "extraction") {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
  if (!Number.isFinite(minX)) return root;
  const width = (maxX - minX + 1) * nav.tileSize - 0.3,
    depth = (maxZ - minZ + 1) * nav.tileSize - 0.3;
  root.position.set(
    ((minX + maxX + 1) * nav.tileSize) / 2,
    0,
    ((minZ + maxZ + 1) * nav.tileSize) / 2,
  );
  const base = new THREE.MeshStandardMaterial({
    color: theme === "huaiyin_manor" ? 0x38302b : 0x3b4849,
    roughness: 0.8,
    metalness: 0.2,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: theme === "huaiyin_manor" ? 0xc5894b : theme === "zero_express" ? 0xd8a45b : 0x929d83,
    roughness: 0.62,
    metalness: 0.5,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x1e2729,
    roughness: 0.86,
  });
  finishMaterial(base, "stone");
  finishMaterial(trim, "metal");
  if (theme === "abyss_hive") {
    detail(root, bevelBox(width, 0.018, depth), base, 0, 0.01, 0);
    const inset = new THREE.MeshStandardMaterial({
      color: 0x95dfc5, emissive: 0x2fbf96, emissiveIntensity: 0.52,
    });
    // Two massive lift leaves, recessed cable channels and segmented safety paint.
    for (const side of [-1, 1]) {
      detail(
        root,
        bevelBox(width / 2 - 0.06, 0.012, depth - 0.25),
        dark,
        (side * width) / 4,
        0.026,
        0,
      );
      detail(
        root,
        bevelBox(width / 2 - 0.23, 0.012, depth - 0.48),
        base,
        (side * width) / 4,
        0.035,
        0,
      );
      for (let i = 0; i < 4; i++) {
        const z = (i - 1.5) * depth * 0.145;
        detail(root, new THREE.BoxGeometry(0.082, 0.01, 0.74), dark, side * (width / 2 - 0.34), 0.044, z);
        detail(root, new THREE.BoxGeometry(0.045, 0.01, 0.52), inset, side * (width / 2 - 0.34), 0.048, z);
      }
      for (let i = 0; i < 12; i++) {
        const stripe = detail(
          root,
          new THREE.BoxGeometry(0.16, 0.008, 0.26),
          trim,
          side * (width / 2 - 0.12),
          0.025,
          ((i - 5.5) * (depth - 0.35)) / 12,
        );
        stripe.rotation.y = 0.45;
      }
      for (const z of [-depth / 2 + 0.42, depth / 2 - 0.42]) {
        detail(
          root,
          bevelBox(0.55, 0.012, 0.16),
          dark,
          side * (width / 2 - 0.6),
          0.044,
          z,
        );
        detail(
          root,
          bevelBox(0.42, 0.012, 0.04),
          trim,
          side * (width / 2 - 0.6),
          0.049,
          z,
        );
      }
    }
  } else if (theme === "huaiyin_manor") {
    const radius = Math.min(width, depth) / 2;
    const disk = detail(
      root,
      new THREE.CylinderGeometry(radius, radius, 0.022, 8),
      base,
      0,
      0.012,
      0,
    );
    disk.rotation.y = Math.PI / 8;
    const lacquer = new THREE.MeshStandardMaterial({
      color: 0x631f1b, emissive: 0x4c1209, emissiveIntensity: 0.31, roughness: 0.67,
    });
    const band = (inner: number, outer: number, y: number, mat: THREE.Material, sides = 8) => {
      const ring = detail(root, new THREE.RingGeometry(radius * inner, radius * outer, sides), mat, 0, y, 0);
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = Math.PI / 8;
    };
    band(0.56, 0.97, 0.029, lacquer);
    band(0.615, 0.90, 0.032, dark);
    for (const r of [0.56, 0.596, 0.905, 0.97]) band(r - 0.014, r, 0.035, trim);
    band(0.433, 0.445, 0.036, trim, 48);
    band(0.29, 0.306, 0.036, lacquer, 48);
    // Eight distinct trigrams in the later-heaven arrangement. Index starts in the east.
    const trigrams = [1, 6, 5, 0, 3, 7, 2, 4];
    trigrams.forEach((pattern, i) => {
      const a = (i * Math.PI) / 4;
      const mark = (r: number, offset: number, width: number, thickness: number, angle: number) => {
        const x = Math.cos(angle) * r - Math.sin(angle) * offset;
        const z = Math.sin(angle) * r + Math.cos(angle) * offset;
        detail(root, new THREE.BoxGeometry(width, 0.007, thickness), trim, x, 0.04, z)
          .rotation.y = -angle + Math.PI / 2;
      };
      for (let j = 0; j < 3; j++) {
        const r = radius * (0.65 + j * 0.058);
        if (pattern & (1 << j)) mark(r, 0, 0.56, 0.076, a);
        else for (const side of [-1, 1]) mark(r, 0.168 * side, 0.22, 0.076, a);
      }
      mark(radius * 0.756, 0, 0.036, radius * 0.29, a + Math.PI / 8);
      detail(root, new THREE.CylinderGeometry(0.051, 0.051, 0.016, 8), trim,
        Math.cos(a) * radius * 0.502, 0.036, Math.sin(a) * radius * 0.502);
    });
    // Interlocking ink and cinnabar halves, kept flush with the engraved stone.
    const r = radius * 0.276;
    const fish = new THREE.Shape();
    fish.moveTo(0, -r);
    fish.absarc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    fish.absarc(0, r / 2, r / 2, Math.PI / 2, -Math.PI / 2, false);
    fish.absarc(0, -r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true);
    for (const side of [-1, 1]) {
      const half = detail(root, new THREE.ShapeGeometry(fish, 16), side > 0 ? lacquer : dark, 0, 0.038, 0);
      half.rotation.x = -Math.PI / 2;
      half.rotation.z = side > 0 ? 0 : Math.PI;
      detail(root, new THREE.CircleGeometry(0.123, 12), trim, 0, 0.042, side * r / 2).rotation.x = -Math.PI / 2;
    }
  } else {
    detail(root, bevelBox(width, 0.018, depth), dark, 0, 0.01, 0);
    for (const side of [-1, 1])
      detail(
        root,
        bevelBox(0.07, 0.012, depth),
        trim,
        side * (width / 2 - 0.12),
        0.025,
        0,
      );
    // Fluted brass plates and backward-swept chevrons repeat the cab's headlamp emblem.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const z = (i - 5.5) * (depth - 0.46) / 12;
        detail(root, new THREE.CylinderGeometry(0.043, 0.044, 0.012, 8), trim,
          s * (width / 2 - 0.27), 0.04, z);
      }
      for (const z of [-depth / 2 + 0.66, depth / 2 - 0.68]) {
        for (let n = 0; n < 2; n++) {
          const stripe = detail(root, new THREE.BoxGeometry(1.48, 0.012, 0.074), trim,
            s * 0.692, 0.04, z + n * 0.194);
          stripe.rotation.y = s * 0.336;
        }
      }
    }
    for (let i = 0; i < 8; i++)
      detail(
        root,
        bevelBox(width - 0.35, 0.012, 0.035),
        base,
        0,
        0.024,
        ((i - 3.5) * depth) / 8,
      );
  }
  batchDetails(root);
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = false;
      o.receiveShadow = true;
    }
  });
  return root;
}
