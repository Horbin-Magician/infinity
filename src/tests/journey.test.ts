import { crossCity, openHive } from './cityPilot';
import { expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import type { Vec2 } from '@/core/math/vec2';
import { echoProgress, ECHO_REWARD } from '@/core/systems/EchoSystem';
import { findNearbyInteractable } from '@/core/systems/QuestSystem';
import { milestones, planRoute, type Route } from '@/ui/hud/navigation';

// A deterministic smoke run. Use the same navigation and controls as the HUD.
// Keep enemies, anomaly rolls, resource costs and all timers running.
function followMap(world: GameWorld, id: string) {
  expect(world.save.cycle.dungeonId).toBe(id);
  world.startDungeon();
  expect(world.dungeon?.id).toBe(id);
  const streetSeconds = crossCity(world);
  if (id === 'abyss_hive') {
    expect(streetSeconds).toBeGreaterThan(1200);
    expect(streetSeconds).toBeLessThan(1800);
    openHive(world);
    expect(world.quest!.cityRecord?.entrance).toBe('metro');
    expect(new Set(world.quest!.lockdown!.contacts).size).toBe(7);
    expect(world.quest!.discoveredNotes.filter(n => n.id.startsWith('res_') && n.body.includes('接通了'))).toHaveLength(2);
  }
  world.toggleWatch(true);
  expect(world.startEcho()).toBe(true);
  world.toggleWatch(false);
  const player = world.player!;
  const quest = world.quest!;
  const nav = world.nav!;
  const exit = world.interactables.find(item => item.kind === 'extraction')!;
  const distance = (p: Vec2) => Math.hypot(p.x - player.x, p.z - player.z);
  let route: Route | null = null;
  let previous = '';
  const dt = 0.05;
  for (let frame = 0; frame < 180 / dt && world.phase === 'dungeon'; frame++) {
    const input = createEmptyInput();
    if (world.activeNoteModal) world.closeNoteModal();
    if (world.rules!.redCandle.phase !== 'calm') {
      world.tick(dt, input);
      continue;
    }
    const echo = world.echo!;
    const progress = [quest.mainObjectiveProgress, echo.status, echo.progress].join('/');
    if (!route?.path.length || previous !== progress) {
      const targets = milestones(world.interactables, echo, quest);
      route = planRoute(nav, world.dungeon!, player, targets, quest.mainReadyToExtract, null);
      if (!route) throw new Error('Navigation lost in ' + world.getCurrentRoomName());
      previous = progress;
    }
    while (route.path[0] && distance(route.path[0]) < 0.16) route.path.shift();
    const step = route.path[0];
    if (quest.extractionActive && quest.extractionRemainingSec > 3) {
      // Keep moving near the extraction zone until the last seconds.
      const angle = frame * dt * 1.2;
      input.moveX = exit.x + Math.cos(angle) * 3 - player.x;
      input.moveZ = exit.z + Math.sin(angle) * 3 - player.z;
    } else if (step) {
      input.moveX = step.x - player.x;
      input.moveZ = step.z - player.z;
    }
    const near = findNearbyInteractable(player, world.interactables, quest, nav);
    input.interactPressed = near?.entity.id === route.target.id;
    if (player.hp < 50 && !player.useItemTimer && player.consumables[0]) input.consumableSlotPressed = 0;
    input.geneLockPressed = player.geneCharge >= 100;
    const closest = world.enemies
      .filter(e => nav.hasLineOfSight(player.x, player.z, e.x, e.z))
      .sort((a, b) => distance(a) - distance(b))[0];
    if (closest) {
      input.aimX = closest.x;
      input.aimZ = closest.z;
      input.fireDown = true;
    }
    const primary = player.weapons[0];
    if (primary.ammoInMag === 0) {
      if (primary.reserveAmmo > 0) input.reloadPressed = true;
      else input.switchWeaponPressed = player.activeWeaponSlot === 0;
    }
    world.tick(dt, input);
  }
  expect(world.lastRunResult, id).toMatchObject({ outcome: 'extracted', echoRewardPoints: ECHO_REWARD });
  expect(quest.mainObjectiveProgress).toBe(quest.mainObjectiveTarget);
  expect(quest.extractionRemainingSec).toBe(0);
  world.returnToHub();
}

it('can reach the epilogue across three consecutive live expeditions with earned upgrades', { timeout: 20000 }, () => {
  const world = new GameWorld({ storage: null, seed: 42 });
  world.enterHub();
  followMap(world, 'abyss_hive');
  expect(world.commandBuyWeapon('cinnabar_revolver')).toBe(true);
  expect(world.commandEquipWeapon('cinnabar_revolver', 0)).toBe(true);
  // Restock after the long street run, before the next anomaly is drawn.
  expect(world.commandBuyConsumable('med_spray')).toBe(true);
  expect(world.commandBuyConsumable('med_spray')).toBe(true);
  followMap(world, 'huaiyin_manor');
  if (world.save.activeTraumas.length) world.commandRepairAllTraumas();
  expect(world.commandBuyPassiveItem('armor_pierce_core')).toBe(true);
  expect(world.commandBuyBloodline('t_virus_basic')).toBe(true);
  world.commandBuyConsumable('med_spray');
  world.commandBuyConsumable('med_spray');
  followMap(world, 'zero_express');
  expect(world.save.expeditionRecord.extractions).toBe(3);
  expect(world.save.cycle).toEqual({ number: 2, difficulty: 1, dungeonId: 'abyss_hive' });
  expect(echoProgress(world.save).complete).toBe(true);
});
