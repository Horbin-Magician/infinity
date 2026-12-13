import type { GameWorld } from '@/core/GameWorld';
import { DUNGEON_MAP } from '@/data';

// Isolate the lab for model, encounter and unit tests. Exercise the real
// transfer and clear the street bonus for baseline rule measurements.
export function labFixture(world: GameWorld) {
  const city = world.city;
  if (!city) return;
  const gate = city.points.find(p => p.role === 'gate' && p.building.ward === 4)!;
  city.stats.signed = 7;
  Object.assign(world.player!, { x: gate.x, z: gate.z });
  city.interact();
  if (!world.descend()) throw new Error('Unable to set up underground fixture');
  delete world.quest!.flags.emergencyVent;
  delete world.quest!.cityRecord;
  delete world.quest!.lockdown;
  world.player!.invulnTimer = 0;
}

export function startFixture(world: GameWorld, dungeonId: string, surface = false) {
  const dungeon = DUNGEON_MAP.get(dungeonId);
  if (!dungeon) throw new Error(`Unknown fixture: ${dungeonId}`);
  world.save.cycle = { ...world.save.cycle, difficulty: dungeon.difficulty, dungeonId };
  world.returnToHub();
  world.startDungeon();
  if (!surface) labFixture(world);
}
