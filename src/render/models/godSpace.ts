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
    vec2 ink = vec2(p.x*4.5, p.y*24.0 - p.x*13.0);
    float wash = clouds(ink + 2.0*strata);
    float dry = noise2(ink * vec2(6.0,15.0));
    vec3 dusk = mix(vec3(0.009,0.034,0.036), vec3(0.23,0.45,0.39), light);
    dusk = mix(dusk, vec3(0.94,0.82,0.57), smoothstep(0.35,0.98,light+wash*0.24));
    dusk *= 0.74 + 0.46*wash + 0.095*dry;
    dusk = mix(vec3(0.62,0.7,0.59),dusk,smoothstep(0.0,5.0,point.y));
    gl_FragColor = vec4(dusk + (hash(gl_FragCoord.xy)-0.5)*0.016, 1.0);
  `
  );
  detail(scene, new THREE.PlaneGeometry(100, 70), sky, 0, 4, -37);

  const water = surface(
    clock,
    `
    vec2 p = point.xz;
    float ripple = clouds(p*vec2(0.8,4.2) + vec2(0.16,-0.7)*time);
    float depth = smoothstep(1.0, 37.0, -p.y);
    float wave = noise2(p*vec2(3.0,26.0) + ripple*1.8 - time*0.51);
    float shine = max(0.0, ripple - 0.36)*0.76 + max(0.0,wave-0.72)*0.3;
    float path = exp(-abs(p.x+(ripple-0.5)*2.7)*1.1);
    // The broken reflection of the far colonnades gives way to fog at the horizon.
    float opening = 1.0-smoothstep(1.7,5.9,abs(p.x)+(wave-0.5)*1.9);
    vec3 color = vec3(0.004,0.014,0.017) + shine*vec3(0.26,0.49,0.44);
    color += path * smoothstep(0.4,0.78,ripple+wave*0.08)*vec3(1.2,0.15,0.03);
    color *= 0.22 + 0.78*opening;
    float crest = sin(length(p-vec2(0.0,4.15))*20.0+wave*1.3-time*2.2);
    color += smoothstep(0.86,1.0,crest)*vec3(0.16,0.12,0.06)
             * (1.0-smoothstep(2.5,4.5,length(p-vec2(0.0,4.15))));
    gl_FragColor = vec4(mix(color, vec3(0.62,0.7,0.59), depth), 1.0);
  `
  );
  detail(scene, new THREE.PlaneGeometry(96, 96), water, 0, 0, 0).rotation.x = -Math.PI / 2;
}

/** Fractured colonnades in receding planes of mist. */
function addCauseway(scene: THREE.Group, random: () => number) {
  const ruin = new THREE.Group();
  const basalt = new THREE.MeshStandardMaterial({ color: 0x273334, roughness: 0.81 });
  const copper = new THREE.MeshStandardMaterial({
    color: 0xbd774e,
    roughness: 0.44,
    metalness: 0.5,
  });
  const iron = new THREE.MeshStandardMaterial({
    color: 0x192124, roughness: 0.48, metalness: 0.58,
  });
  const face = new THREE.MeshStandardMaterial({
    color: 0x263638, roughness: 0.42, metalness: 0.27,
  });
  const ochre = new THREE.MeshStandardMaterial({
    color: 0xbe793c, emissive: 0x713413, metalness: 0.65, roughness: 0.51,
  });
  finishMaterial(basalt, 'stone');
  finishMaterial(iron, 'metal');
  finishMaterial(face, 'stone');
  const block = (x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) => {
    const b = detail(ruin, new THREE.BoxGeometry(w, h, d), basalt, x, y, z);
    b.rotation.z = tilt;
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = 3.5 - i * 6.2;
      const x = (i === 0 ? 3.59 : 0.17 * (13 - z) + 1.8 + random() * 1.2) * side;
      const h = i === 0 ? 3.5 : 2.5 + random() * 4.4;
      block(x, h / 2 - 1, z, 0.94, h + 2, 1.2, (random() - 0.5) * 0.12);
      block(x, h, z, 1.4, 0.62, 1.5);
      block(x, h + 0.58, z, 1.2, 0.55, 3.6, -0.09 * side);
      block(x + side * 1.9, h + 0.95, z, 6.4, 0.29, 2.4, side * 0.01);
      const girder = (offset: number, y: number, w: number, height: number, depth: number) =>
        detail(ruin, new THREE.BoxGeometry(w, height, depth), iron, x + side * offset, y, z + 0.75);
      girder(-0.54, h * 0.5, 0.082, h, 0.16);
      girder(-0.42, h * 0.53, 0.038, h, 0.25);
      girder(-0.31, h + 0.87, 2.12, 0.082, 1.03);
      girder(-0.7, h + 0.25, 1.43, 0.1, 0.16).rotation.z = -side * 0.84;
      for (let row = 0; row < 4; row++) {
        girder(-0.11, h - 0.67 - row * 0.8, 1.1, 0.081, 0.31);
        const clamp = detail(ruin, new THREE.BoxGeometry(0.16, 0.14, 0.2),
          copper, x - side * 0.55, h - 0.67 - row * 0.8, z + 0.77);
        clamp.rotation.z = 0.065 * side;
      }
      for (let bolt = 0; bolt < 6; bolt++) {
        detail(ruin, new THREE.CylinderGeometry(0.032, 0.032, 0.05, 6),
          copper, x - side * (0.19 + bolt * 0.2), h + 0.88, z + 1.31).rotation.x = Math.PI / 2;
      }
      // Catenaries suspended between the broken spans.
      if (i < 3) {
        for (let strand = 0; strand < 3; strand++) {
          const d = strand * 0.18;
          tube(ruin, [[x - side * 1.24, h + 0.88, z + d],
            [x - side * (1.38 + d), h - 0.32 - d, z - 1.22],
            [x - side * (0.83 + d), h - 0.57 - d, z - 3.5],
            [x + side * 1.54, h + 0.59, z - 6.1]], strand === 0 ? 0.024 : 0.009, iron);
        }
      }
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
    const tilt = (0.5 - random()) * 0.54;
    const w = 0.32 + random();
    const edge = x + Math.sin(tilt) * h * 0.5;
    block(x, 18 - h / 2, z, w, h, 0.8, tilt);
    block(edge, 18 - h, z, w + 0.18, 0.21, 1.16, tilt);
    block(edge, 17.7 - h, z, w * 0.62, 0.49, 0.53, tilt);
    for (let k = 0; k < 3; k++) {
      const span = 0.9 + random() * 1.94;
      block(edge + random() * 0.44 - 0.22, 18 - h - span / 2, z, 0.013 + random() * 0.022,
        span, 0.04, tilt * 0.2);
    }
    const shard = detail(ruin, new THREE.DodecahedronGeometry(0.12 + random() * 0.2),
      basalt, edge + random() * 1.4, 16 - h - random() * 2.3, z);
    shard.scale.set(0.58, 1.45, 0.48);
    shard.rotation.z = tilt + random() - 0.5;
  }
  // Slabs of a flooded landing, broken guard rails and splinters of masonry.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      block(side * (1.31 + 0.17 * random()), -0.26, 1.25 + i * 0.66, 2.58, 0.55, 0.63,
        (random() - 0.5) * 0.052);
      const size = 0.06 + random() * 0.19;
      const shard = detail(ruin, new THREE.DodecahedronGeometry(size), basalt,
        side * (1.96 + random() * 0.72), 0.097, 1.21 + i * 0.43);
      shard.scale.y = 0.62;
      shard.rotation.set(0.07, 1.03 * i, -0.25);
    }
    for (let i = 0; i < 4; i++) {
      const h = 0.46 + 0.13 * i;
      const x = side * (2.31 + 0.045 * i), z = 0.61 + 1.14 * i;
      detail(ruin, new THREE.CylinderGeometry(0.028, 0.038, h, 8), iron, x, h / 2, z);
      detail(ruin, new THREE.CylinderGeometry(0.051, 0.051, 0.11, 8), copper, x, h - 0.06, z);
    }
    tube(ruin, [[side * 2.1, 0.18, -0.85], [side * 2.31, 0.46, 0.61],
      [side * 2.45, 0.85, 4.03], [side * 2.75, 0.25, 5.19]], 0.034, iron);
  }
  // Cast bronze compass with individual worn stone voussoirs and trigram inlay.
  const z0 = 4.15;
  detail(ruin, new THREE.CylinderGeometry(2.04, 2.13, 0.21, 64), iron, 0, 0.055, z0);
  detail(ruin, new THREE.CylinderGeometry(1.38, 1.4, 0.14, 64), face, 0, 0.2, z0);
  for (const r of [0.6, 1.16, 1.31, 1.35, 1.85]) {
    const ring = detail(ruin, new THREE.RingGeometry(r, r + 0.013, 128), ochre, 0, 0.274, z0);
    ring.rotation.x = -Math.PI / 2;
  }
  for (let sector = 0; sector < 16; sector++) {
    const angle = sector * Math.PI / 8;
    const h = 0.138 - random() * 0.023;
    const segment = new THREE.CylinderGeometry(2.045, 2.082, h, 6, 1, false,
      angle + 0.006, Math.PI / 8 - 0.012);
    detail(ruin, segment, sector % 3 === 1 ? basalt : face, 0, 0.126 + h / 2, z0);
    const a = angle + Math.PI / 16;
    for (let i = 0; i < 3; i++) {
      const r = 1.49 + i * 0.109;
      const split = sector % 2 === 0 && Boolean((sector / 2) & (1 << i));
      const width = sector % 2 ? 0.039 : split ? 0.136 : 0.35;
      for (const offset of split ? [-0.105, 0.105] : [0]) {
        const line = detail(ruin, new THREE.BoxGeometry(width, 0.012, 0.043), ochre,
          r * Math.sin(a) + Math.cos(a) * offset, 0.13 + h,
          z0 + r * Math.cos(a) - Math.sin(a) * offset);
        line.rotation.y = a;
      }
    }
  }
  batchDetails(ruin);
  for (const part of ruin.children) {
    // The tight shadow frustum tracks the traveller only.
    part.castShadow = false;
    part.receiveShadow = true;
  }
  scene.add(ruin);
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
    float plume = noise2(dir*29.0 + r*vec2(5.0,15.0) + time*0.07);
    float fire = exp(-d*(8.0+n*9.2)) + 1.55*exp(-d*4.6)*n*plume;
    float star = exp(-length((p+vec2(0.0,1.0))*5.0)*4.0);
    vec3 core = vec3(0.005,0.011,0.012) + vec3(0.095,0.012,0.004)*pow(min(1.0,r),15.0)*n;
    vec3 glow = vec3(0.98,0.13,0.025)*fire + vec3(1.0,0.62,0.18)*exp(-d*85.0);
    float edge = smoothstep(0.988,1.005,r);
    core += vec3(0.009,0.011,0.008)*noise2(p*7.0);
    float streak = exp(-abs(p.x)*218.0-abs(p.y+1.0)*12.0)
                 + exp(-abs(p.x)*8.0-abs(p.y+1.0)*245.0);
    vec3 color = mix(core,glow,edge) + (star+streak*0.41) * vec3(2.8,1.6,0.65);
    gl_FragColor = vec4(color, 1.0-smoothstep(1.015,1.56,r+0.24-n*0.35-plume*0.12));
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
  scarf.position.set(0, 1.88, 4.19);
  scarf.scale.set(1.17, 1.18, 1.1);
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
  playerMesh.rotation.y = Math.PI / 2 + 0.25;
  playerMesh.scale.setScalar(1.15);
  playerMesh.name = 'hub_player';
  group.add(playerMesh);

  // Single small shadow frustum for the hero. The distant ruins are silhouettes.
  const rim = new THREE.DirectionalLight(0xffc684, 5.4);
  rim.position.set(4, 6, -2);
  rim.target.position.copy(playerMesh.position);
  rim.castShadow = true;
  rim.shadow.mapSize.set(512, 512);
  rim.shadow.normalBias = 0.022;
  Object.assign(rim.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 13 });
  const fill = new THREE.PointLight(0x96ccca, 8.6, 9, 1.6);
  fill.name = 'god_fill';
  fill.position.set(-2.2, 3.6, 5.9);
  const sun = new THREE.PointLight(0xff6131, 17, 9, 1.45);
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
  const scarf = scene.getObjectByName('scarf') as THREE.Group;
  scarf.visible = !scene.getObjectByName('hub_player')?.userData.hasSkinnedScarf;
  if (scarf.visible) animateScarf(scarf, elapsed);
}
