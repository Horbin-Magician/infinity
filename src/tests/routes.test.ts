import { crossCity, openHive } from './cityPilot';
import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import type { Vec2 } from '@/core/math/vec2';
import { findNearbyInteractable } from '@/core/systems/InteractionSystem';
import { routeBriefing, trackedRoute } from '@/core/systems/RouteSystem';
import { getEnemy, VALIDATED_DUNGEONS, type RouteId } from '@/data';
import { ENTRANCES, type Entrance } from '@/data/dungeons/city';
import { milestones, planRoute, type Route } from '@/ui/hud/navigation';
import { startFixture } from './startFixture';

function isolated(id: string) {
  const w = new GameWorld({ storage: null, seed: 42 });
  startFixture(w, id);
  w.enemies = [];
  const q = w.quest!;
  const p = w.player!;
  const tick = (frames = 1) => {
    for (let i = 0; i < frames; i++) w.tick(0.05, createEmptyInput());
  };
  const visit = (id: string) => {
    const item = w.interactables.find(i => i.id === id)!;
    p.x = item.x;
    p.z = item.z;
    expect(w.getSnapshot().nearbyInteractable?.id).toBe(id);
    w.tick(0.05, { ...createEmptyInput(), interactPressed: true });
    w.closeNoteModal();
  };
  return { w, q, p, tick, visit };
}

describe('branch conditions', () => {
  it('retries at the paid difficulty once with the route unlocked and no refund or double charge', () => {
    const { w, p, q, visit } = isolated('abyss_hive');
    expect(w.retryDungeon()).toBe(false);
    p.consumables = [{ id: 'med_spray', count: 1 }, null, null, null];
    w.trackRoute('hunt');
    visit('hive_challenge');
    w.finishRun('died');
    const balance = w.save.points;
    expect(w.retryDungeon()).toBe(true);
    expect(w.phase).toBe('dungeon');
    expect(w.paused).toBe(true);
    expect(w.player!.consumables[0]!.count).toBe(1);
    expect(w.save.points).toBe(balance);
    expect(w.quest).not.toBe(q);
    expect(w.quest).toMatchObject({ trackedRoute: 'hunt', committedRoute: null, mainObjectiveProgress: 0 });
    expect(w.enemies.every(e => getEnemy(e.defId).tier !== 'boss')).toBe(true);
    expect(w.retryDungeon()).toBe(false);
    w.finishRun('timeout');
    expect(w.lastRunResult!.reincarnationReset).toBe(true);
    expect(w.retryDungeon()).toBe(false);
  });

  it('reduces exposure at each generator even when tracking the sample', () => {
    const { w, p, tick, visit } = isolated('abyss_hive');
    w.trackRoute('alternate');
    const sample = w.interactables.find(i => i.kind === 'sample_case')!;
    for (const [index, generator] of [null, 'gen_north', 'gen_west', 'gen_southeast'].entries()) {
      if (generator) visit(generator);
      Object.assign(p, { x: sample.x, z: sample.z, viralToxin: 0 });
      tick(20);
      expect(p.viralToxin).toBeCloseTo(18 - 6 * index);
    }
    expect(w.quest!.mainReadyToExtract).toBe(false);
    w.trackRoute('standard');
    expect(w.quest!.mainReadyToExtract).toBe(true);
  });

  it('lets a starter build use the incense once and reduce curse drain with coins', () => {
    const { w, p, q, tick, visit } = isolated('huaiyin_manor');
    p.sanity = 40;
    visit('manor_incense');
    expect(q.flags.cinnabar).toBe(true);
    expect(p.sanity).toBe(65);
    expect(w.getSnapshot().nearbyInteractable?.id).not.toBe('manor_incense');
    visit('coin_east');
    visit('coin_west');
    const curse = w.interactables.find(i => i.id === 'letter_1')!;
    Object.assign(p, { x: curse.x, z: curse.z, sanity: 65 });
    tick(20);
    expect(p.sanity).toBeCloseTo(62);
  });

  it('slows guards with each lock, including on the way back to the caboose', () => {
    const w = new GameWorld({ storage: null });
    startFixture(w, 'zero_express');
    const p = w.player!, e = w.enemies[0]!;
    w.enemies = [e];
    const base = getEnemy(e.defId).moveSpeed;
    for (let i = 0; i <= 3; i++) {
      w.quest!.mainObjectiveProgress = i;
      Object.assign(e, { x: p.x + 4, z: p.z, repathTimer: 0 });
      w.tick(0.05, createEmptyInput());
      expect(e.vx).toBeCloseTo(-base * (1 - i * 0.08));
    }
  });

  it('loses sight through a door and finishes searching the last known position', () => {
    const w = new GameWorld({ storage: null });
    startFixture(w, 'zero_express');
    const p = w.player!, e = w.enemies[0]!, nav = w.nav!;
    w.enemies = [e];
    Object.assign(e, nav.gridToWorldCenter(12, 9));
    Object.assign(p, nav.gridToWorldCenter(7, 9));
    const input = { ...createEmptyInput(), sneak: true };
    w.tick(0.05, input);
    expect(w.getSnapshot().player!.nearbyThreat).toBe('quiet');
    w.tick(0.05, createEmptyInput());
    expect(w.getSnapshot().player!.nearbyThreat).toBe('chase');
    const lastSeen = p.x;
    nav.setDoorClosed(9, 9, true);
    nav.setDoorClosed(9, 8, true);
    p.x -= 1;
    w.tick(0.05, input);
    expect(e.alertTargetX).toBe(lastSeen);
    expect(w.getSnapshot().player!.nearbyThreat).toBe('search');
    for (let i = 0; i < 102; i++) w.tick(0.05, input);
    expect(e.state).toBe('idle');
  });

  it('requires the key and sample, pauses scans outside the circle and preserves progress during a pause', () => {
    const { w, p, q, tick, visit } = isolated('abyss_hive');
    w.trackRoute('alternate');
    const targets = () => milestones(w.interactables, w.echo, q).map(t => t.id);
    visit('hive_escape');
    visit('hive_scan');
    visit('t01_sample_case');
    expect(targets()).toEqual(['sec_terminal']);
    visit('sec_terminal');
    expect(targets()).toEqual(['t01_sample_case']);
    visit('t01_sample_case');
    expect(targets()).toEqual(['hive_scan']);
    visit('hive_scan');
    expect(w.enemies.length).toBe(2);
    expect(w.startEcho()).toBe(false);
    expect(w.trackRoute('hunt')).toBe(false);
    w.enemies = [];
    tick(19);
    expect(q.branchRemainingSec).toBeCloseTo(5);
    const before = p.x;
    p.x += 4.5;
    tick(40);
    expect(q.branchRemainingSec).toBeCloseTo(5);
    p.x = before;
    w.togglePause(true);
    tick(40);
    w.togglePause(false);
    w.toggleWatch(true);
    tick(20);
    expect(q.branchRemainingSec).toBeCloseTo(4.85);
    w.toggleWatch(false);
    tick(98);
    expect(targets()).toEqual(['hive_escape']);
    visit('hive_escape');
    expect(w.lastRunResult).toMatchObject({ route: 'alternate', newEnding: true, mainRewardPoints: 1200 });
    expect(w.save.safeBoxItemIds).toEqual(['T-01 原液样本']);
    expect(w.lastRunResult!.zeroKillRewardPoints).toBe(400);
  });

  it('reopens the train signal after expiry without farming reinforcements or losing locks', () => {
    const { w, q, tick, visit } = isolated('zero_express');
    visit('express_signal');
    expect(q.committedRoute).toBeNull();
    visit('brake_1');
    visit('brake_2');
    visit('brake_3');
    visit('express_black_box_item');
    visit('express_signal');
    expect(q.mainReadyToExtract).toBe(false);
    expect(w.enemies).toHaveLength(2);
    w.enemies = [];
    tick(640);
    expect(q.committedRoute).toBeNull();
    expect(trackedRoute(q)).toBe('alternate');
    expect(q.mainReadyToExtract).toBe(false);
    w.trackRoute('standard');
    expect(q.mainReadyToExtract).toBe(true);
    visit('express_escape');
    expect(w.phase).toBe('dungeon');
    visit('express_signal');
    expect(w.enemies).toHaveLength(0);
    visit('express_escape');
    expect(w.lastRunResult?.route).toBe('alternate');
    expect(w.save.sideQuests.D).toBe(1);
    expect(w.save.safeBoxItemIds).toEqual(['列车加密黑匣子']);
  });

  it('keeps an explicitly selected rite locked until its own conditions are met', () => {
    const { w, q, visit } = isolated('huaiyin_manor');
    w.trackRoute('standard');
    for (const id of ['letter_1', 'letter_2', 'letter_3']) visit(id);
    visit('manor_altar');
    expect(q.committedRoute).toBeNull();
    expect(w.getSnapshot().nearbyInteractable?.hint).toContain('焚信还名');
    w.trackRoute('alternate');
    expect(q.mainReadyToExtract).toBe(true);
    w.trackRoute('hunt');
    expect(q.mainReadyToExtract).toBe(false);
    w.trackRoute('alternate');
    visit('manor_altar');
    expect(q.committedRoute).toBe('alternate');
  });

  it('makes both rites selectable at the same altar without accidentally summoning the bride', () => {
    for (const id of ['standard', 'alternate'] as const) {
      const { w, q, visit } = isolated('huaiyin_manor');
      for (const item of ['letter_1', 'letter_2', 'letter_3', 'coin_shrine', 'coin_east', 'coin_west']) visit(item);
      w.trackRoute(id);
      visit('manor_altar');
      expect(q.committedRoute).toBe(id);
      expect(w.enemies.length).toBe(id === 'standard' ? 1 : 0);
      expect(q.completedSideQuestIds.includes('manor_red_letters')).toBe(id === 'alternate');
    }
  });

  it('protects a compliant player, cancels a pending strike and restores sanity on relighting', () => {
    const w = new GameWorld({ storage: null });
    startFixture(w, 'huaiyin_manor');
    const e = w.enemies[0]!;
    const p = w.player!;
    w.enemies = [e];
    Object.assign(e, { x: p.x + 1, z: p.z, state: 'windup', windupTimer: 0.01 });
    p.sanity = 45;
    Object.assign(w.rules!.redCandle, { phase: 'active', timer: 0.1 });
    for (let i = 0; i < 3; i++) w.tick(0.05, createEmptyInput());
    expect(p.sanity).toBeCloseTo(57, 0);
    expect(p.hp).toBe(100);
    expect(e.windupTimer).toBe(0);
    expect(e.attackCooldown).toBeGreaterThan(0);
  });

  it('reports the cause of a fatal violation, but never carries it into a new run or treats quitting as a kill', () => {
    const { w, p, q } = isolated('huaiyin_manor');
    p.hp = 10;
    Object.assign(w.rules!.redCandle, { phase: 'active', timer: 3 });
    w.tick(0.05, { ...createEmptyInput(), moveX: 1 });
    expect(w.lastRunResult!.outcome).toBe('died');
    expect(q.fatalHit).toMatchObject({ id: 'red_candle', damage: 45 });
    startFixture(w, 'huaiyin_manor');
    expect(w.quest!.fatalHit).toBeUndefined();
    w.finishRun('abandoned');
    expect(w.lastRunResult).toMatchObject({ outcome: 'abandoned', deathPenaltyPoints: 500, route: null });
  });

  it('remembers unique endings in order and uses the latest one for both versions of the next briefing', () => {
    const w = new GameWorld({ storage: null, seed: 555 });
    const manor = VALIDATED_DUNGEONS.find(d => d.id === 'huaiyin_manor')!;
    const original = manor.briefingTeaser;
    expect(routeBriefing(manor, w.save)).toBe(original);
    for (const [route, first] of [['alternate', true], ['hunt', true], ['alternate', false]] as const) {
      startFixture(w, 'abyss_hive');
      w.quest!.committedRoute = route;
      w.quest!.kills = 1;
      w.finishRun('extracted');
      expect(w.lastRunResult!.newEnding).toBe(first);
      expect(w.lastRunResult!.zeroKillRewardPoints).toBe(0);
      w.returnToHub();
      const briefing = routeBriefing(manor, w.save);
      expect(briefing).toBe(manor.continuation![route]);
      w.startDungeon();
      expect(w.dungeon!.briefingTeaser).toBe(briefing);
      expect(manor.briefingTeaser).toBe(original);
      w.finishRun('timeout');
    }
    expect(w.save.dungeonRecords.abyss_hive!.routes).toEqual(['hunt', 'alternate']);
    expect(w.save.dungeonRecords.huaiyin_manor).toBeUndefined();
  });

  it.each(VALIDATED_DUNGEONS)('never grants a hunt ending for starting or abandoning a challenge in $id', d => {
    const { w, q, visit } = isolated(d.id);
    const challenge = w.interactables.find(i => i.kind === 'challenge')!;
    visit(challenge.id);
    expect(q.committedRoute).toBeNull();
    expect(w.enemies).toHaveLength(0);
    visit(challenge.id);
    expect(q.committedRoute).toBe('hunt');
    expect(w.trackRoute('standard')).toBe(false);
    expect(w.enemies).toHaveLength(1);
    expect(getEnemy(w.enemies[0]!.defId).tier).toBe('boss');
    expect(q.extractionActive).toBe(false);
    w.finishRun('died');
    expect(w.save.dungeonRecords[d.id]).toBeUndefined();
    expect(w.lastRunResult?.route).toBeNull();
  });
});

// Run the campaigns on real controls. No warps, damage overrides,
// inventory edits or phase shortcuts. All upgrades come from the last stage.
function followBranch(w: GameWorld, id: RouteId, avoidCombat = false, entrance: Entrance['id'] = 'metro', allWards = false) {
  w.startDungeon();
  if (w.city) {
    crossCity(w, avoidCombat, entrance, allWards);
    expect(w.quest!.cityRecord?.entrance).toBe(entrance);
    if (allWards) {
      expect(w.quest!.completedSideQuestIds).toContain('city_all');
      expect(w.quest!.lockdown?.layers).toBe(2);
    }
  }
  openHive(w, avoidCombat);
  expect(w.trackRoute(id)).toBe(true);
  if (id === 'standard') expect(w.startEcho()).toBe(true);
  const p = w.player!, q = w.quest!, nav = w.nav!, d = w.dungeon!;
  const distance = (v: Vec2) => Math.hypot(v.x - p.x, v.z - p.z);
  let route: Route | null = null;
  let previous = '';
  for (let frame = 0; frame < 2400 && w.phase === 'dungeon'; frame++) {
    const input = createEmptyInput();
    if (w.activeNoteModal) w.closeNoteModal();
    if (w.rules!.redCandle.phase !== 'calm') {
      w.tick(0.05, input);
      continue;
    }
    const boss = w.enemies.find(e => getEnemy(e.defId).tier === 'boss');
    const targets = milestones(w.interactables, w.echo, q, boss);
    const key = targets.map(t => t.id).join();
    if (!route?.path.length || previous !== key || (boss && frame % 10 === 0) || (p.dashTimer && frame % 5 === 0)) {
      route = planRoute(nav, p, targets, q.mainReadyToExtract, null);
      if (!route) throw new Error('No route at ' + w.getCurrentRoomName());
      previous = key;
    }
    while (route.path[0] && distance(route.path[0]) < 0.16) route.path.shift();
    let step = route.path[0];
    if (id === 'standard' && q.extractionActive && q.extractionRemainingSec > 2) {
      step = { x: route.target.x + 3 * Math.cos(frame * .06), z: route.target.z + 3 * Math.sin(frame * .06) };
    }
    if (step) {
      input.moveX = step.x - p.x;
      input.moveZ = step.z - p.z;
    }
    const near = findNearbyInteractable(p, w.interactables, q, nav);
    input.interactPressed = near?.entity.id === route.target.id && !near.locked;
    if (p.hp < p.maxHp * 0.55 && !p.useItemTimer && p.consumables[0]) input.consumableSlotPressed = 0;
    input.geneLockPressed = p.geneCharge >= 100;
    if (avoidCombat) {
      const pursuit = w.enemies.filter(e => e.state === 'windup' || (e.state === 'chase' && distance(e) < 8));
      input.sneak = !pursuit.length && (!q.committedRoute || !!q.flags.scanned);
      input.dashPressed = pursuit.some(e => e.state === 'windup' && e.windupTimer <= 0.16 && distance(e) < 2.7);
      if (near?.entity.kind === 'door' && !near.locked) {
        const door = near.entity;
        const next = step ?? route.target;
        const behind = (p.x - door.x) * (next.x - p.x) + (p.z - door.z) * (next.z - p.z) > 0;
        input.interactPressed = door.doorOpen ? behind : route.viaClosedDoor;
      }
      w.tick(0.05, input);
      continue;
    }
    const enemy = w.enemies.filter(e => distance(e) < 12 && nav.hasLineOfSight(p.x, p.z, e.x, e.z))
      .sort((a, b) => distance(a) - distance(b))[0];
    const gun = p.weapons[0];
    if (enemy) {
      input.aimX = enemy.x;
      input.aimZ = enemy.z;
      input.fireDown = true;
      if (id === 'hunt' && boss && distance(boss) < 5 && distance(boss) > 2 && gun.reserveAmmo > 0)
        input.moveX = input.moveZ = 0;
      input.dashPressed = enemy.state === 'windup' && enemy.windupTimer < 0.17;
    }
    if (!gun.ammoInMag) {
      if (gun.reserveAmmo) input.reloadPressed = true;
      else input.switchWeaponPressed = p.activeWeaponSlot === 0;
    }
    w.tick(0.05, input);
  }
  expect(w.lastRunResult, d.id).toMatchObject({ route: id, outcome: 'extracted', newEnding: true });
  if (avoidCombat) expect(w.lastRunResult).toMatchObject({ kills: 0, zeroKillRewardPoints: 400 });
  expect(q.mainObjectiveProgress).toBe(id === 'standard' ? 3 : 0);
  if (id === 'standard') expect(w.echo?.status).toBe('complete');
  else expect(q.bossesKilled).toHaveLength(id === 'hunt' ? 1 : 0);
  expect(w.save.dungeonRecords[d.id]?.routes?.at(-1)).toBe(id);
  const duration = w.lastRunResult!.durationSec;
  w.returnToHub();
  return duration;
}

it('can finish every district and the hive during the same expedition', { timeout: 15000 }, () => {
  const w = new GameWorld({ storage: null, seed: 42 });
  w.enterHub();
  const duration = followBranch(w, 'standard', false, 'metro', true);
  expect(duration).toBeGreaterThan(25 * 60);
  expect(duration).toBeLessThan(35 * 60);
});

// Opt in to the longer balance test. Record in-game time, independent of
// the speed at which the machine can run the input simulation.
if (process.env.INFINITY_CITY_SWEEP === '1') {
  const seeds = [42, 12, 900, 75, 3917, 179];
  const routes: RouteId[] = ['standard', 'alternate', 'hunt'];
  const cases = ENTRANCES.flatMap(({ id }) => routes.map(route => ({ entrance: id, route, quiet: false, all: false })));
  cases.push({ entrance: 'metro', route: 'alternate', quiet: true, all: false },
    { entrance: 'metro', route: 'standard', quiet: false, all: true });
  it.each(cases)('city sweep $entrance $route quiet=$quiet all=$all', { timeout: 60000 }, ({ entrance, route, quiet, all }) => {
    const durations = seeds.map(seed => {
      const w = new GameWorld({ storage: null, seed });
      w.enterHub();
      return followBranch(w, route, quiet, entrance, all);
    });
    console.info('Duration (s)', durations.join(', '));
  });
}

it('lets the original loadout reach all three alternate endings without attacking', { timeout: 20000 }, () => {
  const w = new GameWorld({ storage: null, seed: 42 });
  w.enterHub();
  for (const d of VALIDATED_DUNGEONS) {
    expect(w.save.cycle.dungeonId).toBe(d.id);
    followBranch(w, 'alternate', true);
    w.commandRepairAllTraumas();
    w.commandBuyConsumable('med_spray');
    w.commandBuyConsumable('med_spray');
  }
  expect(w.save.cycle.number).toBe(2);
});

it('can collect the nine endings and the three echo tapes on the same save across three cycles', { timeout: 45000 }, () => {
  const w = new GameWorld({ storage: null, seed: 42 });
  w.enterHub();
  const order: RouteId[] = ['hunt', 'alternate', 'standard'];
  for (const route of order) {
    for (const dungeon of VALIDATED_DUNGEONS) {
      expect(w.save.cycle.dungeonId).toBe(dungeon.id);
      followBranch(w, route);
      if (w.save.activeTraumas.length) w.commandRepairAllTraumas();
      if (w.save.runCount === 1) {
        expect(w.commandBuyWeapon('cinnabar_revolver')).toBe(true);
        w.commandEquipWeapon('cinnabar_revolver', 0);
      }
      if (w.save.runCount === 2) {
        expect(w.commandBuyPassiveItem('armor_pierce_core')).toBe(true);
        expect(w.commandBuyBloodline('t_virus_basic')).toBe(true);
      }
      w.commandBuyConsumable('med_spray');
      w.commandBuyConsumable('med_spray');
    }
  }
  expect(w.save.cycle.number).toBe(4);
  const resumed = new GameWorld({ storage: null });
  expect(resumed.importSaveJson(w.exportSaveJson())).toBe(true);
  for (const dungeon of VALIDATED_DUNGEONS) {
    const record = resumed.save.dungeonRecords[dungeon.id]!;
    expect(record.routes).toEqual(order);
    expect(record.echoTape).toHaveLength(3);
  }
});

it.each(['hunt', 'alternate'] as const)('clears all three worlds on the %s route without standard objectives', { timeout: 20000 }, id => {
  const w = new GameWorld({ storage: null, seed: 42 });
  w.enterHub();
  followBranch(w, id, false, id === 'hunt' ? 'freight' : 'medical');
  expect(w.commandBuyWeapon('cinnabar_revolver')).toBe(true);
  w.commandEquipWeapon('cinnabar_revolver', 0);
  w.commandBuyConsumable('med_spray');
  followBranch(w, id);
  expect(w.commandBuyPassiveItem('armor_pierce_core')).toBe(true);
  expect(w.commandBuyBloodline('t_virus_basic')).toBe(true);
  w.commandBuyConsumable('med_spray');
  w.commandBuyConsumable('med_spray');
  followBranch(w, id);
  expect(w.save.cycle.number).toBe(2);
  const loaded = new GameWorld({ storage: null });
  expect(loaded.importSaveJson(w.exportSaveJson())).toBe(true);
  expect(loaded.save.dungeonRecords).toEqual(w.save.dungeonRecords);
});
