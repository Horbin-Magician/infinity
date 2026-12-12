import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { VALIDATED_PASSIVE_ITEMS, VALIDATED_WEAPONS } from '@/data';
import { MeshRegistry } from '@/render/MeshRegistry';
import { ImportedActor, type ActorTemplate } from '@/render/models/ImportedActor';
import { disposeModel } from '@/render/models/materials';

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
  world.startDungeon('abyss_hive');
  const p = world.player!;
  p.facingAngle = 0;
  const part = (name: string) => actor.root.getObjectByName(name)!;
  function step(count = 1, dt = 1 / 60) {
    for (let i = 0; i < count; i++) actor.updatePlayer(p, dt);
    actor.root.updateMatrixWorld(true);
  }
  const body = part('InkTraveller') as THREE.SkinnedMesh;
  const marker = (name: string) => part(name).getWorldPosition(new THREE.Vector3());
  return { actor, p, step, part, body, marker };
}

function soles(body: THREE.SkinnedMesh) {
  const pos = body.geometry.getAttribute('position');
  const indices: number[] = [], v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < .05) indices.push(i);
  return () => {
    let min = Infinity;
    for (const i of indices) min = Math.min(min, body.getVertexPosition(i, v).y);
    return min;
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('loads the selected traveller for the player, with one independent palette per instance', () => {
  expect(manifest.models.player.url).toBe('/assets/models/traveller.glb');
  expect(manifest.models.player).toMatchObject({ enabled: true, height: 1.78, rotationY: Math.PI / 2 });
  expect(manifest.models.enemy_rival.url).toBe('/assets/models/survivor.glb');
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
  expect(actor.materials[0]!.vertexColors).toBe(true);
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
  const mat = actor.materials[0]!;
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
  const old = readFileSync(new URL('../../public/assets/models/survivor.glb', import.meta.url));
  const original = JSON.parse(old.subarray(20, 20 + old.readUInt32LE(12)).toString());
  const names: string[] = original.animations.map((clip: { name: string }) => clip.name);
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

it('keeps six loadouts gripped and aligned through attack, block, reload and quick switching', () => {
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
  const hub = registry.createGodSpaceDiorama();
  const hero = hub.getObjectByName('hub_player') as THREE.Group;
  const field = registry.createPlayerMesh();
  registry.syncPlayerWeaponVisual(field, 'peachwood_sword');
  vi.stubGlobal('window', {});
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true, json: async () => ({ models: { player: manifest.models.player } }),
  } as Response);
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue(template as never);
  await registry.preloadManifest();
  expect(registry.errors).toEqual([]);
  const world = new GameWorld({ storage: null, seed: 42 });
  world.startDungeon('abyss_hive');
  const p = world.player!;
  p.shield = 10;
  p.geneActiveTimer = 1;
  registry.animateGodSpace(hub, 1, .016);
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
