import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { FieldEntities } from '@/render/FieldEntities';
import { MeshRegistry } from '@/render/MeshRegistry';
import * as materials from '@/render/models/materials';
import { startFixture } from './startFixture';

function field() {
  const world = new GameWorld({ storage: null, seed: 16 });
  startFixture(world, 'huaiyin_manor');
  const registry = new MeshRegistry();
  const root = new THREE.Group();
  const entities = new FieldEntities(root, registry, new THREE.Group(), new THREE.Vector3(), false);
  return {
    world, root, registry,
    update: (dt = 1 / 60) => entities.update(world, dt, 1, false),
  };
}

it('defers hidden actors, reuses the rig and its warning, then retires the last visible pose', () => {
  const { world, root, registry, update } = field();
  const create = vi.spyOn(registry, 'createEnemyMesh');
  const enemy = world.enemies[0]!;
  update();
  expect(create).not.toHaveBeenCalled();
  Object.assign(enemy, { visibleToPlayer: true, state: 'windup', windupTimer: .2 });
  update();
  const actor = root.children[0]!;
  const warning = actor.getObjectByName('windup') as THREE.Mesh;
  expect(warning.visible).toBe(true);
  const dispose = vi.spyOn(warning.geometry, 'dispose');
  enemy.visibleToPlayer = false;
  update();
  expect(actor.visible).toBe(false);
  enemy.visibleToPlayer = true;
  enemy.state = 'chase';
  update();
  expect(create).toHaveBeenCalledOnce();
  expect(actor.visible).toBe(true);
  expect(warning.visible).toBe(false);
  world.enemies.length = 0;
  update();
  expect(actor.parent).toBe(root);
  update(4);
  expect(root.children).toHaveLength(0);
  expect(dispose).toHaveBeenCalledOnce();
  registry.dispose();
});

it('drops a removed, hidden actor without animating it or reviving its pending download', () => {
  const { world, root, registry, update } = field();
  const enemy = world.enemies[0]!;
  enemy.visibleToPlayer = true;
  update();
  const actor = root.children[0]!;
  enemy.visibleToPlayer = false;
  update();
  world.enemies.shift();
  update();
  expect(root.children).toHaveLength(0);
  expect(actor.userData.releaseModel).toBeUndefined();
  registry.dispose();
});

it('keeps moving effect meshes stable and releases each one when its entity disappears', () => {
  const { world, root, registry, update } = field();
  const glow = vi.spyOn(materials, 'getSoftGlowTexture').mockReturnValue(new THREE.CanvasTexture());
  try {
    world.enemyProjectiles.push({
      id: 'shot', x: 1, z: 1, vx: 2, vz: 2, damage: 1, damageType: 'mental',
      lifeTimer: 1, reflected: false,
    });
    world.grenades.push({
      id: 'thrown', x: 2, z: 1, startX: 2, startZ: 1, targetX: 3, targetZ: 3,
      fuseTimer: 1, maxFuse: 2, damage: 1, radius: 2,
    });
    world.flares.push({ id: 'light', x: 3, z: 1, remainingSec: 2, radius: 3 });
    update();
    const jacket = root.getObjectByName('proj_jacket') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    expect(jacket.material.color.getHex()).toBe(0xf43f5e);
    const resources = root.children.map(group => vi.spyOn((group.children[0] as THREE.Mesh).geometry, 'dispose'));
    expect(resources).toHaveLength(3);
    world.enemyProjectiles[0]!.reflected = true;
    update();
    expect(jacket.material.color.getHex()).toBe(0x38bdf8);
    world.enemyProjectiles.length = world.flares.length = world.grenades.length = 0;
    update();
    update();
    expect(root.children).toHaveLength(0);
    for (const dispose of resources) expect(dispose).toHaveBeenCalledOnce();
  } finally {
    glow.mockRestore();
    registry.dispose();
  }
});
