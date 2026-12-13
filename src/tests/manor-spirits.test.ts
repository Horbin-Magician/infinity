import { startFixture } from '@/tests/startFixture';
import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { animateEnemyMesh, buildProceduralEnemyMesh } from '@/render/models/enemies';
import { disposeModel } from '@/render/models/materials';

it.each(['enemy_bride', 'enemy_wraith'])('shares one embroidered fabric per %s and releases it once', key => {
  const model = new THREE.Group();
  buildProceduralEnemyMesh(model, key);
  const fabrics: THREE.DataTexture[] = [];
  model.traverse(part => {
    if (part instanceof THREE.Mesh && part.material.map instanceof THREE.DataTexture)
      fabrics.push(part.material.map);
  });
  expect(fabrics.length).toBeGreaterThanOrEqual(3);
  expect(new Set(fabrics).size).toBe(1);
  expect(fabrics[0]!.wrapS).toBe(THREE.RepeatWrapping);
  const release = vi.spyOn(fabrics[0]!, 'dispose');
  disposeModel(model);
  expect(release).toHaveBeenCalledOnce();
});

it('moves the two trailing ribbons with the bride and keeps pose fixed when paused', () => {
  const world = new GameWorld({ storage: null, seed: 42 });
  startFixture(world, 'huaiyin_manor');
  const actor = world.enemies[0]!;
  const model = new THREE.Group();
  buildProceduralEnemyMesh(model, 'enemy_bride');
  const { trains, orbiters } = model.userData.enemyAnim as {
    trains: THREE.Group[]; orbiters: THREE.Group;
  };
  expect(trains).toHaveLength(2);
  const pose = () => [...trains.map(t => t.rotation.z), orbiters.rotation.y];
  actor.vx = actor.vz = 0;
  animateEnemyMesh(model, actor, 2);
  const rest = pose();
  actor.vx = 2.5;
  animateEnemyMesh(model, actor, 2);
  const moving = pose();
  trains.forEach((_, i) => expect(moving[i]).toBeLessThan(rest[i]!));
  animateEnemyMesh(model, actor, 2);
  expect(pose()).toEqual(moving);
  animateEnemyMesh(model, actor, 2.1);
  expect(orbiters.rotation.y).toBeGreaterThan(moving[2]!);
  disposeModel(model);
});
