import { startFixture } from '@/tests/startFixture';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import { GridNav } from '@/core/nav/GridNav';
import { strideFrequency } from '@/core/stride';
import { updatePlayerMovement } from '@/core/systems/MovementSystem';
import { VALIDATED_PASSIVE_ITEMS, VALIDATED_WEAPONS } from '@/data';
import { buildGodSpaceDiorama } from '@/render/models/godSpace';
import { MeshRegistry } from '@/render/MeshRegistry';
import { ImportedActor, type ActorTemplate } from '@/render/models/ImportedActor';
import { disposeModel } from '@/render/models/materials';
import { TravellerShowcase, type TravellerView } from '@/render/models/TravellerShowcase';

const manifest = JSON.parse(readFileSync(new URL('../../public/assets/models/manifest.json', import.meta.url), 'utf8'));
const targets = JSON.parse(readFileSync(new URL('../../art/traveller/targets.json', import.meta.url), 'utf8'));
const target = targets[process.env.INFINITY_TRAVELLER_VARIANT ?? 'hd'];
let template: ActorTemplate;

beforeAll(async () => {
  const entry = manifest.models.player;
  // Let the offline build run the real gameplay suite before replacing the shipped GLB.
  const file = readFileSync(process.env.INFINITY_TRAVELLER_GLB ?? new URL('../../public' + entry.url, import.meta.url));
  expect(file.byteLength).toBeLessThanOrEqual(target.maxBytes);
  const { scene, animations } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '');
  template = { scene, animations, ...entry };
});

function fixture() {
  const actor = new ImportedActor(template, 'player');
  const world = new GameWorld({ storage: null, seed: 42 });
  startFixture(world, 'abyss_hive');
  const p = world.player!;
  p.facingAngle = 0;
  const part = (name: string) => actor.root.getObjectByName(name)!;
  function step(count = 1, dt = 1 / 60) {
    for (let i = 0; i < count; i++) actor.updatePlayer(p, dt);
    actor.root.updateMatrixWorld(true);
  }
  const body = part('InkTraveller') as THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const marker = (name: string) => part(name).getWorldPosition(new THREE.Vector3());
  return { actor, p, step, part, body, marker, world };
}

it('samples each try-on pose even when paused and leaves the live character untouched', () => {
  const { actor, part } = fixture();
  const field = fixture();
  const initial = field.actor.ink!.gear.id;
  const showcase = new TravellerShowcase();
  const view: TravellerView = { angle: 0, close: false, pose: 'ready', slot: 0, paused: true };
  const step = () => showcase.update(actor.ink!, view, ['spirit_conduit', null], 1 / 60);
  for (const def of VALIDATED_WEAPONS) {
    actor.setWeapon(def.id);
    view.pose = 'ready';
    step();
    expect(part('weapon_model_' + def.id).visible).toBe(true);
    expect(part('pack_seal_spirit_conduit').visible).toBe(true);
    expect(actor.root.userData.animation).toBe(def.slotType === 'melee' ? 'Idle' : 'Idle_Gun');
    view.pose = 'strike';
    step();
    if (def.slotType === 'melee') expect(actor.root.userData.animation).toBe('Slash');
    const time = actor.mixer.time;
    const hand = actor.ink!.gear.mount.getWorldPosition(new THREE.Vector3());
    step();
    expect(actor.mixer.time).toBe(time);
    expect(actor.ink!.gear.mount.getWorldPosition(new THREE.Vector3())).toEqual(hand);
    view.pose = 'run';
    step();
    expect(actor.root.userData.animation).toBe(def.slotType === 'melee' ? 'Run' : 'Run_Gun');
    expect(actor.mixer.time).toBeGreaterThan(time);
    expect(field.actor.ink!.gear.id).toBe(initial);
    expect(field.actor.mixer.time).toBe(0);
  }
  view.paused = false;
  const before = actor.mixer.time;
  step();
  expect(actor.mixer.time).toBeCloseTo(before + 1 / 60);
  showcase.update(actor.ink!, null, [], .1);
  expect(actor.root.userData.animation).toBe('Idle');
  expect(actor.root.getObjectByName('pack_seal_spirit_conduit')).toBeUndefined();
  actor.dispose();
  field.actor.dispose();
});

function soles(body: THREE.SkinnedMesh, foot?: 'L' | 'R') {
  const pos = body.geometry.getAttribute('position');
  const indices: number[] = [], v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < .05 && (!foot || (pos.getX(i) > 0) === (foot === 'L'))) indices.push(i);
  }
  return () => {
    let min = Infinity;
    for (const i of indices) min = Math.min(min, body.getVertexPosition(i, v).y);
    return min;
  };
}

it.each([20, 60, 144])('sounds the boot that touches the floor at %i Hz, even during a swing', fps => {
  const { actor, p, world, body, step } = fixture();
  const nav = new GridNav(['#'.repeat(42), '#' + '.'.repeat(40) + '#', '#'.repeat(42)], 1);
  p.x = 2;
  p.z = 1.5;
  actor.setWeapon('fan');
  const ground = { L: soles(body, 'L'), R: soles(body, 'R') };
  let foot: 'L' | 'R' | undefined;
  world.events.on('footfall', e => { foot = e.foot; });
  const contacts: number[] = [];
  const input = { ...createEmptyInput(), moveX: 1, aimX: 40, aimZ: p.z };
  for (let i = 0; i < fps * 3; i++) {
    input.sneak = i >= fps && i < 2 * fps;
    if (i % fps === Math.floor(fps * .33)) actor.ink!.attack();
    updatePlayerMovement(p, input, nav, 1 / fps, world.events);
    step(1, 1 / fps);
    if (foot) contacts.push(ground[foot]());
    foot = undefined;
  }
  expect(contacts.length).toBeGreaterThan(10);
  expect(Math.max(...contacts.map(Math.abs))).toBeLessThan(.022);
  actor.dispose();
});

it('keeps a planted boot in place as walking speed and direction change', () => {
  const { actor, p, step, marker } = fixture();
  for (const [speed, sneak, direction] of [
    [4.6, false, 0], [2.99, false, 0], [3.312, false, Math.PI],
    [6.21, false, 0], [2.53, true, 0], [1.645, true, Math.PI],
    [3.036, true, 0], [4.6, false, Math.PI / 2], [2.53, true, -.62],
    [.85, false, 0], [7.70, false, .2], [5.08, true, 0], [3.50, true, -.36],
  ] as const) {
    const frequency = strideFrequency(speed, sneak);
    const travel = new THREE.Vector3(Math.cos(direction), 0, Math.sin(direction));
    p.vx = speed * travel.x;
    p.vz = speed * travel.z;
    p.isSneaking = sneak;
    for (const foot of ['FootL', 'FootR']) {
      const phase = foot === 'FootL' ? .08 : .58;
      p.stridePhase = phase;
      step(48);
      const start = marker(foot);
      // Compare the world-space ankle while the sole is flat. Heel strike
      // and toe-off deliberately move that marker as the boot rolls.
      const duration = (sneak && speed <= 3.08 ? .35 : .14) / frequency;
      let drift = 0;
      for (let i = 1; i <= 40; i++) {
        p.stridePhase = phase + i * frequency * duration / 40;
        step(1, duration / 40);
        const offset = marker(foot).sub(start).dot(travel) + speed * i * duration / 40;
        drift = Math.max(drift, Math.abs(offset));
      }
      expect.soft(drift, `${foot} at ${speed} m/s`).toBeLessThan(.004);
    }
  }
  actor.dispose();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('loads the selected traveller for the player, with one independent palette per instance', () => {
  expect(manifest.models.player.url).toBe('/assets/models/traveller.glb');
  expect(manifest.models.player).toMatchObject({ enabled: true, height: 1.78, rotationY: Math.PI / 2 });
  expect(manifest.models.enemy_rival.url).toBe('/assets/models/enemy_rival.glb');
  const { actor, body, part } = fixture();
  const other = new ImportedActor(template, 'player');
  expect(actor.ink).toBeDefined();
  expect(part('Matt')).toBeUndefined();
  expect(part('tailored_coat_shell')).toBeUndefined();
  expect(part('Head').scale.toArray()).toEqual([1, 1, 1]);
  expect(part('LowerArmL').getObjectByName('main_god_watch')).toBeDefined();
  expect(part('Torso').getObjectByName('pack_anchor')).toBeDefined();
  const pieces = ['InkTraveller', 'JadePack', 'CinnabarStream'].map(n => part(n) as THREE.SkinnedMesh);
  expect(pieces.reduce((sum, m) => sum + m.geometry.index!.count / 3, 0)).toBe(target.triangles);
  expect(pieces.reduce((sum, m) => sum + m.userData.shadowIndexCount / 3, 0)).toBe(target.shadowTriangles);
  expect(pieces.every(m => m.skeleton === body.skeleton && m.material === body.material)).toBe(true);
  expect(body.skeleton.bones.length).toBe(37);
  expect(body.material.vertexColors).toBe(true);
  const second = other.model.getObjectByName('InkTraveller') as THREE.SkinnedMesh;
  expect(body.geometry).toBe(second.geometry);
  expect(body.material).not.toBe(second.material);
  expect(body.skeleton).not.toBe(second.skeleton);
  const dispose = vi.spyOn(body.skeleton, 'dispose');
  const shared = vi.spyOn(body.geometry, 'dispose');
  actor.dispose();
  expect(dispose).toHaveBeenCalledOnce();
  expect(shared).not.toHaveBeenCalled();
  other.dispose();
});

it('welds split paint seams and keeps the two sides of each silk strip separate', () => {
  const { actor, part } = fixture();
  let total = 0, error = 0;
  const sides = new Map<string, THREE.Vector3[]>();
  for (const name of ['InkTraveller', 'JadePack', 'CinnabarStream']) {
    const g = (part(name) as THREE.SkinnedMesh).geometry;
    const normal = g.getAttribute('normal'), position = g.getAttribute('position');
    total += position.count;
    for (let i = 0; i < position.count; i++) {
      const n = new THREE.Vector3().fromBufferAttribute(normal, i);
      error = Math.max(error, Math.abs(n.lengthSq() - 1));
      if (name !== 'CinnabarStream') continue;
      const key = new THREE.Vector3().fromBufferAttribute(position, i).toArray().join();
      if (!sides.has(key)) sides.set(key, []);
      sides.get(key)!.push(n);
    }
  }
  // The original flat-shaded study had 49,951 skinned vertices.
  expect(total).toBeLessThan(target.maxVertices);
  expect(error).toBeLessThan(1e-5);
  expect(sides.size).toBeGreaterThan(0);
  for (const pair of sides.values()) {
    expect(pair).toHaveLength(2);
    expect(pair[0]!.dot(pair[1]!)).toBeLessThan(-.999);
  }
  actor.dispose();
});

it('shades the standard skin in one pass and restores fine embroidery after every shadow pass', () => {
  const { actor, body } = fixture();
  const mat = body.material;
  const renderer = {} as THREE.WebGLRenderer;
  const shader = { ...THREE.ShaderLib.standard } as THREE.WebGLProgramParametersWithUniforms;
  mat.onBeforeCompile(shader, renderer);
  expect(shader.vertexShader).toContain('vInk =');
  expect(shader.vertexShader).toContain('#include <skinning_vertex>');
  expect(shader.fragmentShader).toContain('float foldPaint(');
  expect(shader.fragmentShader).toContain('outgoingLight = ink + totalEmissiveRadiance');
  expect(shader.fragmentShader).toContain('#include <fog_fragment>');
  const g = body.geometry, range = { ...g.drawRange };
  const args = [renderer, new THREE.Scene(), new THREE.Camera(), new THREE.Camera(), g, mat, actor.root] as const;
  body.onBeforeShadow(...args);
  expect(g.drawRange.count).toBe(body.userData.shadowIndexCount);
  body.onAfterShadow(...args);
  expect(g.drawRange).toEqual(range);
  actor.dispose();
});

it('ships the full 20-action library with finite, distinct native motion including the death hold', () => {
  const { actor, body, marker } = fixture();
  const names = [
    'Idle', 'Walk', 'Run', 'Idle_Gun', 'Walk_Gun', 'Run_Gun', 'Slash', 'Run_Slash', 'Stab', 'Run_Stab',
    'Duck', 'Death', 'HitReact', 'Jump', 'Jump_Idle', 'Jump_Land', 'Yes', 'No', 'Wave', 'Punch',
  ];
  expect([...actor.actions.keys()].sort()).toEqual(names.sort());
  const floor = soles(body);
  const poses = new Set<string>();
  for (const name of names) {
    actor.play(name, 0, true);
    const clip = actor.actions.get(name)!.getClip();
    expect(clip.validate()).toBe(true);
    const frames: number[] = [];
    for (let k = 0; k <= 16; k++) {
      actor.updateDeath(k === 0 ? 0 : clip.duration / 16);
      actor.root.updateMatrixWorld(true);
      const bones = body.skeleton.bones;
      expect(bones.every(b => b.matrixWorld.elements.every(Number.isFinite))).toBe(true);
      expect(floor()).toBeGreaterThan(-.004);
      for (const bone of bones) frames.push(...bone.quaternion.toArray(), bone.position.y);
    }
    poses.add(frames.map(n => n.toFixed(3)).join(','));
  }
  expect(poses.size).toBe(20);
  actor.die();
  actor.updateDeath(2);
  actor.root.updateMatrixWorld(true);
  expect(actor.actions.get('Death')!.paused).toBe(true);
  expect(marker('Head').y).toBeLessThan(.22);
  expect(Math.abs(floor())).toBeLessThan(.01);
  expect(actor.ink!.gear.mount.visible).toBe(false);
  actor.dispose();
});

it('keeps all loadouts gripped and aligned through attack, block, reload and quick switching', () => {
  const { actor, p, part, step, marker } = fixture();
  const mount = part('player_weapon');
  expect(mount.parent).toBe(part('HandR'));
  const anchor = mount.position.clone();
  for (const item of VALIDATED_WEAPONS) {
    const melee = item.slotType === 'melee';
    actor.setWeapon(item.id);
    p.fireCooldown = .15; // switching slots cannot cause a false attack
    step(14);
    expect(actor.root.userData.animation).toBe(melee ? 'Idle' : 'Idle_Gun');
    expect(mount.children.filter(c => c.visible).map(c => c.name)).toEqual(['weapon_model_' + item.id]);
    const rest = marker('HandR');
    p.isBlocking = melee;
    p.isAiming = !melee;
    step(20);
    expect(marker('HandR').distanceTo(rest)).toBeGreaterThan(.055);
    if (!melee) {
      const forward = new THREE.Vector3(1, 0, 0).applyQuaternion(mount.getWorldQuaternion(new THREE.Quaternion()));
      expect(forward.x).toBeGreaterThan(.995);
      const support = marker('HandL');
      p.reloadDuration = 2;
      p.reloadTimer = 1;
      step(6);
      expect(marker('HandL').distanceTo(support)).toBeGreaterThan(.09);
      p.reloadTimer = 0;
    }
    p.isBlocking = p.isAiming = false;
    p.fireCooldown = 0;
    step(25);
    const ready = marker('HandR');
    actor.ink!.attack();
    step(2);
    if (melee) expect(actor.root.userData.animation).toBe('Slash');
    else expect(marker('HandR').distanceTo(ready)).toBeGreaterThan(.015);
    expect(mount.position).toEqual(anchor);
    step(40);
  }
  actor.dispose();
});

it('plants boots under changing headings and holds the exact last frame across pauses', () => {
  const { actor, body, p, step, marker } = fixture();
  const floor = soles(body);
  const frozen = () => body.skeleton.bones.flatMap(b => b.matrixWorld.toArray());
  let lowest = Infinity, nearest = Infinity, drift = 0;
  for (const [item, dash] of [['pistol_9mm', 'roll'], ['fire_axe', 'blood_mist'], ['vibro_blade', 'spirit_step']] as const) {
    actor.setWeapon(item);
    p.dashKind = dash;
    for (let i = 0; i < 180; i++) {
      p.vx = i < 30 ? 4.6 : 0;
      p.vz = i >= 30 && i < 124 ? 4 : 0;
      p.isSneaking = i >= 48 && i < 64;
      p.dashTimer = i >= 103 && i < 117 ? .24 - (i - 103) / 60 : 0;
      p.dashDirZ = -1;
      if (i === 67) actor.ink!.attack();
      if (i === 130) p.hp -= 4;
      step();
      if (i === 68 && item !== 'pistol_9mm') expect(actor.root.userData.animation).toBe('Run_Slash');
      if (i === 131) expect(actor.root.userData.animation).toBe('HitReact');
      lowest = Math.min(lowest, floor());
      nearest = Math.min(nearest, marker('FootL').distanceTo(marker('FootR')));
      const before = frozen();
      step(1, 0);
      frozen().forEach((value, index) => { drift = Math.max(drift, Math.abs(value - before[index]!)); });
    }
  }
  expect(lowest).toBeGreaterThan(-.001);
  expect(nearest).toBeGreaterThan(.09);
  expect(drift).toBeLessThan(1e-8);
  actor.dispose();
});

it('keeps different gear, wrist effects and passives on live hub and field actors after an asynchronous swap', async () => {
  const registry = new MeshRegistry();
  const { root: hub, hero, update } = buildGodSpaceDiorama(registry.createPlayerMesh('showcase'));
  expect(hero.getObjectByName('player_ring')).toBeUndefined();
  const field = registry.createPlayerMesh();
  registry.syncPlayerWeaponVisual(field, 'peachwood_sword');
  vi.stubGlobal('window', {});
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true, json: async () => ({ models: { player: manifest.models.player } }),
  } as Response);
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue(template as never);
  await registry.preload(['player']);
  expect(registry.errors).toEqual([]);
  const world = new GameWorld({ storage: null, seed: 42 });
  startFixture(world, 'abyss_hive');
  const p = world.player!;
  p.shield = 10;
  p.geneActiveTimer = 1;
  update(1, .016);
  expect(hero.getObjectByName('flashlight_beam')).toBeUndefined();
  expect(hero.getObjectByName('energy_shield')).toBeUndefined();
  registry.animatePlayer(hero, null, 1);
  const enabled = ['energy_shield', 'gene_aura', 'dodge_meter', 'flashlight_beam', 'weapon_model_peachwood_sword'];
  for (const item of VALIDATED_PASSIVE_ITEMS) {
    p.passiveItemIds = [item.id];
    registry.animatePlayer(field, p, 1);
    expect(field.getObjectByName('pack_seal_' + item.id)?.visible).toBe(true);
    expect(hero.getObjectByName('pack_seal_' + item.id)).toBeUndefined();
  }
  expect(enabled.every(n => field.getObjectByName(n)?.visible)).toBe(true);
  expect(hero.getObjectByName('weapon_model_pistol_9mm')!.visible).toBe(true);
  expect(hub.getObjectByName('scarf')!.visible).toBe(false);
  expect(hero.getObjectByName('CinnabarStream')!.visible).toBe(true);
  expect(field.getObjectByName('watch_core')!.parent?.name).toBe('main_god_watch');
  expect(field.getObjectByName('JadePack')).toBeDefined();
  expect(field.userData.playerRig).toBeUndefined();
  disposeModel(field);
  disposeModel(hub);
  registry.dispose();
});

it('closes only the eyelids in the HD portrait and holds them while time is stopped', () => {
  const { actor, body } = fixture();
  if (process.env.INFINITY_TRAVELLER_VARIANT === 'lite') {
    expect(body.morphTargetDictionary?.Blink).toBeUndefined();
    actor.dispose();
    return;
  }
  expect(body.morphTargetDictionary?.Blink).toBe(0);
  const delta = body.geometry.morphAttributes.position![0]!;
  const position = body.geometry.getAttribute('position');
  let moved = 0;
  for (let i = 0; i < position.count; i++) {
    if (!delta.getY(i) && !delta.getZ(i)) continue;
    expect(position.getY(i)).toBeGreaterThan(1.636);
    expect(position.getY(i)).toBeLessThan(1.681);
    expect(Math.abs(position.getX(i))).toBeLessThan(.055);
    moved++;
  }
  expect(moved).toBeGreaterThan(40);
  const other = fixture();
  actor.updatePlayer(null, 2.15);
  expect(body.morphTargetInfluences![0]).toBeCloseTo(1);
  expect(other.body.morphTargetInfluences![0]).toBe(0);
  actor.updatePlayer(null, 0);
  expect(body.morphTargetInfluences![0]).toBeCloseTo(1);
  actor.updatePlayer(null, .23);
  expect(body.morphTargetInfluences![0]).toBe(0);
  actor.dispose();
  other.actor.dispose();
});

it('lets the scarf settle after a rapid turn and resets the fan after each flourish', () => {
  const { actor, p, step, part } = fixture();
  actor.setWeapon('fan');
  step(20);
  const mount = part('player_weapon');
  const base = mount.quaternion.clone();
  p.facingAngle = Math.PI / 2;
  const tip = part('Wind3R');
  const start = tip.quaternion.clone();
  step(5);
  expect(tip.quaternion.angleTo(start)).toBeGreaterThan(.03);
  for (let i = 0; i < 4; i++) {
    actor.ink!.attack();
    step(5);
    expect(mount.quaternion.angleTo(base)).toBeGreaterThan(.05);
    step(30);
    expect(mount.quaternion.angleTo(base)).toBeLessThan(.00001);
  }
  actor.dispose();
});

it('plays a new upper-body action through a dodge without resetting it every frame', () => {
  const { actor, p, step } = fixture();
  actor.setWeapon('fan');
  step(15);
  p.dashTimer = .22;
  p.dashDirX = 1;
  p.vx = 10;
  step();
  actor.ink!.attack();
  step();
  const action = actor.actions.get('Run_Slash')!;
  const start = action.time;
  step(4);
  expect(actor.root.userData.animation).toBe('Run_Slash');
  expect(action.time).toBeGreaterThan(start);
  p.dashTimer = 0;
  p.vx = 0;
  step(40);
  expect(actor.root.userData.animation).toBe('Idle');
  actor.dispose();
});

it('keeps the hanging knot under gravity across swaps, pauses and teleports', () => {
  const { actor, step, part, p } = fixture();
  for (const id of ['fan', 'lantern', 'brush']) {
    actor.setWeapon(id);
    const knot = part('weapon_model_' + id).getObjectByName('silk_pendant')!;
    step(30);
    const held = knot.quaternion.clone();
    step(7, 0);
    expect(knot.quaternion.toArray()).toEqual(held.toArray());
    actor.ink!.attack();
    step(6);
    expect(knot.quaternion.angleTo(held)).toBeGreaterThan(.01);
    actor.root.position.x += 10;
    p.facingAngle += 2;
    step();
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(knot.getWorldQuaternion(new THREE.Quaternion()));
    expect(down.y).toBeCloseTo(-1, 4);
    actor.setWeapon('pan');
    expect(knot.quaternion.toArray()).toEqual([0, 0, 0, 1]);
  }
  actor.dispose();
});
