import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { EnemyMeters } from '@/render/EnemyMeters';
import { FieldCamera } from '@/render/FieldCamera';
import { MeshRegistry } from '@/render/MeshRegistry';
import { disposeModel } from '@/render/models/materials';
import { startFixture } from './startFixture';

function setup(capacity?: number) {
  const world = new GameWorld({ storage: null, seed: 51 });
  startFixture(world, 'abyss_hive');
  const player = world.player!;
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, .5, 140);
  new FieldCamera().reset(camera, player);
  const enemy = { ...world.enemies[0]!, defId: 'zombie_normal', hp: 100, maxHp: 100,
    x: player.x + 3, z: player.z, visibleToPlayer: true };
  const bars = new EnemyMeters(capacity);
  const { geometry } = bars.mesh;
  const update = (foes = [enemy], dt = 1 / 60, reduced = false) =>
    bars.update(camera, 1080, player, foes, dt, reduced);
  return { player, enemy, bars, geometry, rect: geometry.getAttribute('rect'), life: geometry.getAttribute('life'), update };
}

it('shows one amber damage trail per visible foe, holds on pause and forgets unseen losses', () => {
  const { enemy, update, bars, geometry, life } = setup();
  update();
  expect(bars.mesh.visible).toBe(false);
  enemy.hp = 30;
  update();
  expect(geometry.instanceCount).toBe(1);
  expect(life.getX(0)).toBeCloseTo(.3);
  const trail = life.getY(0);
  expect(trail).toBeGreaterThan(.8);
  update([enemy], 0);
  expect(life.getY(0)).toEqual(trail);
  update([enemy], .1);
  expect(life.getY(0)).toBeLessThan(trail);
  enemy.visibleToPlayer = false;
  update();
  expect(geometry.instanceCount).toBe(0);
  enemy.hp = 20;
  enemy.visibleToPlayer = true;
  update();
  expect(life.getY(0)).toBeCloseTo(.2);
  enemy.hp = 10;
  update([enemy], .01, true);
  expect(life.getY(0)).toBeCloseTo(.1);
  enemy.hp = 0;
  update();
  expect(bars.mesh.visible).toBe(false);
});

it('keeps bars off the traveller, separates nearby anchors and bounds the shared draw', () => {
  const { player, enemy, update, rect, geometry, bars } = setup(6);
  enemy.hp = 90;
  update([{ ...enemy, x: player.x, z: player.z + .65 }]);
  expect(geometry.instanceCount).toBe(0);
  const group = Array.from({ length: 18 }, (_, i) => ({
    ...enemy, id: String(i), x: player.x - 6 + Math.floor(i / 2) * 1.5,
  }));
  update(group);
  expect(geometry.instanceCount).toBe(6);
  for (let i = 0; i < geometry.instanceCount; i++) {
    for (let j = 0; j < i; j++) {
      expect(Math.abs(rect.getX(i) - rect.getX(j)) > rect.getW(i) + rect.getW(j) ||
        Math.abs(rect.getY(i) - rect.getY(j)) >= 8).toBe(true);
    }
  }
  const release = vi.spyOn(geometry, 'dispose');
  disposeModel(bars.mesh);
  expect(release).toHaveBeenCalledOnce();
});

it('keeps individual meshes out of the batched dungeon path', () => {
  const registry = new MeshRegistry();
  const group = registry.createEnemyMesh('enemy_zombie', 'batched');
  expect(group.getObjectByName('hp_bg')).toBeUndefined();
  disposeModel(group);
  registry.dispose();
});
