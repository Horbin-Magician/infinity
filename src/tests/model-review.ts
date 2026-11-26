// Local art review only; deliberately excluded from the production entry.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MeshRegistry } from '@/render/MeshRegistry';
import { createProceduralEnvMap } from '@/render/models/materials';
import { createWeaponMount } from '@/render/models/weapons';
import { InteractableKindSchema } from '@/data/schemas';
import { buildArchitecture } from '@/render/models/architecture';
import { GridNav } from '@/core/nav/GridNav';
if (import.meta.env.MODE !== 'review') throw new Error('Use npm run dev:review');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#111820');
scene.environment = createProceduralEnvMap(renderer);
scene.environmentIntensity = 0.65;
scene.add(new THREE.HemisphereLight(0xc0dae5, 0x393142, 2.2));
const key = new THREE.DirectionalLight(0xffe4bc, 3.8);
key.position.set(2, 10, 8);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, {
  left: -14,
  right: 14,
  top: 10,
  bottom: -10,
});
key.shadow.normalBias = 0.025;
scene.add(key);
const fill = new THREE.DirectionalLight(0x76bbdf, 2);
fill.position.set(-8, 5, -6);
scene.add(fill);
const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 100);
camera.position.set(5, 10, 22);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.5, 0);
controls.update();
const registry = new MeshRegistry();
const set = new URLSearchParams(location.search).get('set') ?? 'characters';
const items: Array<[string, THREE.Object3D]> = [];
if (set === 'characters') {
  items.push(['轮回者', registry.createPlayerMesh()]);
  for (const [name, id] of [
    ['感染研究员', 'zombie'],
    ['暗影爬行者', 'stalker'],
    ['暴君·零号', 'tyrant'],
    ['纸人阴侍', 'wraith'],
    ['冥婚新娘', 'bride'],
    ['发条警卫', 'automaton'],
    ['孤狼 K', 'rival'],
  ])
    items.push([name!, registry.createEnemyMesh(`enemy_${id}`)]);
} else if (set === 'weapons') {
  for (const child of [...createWeaponMount().children]) {
    child.visible = true;
    child.scale.setScalar(2.5);
    items.push([child.name.replace('weapon_model_', ''), child]);
  }
} else if (set === 'architecture') {
  for (const [name, theme] of [
    ['深渊蜂巢', 'abyss_hive'],
    ['槐阴囍宅', 'huaiyin_manor'],
    ['零号列车', 'zero_express'],
  ]) {
    const g = buildArchitecture(new GridNav(['####', '#...', '#...'], 1.5), theme!);
    g.position.set(-3, 0, -1.5);
    const wrapper = new THREE.Group();
    wrapper.add(g);
    items.push([name!, wrapper]);
  }
} else {
  const theme = new URLSearchParams(location.search).get('theme') ?? 'abyss_hive';
  for (const kind of InteractableKindSchema.options)
    items.push([kind, registry.createInteractableMesh(kind, theme)]);
}
const focus = new URLSearchParams(location.search).get('focus');
if (focus !== null) {
  const selected = items[Number(focus)];
  items.splice(0, items.length, ...(selected ? [selected] : []));
}

if (items.length === 1) {
  camera.position.set(3.5, 3.1, 4.7);
  controls.target.set(0, 1.0, 0);
  controls.update();
}
const labels: Array<{ el: HTMLElement; position: THREE.Vector3 }> = [];
items.forEach(([name, model], i) => {
  const cols = items.length === 1 ? 1 : set === 'weapons' || set === 'architecture' ? 3 : 4;
  const x = ((i % cols) - (cols - 1) / 2) * (set === 'architecture' ? 5.2 : 3.5),
    z = (Math.floor(i / cols) - (Math.ceil(items.length / cols) - 1) / 2) * 4.3;
  model.position.set(x, 0.13, z);
  model.rotation.y = set === 'architecture' ? -0.15 : -0.7;
  const beam = model.getObjectByName('flashlight_beam');
  if (beam) beam.visible = false;
  scene.add(model);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.42, 0.12, 48),
    new THREE.MeshStandardMaterial({ color: 0x27323e, roughness: 0.7 })
  );
  base.position.set(x, 0.06, z);
  base.receiveShadow = true;
  scene.add(base);
  const el = document.createElement('a');
  el.className = 'label';
  el.textContent = name;
  const url = new URL(location.href);
  url.searchParams.set('focus', String(focus === null ? i : focus));
  el.href = url.toString();
  el.style.pointerEvents = 'auto';
  document.getElementById('labels')!.append(el);
  labels.push({ el, position: new THREE.Vector3(x, 0, z + 1.6) });
});
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x161f29, roughness: 0.86 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.02;
floor.receiveShadow = true;
scene.add(floor);
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
  for (const { el, position } of labels) {
    const p = position.clone().project(camera);
    el.style.left = `${((p.x + 1) * innerWidth) / 2}px`;
    el.style.top = `${((1 - p.y) * innerHeight) / 2}px`;
  }
});
