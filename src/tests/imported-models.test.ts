import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshRegistry } from '@/render/MeshRegistry';
import { disposeModel } from '@/render/models/materials';

const manifest = JSON.parse(readFileSync(new URL('../../public/assets/models/manifest.json', import.meta.url), 'utf8'));
async function readActor(key: string): Promise<GLTF> {
  const file = readFileSync(new URL('../../public' + manifest.models[key].url, import.meta.url));
  return new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
}

function mockCatalog() {
  vi.stubGlobal('window', {});
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => manifest } as Response);
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('ships complete local assets for every enabled manifest entry', async () => {
  for (const key of Object.keys(manifest.models)) {
    if (!manifest.models[key].enabled) continue;
    const template = await readActor(key);
    expect(template.animations.map(clip => clip.name)).toEqual(expect.arrayContaining(['Idle', 'Walk', 'Death', 'HitReact']));
    let skins = 0;
    template.scene.traverse(obj => {
      if (obj instanceof THREE.SkinnedMesh) {
        skins++;
        expect(obj.skeleton.bones.length).toBeGreaterThan(20);
      }
    });
    expect(skins).toBeGreaterThan(0);
  }
});

it('loads only requested models, sharing downloads across the hub and consecutive runs', async () => {
  const catalog = mockCatalog();
  const load = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(url =>
    readActor(url.endsWith('traveller.glb') ? 'player' : 'enemy_zombie'));
  const invalidate = vi.fn();
  const registry = new MeshRegistry(invalidate);
  const hub = registry.createPlayerMesh();
  const removed = registry.createPlayerMesh();
  disposeModel(removed);
  await Promise.all([registry.preload(['player']), registry.preload(['player'])]);
  expect(load.mock.calls.map(([url]) => url)).toEqual([manifest.models.player.url]);
  expect(invalidate).toHaveBeenCalledOnce();
  expect(hub.userData.importedActor.ink).toBeDefined();
  expect(removed.userData.importedActor).toBeUndefined();
  const field = registry.createPlayerMesh();
  expect(field.userData.importedActor).not.toBe(hub.userData.importedActor);
  expect(field.userData.playerRig).toBeUndefined();
  await registry.preload(['enemy_zombie', 'enemy_zombie', 'player']);
  expect(load).toHaveBeenCalledTimes(2);
  expect(load.mock.calls[1]![0]).toBe(manifest.models.enemy_zombie.url);
  expect(catalog).toHaveBeenCalledOnce();
  disposeModel(hub);
  disposeModel(field);
  registry.dispose();
});

it('retains the procedural actor if the downloaded rig belongs to another role', async () => {
  const gltf = await readActor('enemy_zombie');
  mockCatalog();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue(gltf);
  const release = vi.spyOn((gltf.scene.getObjectByName('InkCast') as THREE.Mesh).geometry, 'dispose');
  const registry = new MeshRegistry();
  const live = registry.createPlayerMesh();
  await registry.preload(['player']);
  expect(registry.errors).toHaveLength(1);
  expect(live.userData.playerRig).toBeDefined();
  expect(live.userData.importedActor).toBeUndefined();
  disposeModel(live);
  registry.dispose();
  expect(release).toHaveBeenCalledOnce();
});

it('releases a late download once without reviving disposed actors or invalidating the viewport', async () => {
  const gltf = await readActor('player');
  mockCatalog();
  const invalidate = vi.fn();
  const registry = new MeshRegistry(invalidate);
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () => {
    registry.dispose();
    return gltf;
  });
  const release = vi.spyOn((gltf.scene.getObjectByName('InkTraveller') as THREE.Mesh).geometry, 'dispose');
  const loading = registry.preload(['player']);
  const group = registry.createPlayerMesh();
  await loading;
  registry.dispose();
  expect(group.userData.importedActor).toBeUndefined();
  expect(invalidate).not.toHaveBeenCalled();
  expect(release).toHaveBeenCalledOnce();
  disposeModel(group);
});

it('releases shared template resources once after the last viewport closes', async () => {
  const gltf = await readActor('player');
  mockCatalog();
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue(gltf);
  const body = gltf.scene.getObjectByName('InkTraveller') as THREE.SkinnedMesh;
  const geometry = vi.spyOn(body.geometry, 'dispose');
  const skeleton = vi.spyOn(body.skeleton, 'dispose');
  const material = vi.spyOn(body.material as THREE.Material, 'dispose');
  const registry = new MeshRegistry();
  await registry.preload(['player']);
  const actors = [registry.createPlayerMesh(), registry.createPlayerMesh()];
  for (const group of actors) {
    const skin = group.getObjectByName('InkTraveller') as THREE.SkinnedMesh;
    const dispose = vi.spyOn(skin.skeleton, 'dispose');
    disposeModel(group);
    expect(dispose).toHaveBeenCalledOnce();
    expect(geometry).not.toHaveBeenCalled();
    expect(skeleton).not.toHaveBeenCalled();
    expect(material).not.toHaveBeenCalled();
  }
  registry.dispose();
  registry.dispose();
  expect(geometry).toHaveBeenCalledOnce();
  expect(skeleton).toHaveBeenCalledOnce();
  expect(material).toHaveBeenCalledOnce();
});

it('ignores late download failures once the viewport has been disposed', async () => {
  mockCatalog();
  const invalidate = vi.fn();
  const registry = new MeshRegistry(invalidate);
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () => {
    registry.dispose();
    throw new Error('cancelled');
  });
  await registry.preload(['player']);
  expect(registry.errors).toEqual([]);
  expect(invalidate).not.toHaveBeenCalled();
});

it('builds only the equipped slots through a late placeholder swap on custom loadouts', async () => {
  const gltf = await readActor('player');
  mockCatalog();
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue(gltf);
  const registry = new MeshRegistry();
  const group = registry.createPlayerMesh('field', 'peachwood_sword');
  registry.syncPlayerWeaponVisual(group, 'peachwood_sword', 'fan');
  const props = () => group.getObjectByName('player_weapon')!.children.map(prop => prop.name);
  const expected = ['weapon_model_peachwood_sword', 'weapon_model_fan'];
  expect(props()).toEqual(expected);
  await registry.preload(['player']);
  expect(group.userData.importedActor).toBeDefined();
  expect(props()).toEqual(expected);
  registry.syncPlayerWeaponVisual(group, 'fan', 'peachwood_sword');
  expect(props()).toEqual(expected);
  expect(group.getObjectByName('weapon_model_fan')?.visible).toBe(true);
  disposeModel(group);
  registry.dispose();
});
