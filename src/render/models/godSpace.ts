import * as THREE from 'three';
import { createRng } from '@/core/math/vec2';
import { batchDetails, detail, tube } from './craft';
import { createScarf, animateScarf } from './scarf';
import { finishMaterial } from './surfaceFinish';

// The eclipse, drowned causeway and scarf form one composition from the title
// through the hub. All three are rendered locally, including the rippled sky.
const noise = `
  float hash(vec2 p) {
    vec3 v = fract(p.xyx * 0.1031);
    v += dot(v, v.yzx + 33.33);
    return fract((v.x + v.y) * v.z);
  }
  float noise2(vec2 p) {
    vec2 q = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(q), hash(q+vec2(1,0)), f.x),
               mix(hash(q+vec2(0,1)), hash(q+1.0), f.x), f.y);
  }
  float clouds(vec2 p) {
    return noise2(p)*0.52 + noise2(p*2.3)*0.26 + noise2(p*5.3)*0.14 + noise2(p*12.0)*0.08;
  }
`;

function surface(clock: THREE.IUniform<number>, fragment: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { time: clock },
    vertexShader: `
      varying vec3 point;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        point = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);
      }`,
    fragmentShader: `
      varying vec3 point;
      varying vec2 vUv;
      uniform float time;
      ${noise}
      void main() {
        ${fragment}
        #include <colorspace_fragment>
      }`,
  });
}

function addHorizon(scene: THREE.Group, clock: THREE.IUniform<number>) {
  const sky = surface(
    clock,
    `
    vec2 p = (point.xy-vec2(0.0, 4.0)) * 0.048;
    float strata = clouds(p*vec2(3.0, 4.2) + vec2(time*0.018, -p.x*1.7));
    float light = clamp((1.0 - length(p*vec2(1.3, 0.76))) * 0.86 + (strata-0.48)*0.7, 0.0, 1.0);
    vec3 dusk = mix(vec3(0.012,0.029,0.032), vec3(0.25,0.43,0.38), light);
    dusk = mix(dusk, vec3(0.93,0.79,0.53), smoothstep(0.5,0.95,light));
    gl_FragColor = vec4(dusk + (hash(gl_FragCoord.xy)-0.5)*0.008, 1.0);
  `
  );
  detail(scene, new THREE.PlaneGeometry(100, 70), sky, 0, 4, -37);

  const water = surface(
    clock,
    `
    vec2 p = point.xz;
    float ripple = clouds(p*vec2(0.8,4.2) + vec2(0.16,-0.7)*time);
    float depth = smoothstep(1.0, 30.0, -p.y);
    float shine = max(0.0, ripple - 0.39)*0.68;
    float path = exp(-abs(p.x+(ripple-0.5)*3.1)*1.4);
    vec3 color = vec3(0.004,0.014,0.017) + shine*vec3(0.19,0.39,0.34);
    color += path * smoothstep(0.44,0.74,ripple)*vec3(0.96,0.13,0.03);
    gl_FragColor = vec4(mix(color, vec3(0.31,0.45,0.41), depth), 1.0);
  `
  );
  detail(scene, new THREE.PlaneGeometry(96, 96), water, 0, 0, 0).rotation.x = -Math.PI / 2;
}

/** Fractured colonnades in receding planes of mist. */
function addCauseway(scene: THREE.Group, random: () => number) {
  const ruin = new THREE.Group();
  const basalt = new THREE.MeshStandardMaterial({ color: 0x293338, roughness: 0.83 });
  const copper = new THREE.MeshStandardMaterial({
    color: 0xbd774e,
    roughness: 0.44,
    metalness: 0.5,
  });
  finishMaterial(basalt, 'stone');
  const block = (x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) => {
    const b = detail(ruin, new THREE.BoxGeometry(w, h, d), basalt, x, y, z);
    b.rotation.z = tilt;
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = 3.5 - i * 6.2;
      const x = (i === 0 ? 3.4 : 0.17 * (13 - z) + 1.8 + random() * 1.2) * side;
      const h = i === 0 ? 3.5 : 2.5 + random() * 4.4;
      block(x, h / 2 - 1, z, 0.94, h + 2, 1.2, (random() - 0.5) * 0.12);
      block(x, h, z, 1.4, 0.62, 1.5);
      block(x, h + 0.58, z, 1.2, 0.55, 3.6, -0.09 * side);
      block(x + side * 1.9, h + 0.95, z, 6.4, 0.29, 2.4, side * 0.01);
      for (let j = 0; j < 5; j++) {
        block(x + side * (j * 0.5 - 0.72), h + 1.32, z + 1.08, 0.05, 0.48, 0.05);
      }
      block(x + side * 0.36, h + 1.56, z + 1.08, 2.34, 0.04, 0.04);
      for (let j = 0; j < 8; j++) {
        const w = 0.12 + random() * 0.45;
        const offset = side * (random() * 3.0 - 1.36);
        block(
          x + offset,
          h + 0.5 - random() * 0.68,
          z + random(),
          w,
          w * (1 + random() * 4),
          w,
          random() * 0.9 - 0.45
        );
        block(x + offset, h - 0.4, z + random(), 0.034, 1 + random() * 2.4, 0.042);
      }
      for (let k = 0; k < 2; k++) {
        tube(
          ruin,
          [
            [x - side, h + 0.8, z],
            [x - side * 1.42, h - 0.1, z - 0.26],
            [x - side * 1.28, h - 0.4 - k * 0.4, z - 0.5],
            [x - side * 0.98, h - 1.6 - k * 0.5, z - 0.9],
          ],
          0.018,
          basalt
        );
      }
    }
    for (let i = 0; i < 20; i++) {
      const w = 0.23 + random() * 0.76;
      block(
        (2.8 + random() * 5) * side,
        random() * 0.4 - 0.3,
        7 - random() * 28,
        w,
        w * (random() * 2 + 0.6),
        w,
        random() - 0.5
      );
    }
  }
  // A dark, suspended skyline in place of a ceiling.
  for (let i = 0; i < 52; i++) {
    const x = (random() - 0.5) * 28,
      z = -random() * 23;
    const h = 5.5 + random() * 3.75 + Math.abs(x) * 0.28;
    block(x, 18 - h / 2, z, 0.26 + random(), h, 0.8, random() * 0.09 - 0.045);
    block(x, 13.8 - h * 0.5, z, 0.06, h * 0.32, 0.04);
  }
  for (let i = 0; i < 6; i++) {
    block(0, -0.28, 4.7 + i * 0.68, 4.6, 0.74 - i * 0.025, 0.62);
  }
  for (const r of [1.29, 1.38, 1.83]) {
    const ring = detail(ruin, new THREE.RingGeometry(r, r + 0.018, 96), copper, 0, 0.275, 4.15);
    ring.rotation.x = -Math.PI / 2;
  }
  batchDetails(ruin);
  scene.add(ruin);
  const dais = detail(
    scene,
    new THREE.CylinderGeometry(2.05, 2.18, 0.36, 24),
    basalt,
    0,
    0.09,
    4.15
  );
  dais.receiveShadow = true;
}

function addEclipse(scene: THREE.Group, clock: THREE.IUniform<number>) {
  const group = new THREE.Group();
  group.name = 'god_eclipse';
  group.position.y = 4.65;
  scene.add(group);
  const sun = surface(
    clock,
    `
    // Polar corona. Noise sampled in Cartesian space avoids a radial seam.
    vec2 p = (vUv - 0.5) * 4.0;
    float r = length(p);
    vec2 dir = p/max(r,0.001);
    float n = clouds(dir*12.0 + vec2(r*7.0-time*0.3,r*4.6));
    float d = max(0.0, r-1.0)+(1.0-smoothstep(0.49,0.8,n))*0.018;
    float fire = exp(-d*(8.0+n*9.2)) + 0.9*exp(-d*4.4)*n;
    float star = exp(-length((p+vec2(0.0,1.0))*5.0)*4.0);
    vec3 core = vec3(0.005,0.011,0.012) + vec3(0.095,0.012,0.004)*pow(min(1.0,r),15.0)*n;
    vec3 glow = vec3(0.98,0.13,0.025)*fire + vec3(1.0,0.62,0.18)*exp(-d*85.0);
    float edge = smoothstep(0.988,1.005,r);
    vec3 color = mix(core,glow,edge) + star * vec3(2.8,1.6,0.65);
    gl_FragColor = vec4(color, 1.0-smoothstep(1.04,1.85,r+0.2-n*0.4));
  `
  );
  sun.transparent = true;
  sun.depthWrite = false;
  const core = detail(group, new THREE.PlaneGeometry(6.6, 6.6), sun, 0, 0, 0);
  core.name = 'god_sphere_core';
  // Minute marks in a slowly turning armillary. The gaps echo the broken bridge.
  const dial = new THREE.Group();
  dial.name = 'god_dial';
  const brass = new THREE.MeshBasicMaterial({
    color: 0xffd593,
    transparent: true,
    opacity: 0.8,
    toneMapped: false,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.1;
    detail(dial, new THREE.RingGeometry(2.07, 2.085, 64, 1, a, 1.37), brass, 0, 0, 0);
    for (let k = 0; k < 22; k++) {
      const b = a + (k * 1.37) / 21;
      detail(
        dial,
        new THREE.BoxGeometry(0.013, k % 7 ? 0.046 : 0.16, 0.012),
        brass,
        Math.cos(b) * 2.16,
        Math.sin(b) * 2.16,
        0
      ).rotation.z = b - Math.PI / 2;
    }
  }
  batchDetails(dial);
  dial.children.forEach((o) => {
    o.castShadow = false;
    o.renderOrder = 1;
  });
  group.add(dial);
  const glint = detail(
    group,
    new THREE.OctahedronGeometry(0.075),
    new THREE.MeshBasicMaterial({ color: 0xfff1ce, toneMapped: false }),
    0,
    -1.66,
    0.05
  );
  glint.scale.y = 1.6;
  const ray = detail(group, new THREE.RingGeometry(2.42, 2.44, 160), brass, 0, 0, -0.1);
  ray.scale.y = 0.26;
  ray.rotation.z = 0.19;
  ray.renderOrder = 1;
}

export function buildGodSpaceDiorama(playerMesh: THREE.Group): THREE.Group {
  const group = new THREE.Group();
  const clock = { value: 0 };
  group.userData.time = clock;
  const random = createRng(145);
  addHorizon(group, clock);
  addCauseway(group, random);
  addEclipse(group, clock);
  const scarf = createScarf();
  scarf.position.set(0, 1.67, 4.19);
  group.add(scarf);

  const positions = new Float32Array(280 * 3);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = random() * 16 - 8;
    positions[i + 1] = random() * 9;
    positions[i + 2] = random() * 16 - 9;
  }
  const motes = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)),
    new THREE.PointsMaterial({
      color: 0xff9852,
      size: 0.049,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      toneMapped: false,
    })
  );
  motes.name = 'god_motes';
  group.add(motes);
  playerMesh.position.set(0, 0.27, 4.15);
  playerMesh.rotation.y = Math.PI / 2;
  playerMesh.name = 'hub_player';
  group.add(playerMesh);

  // Single small shadow frustum for the hero. The distant ruins are silhouettes.
  const rim = new THREE.DirectionalLight(0xffbd82, 4.1);
  rim.position.set(4, 6, -2);
  rim.target.position.copy(playerMesh.position);
  rim.castShadow = true;
  rim.shadow.mapSize.set(512, 512);
  rim.shadow.normalBias = 0.022;
  Object.assign(rim.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 13 });
  const fill = new THREE.PointLight(0x86cecd, 9, 9, 1.6);
  fill.position.set(-2.2, 3.6, 5.9);
  const sun = new THREE.PointLight(0xff6131, 27, 9, 1.45);
  sun.position.set(0, 2.2, 2.2);
  group.add(rim, rim.target, fill, sun, new THREE.HemisphereLight(0xb8dcd9, 0x152122, 0.72));
  return group;
}

export function animateGodSpaceDiorama(scene: THREE.Group, elapsed: number, dt: number): void {
  scene.userData.time.value = elapsed;
  const dial = scene.getObjectByName('god_dial')!;
  dial.rotation.z = elapsed * 0.055;
  const motes = scene.getObjectByName('god_motes') as THREE.Points;
  const points = motes.geometry.getAttribute('position');
  if (dt > 0) {
    for (let i = 0; i < points.count; i++) {
      points.setY(i, (points.getY(i) + dt * (0.2 + (i % 6) * 0.065)) % 9);
    }
    points.needsUpdate = true;
  }
  animateScarf(scene.getObjectByName('scarf') as THREE.Group, elapsed);
}
