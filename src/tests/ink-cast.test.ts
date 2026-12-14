import { startFixture } from '@/tests/startFixture';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ImportedActor, type ActorTemplate } from '@/render/models/ImportedActor';
import { ActorDeath } from '@/render/models/ActorDeath';
import { disposeModel } from '@/render/models/materials';
import { GameWorld } from '@/core/GameWorld';
import { MeshRegistry } from '@/render/MeshRegistry';
import { VALIDATED_ENEMIES } from '@/data';

const targets: Record<string, { height: number }> = JSON.parse(
  readFileSync(new URL('../../art/cast/targets.json', import.meta.url), 'utf8')
);
const roles = Object.keys(targets);
const chosen = process.env.INFINITY_CAST_IDS?.split(',') ?? roles;
const base =
  process.env.INFINITY_CAST_DIRECTORY ?? fileURLToPath(new URL('../../public/assets/models/', import.meta.url));
const templates = new Map<string, ActorTemplate & GLTF>();
async function template(id: string) {
  if (!roles.includes(id)) throw Error('Unknown role');
  const existing = templates.get(id);
  if (existing) return existing;
  const bytes = readFileSync(join(base, `enemy_${id}.glb`));
  const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  const t = {
    ...gltf,
    height: targets[id]!.height,
    rotationY: Math.PI / 2,
  };
  templates.set(id, t);
  return t;
}
function body(actor: ImportedActor) {
  return actor.model.getObjectByName('InkCast') as THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
}

const world = new GameWorld({ storage: null, seed: 42 });
startFixture(world, 'abyss_hive');
const state = () => ({
  ...world.enemies[0]!,
  vx: 0,
  vz: 0,
  state: 'idle' as const,
  hp: 65,
  windupTimer: 0,
  dashCooldown: 0,
  rangedCooldown: 0,
  hitFlashTimer: 0,
  stunTimer: 0,
});

it('ships an enabled native mesh at the authored scale for every enemy definition', () => {
  const { models } = JSON.parse(
    readFileSync(new URL('../../public/assets/models/manifest.json', import.meta.url), 'utf8')
  );
  expect(roles.map((id) => 'enemy_' + id).sort()).toEqual(VALIDATED_ENEMIES.map((e) => e.visualKey).sort());
  for (const id of roles)
    expect(models['enemy_' + id]).toMatchObject({
      enabled: true,
      height: targets[id]!.height,
      rotationY: Math.PI / 2,
      url: `/assets/models/enemy_${id}.glb`,
    });
});

describe.each(chosen)('painted %s', (id) => {
  it('keeps luminous landmarks in the field and restores shared index ranges after each draw', async () => {
    const a = new ImportedActor(await template(id), 'enemy_' + id);
    const b = body(a),
      g = b.geometry,
      mat = b.material;
    const { shadowIndexCount: shadow, fieldIndexCount: field } = b.userData;
    const pigment = g.getAttribute('_ink');
    expect(field % 3).toBe(0);
    expect(field).toBeGreaterThan(shadow);
    expect(field).toBeLessThan(g.index!.count);
    const indices = g.index!.array;
    const bright = (v: number) => pigment.getX(v) > 0;
    expect(indices.slice(0, field).some(bright)).toBe(true);
    expect(indices.slice(field).some(bright)).toBe(false);
    const renderer = { domElement: { height: 1080 } } as THREE.WebGLRenderer;
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(shader, renderer);
    expect(shader.vertexShader).toContain('vPigment = _ink.rg');
    expect(shader.vertexShader).toContain('#include <skinning_vertex>');
    expect(shader.fragmentShader).toContain('fwidth(light)');
    expect(shader.fragmentShader).toContain('#include <fog_fragment>');
    // A standalone model stays solid. The live cast follows a single view
    // point by reference, including when camera distance or DPR changes.
    expect(shader.uniforms.travellerFocus!.value.z).toBe(0);
    const point = new THREE.Vector3(1, 2, -15);
    a.cast!.followTraveller(point, true);
    expect(shader.uniforms.travellerFocus!.value).toBe(point);
    expect(mat.alphaToCoverage).toBe(true);
    const version = mat.version;
    a.cast!.followTraveller(point, true);
    expect(mat.version).toBe(version);
    a.cast!.dissolve(.4, false);
    expect(mat.alphaToCoverage).toBe(false);
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 60);
    a.root.updateMatrixWorld(true);
    const initial = { ...g.drawRange };
    function drawn(z: number, cam: THREE.Camera = camera) {
      cam.position.z = z;
      cam.updateMatrixWorld();
      const args = [renderer, scene, cam, g, mat, a.root] as const;
      b.onBeforeRender(...args);
      const count = g.drawRange.count;
      b.onAfterRender(...args);
      expect(g.drawRange).toEqual(initial);
      return count;
    }
    expect(drawn(3)).toBe(initial.count);
    expect(drawn(16)).toBe(field);
    expect(drawn(11)).toBe(field);
    expect(drawn(8)).toBe(initial.count);
    expect(drawn(11)).toBe(initial.count);
    expect(drawn(20, new THREE.OrthographicCamera())).toBe(initial.count);
    const shadowArgs = [renderer, scene, camera, new THREE.OrthographicCamera(), g, mat, a.root] as const;
    b.onBeforeShadow(...shadowArgs);
    expect(g.drawRange.count).toBe(shadow);
    b.onAfterShadow(...shadowArgs);
    expect(g.drawRange).toEqual(initial);
    a.dispose();
    disposeModel(a.root);
  });

  it('matches simulation timing, validates every clip and closes cyclic poses across the seam', async () => {
    const t = await template(id);
    const a = new ImportedActor(t, 'enemy_' + id);
    const b = body(a);
    const def = VALIDATED_ENEMIES.find((e) => e.visualKey === a.visualKey)!;
    expect(b.userData.windup).toBe(def.tier === 'boss' ? 0.42 : 0.28);
    expect(b.userData.gait[1]).toBe(def.moveSpeed);
    const names = ['Idle', 'Walk', 'Run', 'HitReact', 'Punch', 'Death'];
    if (id === 'rival') names.push('Idle_Gun', 'Walk_Gun', 'Run_Gun', 'Dash', 'Fire', 'Focus_Gun');
    if (id === 'tyrant') names.push('Charge');
    if (id === 'bride') names.push('Veil');
    expect([...a.actions.keys()].sort()).toEqual(names.sort());
    for (const clip of t.animations) {
      expect(clip.validate(), clip.name).toBe(true);
      expect(clip.duration).toBeGreaterThan(0.2);
      const cycle = /^(Idle|Run|Walk)/.test(clip.name);
      const poses = [0, 0.32, 1].map((t) => {
        a.play(clip.name, 0, true);
        a.actions.get(clip.name)!.time = t * clip.duration;
        a.updateDeath(0);
        a.root.updateMatrixWorld(true);
        return b.skeleton.bones.flatMap((bone) => bone.matrixWorld.toArray());
      });
      const distance = (i: number) => Math.max(...poses[0]!.map((x, k) => Math.abs(x - poses[i]![k]!)));
      expect(distance(1), clip.name).toBeGreaterThan(0.015);
      if (cycle) expect(distance(2), clip.name).toBeLessThan(0.0001);
    }
    a.dispose();
    disposeModel(a.root);
  });

  it('ships a shared single-draw skin with independent poses, pigment and flash', async () => {
    const t = await template(id),
      a = new ImportedActor(t, 'enemy_' + id),
      b = new ImportedActor(t, 'enemy_' + id);
    const mesh = body(a),
      other = body(b);
    expect(a.cast).toBeDefined();
    expect(mesh.skeleton.bones.length).toBeGreaterThan(20);
    expect(mesh.skeleton).not.toBe(other.skeleton);
    expect(mesh.geometry).toBe(other.geometry);
    expect(mesh.material).not.toBe(other.material);
    expect(mesh.geometry.groups).toHaveLength(0);
    expect(mesh.geometry.getAttribute('_ink').normalized).toBe(true);
    const w = mesh.geometry.getAttribute('skinWeight');
    expect(w.normalized).toBe(true);
    for (let i = 0; i < w.count; i++) {
      if (Math.abs(w.getX(i) + w.getY(i) - 1) > 1e-5 || w.getZ(i) || w.getW(i))
        throw Error('Invalid two-bone skin');
    }
    expect(mesh.userData.role).toBe(id);
    expect(mesh.userData.shadowIndexCount).toBeLessThan(mesh.geometry.index!.count);
    expect(mesh.userData.shadowIndexCount % 3).toBe(0);
    const dispose = vi.spyOn(mesh.geometry, 'dispose');
    const original = other.skeleton.getBoneByName('Torso')!.quaternion.clone();
    const enemy = state();
    a.updateEnemy({ ...enemy, vx: mesh.userData.gait[1], hitFlashTimer: 0.08 }, 0.17);
    expect(a.root.userData.animation).toBe(id === 'rival' ? 'Run_Gun' : 'Run');
    expect(mesh.skeleton.getBoneByName('Torso')!.quaternion.angleTo(original)).toBeGreaterThan(0.015);
    expect(other.skeleton.getBoneByName('Torso')!.quaternion.angleTo(original)).toBeLessThan(0.001);
    expect(body(a).material.emissive.r).toBeGreaterThan(0);
    expect(body(b).material.emissive.r).toBe(0);
    const time = a.mixer.time;
    a.updateEnemy(enemy, 0);
    expect(a.mixer.time).toBe(time);
    a.dispose();
    disposeModel(a.root);
    expect(dispose).not.toHaveBeenCalled();
    b.dispose();
    disposeModel(b.root);
  });

  it('uses the native windup, hit, stun and death clips and keeps the shade of spirits', async () => {
    const a = new ImportedActor(await template(id), 'enemy_' + id);
    const enemy = state(),
      span = body(a).userData.windup;
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    body(a).material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    const status = shader.uniforms.uStatus!.value as THREE.Vector3;
    a.updateEnemy({ ...enemy, slowTimer: 2 }, .016);
    expect(status.toArray()).toEqual([1, 0, 0]);
    a.updateEnemy(enemy, 0);
    expect(status.x).toBe(1);
    a.updateEnemy({ ...enemy, state: 'windup', windupTimer: span * 0.4 }, 0.016);
    expect(a.root.userData.animation).toBe('Punch');
    expect(a.actions.get('Punch')!.time).toBeCloseTo(span * 0.6, 4);
    a.updateEnemy({ ...enemy, state: 'windup', windupTimer: 0.01 }, 0.01);
    a.updateEnemy(enemy, 0.02);
    expect(a.root.userData.animation).toBe('Punch');
    a.updateEnemy({ ...enemy, stunTimer: 0.18 }, 0.016);
    expect(a.root.userData.animation).toBe('HitReact');
    expect(status.toArray()).toEqual([0, 1, 0]);
    const group = new THREE.Group();
    group.userData.importedActor = a;
    group.add(a.root);
    const death = new ActorDeath(group);
    death.update(0.8);
    expect(a.root.userData.animation).toBe('Death');
    const spectral = id === 'bride' || id === 'wraith';
    expect(body(a).material.transparent).toBe(spectral);
    expect(status.x + status.y).toBe(0);
    expect(status.z).toBeCloseTo(spectral ? -.32 : 0);
    death.update(0);
    expect(status.z).toBeCloseTo(spectral ? -.32 : 0);
    death.update(4);
    expect(body(a).material.opacity).toBe(0);
    expect(status.z).toBe(spectral ? -1 : 1);
    expect(body(a).castShadow).toBe(false);
    a.dispose();
    disposeModel(group);
  });

  it('keeps the posed soles and collapsing silhouette near the floor at sampled keys', async () => {
    const a = new ImportedActor(await template(id), 'enemy_' + id);
    const b = body(a);
    for (const clip of a.actions.keys()) {
      a.play(clip, 0, true);
      const action = a.actions.get(clip)!;
      for (const frac of [0.05, 0.177, 0.35, 0.5, 0.632, 0.85, 1]) {
        action.time = action.getClip().duration * frac;
        a.updateDeath(0);
        a.root.updateMatrixWorld(true);
        b.computeBoundingBox();
        const box = b.boundingBox!;
        const betweenKeys = frac === 0.177 || frac === 0.632;
        expect(box.min.y, clip).toBeGreaterThan(betweenKeys ? -0.008 : -0.003);
        expect(box.min.y, clip).toBeLessThan(
          id === 'bride' || id === 'wraith' ? 0.18 : betweenKeys ? 0.024 : 0.003
        );
        expect(box.max.y, clip).toBeLessThan(targets[id]!.height * 1.28);
        if (clip === 'Death' && frac === 1) expect(box.max.y).toBeLessThan(targets[id]!.height * 0.69);
      }
    }
    a.dispose();
    disposeModel(a.root);
  });
});

for (const [id, kind, clip, duration] of [
  ['bride', 'blink', 'Veil', .85],
  ['tyrant', 'rush', 'Charge', .7],
  ['rival', 'shot', 'Focus_Gun', .58],
  ['rival', 'shot', 'Focus_Gun', .38],
] as const) if (chosen.includes(id)) {
  it(`matches ${clip} to a ${duration}s warning through late loading, damage, pause and interruption`, async () => {
    const actor = new ImportedActor(await template(id), 'enemy_' + id);
    const tell = { kind, duration, x: 4, z: 5, remaining: duration * .47 };
    const e = { ...state(), tell };
    actor.updateEnemy(e, 0);
    const action = actor.actions.get(clip)!;
    expect(actor.root.userData.animation).toBe(clip);
    expect(action.time / action.getClip().duration).toBeCloseTo(.53);
    e.hp -= 1;
    tell.remaining *= .5;
    actor.updateEnemy(e, 1 / 30);
    expect(actor.root.userData.animation).toBe(clip);
    expect(action.time / action.getClip().duration).toBeCloseTo(.765);
    const pose = body(actor).skeleton.bones.map(b => b.quaternion.toArray());
    actor.updateEnemy(e, 0);
    expect(body(actor).skeleton.bones.map(b => b.quaternion.toArray())).toEqual(pose);
    actor.updateEnemy({ ...e, stunTimer: .3 }, .01);
    expect(actor.root.userData.animation).toBe('HitReact');
    actor.dispose();
    disposeModel(actor.root);
  });
}

if (chosen.includes('zombie'))
  it('staggers a crowd while keeping simultaneous melee warnings synchronized', async () => {
    const t = await template('zombie');
    const times = ['group-1', 'group-2', 'group-3'].map(id => {
      const actor = new ImportedActor(t, 'enemy_zombie');
      actor.updateEnemy({ ...state(), id }, .02);
      const idle = actor.actions.get('Idle')!.time;
      actor.updateEnemy({ ...state(), id, state: 'windup', windupTimer: .11 }, .02);
      expect(actor.actions.get('Punch')!.time).toBeCloseTo(.17, 4);
      actor.dispose();
      disposeModel(actor.root);
      return idle;
    });
    expect(new Set(times).size).toBe(3);
  });

if (chosen.includes('rival'))
  it('fits the K prop to the animated wrist and responds to his own cooldowns', async () => {
    const a = new ImportedActor(await template('rival'), 'enemy_rival');
    const mount = a.model.getObjectByName('player_weapon')!;
    expect(mount.parent!.name).toBe('HandR');
    expect(mount.getObjectByName('weapon_model_railgun')).toBeDefined();
    a.updateEnemy({ ...state(), dashCooldown: 2, rangedCooldown: 1.2 }, 0.01);
    expect(a.root.userData.animation).toBe('Idle_Gun');
    a.updateEnemy(state(), 0.01);
    a.updateEnemy({ ...state(), rangedCooldown: 1.35 }, 0.06);
    expect(a.root.userData.animation).toBe('Fire');
    a.updateEnemy({ ...state(), dashCooldown: 4.2 }, 0.02);
    expect(a.root.userData.animation).toBe('Dash');
    expect(mount.visible).toBe(true);
    a.die();
    a.updateDeath(0.5);
    expect(mount.visible).toBe(false);
    a.dispose();
    disposeModel(a.root);
  });

if (chosen.includes('zombie'))
  it('keeps an existing windup and HP bar, shares footprints, and retires the registry once', async () => {
    const registry = new MeshRegistry(),
      t = await template('zombie');
    vi.stubGlobal('window', {});
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        version: 2,
        models: {
          enemy_zombie: { url: '/enemy_zombie.glb', enabled: true, height: 1.76, rotationY: Math.PI / 2 },
        },
      }),
    } as Response);
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue(
      t as Awaited<ReturnType<GLTFLoader['loadAsync']>>
    );
    try {
      const one = registry.createEnemyMesh('enemy_zombie'),
        removed = registry.createEnemyMesh('enemy_zombie');
      const hp = one.getObjectByName('hp_bg')!;
      hp.visible = true;
      hp.getObjectByName('hp_fill')!.scale.x = 0.32;
      const ring = new THREE.Mesh(new THREE.RingGeometry(), new THREE.MeshBasicMaterial());
      ring.name = 'windup';
      one.add(ring);
      const ringRelease = vi.spyOn(ring.material, 'dispose');
      const loading = registry.preloadManifest();
      new ActorDeath(removed);
      await loading;
      expect(registry.errors).toHaveLength(0);
      expect(one.getObjectByName('hp_bg')).toBe(hp);
      expect(one.getObjectByName('hp_fill')!.scale.x).toBe(0.32);
      expect(one.getObjectByName('windup')).toBe(ring);
      expect(ringRelease).not.toHaveBeenCalled();
      expect(one.userData.importedActor.cast).toBeDefined();
      expect(removed.userData.importedActor).toBeUndefined();
      const two = registry.createEnemyMesh('enemy_zombie');
      const footprint = (m: THREE.Group) =>
        m.getObjectByName('contact_shadow') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
      const a = footprint(one),
        b = footprint(two);
      expect(a.geometry).toBe(b.geometry);
      expect(a.material.map).toBe(b.material.map);
      expect(a.material).not.toBe(b.material);
      const releaseMap = vi.spyOn(a.material.map!, 'dispose'),
        releaseGeo = vi.spyOn(b.geometry, 'dispose');
      const releaseRig = vi.spyOn(body(one.userData.importedActor).skeleton, 'dispose');
      new ActorDeath(one).update(3.5);
      expect(a.material.opacity).toBe(0.5);
      expect(b.material.opacity).toBe(1);
      disposeModel(one);
      disposeModel(removed);
      expect(ringRelease).toHaveBeenCalledOnce();
      expect(releaseRig).toHaveBeenCalledOnce();
      expect(releaseMap).not.toHaveBeenCalled();
      expect(releaseGeo).not.toHaveBeenCalled();
      disposeModel(two);
      registry.dispose();
      registry.dispose();
      expect(releaseMap).toHaveBeenCalledOnce();
      expect(releaseGeo).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });
