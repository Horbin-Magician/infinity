// Local art review only; deliberately excluded from the production entry.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createScarf, animateScarf } from '@/render/models/scarf';
import { MeshRegistry } from '@/render/MeshRegistry';
import { createProceduralEnvMap } from '@/render/models/materials';
import { createWeaponMount } from '@/render/models/weapons';
import { InteractableKindSchema } from '@/data/schemas';
import { buildArchitecture } from '@/render/models/architecture';
import { GameWorld } from '@/core/GameWorld';
import { VALIDATED_WEAPONS } from '@/data';
import type { ImportedActor } from '@/render/models/ImportedActor';
import { ActorDeath } from '@/render/models/ActorDeath';
import { GridNav } from '@/core/nav/GridNav';
import { addCandidatePicker } from './review-candidate';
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
scene.background = new THREE.Color('#0a1416');
scene.fog = new THREE.FogExp2(0x0a1416, 0.014);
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
await registry.preloadManifest();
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
  const boss = items[0]?.[1].userData.importedActor?.visualKey === 'enemy_tyrant' ||
    items[0]?.[1].userData.enemyAnim?.kind === 'enemy_bride';
  camera.position.set(boss ? 4.2 : 3.5, boss ? 3.8 : 3.1, boss ? 5.7 : 4.7);
  controls.target.set(0, boss ? 1.25 : 1.0, 0);
  controls.update();
}
const cast = set === 'characters' && items.length > 1;
if (cast) {
  camera.position.set(0, 11.9, 15.55);
  camera.zoom = Math.min(1, camera.aspect / 1.43);
  camera.updateProjectionMatrix();
  controls.target.set(0, 0.7, 0);
  controls.update();
}
const traveller = items.find(([name]) => name === '轮回者')?.[1];
const scarf = traveller?.getObjectByName('scarf_anchor') && !traveller.userData.hasSkinnedScarf ? createScarf() : null;
if (scarf) {
  scarf.rotation.y = Math.PI + 0.08;
  scarf.scale.set(0.94, 1, 1);
  scarf.getObjectByName('collar')!.visible = false;
  scene.add(scarf);
}
const toolbar = document.createElement('div');
toolbar.style.cssText = 'position:absolute;right:24px;top:24px;z-index:2;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:flex-end;max-width:54vw';
const animationSelect = document.createElement('select');
animationSelect.setAttribute('aria-label', '预览动作');
const playerActor = traveller?.userData.importedActor as ImportedActor | undefined;
const inspect = items.length === 1 && !!playerActor?.ink;
const props = document.createElement('select');
props.setAttribute('aria-label', '手持装备');
if (inspect) {
  camera.position.set(2.21, 1.54, 3.34);
  controls.target.set(0, 1.05, 0);
  controls.update();
  for (const w of VALIDATED_WEAPONS) props.add(new Option(w.name, w.id));
  toolbar.append(props);
  for (const pose of ['整装', '待机', '瞄准 / 格挡', '行进', '潜行', '横移', '闪避', '攻击', '换弹', '使用道具']) {
    animationSelect.add(new Option('实机 · ' + pose, 'live-' + pose));
  }
}
const library = new Set(['Idle_Gun','Idle','Walk_Gun','Run_Gun','Walk','Run_Arms','Slash','Punch','HitReact','Death']);
if (playerActor) for (const name of playerActor.actions.keys()) library.add(name);
if (inspect) library.delete('Run_Arms');
for (const clip of library) {
  const option = document.createElement('option'); option.value = option.textContent = clip; animationSelect.add(option);
}
toolbar.append(animationSelect);
if (items.length === 1 && traveller) addCandidatePicker(toolbar, { pose: animationSelect, weapon: props });
const toggle = document.createElement('button'); toggle.textContent = '暂停动作'; toolbar.append(toggle);
let frozen = false;
toggle.onclick = () => { frozen = !frozen; toggle.textContent = frozen ? '播放动作' : '暂停动作'; };
document.body.append(toolbar);
const stats = document.createElement('pre');
stats.style.cssText = 'position:absolute;left:24px;bottom:20px;color:#abc1c8;font:12px monospace;pointer-events:none';
document.body.append(stats);
const travellerVertices = ['InkTraveller', 'JadePack', 'CinnabarStream'].reduce((total, name) => {
  const part = traveller?.getObjectByName(name) as THREE.SkinnedMesh | undefined;
  return total + (part?.geometry.getAttribute('position').count ?? 0);
}, 0);
const labels: Array<{ el: HTMLElement; position: THREE.Vector3 }> = [];
items.forEach(([name, model], i) => {
  const cols = items.length === 1 ? 1 : set === 'weapons' || set === 'architecture' ? 3 : 4;
  const x = ((i % cols) - (cols - 1) / 2) * (set === 'architecture' ? 5.2 : 3.5),
    z = (Math.floor(i / cols) - (Math.ceil(items.length / cols) - 1) / 2) * (cast ? 6.55 : 4.3);
  model.position.set(x, 0.13, z);
  model.rotation.y = set === 'architecture' ? -0.15 : set === 'characters'
    ? (items.length === 1 ? -0.51 : -1.2) : -0.7;
  const ring = model.getObjectByName('player_ring');
  if (ring) ring.visible = false;
  const beam = model.getObjectByName('flashlight_beam');
  if (beam) beam.visible = false;
  scene.add(model);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.42, 0.12, 48),
    new THREE.MeshStandardMaterial({ color: 0x202e30, roughness: 0.67 })
  );
  base.position.set(x, 0.06, z);
  base.receiveShadow = true;
  scene.add(base);
  const inlay = new THREE.Mesh(new THREE.RingGeometry(1.225, 1.24, 96),
    new THREE.MeshStandardMaterial({ color: 0xc18c4e, roughness: 0.54, metalness: 0.5 }));
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.set(x, 0.126, z);
  scene.add(inlay);
  const el = document.createElement('a');
  el.className = 'label';
  el.textContent = name;
  const url = new URL(location.href);
  if (focus === null) url.searchParams.set('focus', String(i));
  else url.searchParams.delete('focus');
  el.href = url.toString();
  el.style.pointerEvents = 'auto';
  document.getElementById('labels')!.append(el);
  labels.push({ el, position: new THREE.Vector3(x, 0, z + (cast ? 1.43 : 1.6)) });
});
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshStandardMaterial({ color: 0x0f1a1c, roughness: 0.86 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.02;
floor.receiveShadow = true;
scene.add(floor);
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  if (cast) camera.zoom = Math.min(1, camera.aspect / 1.43);
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
const previewWorld = new GameWorld({ storage: null, seed: 42 });
previewWorld.startDungeon('abyss_hive');
const player = previewWorld.player!;
let cycle = -1;
function reviewTraveller(dt: number, time: number) {
  const pose = animationSelect.value.slice(5);
  const hero = traveller as THREE.Group;
  registry.syncPlayerWeaponVisual(hero, props.value);
  const melee = playerActor!.ink!.gear.melee;
  const t = time % 1;
  player.vx = pose === '行进' ? 4.6 : pose === '潜行' ? 2.1 : 0;
  player.vz = pose === '横移' ? 4 : 0;
  player.isSneaking = pose === '潜行';
  player.isAiming = pose === '瞄准 / 格挡' && !melee;
  player.isBlocking = pose === '瞄准 / 格挡' && melee;
  player.dashDirX = 1;
  player.dashTimer = pose === '闪避' && t < .24 ? .24 - t : 0;
  player.useItemTimer = pose === '使用道具' ? 1 : 0;
  player.reloadDuration = 2;
  player.reloadTimer = pose === '换弹' && !melee ? 2 - time % 2 : 0;
  if (pose === '攻击' && cycle !== Math.floor(time)) {
    cycle = Math.floor(time);
    playerActor!.ink!.attack();
  }
  registry.animatePlayer(hero, pose === '整装' ? null : player, time, dt);
}
const previewEnemy = { ...previewWorld.enemies[0]! };
const deathPreviews = new Map<THREE.Object3D, ActorDeath>();
const restorePose: Array<() => void> = [];
animationSelect.onchange = () => {
  cycle = -1;
  restorePose.splice(0).forEach((restore) => restore());
  deathPreviews.clear();
  if (animationSelect.value !== 'Death') return;
  for (const [, model] of items) {
    if (!model.userData.enemyAnim) continue;
    model.traverse((o) => {
      const position = o.position.clone(), rotation = o.rotation.clone(), scale = o.scale.clone();
      restorePose.push(() => { o.position.copy(position); o.rotation.copy(rotation); o.scale.copy(scale); });
      if (o instanceof THREE.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const opacity=m.opacity, transparent=m.transparent, castShadow=o.castShadow;
        restorePose.push(() => { m.opacity=opacity; m.transparent=transparent; m.needsUpdate=true; o.castShadow=castShadow; });
      }
    });
    deathPreviews.set(model, new ActorDeath(model as THREE.Group));
  }
};
let previewElapsed=0;
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const step = frozen ? 0 : dt;
  previewElapsed += step;
  previewEnemy.vx = /Walk|Run/.test(animationSelect.value) ? (/Run/.test(animationSelect.value) ? 3 : 1.4) : 0;
  previewEnemy.state = /Slash|Punch/.test(animationSelect.value) ? 'windup' : animationSelect.value === 'HitReact' ? 'stunned' : 'idle';
  previewEnemy.stunTimer = previewEnemy.state === 'stunned' ? .2 : 0;
  for (const [, model] of items) {
    const death=deathPreviews.get(model);
    if (death) { death.update(step); continue; }
    if (model.userData.enemyAnim) registry.animateEnemy(model as THREE.Group,previewEnemy,previewElapsed,step);
    const actor = model.userData.importedActor;
    if (inspect && model === traveller) {
      if (animationSelect.value.startsWith('live-')) {
        reviewTraveller(step, previewElapsed);
        continue;
      }
      registry.syncPlayerWeaponVisual(model as THREE.Group, props.value);
    }
    if (actor) { actor.play(animationSelect.value, 0.15, animationSelect.value === 'Death'); actor.updateDeath(frozen ? 0 : dt); }
  }
  if (scarf && traveller) {
    traveller.getObjectByName('scarf_anchor')!.getWorldPosition(scarf.position);
    animateScarf(scarf, previewElapsed);
  }
  controls.update();
  renderer.render(scene, camera);
  stats.textContent = `${renderer.info.render.triangles.toLocaleString()} triangles · ${renderer.info.render.calls} draw calls\n` + (items.length > 1 ? [] : items).map(([name, m]) => {
    const a = m.userData.importedActor;
    return `${name}: ${a ? `${a.actions.size} clips / ${a.materials.length} materials / ${a.root.userData.animation}` : '程序模型'}`;
  }).join('\n') + (inspect ? `\n旅人 · ${travellerVertices.toLocaleString()} 蒙皮顶点` : '') +
    (registry.errors.length ? `\n${registry.errors.join('\n')}` : '');
  for (const { el, position } of labels) {
    const p = position.clone().project(camera);
    el.style.left = `${((p.x + 1) * innerWidth) / 2}px`;
    el.style.top = `${((1 - p.y) * innerHeight) / 2}px`;
  }
});
