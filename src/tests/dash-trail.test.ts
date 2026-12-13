import { startFixture } from '@/tests/startFixture';
import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import { DashTrail } from '@/render/DashTrail';
import { disposeModel } from '@/render/models/materials';

function setup() {
  const world = new GameWorld({ storage: null, seed: 42 });
  startFixture(world, 'abyss_hive');
  world.enemies = [];
  const player = world.player!;
  const trail = new DashTrail();
  trail.update(player, 0, false);
  const mesh = trail.root.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  return { world, player, trail, mesh };
}

it('follows the traveled corner in a single depth-tested ribbon without projecting through a wall', () => {
  const { player, trail, mesh } = setup();
  const x = player.x, z = player.z;
  player.dashTimer = 0.18;
  player.dashDirX = 1;
  player.x += 1.1;
  trail.update(player, 0.05, false);
  player.z += 1.2;
  trail.update(player, 0.05, false);
  expect(trail.root.visible).toBe(true);
  expect(trail.root.children).toHaveLength(1);
  expect(mesh.material).toMatchObject({ depthTest: true, depthWrite: false, forceSinglePass: true });
  const positions = mesh.geometry.getAttribute('position');
  const colors = mesh.geometry.getAttribute('color');
  for (let i = 0; i < positions.count; i++) {
    const dx = positions.getX(i) - x, dz = positions.getZ(i) - z;
    expect(Math.min(Math.abs(dx - 1.1), Math.abs(dz))).toBeLessThan(0.3);
    expect(dx).toBeLessThanOrEqual(1.4);
    expect(dz).toBeLessThan(1);
    expect(positions.getY(i)).toBeGreaterThan(0.1);
  }
  expect(colors.getW(colors.count - 1)).toBe(0);
  expect(colors.getW(24)).toBeGreaterThan(0.7);
  const release = vi.spyOn(mesh.geometry, 'dispose');
  disposeModel(trail.root);
  expect(release).toHaveBeenCalledOnce();
});

it('stays still in pause, fades in place when blocked and clears on reduced motion', () => {
  const { player, trail, mesh } = setup();
  player.x += 0.3;
  trail.update(player, 0.05, false);
  player.dashTimer = 0.2;
  trail.update(player, 0.05, false);
  expect(trail.root.visible).toBe(false);
  player.x += 1;
  trail.update(player, 0.05, false);
  const positions = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const version = positions.version;
  const initial = mesh.material.opacity;
  trail.update(player, 0, false);
  expect(mesh.material.opacity).toBe(initial);
  trail.update(player, 0.05, false);
  expect(positions.version).toBe(version);
  expect(mesh.material.opacity).toBeLessThan(initial);
  trail.update(player, 0.11, false);
  expect(trail.root.visible).toBe(false);
  player.x += 1;
  trail.update(player, 0.05, false);
  expect(trail.root.visible).toBe(true);
  trail.update(player, 0, true);
  expect(trail.root.visible).toBe(false);
  player.x += 8;
  trail.update(player, 0.05, false);
  expect(trail.root.visible).toBe(false);
  disposeModel(trail.root);
});

it.each(['mortal', 'vampire_fledgling', 'maoshan_initiate'])('uses the %s hue and stops tracking on landing', bloodline => {
  const { world, player, trail, mesh } = setup();
  player.bloodlineId = bloodline;
  const input = { ...createEmptyInput(), dashPressed: true, moveX: 1 };
  for (let frame = 0; frame < 30; frame++) {
    world.tick(1 / 120, input);
    trail.update(player, 1 / 120, false);
  }
  expect(trail.root.visible).toBe(true);
  const colors = mesh.geometry.getAttribute('color');
  if (bloodline === 'maoshan_initiate') expect(colors.getY(0)).toBeGreaterThan(colors.getX(0));
  else {
    expect(colors.getX(0)).toBeGreaterThan(colors.getY(0));
    expect(colors.getZ(0) > colors.getY(0)).toBe(bloodline === 'vampire_fledgling');
  }
  for (let frame = 0; frame < 24; frame++) {
    world.tick(1 / 120, input);
    trail.update(player, 1 / 120, false);
  }
  expect(trail.root.visible).toBe(false);
  disposeModel(trail.root);
});
