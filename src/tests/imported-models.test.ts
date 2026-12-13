import { startFixture } from '@/tests/startFixture';
import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ImportedActor, type ActorTemplate } from '@/render/models/ImportedActor';
import { MeshRegistry } from '@/render/MeshRegistry';
import { disposeModel } from '@/render/models/materials';
import { GameWorld } from '@/core/GameWorld';

// Real shipped geometry, skinning and clips. Texture decoding is a browser visual QA gate.
async function readActor(file: string): Promise<ActorTemplate> {
  const base = ['survivor.glb','infected.glb','brute.glb'].includes(file) ? 'art/legacy' : 'public/assets/models';
  const bytes = readFileSync(new URL(`../../${base}/${file}`, import.meta.url));
  expect(bytes.readUInt32LE(0)).toBe(0x46546c67);
  const jsonLength = bytes.readUInt32LE(12);
  const data = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
  const binaryStart = 20 + jsonLength + 8;
  data.buffers[0].uri = `data:application/octet-stream;base64,${bytes.subarray(binaryStart).toString('base64')}`;
  data.images = []; data.textures = [];
  for (const mat of data.materials) delete mat.pbrMetallicRoughness.baseColorTexture;
  const gltf = await new GLTFLoader().parseAsync(JSON.stringify(data), '');
  return { scene: gltf.scene, animations: gltf.animations, height: 1.78, rotationY: Math.PI / 2 };
}
vi.stubGlobal('ProgressEvent', class ProgressEvent { constructor(readonly type: string) {} });
afterEach(() => vi.restoreAllMocks());

it('ships licensed, complete local assets for every enabled manifest entry', async () => {
  const manifest = JSON.parse(readFileSync(new URL('../../public/assets/models/manifest.json', import.meta.url), 'utf8'));
  for (const entry of Object.values(manifest.models) as Array<{ enabled: boolean; url: string }>) {
    if (!entry.enabled) continue;
    const template = await readActor(entry.url.split('/').pop()!);
    expect(template.animations.map((clip) => clip.name)).toEqual(expect.arrayContaining(['Idle', 'Walk', 'Death', 'HitReact']));
    let skins = 0;
    template.scene.traverse((obj) => { if (obj instanceof THREE.SkinnedMesh) { skins++; expect(obj.skeleton.bones.length).toBeGreaterThan(20); } });
    expect(skins).toBeGreaterThan(0);
  }
});

it('uses independent skeletons and visibly changes joint transforms when walking', async () => {
  const template = await readActor('survivor.glb');
  const first = new ImportedActor(template, 'player'), second = new ImportedActor(template, 'player');
  const leg = first.model.getObjectByName('UpperLegL')!;
  expect(leg).toBeDefined();
  const original = leg.quaternion.clone();
  const other = second.model.getObjectByName('UpperLegL')!;
  first.play('Run_Gun', 0); first.updateDeath(0.24);
  expect(leg.quaternion.angleTo(original)).toBeGreaterThan(0.01);
  expect(other.quaternion.angleTo(original)).toBeLessThan(0.001);
  expect(leg).not.toBe(other);
  first.dispose(); second.dispose();
});

it('keeps all weapon identities on the animated hand', async () => {
  const actor = new ImportedActor(await readActor('survivor.glb'), 'player');
  const mount = actor.root.getObjectByName('player_weapon')!;
  expect(mount).toBeDefined();
  for (const child of mount.children) {
    actor.setWeapon(child.name.replace('weapon_model_', ''));
    expect(mount.children.filter((weapon) => weapon.visible)).toEqual([child]);
  }
  expect(actor.root.getObjectByName('Pistol')!.visible).toBe(false);
  actor.dispose();
});

it('gives the rival bone-bound identification and its own electromagnetic weapon', async () => {
  const actor=new ImportedActor(await readActor('survivor.glb'),'enemy_rival');
  expect(actor.root.getObjectByName('rival_mask')!.parent).toBeInstanceOf(THREE.Bone);
  expect(actor.root.getObjectByName('rival_scarf')!.parent).toBeInstanceOf(THREE.Bone);
  const weapon=actor.root.getObjectByName('weapon_model_railgun')!;
  expect(weapon.visible).toBe(true);
  expect(actor.root.getObjectByName('weapon_model_shotgun_pump')).toBeUndefined();
  actor.dispose();
});

it('adds reload and recoil to the weapon arm without accumulating offsets while paused', async () => {
  const actor=new ImportedActor(await readActor('survivor.glb'),'player');
  const world=new GameWorld({storage:null,seed:42});startFixture(world, 'abyss_hive');
  const p=world.player!;p.reloadTimer=1;p.reloadDuration=2;
  actor.updatePlayer(p,.3);
  const bone=actor.model.getObjectByName('UpperArmL')!;
  const pose=bone.quaternion.clone();actor.updatePlayer(p,0);
  expect(bone.quaternion.angleTo(pose)).toBeLessThan(.001);
  expect(actor.root.userData.animation).toBe('Idle_Gun');
  p.reloadTimer=0;actor.updatePlayer(p,.2);const rest=bone.quaternion.clone();
  p.fireCooldown=.3;actor.updatePlayer(p,.01);
  expect(bone.quaternion.angleTo(rest)).toBeGreaterThan(.02);
  actor.dispose();
});

it('freezes mixer time when paused, switches to movement and plays death once', async () => {
  const actor = new ImportedActor(await readActor('survivor.glb'), 'player');
  const world = new GameWorld({ storage: null, seed: 12 }); startFixture(world, 'abyss_hive');
  const player = world.player!; player.vx = 3;
  actor.updatePlayer(player, 0.1); expect(actor.root.userData.animation).toBe('Run_Gun');
  const time = actor.mixer.time; actor.updatePlayer(player, 0); expect(actor.mixer.time).toBe(time);
  actor.die(); actor.updateDeath(5);
  expect(actor.root.userData.animation).toBe('Death');
  expect(actor.actions.get('Death')!.loop).toBe(THREE.LoopOnce);
  expect(actor.actions.get('Death')!.paused).toBe(true);
  actor.dispose();
});

it('fits researcher clothing to animated torso and arm bones', async () => {
  const actor = new ImportedActor(await readActor('infected.glb'), 'enemy_zombie');
  const hood = actor.root.getObjectByName('isolation_hood')!;
  expect(hood.parent).toBeInstanceOf(THREE.Bone);
  expect(actor.root.getObjectByName('infected_lens')!.parent).toBe(hood.parent);
  const coat=actor.root.getObjectByName('research_coat')!;
  expect(coat.parent).toBeInstanceOf(THREE.Bone);
  for (const side of ['L','R']) expect(actor.root.getObjectByName(`coat_sleeve_${side}`)!.parent).toBeInstanceOf(THREE.Bone);
  actor.root.updateMatrixWorld(true);
  const before=coat.getWorldPosition(new THREE.Vector3());
  actor.play('Run_Arms',0);actor.updateDeath(.3);actor.root.updateMatrixWorld(true);
  expect(coat.getWorldPosition(new THREE.Vector3()).distanceTo(before)).toBeGreaterThan(.01);
  expect(new THREE.Box3().setFromObject(coat).getSize(new THREE.Vector3()).y).toBeLessThan(1.4);
  actor.dispose();
});

it('preserves the tyrant weakspot on an animated bone and removes the cartoon face', async () => {
  const actor = new ImportedActor({ ...await readActor('brute.glb'), height: 2.5 }, 'enemy_tyrant');
  const weakspot = actor.root.getObjectByName('weakspot')!;
  expect(weakspot.parent).toBeInstanceOf(THREE.Bone);
  expect(actor.root.getObjectByName('containment_mask')!.parent).toBeInstanceOf(THREE.Bone);
  expect(actor.root.getObjectByName('containment_breastplate')!.parent).toBe(weakspot.parent);
  expect(actor.root.getObjectsByProperty('name', 'lamellar_shoulder')).toHaveLength(2);
  expect(actor.root.getObjectByName('Tongue')!.visible).toBe(false);
  actor.root.updateMatrixWorld(true);
  const before = weakspot.getWorldPosition(new THREE.Vector3());
  actor.play('Punch', 0); actor.updateDeath(0.3); actor.root.updateMatrixWorld(true);
  expect(weakspot.getWorldPosition(new THREE.Vector3()).distanceTo(before)).toBeGreaterThan(0.01);
  actor.dispose();
});

describe('asynchronous visual replacement', () => {
  it('upgrades existing actors and does not resurrect disposed actors', async () => {
    const template = await readActor('survivor.glb');
    let finish!: (value: unknown) => void;
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(() => new Promise((resolve) => { finish = resolve; }) as never);
    vi.stubGlobal('window', {});
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ version: 1, models: { player: { url: '/survivor.glb', enabled: true } } }) } as Response);
    const registry = new MeshRegistry();
    const live = registry.createPlayerMesh(), removed = registry.createPlayerMesh();
    disposeModel(removed);
    const loading = registry.preloadManifest();
    await new Promise((resolve) => setTimeout(resolve, 0));
    finish({ scene: template.scene, animations: template.animations });
    await loading;
    expect(live.userData.importedActor).toBeInstanceOf(ImportedActor);
    expect(live.userData.playerRig).toBeUndefined();
    expect(removed.userData.importedActor).toBeUndefined();
    expect(live.getObjectByName('gene_aura')).toBeDefined();
    expect(live.getObjectByName('flashlight_beam')).toBeDefined();
    disposeModel(live); registry.dispose();
    vi.unstubAllGlobals();
  });
});
