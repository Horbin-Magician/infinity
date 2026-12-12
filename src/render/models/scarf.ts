import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { detail } from './craft';

// A wide, ragged main ribbon, a shorter fold and a few trailing threads share one draw.
const strips = [
  { length: 1.75, width: 0.176, lift: 0.05, phase: 0, dye: 0xc3250e, rows: 10 },
  { length: 1.52, width: 0.071, lift: -0.073, phase: 0.92, dye: 0x8e150d, rows: 4 },
  { length: 1.94, width: 0.023, lift: 0.15, phase: -0.32, dye: 0xd63415, rows: 2 },
  { length: 1.34, width: 0.014, lift: -0.21, phase: 0.39, dye: 0xad1e10, rows: 1 },
];

export function createScarf() {
  const scarf = new THREE.Group();
  scarf.name = 'scarf';
  // The fallback hero has no coiled fabric built into the rig.
  const collar = detail(
    scarf,
    new THREE.TorusGeometry(0.165, 0.05, 7, 18),
    new THREE.MeshStandardMaterial({ color: 0xb4210f, roughness: 0.89 }),
    0,
    0,
    0
  );
  collar.name = 'collar';
  collar.rotation.x = Math.PI / 2;
  const tint = new THREE.Color();
  const bands = strips.map(({ rows, dye }, index) => {
    const band = new THREE.PlaneGeometry(1, 1, 32, rows);
    const uv = band.getAttribute('uv');
    const colors = new THREE.BufferAttribute(new Float32Array(uv.count * 3), 3);
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i);
      const ridge = 0.9 + 0.24 * Math.sin(v * 21 + 3 * u) + 0.17 * Math.cos(v * 12 - u * 6);
      tint.setHex(dye).multiplyScalar(ridge * (0.72 + u * 0.5));
      if (v === 1 && index === 0) tint.setHex(0xf15723);
      colors.setXYZ(i, tint.r, tint.g, tint.b);
      // Retain the strip index with the immutable coordinates for the wind field.
      uv.setY(i, v + index * 2);
    }
    band.setAttribute('color', colors);
    return band;
  });
  const geometry = mergeGeometries(bands);
  bands.forEach((b) => b.dispose());
  const cloth = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.91,
    emissive: 0x510801,
    side: THREE.DoubleSide,
  });
  const silk = detail(scarf, geometry, cloth, 0, 0, 0);
  silk.name = 'silk';
  silk.frustumCulled = false;
  const position = geometry.getAttribute('position');
  if (position instanceof THREE.BufferAttribute) position.setUsage(THREE.DynamicDrawUsage);
  animateScarf(scarf, 0);
  return scarf;
}

export function animateScarf(scarf: THREE.Group, elapsed: number) {
  const silk = scarf.getObjectByName('silk') as THREE.Mesh;
  const prev = silk.userData;
  if (elapsed === prev.time) return;
  const dt = elapsed - (prev.time ?? elapsed);
  // The free end drags behind a change in direction without delaying the character.
  const yaw = scarf.rotation.y;
  const delta = (prev.yaw ?? yaw) - yaw;
  const lag =
    dt > 0 ? THREE.MathUtils.clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -1.45, 1.45) * Math.exp(-9 * dt) : 0;
  prev.time = elapsed;
  prev.yaw = yaw + lag;
  const position = silk.geometry.getAttribute('position'),
    uv = silk.geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    const index = Math.floor(uv.getY(i) / 2);
    const { length, width, lift, phase } = strips[index]!;
    const u = uv.getX(i),
      v = uv.getY(i) - index * 2 - 0.5;
    const wave = u * 7.6 - elapsed * 2.1 + phase;
    const twist = Math.sin(wave * 0.93 + 0.4) * 0.95 + u * 0.45;
    const hem = u ** 5;
    const fray = 0.07 * Math.sin(v * 25) + 0.047 * Math.cos(v * 43) - 0.14 * Math.abs(v);
    const spread = width * v * (0.49 + u * 0.83 + 0.28 * Math.sin(wave * 1.7)) * (1 - hem * 0.53);
    const x = u * length + hem * fray;
    const y = u * (lift + 0.154 * Math.sin(wave) + 0.046 * Math.sin(wave * 2.23)) - 0.195 * u * (1 - u);
    const z = u * (0.145 * Math.cos(wave + 0.43) + phase * 0.121);
    const angle = lag * u;
    position.setXYZ(
      i,
      x * Math.cos(angle) + z * Math.sin(angle),
      y + spread * Math.cos(twist),
      z * Math.cos(angle) - x * Math.sin(angle) + spread * Math.sin(twist) + 0.008 * Math.cos(v * 21 + wave)
    );
  }
  position.needsUpdate = true;
  silk.geometry.computeVertexNormals();
}
