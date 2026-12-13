import { startFixture } from '@/tests/startFixture';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { ImportedActor, type ActorTemplate } from '@/render/models/ImportedActor';
import { disposeModel } from '@/render/models/materials';
import { animateScarf, createScarf } from '@/render/models/scarf';

let template: ActorTemplate;

beforeAll(async () => {
  vi.stubGlobal('ProgressEvent', class {});
  // Keep the previous armature as a regression fixture. Texture decoding is unnecessary for the joint and mesh checks.
  const bytes = readFileSync(new URL('../../art/legacy/survivor.glb', import.meta.url));
  const end = 20 + bytes.readUInt32LE(12);
  const data = JSON.parse(bytes.subarray(20, end).toString());
  data.buffers[0].uri = 'data:application/octet-stream;base64,' + bytes.subarray(end + 8).toString('base64');
  data.images = [];
  data.textures = [];
  for (const mat of data.materials) delete mat.pbrMetallicRoughness.baseColorTexture;
  const gltf = await new GLTFLoader().parseAsync(JSON.stringify(data), '');
  template = { scene: gltf.scene, animations: gltf.animations, height: 1.78, rotationY: Math.PI / 2 };
});
afterAll(() => vi.unstubAllGlobals());

it('keeps the template intact and fits the new clothes and watch to the traveller', () => {
  const source = template.animations.find((c) => c.name === 'Idle')!.tracks.find((t) => t.name === 'Body.position')!;
  const original = source.values.slice();
  const actor = new ImportedActor(template, 'player');
  actor.updatePlayer(null, 0.4);
  const part = (name: string) => actor.root.getObjectByName(name)!;
  expect(source.values).toEqual(original);
  expect(part('Matt').visible).toBe(false);
  expect(template.scene.getObjectByName('Matt')!.visible).toBe(true);
  expect(part('Head').getObjectByName('scarf_anchor')).toBeDefined();
  expect(part('Torso').getObjectByName('field_pack')).toBeDefined();
  expect(part('LowerArmL').getObjectByName('main_god_watch')).toBeDefined();
  const bounds = new THREE.Box3();
  let triangles = 0;
  actor.root.updateMatrixWorld(true);
  actor.root.traverseVisible((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    bounds.union(new THREE.Box3().setFromObject(obj, true));
    triangles += (obj.geometry.index?.count ?? obj.geometry.getAttribute('position').count) / 3;
    for (const attr of Object.values(obj.geometry.attributes) as THREE.BufferAttribute[])
      expect(Array.from(attr.array).every(Number.isFinite)).toBe(true);
  });
  expect(bounds.min.y).toBeCloseTo(0, 1);
  expect(bounds.max.y).toBeGreaterThan(1.7);
  expect(bounds.max.y).toBeLessThan(1.95);
  expect(triangles).toBeLessThan(24000);
  const holder = new THREE.Group();
  holder.userData.importedActor = actor;
  holder.userData.releaseModel = () => actor.dispose();
  holder.add(actor.root);
  const cloth = vi.spyOn((part('tailored_coat_shell') as THREE.Mesh).geometry, 'dispose');
  const templateMesh = vi.spyOn((part('Matt') as THREE.Mesh).geometry, 'dispose');
  disposeModel(holder);
  expect(cloth).toHaveBeenCalledOnce();
  expect(templateMesh).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

it('plants feet and freezes the pose and coat through a paused strafe and dodge', () => {
  const actor = new ImportedActor(template, 'player');
  const world = new GameWorld({ storage: null, seed: 42 });
  startFixture(world, 'abyss_hive');
  const player = world.player!;
  const body = actor.root.getObjectByName('Body')!;
  const rest = body.position.y;
  const cloth = (actor.root.getObjectByName('tailored_coat_shell') as THREE.Mesh).geometry.getAttribute('position');
  const initial = Array.from(cloth.array);
  player.vz = 4;
  player.facingAngle = 0;
  for (let i = 0; i < 15; i++) actor.updatePlayer(player, 1 / 60);
  expect(Array.from(cloth.array)).not.toEqual(initial);
  player.dashTimer = 0.21;
  actor.updatePlayer(player, 0.1);
  expect(body.position.y).toBeLessThan(rest - 0.04);
  const pose = () =>
    ['Head', 'Body', 'FootR', 'FootL', 'scarf_anchor', 'main_god_watch'].flatMap((name) =>
      actor.root.getObjectByName(name)!.getWorldPosition(new THREE.Vector3()).toArray()
    );
  const before = pose(),
    folds = Array.from(cloth.array);
  for (let i = 0; i < 8; i++) actor.updatePlayer(player, 0);
  expect(pose()).toEqual(before);
  expect(Array.from(cloth.array)).toEqual(folds);
  actor.dispose();
});

it('keeps the wind strips near the knot and takes the short turn across the yaw seam', () => {
  const scarf = createScarf();
  scarf.rotation.y = Math.PI - 0.01;
  animateScarf(scarf, 1);
  scarf.rotation.y = -Math.PI + 0.01;
  animateScarf(scarf, 1.016);
  const geometry = (scarf.getObjectByName('silk') as THREE.Mesh).geometry;
  const uv = geometry.getAttribute('uv');
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    if (uv.getX(i) === 0) expect(new THREE.Vector3().fromBufferAttribute(pos, i).length()).toBeLessThan(0.08);
    if (uv.getX(i) === 1) expect(pos.getX(i)).toBeGreaterThan(1);
  }
  disposeModel(scarf);
});

it('keeps the wolf mask and corselet distinct, with moving legs through pursuit and death', () => {
  const actor = new ImportedActor(template, 'enemy_rival');
  const world = new GameWorld({ storage: null, seed: 42 });
  startFixture(world, 'zero_express');
  const enemy = { ...world.enemies[0]!, vx: 3, vz: 0 };
  const part = (name: string) => actor.root.getObjectByName(name)!;
  expect(part('field_pack')).toBeUndefined();
  expect(part('windswept_head')).toBeUndefined();
  expect(part('wolf_corselet').parent?.name).toBe('Torso');
  expect(part('rival_mask').parent?.name).toBe('Head');
  expect(part('rival_scarf').parent?.name).toBe('Neck');
  const bounds = new THREE.Box3().setFromObject(part('rival_mask'), true);
  expect(bounds.max.y).toBeGreaterThan(1.8);
  expect(bounds.max.y).toBeLessThan(1.95);
  const knee = part('boot_wraps');
  const before = knee.position.clone();
  actor.updateEnemy(enemy, 0.25);
  expect(before.distanceTo(knee.position)).toBeGreaterThan(0.01);
  const running = knee.position.clone();
  actor.die();
  actor.updateDeath(2);
  expect(running.distanceTo(knee.position)).toBeGreaterThan(0.1);
  actor.root.updateMatrixWorld(true);
  actor.root.traverseVisible((obj) => {
    expect(obj.matrixWorld.elements.every(Number.isFinite)).toBe(true);
  });
  actor.dispose();
});
