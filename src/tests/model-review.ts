// Local art review only; deliberately excluded from the production entry.
import { startFixture } from '@/tests/startFixture';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createScarf, animateScarf } from '@/render/models/scarf';
import { buildInteractableMesh } from '@/render/models/interactables';
import { MeshRegistry } from '@/render/MeshRegistry';
import { createProceduralEnvMap } from '@/render/models/materials';
import { createWeaponMount } from '@/render/models/weapons';
import { InteractableKindSchema } from '@/data/schemas';
import { buildArchitecture } from '@/render/models/architecture';
import { GameWorld } from '@/core/GameWorld';
import { VALIDATED_WEAPONS, getWeapon } from '@/data';
import type { ImportedActor } from '@/render/models/ImportedActor';
import { ActorDeath } from '@/render/models/ActorDeath';
import { GridNav } from '@/core/nav/GridNav';
import { addCandidatePicker, addCastPicker } from './review-candidate';
if (import.meta.env.MODE !== 'review') throw new Error('Use npm run dev:review');
const stage = document.querySelector('main')!;
const params = new URLSearchParams(location.search);
const set = params.get('set') ?? 'characters';
const focus = params.get('focus');
const cast = set === 'characters' && focus === null;
for (const link of document.querySelectorAll<HTMLAnchorElement>('nav a')) {
  const url = new URL(link.href);
  if (url.searchParams.get('set') === set) link.setAttribute('aria-current', 'page');
  for (const key of ['cast', 'candidate', 'only'])
    if (params.has(key)) url.searchParams.set(key, params.get(key)!);
  link.href = url.toString();
}
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(stage.clientWidth, stage.clientHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.prepend(renderer.domElement);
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
const showcase = cast || (set === 'weapons' && focus === null);
const camera = showcase
  ? new THREE.OrthographicCamera(-6, 6, 4, -4, 0.1, 100)
  : new THREE.PerspectiveCamera(34, stage.clientWidth / stage.clientHeight, 0.1, 100);
camera.position.set(5, 10, 22);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.5, 0);
controls.update();
const registry = new MeshRegistry();
await registry.preloadManifest();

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
    const stand = new THREE.Group();
    const bounds = new THREE.Box3().setFromObject(child);
    const size = bounds.getSize(new THREE.Vector3());
    const scale = Math.min(2.35 / Math.max(.86, size.x), 1.72 / size.y);
    child.scale.setScalar(scale);
    child.position.copy(bounds.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
    stand.add(child);
    items.push([getWeapon(child.name.replace('weapon_model_', '')).name, stand]);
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
    items.push([kind, buildInteractableMesh(kind, theme)]);
}

if (focus !== null) {
  const selected = items[Number(focus)];
  items.splice(0, items.length, ...(selected ? [selected] : []));
}

const selectedActor: ImportedActor | undefined =
  items.length === 1 ? items[0]?.[1].userData.importedActor : undefined;
if (items.length === 1) {
  const kind = selectedActor?.visualKey ?? items[0]?.[1].userData.enemyAnim?.kind;
  const boss = kind === 'enemy_tyrant' || kind === 'enemy_bride';
  camera.position.set(boss ? 4.2 : 3.5, boss ? 3.8 : 3.1, boss ? 5.7 : 4.7);
  controls.target.set(0, boss ? 1.25 : 1.0, 0);
  if (kind?.startsWith('enemy_')) {
    const h = kind === 'enemy_stalker' ? 1.03 : boss ? 2.5 : 1.83;
    controls.target.set(0, h * 0.5 + 0.12, 0);
    camera.position.set(0, 0.87 * h, Math.max(2.7, 2.1 * h));
  }
  controls.update();
}
if (set === 'weapons' && items.length === 1) {
  camera.position.set(0, 2.5, 5.6);
  controls.target.set(0, .8, 0);
  controls.update();
}
if (showcase) {
  scene.fog = null;
  camera.position.set(0, 9.4, 24);
  controls.target.set(0, 1.04, 0);
  controls.update();
}
const traveller = items.find(([name]) => name === '轮回者')?.[1];
const scarf =
  traveller?.getObjectByName('scarf_anchor') && !traveller.userData.hasSkinnedScarf ? createScarf() : null;
if (scarf) {
  scarf.rotation.y = Math.PI + 0.08;
  scarf.scale.set(0.94, 1, 1);
  scarf.getObjectByName('collar')!.visible = false;
  scene.add(scarf);
}
const toolbar = document.getElementById('toolbar')!;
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
  for (const pose of [
    '整装',
    '待机',
    '瞄准 / 格挡',
    '行进',
    '潜行',
    '横移',
    '闪避',
    '攻击',
    '换弹',
    '使用道具',
  ]) {
    animationSelect.add(new Option('实机 · ' + pose, 'live-' + pose));
  }
}
const library = selectedActor?.cast
  ? new Set(selectedActor.actions.keys())
  : new Set(
      cast
        ? ['Idle', 'Walk', 'Run', 'Punch', 'HitReact', 'Death', 'Idle_Gun', 'Walk_Gun', 'Run_Gun']
        : ['Idle_Gun', 'Idle', 'Walk_Gun', 'Run_Gun', 'Walk', 'Run_Arms', 'Slash', 'Punch', 'HitReact', 'Death']
    );
if (playerActor && !cast) for (const name of playerActor.actions.keys()) library.add(name);
if (inspect) library.delete('Run_Arms');
const poseLabels: Record<string, string> = {
  Idle: '待机',
  Walk: '行走',
  Run: '奔跑',
  Punch: '蓄力出击',
  Charge: '沉肩冲锋',
  Veil: '水袖瞬移',
  Focus_Gun: '凝神锁定',
  HitReact: '受击',
  Death: '倒地 / 消散',
  Idle_Gun: '持械待机',
  Walk_Gun: '持械行走',
  Run_Gun: '持械奔跑',
  Dash: '冲刺',
  Fire: '发射',
  Slash: '挥砍',
  Run_Slash: '奔跑挥砍',
  Stab: '突刺',
  Run_Stab: '奔跑突刺',
  Duck: '蹲下',
  Jump: '跃起',
  Jump_Idle: '腾空',
  Jump_Land: '落地',
  Yes: '点头',
  No: '摇头',
  Wave: '招手',
  Run_Arms: '追赶',
};
for (const clip of library) {
  const option = new Option(poseLabels[clip] ?? clip, clip);
  option.title = clip;
  animationSelect.add(option);
}
toolbar.append(animationSelect);
if (items.length === 1 && traveller) addCandidatePicker(toolbar, { pose: animationSelect, weapon: props });
else if (set === 'characters') addCastPicker(toolbar, { pose: animationSelect });
const toggle = document.createElement('button');
toolbar.append(toggle);
let frozen = false;
function pause(value: boolean) {
  frozen = value;
  toggle.textContent = frozen ? '播放动作' : '暂停动作';
}
pause(false);
toggle.onclick = () => {
  // Replay a completed collapse from the beginning.
  if (
    animationSelect.value === 'Death' &&
    items.some(([, item]) => item.userData.importedActor?.actions.get('Death')?.paused)
  ) {
    for (const [, item] of items) item.userData.importedActor?.actions.get('Death')?.reset();
    pause(false);
  } else pause(!frozen);
};
const timeline = document.createElement('input');
timeline.type = 'range';
timeline.min = '0';
timeline.max = '1000';
timeline.value = '0';
timeline.setAttribute('aria-label', '动作进度');
timeline.title = '拖动查看动作细节';
let seek: number | undefined;
timeline.oninput = () => {
  pause(true);
  seek = timeline.valueAsNumber / 1000;
};
timeline.hidden = animationSelect.value.startsWith('live-');
if (selectedActor?.cast || inspect) toolbar.append(timeline);
const save = document.createElement('button');
save.textContent = '保存画面';
save.onclick = () => {
  // Copy the frame immediately after drawing. No persistent drawing buffer
  // or additional pass during normal playback.
  renderer.render(scene, camera);
  renderer.domElement.toBlob(
    (blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.download = `infinity-${selectedActor?.visualKey ?? set}-${animationSelect.value}.jpg`;
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    },
    'image/jpeg',
    0.96
  );
};
toolbar.append(save);
toolbar.hidden = set !== 'characters';
if (toolbar.hidden) toolbar.style.display = 'none';
const stats = document.getElementById('stats')!;
if (registry.errors.length) stats.dataset.error = 'true';
const travellerVertices = ['InkTraveller', 'JadePack', 'CinnabarStream'].reduce((total, name) => {
  const part = traveller?.getObjectByName(name) as THREE.SkinnedMesh | undefined;
  return total + (part?.geometry.getAttribute('position').count ?? 0);
}, 0);
const platforms: THREE.Group[] = [];
const labels: Array<{ el: HTMLElement; position: THREE.Vector3 }> = [];
items.forEach(([name, model], i) => {
  const cols = items.length === 1 ? 1 : set === 'architecture' ? 3 : 4;
  const x = ((i % cols) - (cols - 1) / 2) * (set === 'architecture' ? 5.2 : 3.5),
    z = (Math.floor(i / cols) - (Math.ceil(items.length / cols) - 1) / 2) * (cast ? 6.55 : 4.3);
  model.position.set(x, 0.13, z);
  model.rotation.y =
    set === 'architecture' ? -0.15 : set === 'characters' ? (items.length === 1 ? -1.16 : -1.35) : -0.7;
  if (set === 'weapons') {
    model.position.y = 1;
    model.rotation.set(-.28, -.22, .26);
  }
  const ring = model.getObjectByName('player_ring');
  if (ring) ring.visible = false;
  const beam = model.getObjectByName('flashlight_beam');
  if (beam) beam.visible = false;
  const platform = new THREE.Group();
  platforms.push(platform);
  scene.add(platform);
  platform.add(model);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.42, 0.12, 48),
    new THREE.MeshStandardMaterial({ color: 0x202e30, roughness: 0.67 })
  );
  base.position.set(x, 0.06, z);
  base.receiveShadow = true;
  platform.add(base);
  const inlay = new THREE.Mesh(
    new THREE.RingGeometry(1.225, 1.24, 96),
    new THREE.MeshStandardMaterial({ color: 0xc18c4e, roughness: 0.54, metalness: 0.5 })
  );
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.set(x, 0.126, z);
  platform.add(inlay);
  if (showcase) {
    base.scale.set(0.68, 1, 0.68);
    inlay.scale.set(0.68, 0.68, 1);
  }
  const el = document.createElement('a');
  el.className = 'label';
  el.textContent = name;
  const url = new URL(location.href);
  if (focus === null) url.searchParams.set('focus', String(i));
  else url.searchParams.delete('focus');
  el.href = url.toString();
  el.style.pointerEvents = 'auto';
  if (set !== 'characters' || !selectedActor) document.getElementById('labels')!.append(el);
  labels.push({ el, position: new THREE.Vector3(x, 0, z + (cast ? 1.43 : 1.6)) });
});
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshStandardMaterial({ color: 0x0f1a1c, roughness: 0.86 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.02;
floor.receiveShadow = !showcase;
scene.add(floor);
// Stepped rows in a single scene. The orthographic lens keeps each
// model at the same physical scale, even at the ends of the back row.
function frameStage() {
  const w = Math.max(1, stage.clientWidth),
    h = Math.max(1, stage.clientHeight);
  const aspect = w / h;
  if (camera instanceof THREE.OrthographicCamera) {
    const cols = aspect < 0.69 ? 2 : 4,
      rows = Math.ceil(platforms.length / cols);
    const height = 3.32 * rows + 0.32;
    const spacing = THREE.MathUtils.clamp((height * aspect) / cols, 2.05, 3.85);
    // Leave the tyrant's outer gauntlet room at the edge of a narrow stage.
    const half = Math.max(height, (spacing * cols + 0.66) / aspect) / 2;
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    floor.position.y = -rows;
    platforms.forEach((g, i) => {
      const row = Math.floor(i / cols) - (rows - 1) / 2;
      const x = ((i % cols) - (cols - 1) / 2) * spacing;
      const z = row * 4.55,
        y = -row * 1.9;
      const center = g.children[1]!.position;
      g.position.set(x - center.x, y, z - center.z);
      labels[i]!.position.set(x, y + 0.04, z + 1);
    });
  } else {
    camera.aspect = aspect;
    if (selectedActor) camera.zoom = Math.min(1, aspect / 0.91);
  }
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
frameStage();
new ResizeObserver(frameStage).observe(stage);

if (selectedActor) {
  const views = document.createElement('div');
  views.className = 'views';
  const back = document.createElement('a');
  const target = new URL(location.href);
  target.searchParams.delete('focus');
  target.searchParams.delete('pose');
  back.href = target.toString();
  back.textContent = '‹ 全阵容';
  views.append(back);
  const home = camera.position.clone(),
    mid = controls.target.clone();
  const actor = items[0]![1];
  const initial = actor.rotation.y;
  const angles = [
    ['斜视', initial],
    ['正面', -Math.PI / 2],
    ['左侧', -Math.PI],
    ['背面', Math.PI / 2],
    ['右侧', 0],
  ] as const;
  for (const [label, y] of angles) {
    const button = document.createElement('button');
    button.textContent = label;
    button.setAttribute('aria-pressed', String(y === initial));
    button.onclick = () => {
      for (const b of views.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === button));
      controls.target.copy(mid);
      camera.position.copy(home);
      if (y !== initial) camera.position.set(0, mid.y + 0.19, home.distanceTo(mid));
      actor.rotation.y = y;
      controls.update();
    };
    views.append(button);
  }
  stage.append(views);
}
const previewWorld = new GameWorld({ storage: null, seed: 42 });
startFixture(previewWorld, 'abyss_hive');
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
  player.dashTimer = pose === '闪避' && t < 0.24 ? 0.24 - t : 0;
  player.useItemTimer = pose === '使用道具' ? 1 : 0;
  player.reloadDuration = 2;
  player.reloadTimer = pose === '换弹' && !melee ? 2 - (time % 2) : 0;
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
  pause(frozen);
  timeline.hidden = animationSelect.value.startsWith('live-');
  seek = frozen && !timeline.hidden ? 0 : undefined;
  restorePose.splice(0).forEach((restore) => restore());
  deathPreviews.clear();
  if (animationSelect.value !== 'Death') return;
  for (const [, model] of items) {
    if (!model.userData.enemyAnim) continue;
    model.traverse((o) => {
      const position = o.position.clone(),
        rotation = o.rotation.clone(),
        scale = o.scale.clone();
      restorePose.push(() => {
        o.position.copy(position);
        o.rotation.copy(rotation);
        o.scale.copy(scale);
      });
      if (o instanceof THREE.Mesh)
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          const opacity = m.opacity,
            transparent = m.transparent,
            castShadow = o.castShadow;
          restorePose.push(() => {
            m.opacity = opacity;
            m.transparent = transparent;
            m.needsUpdate = true;
            o.castShadow = castShadow;
          });
        }
    });
    deathPreviews.set(model, new ActorDeath(model as THREE.Group));
  }
};
let previewElapsed = 0;
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const step = frozen ? 0 : dt;
  previewElapsed += step;
  previewEnemy.vx = /Walk|Run/.test(animationSelect.value) ? (/Run/.test(animationSelect.value) ? 3 : 1.4) : 0;
  previewEnemy.state = /Slash|Punch/.test(animationSelect.value)
    ? 'windup'
    : animationSelect.value === 'HitReact'
      ? 'stunned'
      : 'idle';
  previewEnemy.stunTimer = previewEnemy.state === 'stunned' ? 0.2 : 0;
  for (const [, model] of items) {
    const death = deathPreviews.get(model);
    if (death) {
      death.update(step);
      continue;
    }
    if (model.userData.enemyAnim)
      registry.animateEnemy(model as THREE.Group, previewEnemy, previewElapsed, step);
    const actor = model.userData.importedActor;
    if (inspect && model === traveller) {
      if (animationSelect.value.startsWith('live-')) {
        reviewTraveller(step, previewElapsed);
        continue;
      }
      registry.syncPlayerWeaponVisual(model as THREE.Group, props.value);
    }
    if (actor) {
      let name = animationSelect.value;
      if (!actor.actions.has(name)) name = name.replace(/_Gun$/, '');
      if (name === 'Run' && !actor.actions.has(name)) name = 'Run_Arms';
      actor.play(name, frozen ? 0 : 0.15, name === 'Death');
      const clip = actor.actions.get(actor.root.userData.animation) as THREE.AnimationAction;
      if (seek !== undefined && clip) {
        for (const action of actor.actions.values()) if (action !== clip) action.stop();
        clip.reset().setEffectiveWeight(1).play();
        clip.time = Math.min(0.99999, seek) * clip.getClip().duration;
      }
      actor.updateDeath(step);
      if (actor === selectedActor && clip) {
        if (!frozen || seek !== undefined)
          timeline.value = String(Math.round((clip.time / clip.getClip().duration) * 1000));
        timeline.setAttribute(
          'aria-valuetext',
          `${clip.time.toFixed(2)} 秒，共 ${clip.getClip().duration.toFixed(2)} 秒`
        );
      }
    }
  }
  seek = undefined;
  if (
    !frozen &&
    animationSelect.value === 'Death' &&
    toggle.textContent !== '重播动作' &&
    items.every(([, m]) => !m.userData.importedActor || m.userData.importedActor.actions.get('Death')?.paused)
  )
    toggle.textContent = '重播动作';
  if (scarf && traveller) {
    traveller.getObjectByName('scarf_anchor')!.getWorldPosition(scarf.position);
    animateScarf(scarf, previewElapsed);
  }
  controls.update();
  renderer.render(scene, camera);
  const summary =
    `${renderer.info.render.triangles.toLocaleString()} 三角面　${renderer.info.render.calls} 次绘制\n` +
    (items.length > 1 ? [] : items)
      .map(([name, m]) => {
        const a = m.userData.importedActor;
        const skin = m.getObjectByName('InkCast') as THREE.SkinnedMesh | undefined;
        return (
          `${name}　${a ? `${a.actions.size} 段动作　${a.root.userData.animation}` : '程序模型'}` +
          (skin
            ? `\n${skin.skeleton.bones.length} 关节 · ${skin.geometry.getAttribute('position').count.toLocaleString()} 蒙皮顶点`
            : '')
        );
      })
      .join('\n') +
    (inspect ? `\n旅人 · ${travellerVertices.toLocaleString()} 蒙皮顶点` : '') +
    (registry.errors.length ? `\n${registry.errors.join('\n')}` : '');
  if (stats.textContent !== summary) stats.textContent = summary;
  for (const { el, position } of labels) {
    const p = position.clone().project(camera);
    el.style.left = `${((p.x + 1) * stage.clientWidth) / 2}px`;
    el.style.top = `${((1 - p.y) * stage.clientHeight) / 2}px`;
  }
});
