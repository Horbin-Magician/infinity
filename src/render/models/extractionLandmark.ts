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
    color: 0x7e8069,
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
      for (let i = 0; i < 12; i++) {
        const stripe = detail(
          root,
          bevelBox(0.16, 0.008, 0.26),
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
    for (const r of [radius * 0.58, radius * 0.9]) {
      const ring = detail(
        root,
        new THREE.TorusGeometry(r, 0.022, 4, 8),
        trim,
        0,
        0.029,
        0,
      );
      ring.rotation.x = Math.PI / 2;
      ring.rotation.z = Math.PI / 8;
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      for (let j = 0; j < 3; j++) {
        const mark = detail(
          root,
          bevelBox(0.24, 0.008, 0.035),
          trim,
          Math.cos(a) * (radius * 0.74 + j * 0.055),
          0.034,
          Math.sin(a) * (radius * 0.74 + j * 0.055),
        );
        mark.rotation.y = -a + Math.PI / 2;
      }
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
