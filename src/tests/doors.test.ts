import { startFixture } from '@/tests/startFixture';
import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import { VALIDATED_DUNGEONS } from '@/data';

function interact(world: GameWorld, x: number, z: number) {
  world.player!.x = x;
  world.player!.z = z;
  world.tick(0.016, { ...createEmptyInput(), interactPressed: true });
}

describe('Door spans', () => {
  it.each(VALIDATED_DUNGEONS.map(d => d.id))('blocks the entire doorway and reopens from either side in %s', dungeon => {
    const world = new GameWorld({ storage: null, seed: 5 });
    startFixture(world, dungeon);
    world.enemies = [];
    const nav = world.nav!;
    const doors = world.interactables.filter(i => i.kind === 'door');
    expect(doors.flatMap(item => item.doorTiles!)).toHaveLength(nav.tiles.filter(t => t === 'door').length);

    for (const door of doors.filter(d => d.doorTiles!.length === 2)) {
      const tiles = door.doorTiles!;
      for (const tile of tiles) {
        const center = nav.gridToWorldCenter(tile.gx, tile.gz);
        interact(world, center.x, center.z);
        expect(door.doorOpen).toBe(true);
        expect(world.getSnapshot().nearbyInteractable!.locked).toBe(true);
      }

      interact(world, door.x - 1.2, door.z);
      expect(door.doorOpen).toBe(false);
      for (const tile of tiles) {
        const { x, z } = nav.gridToWorldCenter(tile.gx, tile.gz);
        expect(nav.isDoorClosed(tile.gx, tile.gz)).toBe(true);
        expect(nav.hasLineOfSight(x - 1.5, z, x + 1.5, z)).toBe(false);
      }

      interact(world, door.x + 1.2, door.z);
      expect(door.doorOpen).toBe(true);
      for (const tile of tiles) expect(nav.isDoorClosed(tile.gx, tile.gz)).toBe(false);
    }
  });

  it('stops an enemy strike when the player closes a door during the windup', () => {
    const world = new GameWorld({ storage: null, seed: 5 });
    startFixture(world, 'zero_express');
    const door = world.interactables.find(i => i.kind === 'door')!;
    const enemy = world.enemies[0]!;
    world.enemies = [enemy];
    enemy.state = 'windup';
    enemy.windupTimer = 0.01;
    enemy.x = door.x + 1.14;
    enemy.z = door.z;
    const hp = world.player!.hp;
    interact(world, door.x - 1.14, door.z);
    expect(door.doorOpen).toBe(false);
    expect(world.player!.hp).toBe(hp);
  });
});
