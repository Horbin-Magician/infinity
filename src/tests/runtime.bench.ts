import { bench, describe } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import { startFixture } from './startFixture';

function city() {
  const world = new GameWorld({ storage: null, seed: 42 });
  startFixture(world, 'abyss_hive', true);
  return world;
}

describe('Linwan, seed 42', () => {
  const world = city();
  const nav = world.nav!;
  const player = world.player!;
  const phones = world.city!.points.filter(point => point.role === 'phone');
  const directions = Array.from({ length: 360 }, (_, i) => ({
    x: Math.cos(i * Math.PI / 180), z: Math.sin(i * Math.PI / 180),
  }));

  bench('routes from spawn to nine phones', () => {
    for (const phone of phones) {
      if (!nav.findPath(player.x, player.z, phone.x, phone.z).length) throw Error('Unreachable phone');
    }
  });

  bench('360 visibility rays, 15 m', () => {
    for (const dir of directions) nav.raycastWall(player.x, player.z, dir.x, dir.z, 15);
  });

  bench('start and simulate 240 frames with 20 Hz HUD', () => {
    const run = city();
    const input = createEmptyInput();
    for (let i = 0; i < 240; i++) {
      input.moveX = i < 120 ? 1 : -1;
      input.aimX = player.x + directions[i]!.x;
      input.aimZ = player.z + directions[i]!.z;
      run.tick(1 / 60, input);
      if (i % 3 === 0) run.getSnapshot();
    }
  });
});
