import * as THREE from 'three';
import { bevelBox, detail, batchDetails } from './craft';
import { enableShadows, getSoftGlowTexture } from './materials';

/**
 * Builds the iconic Main God's Space (主神空间) 3D sanctuary diorama:
 * A vast obsidian void plaza with stepped sacred ritual dais, 8 floating obsidian
 * obelisks with cyan runes, rising luminous star motes, and the radiant multi-layered
 * Main God Light Sphere orbited by precision celestial astrolabe rings.
 */
export function buildGodSpaceDiorama(playerMesh: THREE.Group): THREE.Group {
  const group = new THREE.Group();

  // 1. Vast dark obsidian reflective plaza floor
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(48, 64),
    new THREE.MeshStandardMaterial({
      color: 0x070b13,
      roughness: 0.22,
      metalness: 0.82,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle sacred coordinate grid
  const grid = new THREE.GridHelper(64, 44, 0x38bdf8, 0x132033);
  grid.position.y = 0.02;
  const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
  for (const m of gridMats) {
    m.transparent = true;
    m.opacity = 0.28;
  }
  group.add(grid);

  // 2. Stepped multi-tier sacred ritual dais
  const tier1Mat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.34, metalness: 0.72 });
  const tier2Mat = new THREE.MeshStandardMaterial({ color: 0x162032, roughness: 0.28, metalness: 0.78 });
  const accentCyan = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const accentGold = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const lowerDais = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.8, 0.22, 16), tier1Mat);
  lowerDais.position.y = 0.11;
  group.add(lowerDais);

  const upperDais = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 5.15, 0.22, 32), tier2Mat);
  upperDais.position.y = 0.31;
  group.add(upperDais);

  // Concentric inlaid luminous circuit rings on dais
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(6.05, 6.22, 64), accentCyan);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.23;
  group.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.RingGeometry(4.45, 4.64, 64), accentCyan);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.43;
  group.add(innerRing);

  const centerSigil = new THREE.Mesh(new THREE.RingGeometry(1.85, 1.98, 48), accentGold);
  centerSigil.rotation.x = -Math.PI / 2;
  centerSigil.position.y = 0.435;
  group.add(centerSigil);

  // 8 radial light conduits across the plaza leading toward the Main God Sphere
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, 14),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    spoke.rotation.x = -Math.PI / 2;
    spoke.rotation.z = -ang;
    spoke.position.set(Math.sin(ang) * 11.5, 0.03, Math.cos(ang) * 11.5);
    group.add(spoke);
  }

  // 3. Eight Floating Obsidian Dimensional Obelisks framing the sanctuary
  const obeliskMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.28, metalness: 0.85 });
  const obeliskStripMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.8,
  });
  const obelisksGroup = new THREE.Group();
  obelisksGroup.name = 'god_obelisks';

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const radius = 9.2;
    const pylon = new THREE.Group();
    pylon.position.set(Math.cos(ang) * radius, 0, Math.sin(ang) * radius);
    pylon.lookAt(0, 0, 0);

    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.4, 6), tier1Mat);
    basePlinth.position.y = 0.2;
    pylon.add(basePlinth);

    // Floating monolith shaft
    const floatingBody = new THREE.Group();
    floatingBody.name = `obelisk_float_${i}`;
    floatingBody.userData.phase = i * 0.85;

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 4.4, 6), obeliskMat);
    shaft.position.y = 3.1;
    floatingBody.add(shaft);

    const strip = new THREE.Mesh(bevelBox(0.08, 3.6, 0.08), obeliskStripMat);
    strip.position.set(0, 3.1, 0.34);
    floatingBody.add(strip);

    // Hovering pyramidal capstone crystal
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), obeliskMat);
    cap.scale.set(1, 1.5, 1);
    cap.position.y = 5.85;
    floatingBody.add(cap);

    const crystalRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.02, 6, 18), accentCyan);
    crystalRing.rotation.x = Math.PI / 2;
    crystalRing.position.y = 5.45;
    floatingBody.add(crystalRing);

    const metal = new THREE.MeshStandardMaterial({
      color: 0xb6a178,
      metalness: 0.65,
      roughness: 0.45,
    });
    const ornament = new THREE.Group();
    for (const y of [1.12, 2.0, 4.95]) {
      const band = detail(
        ornament,
        new THREE.TorusGeometry(y === 4.95 ? 0.3 : 0.4, 0.045, 4, 6),
        metal,
        0,
        y,
        0
      );
      band.rotation.x = Math.PI / 2;
    }
    for (let n = 0; n < 4; n++)
      detail(ornament, bevelBox(0.18 - (n % 2) * 0.08, 0.035, 0.035), metal, 0, 2.5 + n * 0.28, 0.37);
    batchDetails(ornament);
    floatingBody.add(ornament);
    pylon.add(floatingBody);
    obelisksGroup.add(pylon);
  }
  group.add(obelisksGroup);

  // Ivory radial paving and brass astrolabe ticks give the sanctuary physical scale.
  const paving = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({
    color: 0x899b9d,
    roughness: 0.7,
    metalness: 0.22,
  });
  const bronze = new THREE.MeshStandardMaterial({
    color: 0x99815d,
    roughness: 0.45,
    metalness: 0.7,
  });
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    const stoneSegment = detail(
      paving,
      bevelBox(0.44, 0.06, 0.62),
      i % 4 === 0 ? stone : tier2Mat,
      Math.sin(a) * 5.5,
      0.25,
      Math.cos(a) * 5.5
    );
    stoneSegment.rotation.y = a;
    const tick = detail(
      paving,
      bevelBox(0.035, 0.025, i % 4 === 0 ? 0.42 : 0.2),
      bronze,
      Math.sin(a) * 4.15,
      0.44,
      Math.cos(a) * 4.15
    );
    tick.rotation.y = a;
  }
  batchDetails(paving);
  group.add(paving);
  // 4. The Main God Light Sphere (主神光球) — multi-layered radiant centerpiece
  const sphereCore = new THREE.Mesh(
    new THREE.SphereGeometry(2.05, 40, 40),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  sphereCore.position.set(0, 5.2, 0);
  sphereCore.name = 'god_sphere_core';
  group.add(sphereCore);

  const sphereHalo = new THREE.Mesh(
    new THREE.SphereGeometry(2.55, 36, 36),
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.28,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sphereHalo.position.set(0, 5.2, 0);
  sphereHalo.name = 'god_sphere_halo';
  group.add(sphereHalo);

  // Large soft volumetric bloom sprite behind the Main God Sphere
  const bloomSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getSoftGlowTexture(),
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  bloomSprite.position.set(0, 5.2, 0);
  bloomSprite.scale.set(11.5, 11.5, 1);
  bloomSprite.name = 'god_sphere_bloom';
  group.add(bloomSprite);

  // 5. Celestial Astrolabe Orbital Rings (keeps 'god_ring_1', 'god_ring_2' + new 'god_ring_3')
  const ring1 = new THREE.Group();
  ring1.position.set(0, 5.2, 0);
  ring1.name = 'god_ring_1';
  const r1Main = new THREE.Mesh(
    new THREE.TorusGeometry(3.35, 0.045, 10, 72),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 })
  );
  ring1.add(r1Main);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const node = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    node.position.set(Math.cos(a) * 3.35, Math.sin(a) * 3.35, 0);
    ring1.add(node);
  }
  group.add(ring1);

  const ring2 = new THREE.Group();
  ring2.position.set(0, 5.2, 0);
  ring2.rotation.x = Math.PI / 3;
  ring2.name = 'god_ring_2';
  const r2Main = new THREE.Mesh(
    new THREE.TorusGeometry(4.15, 0.035, 10, 72),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.55 })
  );
  ring2.add(r2Main);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const tick = new THREE.Mesh(
      bevelBox(0.28, 0.08, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    tick.position.set(Math.cos(a) * 4.15, Math.sin(a) * 4.15, 0);
    tick.rotation.z = a;
    ring2.add(tick);
  }
  group.add(ring2);

  const ring3 = new THREE.Mesh(
    new THREE.TorusGeometry(2.85, 0.025, 8, 64),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42 })
  );
  ring3.position.set(0, 5.2, 0);
  ring3.rotation.y = Math.PI / 4;
  ring3.name = 'god_ring_3';
  group.add(ring3);

  // 6. Rising Luminous Energy Motes (Particle Cloud)
  const moteCount = 140;
  const positions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const r = 1.6 + Math.random() * 14;
    const theta = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = Math.random() * 11;
    positions[i * 3 + 2] = Math.sin(theta) * r;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.16,
      map: getSoftGlowTexture(),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  motes.name = 'god_motes';
  group.add(motes);

  // 7. Standing Reincarnator Hero facing the Main God Sphere
  playerMesh.position.set(0, 0.42, 3.15);
  playerMesh.rotation.y = Math.PI / 2;
  playerMesh.name = 'hub_player';
  // Hide dungeon flashlight beam in the brightly lit hub plaza
  const hubBeam = playerMesh.getObjectByName('flashlight_beam');
  if (hubBeam) hubBeam.visible = false;
  group.add(playerMesh);

  // 8. Cinematic Multi-Point Lighting
  const mainLight = new THREE.PointLight(0xe0f2fe, 18, 42, 1.35);
  mainLight.position.set(0, 5.2, 0);
  mainLight.castShadow = true;
  group.add(mainLight);

  const heroRimLight = new THREE.PointLight(0x38bdf8, 5.5, 14, 1.5);
  heroRimLight.position.set(-2.6, 2.8, 5.2);
  group.add(heroRimLight);

  const warmFill = new THREE.PointLight(0xf59e0b, 3.2, 22, 1.6);
  warmFill.position.set(5.5, 3.5, 4.5);
  group.add(warmFill);

  const hemi = new THREE.HemisphereLight(0x38bdf8, 0x090d16, 0.75);
  group.add(hemi);

  enableShadows(lowerDais, true, true);
  enableShadows(upperDais, true, true);
  enableShadows(obelisksGroup, true, true);

  return group;
}

/**
 * Animates the floating obelisks, rising star motes, and astrolabe rings in the Main God's Space.
 */
export function animateGodSpaceDiorama(diorama: THREE.Group, elapsed: number, dt: number): void {
  const sphereCore = diorama.getObjectByName('god_sphere_core');
  const sphereHalo = diorama.getObjectByName('god_sphere_halo');
  const sphereBloom = diorama.getObjectByName('god_sphere_bloom');
  const ring1 = diorama.getObjectByName('god_ring_1');
  const ring2 = diorama.getObjectByName('god_ring_2');
  const ring3 = diorama.getObjectByName('god_ring_3');
  const obelisks = diorama.getObjectByName('god_obelisks');
  const motes = diorama.getObjectByName('god_motes') as THREE.Points | undefined;

  const hoverY = 5.2 + Math.sin(elapsed * 1.2) * 0.16;
  const pulse = 1 + Math.sin(elapsed * 1.8) * 0.03;

  if (sphereCore) {
    sphereCore.position.y = hoverY;
    sphereCore.scale.setScalar(pulse);
  }
  if (sphereHalo) {
    sphereHalo.position.y = hoverY;
    sphereHalo.scale.setScalar(1 + Math.sin(elapsed * 1.8 + 0.6) * 0.06);
  }
  if (sphereBloom) {
    sphereBloom.position.y = hoverY;
    const s = 11.5 + Math.sin(elapsed * 1.4) * 0.85;
    sphereBloom.scale.set(s, s, 1);
  }
  if (ring1) {
    ring1.position.y = hoverY;
    ring1.rotation.z = elapsed * 0.26;
    ring1.rotation.x = Math.PI / 2.2 + Math.sin(elapsed * 0.5) * 0.16;
  }
  if (ring2) {
    ring2.position.y = hoverY;
    ring2.rotation.y = -elapsed * 0.34;
    ring2.rotation.z = elapsed * 0.18;
  }
  if (ring3) {
    ring3.position.y = hoverY;
    ring3.rotation.x = elapsed * 0.42;
    ring3.rotation.y = elapsed * 0.28;
  }

  if (obelisks) {
    for (const pylon of obelisks.children) {
      const floatPart = pylon.children[1];
      if (floatPart) {
        const phase = (floatPart.userData.phase as number | undefined) ?? 0;
        floatPart.position.y = Math.sin(elapsed * 1.1 + phase) * 0.22;
      }
    }
  }

  if (motes) {
    const posAttr = motes.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < posAttr.count; i++) {
      const idx = i * 3 + 1;
      const nextY = (arr[idx] ?? 0) + dt * 0.55;
      arr[idx] = nextY > 11 ? 0.2 : nextY;
    }
    posAttr.needsUpdate = true;
    motes.rotation.y = elapsed * 0.04;
  }
}
