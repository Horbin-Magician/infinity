import * as THREE from 'three';
import { bevelBox, plate, cloth, detail, batchDetails } from './craft';

export function createRivalRailgun(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'player_weapon';
  const gun = new THREE.Group();
  gun.name = 'weapon_model_railgun';
  root.add(gun);
  const dark = new THREE.MeshStandardMaterial({
    color: 0x263037,
    roughness: 0.62,
    metalness: 0.65,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0x899b9b,
    roughness: 0.4,
    metalness: 0.8,
  });
  const plasma = new THREE.MeshStandardMaterial({
    color: 0xb83d43,
    emissive: 0xc52238,
    emissiveIntensity: 1.8,
  });
  detail(gun, bevelBox(0.42, 0.14, 0.13), dark, 0.13, 0.04, 0);
  detail(gun, bevelBox(0.08, 0.16, 0.07), dark, 0, -0.08, 0);
  for (const y of [-0.035, 0.09])
    detail(gun, bevelBox(0.72, 0.035, 0.09), steel, 0.63, y, 0);
  detail(gun, bevelBox(0.67, 0.025, 0.04), plasma, 0.62, 0.03, 0);
  detail(gun, bevelBox(0.08, 0.18, 0.16), dark, 0.93, 0.025, 0);
  detail(gun, bevelBox(0.18, 0.08, 0.065), dark, 0.13, 0.15, 0);
  for (let i = 0; i < 4; i++)
    detail(gun, bevelBox(0.025, 0.12, 0.145), steel, 0.11 + i * 0.07, 0.04, 0);
  batchDetails(gun);
  return root;
}

export function addRivalEquipment(
  root: THREE.Group,
  model: THREE.Object3D,
): void {
  const dark = new THREE.MeshStandardMaterial({
    color: 0x293137,
    roughness: 0.55,
    metalness: 0.4,
  });
  const red = new THREE.MeshStandardMaterial({
    color: 0x642a30,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const lens = new THREE.MeshStandardMaterial({
    color: 0xbc5d58,
    emissive: 0xe43c3c,
    emissiveIntensity: 1.1,
  });
  const bind = (
    boneName: string,
    group: THREE.Group,
    offset: THREE.Vector3,
  ) => {
    const bone = model.getObjectByName(boneName);
    if (!bone) return;
    root.updateMatrixWorld(true);
    group.position.copy(bone.getWorldPosition(new THREE.Vector3())).add(offset);
    group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    });
    root.add(group);
    bone.attach(group);
  };
  const mask = new THREE.Group();
  mask.name = 'rival_mask';
  const face = detail(
    mask,
    plate(
      [
        [-0.16, 0.12],
        [0.16, 0.12],
        [0.19, -0.03],
        [0.1, -0.14],
        [-0.1, -0.14],
        [-0.19, -0.03],
      ],
      0.035,
    ),
    dark,
    0,
    0,
    0,
  );
  face.rotation.y = Math.PI / 2;
  detail(mask, bevelBox(0.04, 0.035, 0.28), lens, 0.027, 0.065, 0);
  for (const z of [-0.08, 0, 0.08])
    detail(mask, bevelBox(0.042, 0.05, 0.022), dark, 0.04, -0.06, z);
  bind('Head', mask, new THREE.Vector3(0.26, 0.11, 0));
  const scarf = new THREE.Group();
  scarf.name = 'rival_scarf';
  const wrap = detail(
    scarf,
    new THREE.TorusGeometry(0.18, 0.055, 6, 16),
    red,
    0,
    0,
    0,
  );
  wrap.rotation.x = Math.PI / 2;
  const tail = detail(scarf, cloth(0.28, 0.61, 4, 0.09), red, -0.22, -0.24, 0);
  tail.rotation.y = -Math.PI / 2;
  tail.rotation.z = 0.2;
  bind('Neck', scarf, new THREE.Vector3(0.06, 0, 0));
}
