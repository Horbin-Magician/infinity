import * as THREE from "three";
import { bevelBox, plate, batchDetails, detail } from "./craft";
import { finishMaterial } from "./surfaceFinish";

/** A continuous cut garment, open at the front with shaped shoulder and hem rings. */
function coatShell(height: number, radius: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(
    radius * 0.9,
    radius * 1.08,
    height,
    28,
    10,
    true,
    Math.PI / 2 + 0.34,
    Math.PI * 2 - 0.68,
  );
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const t = (height / 2 - p.getY(i)) / height,
      angle = Math.atan2(p.getX(i), p.getZ(i));
    const fold = 1 + Math.sin(angle * 8) * 0.025 * t;
    p.setXYZ(
      i,
      p.getX(i) * 0.9 * fold,
      p.getY(i) - Math.pow(t, 9) * 0.035 * (1 + Math.sin(angle * 7)),
      p.getZ(i) * fold,
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/** Fitted components follow existing rig bones, including attack, hit and death poses. */
export function addTailoredWear(
  root: THREE.Group,
  model: THREE.Object3D,
  kind: string,
): void {
  if (!["player", "enemy_rival", "enemy_zombie"].includes(kind)) return;
  const researcher = kind === "enemy_zombie";
  const torso = model.getObjectByName("Torso");
  if (!torso) return;
  root.updateMatrixWorld(true);
  const center = torso.getWorldPosition(new THREE.Vector3());
  const fabric = new THREE.MeshStandardMaterial({
    color: researcher ? 0x899a83 : kind === "player" ? 0x405158 : 0x62443d,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  finishMaterial(fabric, "cloth");
  const dark = new THREE.MeshStandardMaterial({
    color: 0x202b2c,
    roughness: 0.87,
  });
  finishMaterial(dark, "cloth");
  const metal = new THREE.MeshStandardMaterial({
    color: 0x929b90,
    roughness: 0.55,
    metalness: 0.6,
  });
  finishMaterial(metal, "metal");
  const clothes = new THREE.Group();
  clothes.name = researcher ? "research_coat" : "expedition_harness";
  clothes.position
    .copy(center)
    .add(new THREE.Vector3(researcher ? 0.2 : 0.12, -0.16, 0));
  const shell = detail(
    clothes,
    coatShell(researcher ? 0.83 : 0.54, researcher ? 0.42 : 0.35),
    fabric,
    0,
    researcher ? -0.17 : -0.045,
    0,
  );
  shell.name = "tailored_coat_shell";
  for (const side of [-1, 1]) {
    const lapel = detail(
      clothes,
      plate(
        [
          [-0.065, 0.22],
          [0.08, 0.16],
          [0.035, -0.14],
          [-0.08, -0.02],
        ],
        0.014,
      ),
      fabric,
      0.36,
      0.07,
      side * 0.17,
    );
    lapel.rotation.y = Math.PI / 2;
    lapel.rotation.x = side * 0.22;
    if (!researcher) {
      const strap = detail(
        clothes,
        bevelBox(0.028, 0.33, 0.043),
        dark,
        0.35,
        0.02,
        side * 0.17,
      );
      strap.rotation.x = side * 0.09;
      detail(
        clothes,
        bevelBox(0.036, 0.033, 0.05),
        metal,
        0.37,
        -0.03,
        side * 0.17,
      );
      detail(
        clothes,
        bevelBox(0.07, 0.11, 0.09),
        dark,
        0.34,
        -0.15,
        side * 0.18,
      );
    }
  }
  // ID badge is deliberately large enough to survive the gameplay camera.
  const badge = detail(
    clothes,
    bevelBox(0.025, 0.11, 0.075),
    metal,
    0.365,
    0.045,
    -0.15,
  );
  badge.name = "identity_badge";
  detail(clothes, bevelBox(0.028, 0.035, 0.055), dark, 0.378, 0.065, -0.15);
  if (researcher) {
    // Cap the sleeve openings and tie the coat into the isolation hood.
    const mantle = detail(clothes, new THREE.SphereGeometry(1, 14, 8), fabric, -0.08, 0.195, 0);
    mantle.scale.set(0.327, 0.225, 0.449);
    const bib = detail(clothes, new THREE.SphereGeometry(1, 14, 8), dark, 0.044, 0.221, 0);
    bib.scale.set(0.296, 0.199, 0.356);
  }
  batchDetails(clothes);
  clothes.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = o.receiveShadow = true;
    }
  });
  root.add(clothes);
  torso.attach(clothes);
  if (researcher) {
    for (const side of ["L", "R"]) {
      const upper = model.getObjectByName(`UpperArm${side}`),
        lower = model.getObjectByName(`LowerArm${side}`);
      if (!upper || !lower) continue;
      root.updateMatrixWorld(true);
      const start = upper.getWorldPosition(new THREE.Vector3()),
        end = lower.getWorldPosition(new THREE.Vector3());
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(
          0.14,
          0.18,
          start.distanceTo(end) * 0.9,
          14,
          3,
          true,
        ),
        fabric,
      );
      sleeve.position.copy(start).lerp(end, 0.5);
      sleeve.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        start.clone().sub(end).normalize(),
      );
      const seam = detail(sleeve, new THREE.CylinderGeometry(0.185, 0.185, 0.045, 14),
        dark, 0, -start.distanceTo(end) * 0.416, 0);
      seam.receiveShadow = true;
      sleeve.name = `coat_sleeve_${side}`;
      sleeve.castShadow = sleeve.receiveShadow = true;
      root.add(sleeve);
      upper.attach(sleeve);
    }
  }
  if (!researcher) {
    const pack = new THREE.Group();
    pack.name = "field_pack";
    pack.position.copy(center).add(new THREE.Vector3(-0.25, -0.05, 0));
    detail(pack, bevelBox(0.16, 0.31, 0.26), dark, 0, 0, 0);
    detail(pack, bevelBox(0.17, 0.055, 0.27), fabric, -0.015, 0.12, 0);
    for (const side of [-1, 1])
      detail(pack, bevelBox(0.18, 0.02, 0.028), metal, -0.015, 0, side * 0.09);
    batchDetails(pack);
    root.add(pack);
    torso.attach(pack);
  }
}
