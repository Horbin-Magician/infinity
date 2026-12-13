import { startFixture } from '@/tests/startFixture';
import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import { createDefaultSave, SaveManager } from '@/core/save/SaveManager';
import { echoProgress, readEchoTape, ECHO_DURATION, ECHO_REWARD } from '@/core/systems/EchoSystem';
import type { Vec2 } from '@/core/math/vec2';
import { VALIDATED_DUNGEONS } from '@/data';

function start(dungeonId = 'abyss_hive', seed = 42) {
  const world = new GameWorld({ storage: null, seed });
  startFixture(world, dungeonId);
  return world;
}

function visit(world: GameWorld, point: Vec2) {
  world.player!.x = point.x;
  world.player!.z = point.z;
  world.tick(0.05, createEmptyInput());
}

function trace(world: GameWorld) {
  expect(world.startEcho()).toBe(true);
  for (const stage of world.echo!.stages) visit(world, stage);
  expect(world.echo!.status).toBe('complete');
}

function wait(world: GameWorld, seconds: number) {
  const idle = createEmptyInput();
  for (let frame = 0; frame < seconds * 20; frame++) world.tick(0.05, idle);
}

describe.each(VALIDATED_DUNGEONS.map(d => d.id))('Echo route · %s', (id) => {
  it('uses repeatable but varied routes between safe, distinct, reachable landmarks', () => {
    const routes = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) {
      const world = start(id, seed);
      const stages = world.echo!.stages;
      expect(stages).toEqual(start(id, seed).echo!.stages);
      expect(stages).toHaveLength(3);
      expect(new Set(stages.map(s => s.roomName)).size).toBe(3);
      let from: Vec2 = world.player!;
      for (const stage of stages) {
        expect(world.nav!.getTileAtWorld(stage.x, stage.z)).toBe('floor');
        expect(world.nav!.findPath(from.x, from.z, stage.x, stage.z).length).toBeGreaterThan(0);
        expect(stage.fragment.length).toBeGreaterThan(0);
        from = stage;
      }
      routes.add(stages.map(s => s.id).join('/'));
    }
    expect(routes.size).toBeGreaterThanOrEqual(4);
  });

  it('can walk the full route from spawn within the timer, obeying map rules and leaving objects alone', () => {
    const world = start(id);
    world.enemies = [];
    const echo = world.echo!;
    const player = world.player!;
    const pickups: number[] = [];
    world.events.on('echo', e => pickups.push(e.progress));
    world.toggleWatch(true);
    expect(world.startEcho()).toBe(true);
    world.toggleWatch(false);

    for (const stage of echo.stages) {
      const path = world.nav!.findPath(player.x, player.z, stage.x, stage.z);
      for (const node of path) {
        while (Math.hypot(node.x - player.x, node.z - player.z) > 0.16) {
          const input = createEmptyInput();
          const mustWait = world.rules!.redCandle.phase !== 'calm';
          if (!mustWait) {
            input.moveX = node.x - player.x;
            input.moveZ = node.z - player.z;
          }
          world.tick(0.05, input);
          if (world.quest!.timeRemainingSec <= world.dungeon!.timeLimitSec - ECHO_DURATION) {
            throw new Error('Route did not finish in time');
          }
        }
      }
    }
    expect(pickups).toEqual([0, 1, 2, 3]);
    expect(echo.status).toBe('complete');
    expect(echo.remainingSec).toBeGreaterThan(0);
    expect(player.traumas).toEqual([]);
    expect(world.interactables.some(i => i.completed)).toBe(false);
    expect(world.quest!.mainObjectiveProgress).toBe(0);
    expect(world.quest!.pointsEarnedInRun).toBe(0);
    expect(world.startEcho()).toBe(false);

    const before = world.save.points;
    world.finishRun('extracted');
    const result = world.lastRunResult!;
    expect(result.newBestTime).toBe(true);
    expect(result.echoRewardPoints).toBe(ECHO_REWARD);
    expect(world.save.sideQuests.D).toBe(1);
    expect(world.save.points).toBe(before + world.dungeon!.mainQuest.rewardPoints + ECHO_REWARD);
    expect(world.save.dungeonRecords[id]).toEqual({
      extractions: 1, echoClears: 1, bestTimeSec: result.durationSec,
      echoTape: echo.stages.map(s => s.id),
    });
    world.finishRun('extracted');
    expect(world.save.dungeonRecords[id]!.extractions).toBe(1);
    world.returnToHub();
    expect(world.getSnapshot().echo).toBeNull();
    startFixture(world, id);
    expect(world.echo!.status).toBe('available');
    expect(world.echo!.progress).toBe(0);
  });
});

describe('Optional echo state machine', () => {
  it('ignores inactive and out-of-order contacts, emits noise once and accepts consumed landmarks', () => {
    const world = start();
    const first = world.echo!.stages[0]!;
    const second = world.echo!.stages[1]!;
    const enemy = world.enemies.find(e => e.defId === 'zombie_normal')!;
    world.enemies = [];
    const noise: number[] = [];
    world.events.on('sound_ripple', e => {
      if (e.source === 'environment') noise.push(e.radius);
    });
    visit(world, first);
    expect(world.echo!.progress).toBe(0);
    expect(world.echo!.remainingSec).toBe(ECHO_DURATION);
    world.startEcho();
    visit(world, second);
    expect(world.echo!.progress).toBe(0);
    expect(noise).toEqual([]);
    const prior = world.getSnapshot().echo!;
    world.interactables.find(i => i.id === first.id)!.completed = true;
    enemy.x = first.x + 10;
    enemy.z = first.z;
    world.enemies.push(enemy);
    visit(world, first);
    expect(enemy.state).toBe('alert');
    expect(world.getSnapshot().toasts.at(-1)!.text).toContain(first.fragment);
    visit(world, first);
    expect(prior.progress).toBe(0);
    expect(world.echo!.progress).toBe(1);
    expect(noise.length).toBe(1);
    visit(world, second);
    expect(noise[1]).toBeGreaterThan(noise[0]!);
  });

  it('does not register a signal behind a wall or let the player restart after expiration', () => {
    const world = start();
    world.enemies = [];
    const marker = world.echo!.stages[0]!;
    const wall = world.nav!.gridToWorldCenter(9, 5);
    marker.x = wall.x - 1.15;
    marker.z = wall.z;
    world.startEcho();
    visit(world, { x: wall.x + 1.15, z: wall.z });
    expect(world.echo!.progress).toBe(0);
    wait(world, ECHO_DURATION);
    expect(world.echo!.status).toBe('expired');
    expect(world.echo!.remainingSec).toBe(0);
    expect(world.startEcho()).toBe(false);
    visit(world, marker);
    expect(world.echo!.progress).toBe(0);
    world.finishRun('extracted');
    expect(world.lastRunResult!.echoRewardPoints).toBe(0);
    expect(world.save.dungeonRecords.abyss_hive!.echoClears).toBe(0);
  });

  it('pauses with notes and pause, follows world time with watch, refuses late starts', () => {
    const world = start();
    world.quest!.extractionActive = true;
    expect(world.startEcho()).toBe(false);
    world.quest!.extractionActive = false;
    world.togglePause(true);
    expect(world.startEcho()).toBe(true);
    wait(world, 1);
    world.togglePause(false);
    world.activeNoteModal = { id: '1', title: 'note', body: '', roomName: '' };
    wait(world, 1);
    world.closeNoteModal();
    expect(world.echo!.remainingSec).toBe(ECHO_DURATION);
    world.toggleWatch(true);
    wait(world, 1);
    expect(world.echo!.remainingSec).toBeCloseTo(ECHO_DURATION - 0.15);
    world.toggleWatch(false);
    world.player!.geneCharge = 100;
    world.tick(0.05, { ...createEmptyInput(), geneLockPressed: true });
    expect(world.echo!.remainingSec).toBeCloseTo(ECHO_DURATION - 0.175);
    world.finishRun('extracted');
    expect(world.lastRunResult!.echoRewardPoints).toBe(0);
  });

  it.each(['died', 'timeout'] as const)('forfeits completed recordings on %s', outcome => {
    const world = start();
    trace(world);
    world.quest!.pointsEarnedInRun = 100;
    world.finishRun(outcome);
    const result = world.lastRunResult!;
    expect(result.echo!.status).toBe('complete');
    expect(result.echoRewardPoints).toBe(0);
    expect(result.zeroKillRewardPoints).toBe(0);
    expect(world.save.sideQuests.D).toBe(0);
    expect(result.newBestTime).toBe(false);
    expect(result.netPointsDelta).toBe(35 - 500);
    expect(world.save.dungeonRecords).toEqual({});
  });
});

describe('Settlement history', () => {
  it('preserves the first recovered version, unlocking the epilogue after three distinct maps', () => {
    const world = start();
    trace(world);
    world.finishRun('died');
    expect(readEchoTape(world.save, 'abyss_hive')).toEqual([]);
    expect(echoProgress(world.save).recovered).toBe(0);
    const tapes = new Map<string, string[]>();
    for (const id of ['abyss_hive', 'abyss_hive', 'zero_express', 'huaiyin_manor']) {
      expect(echoProgress(world.save).complete).toBe(false);
      startFixture(world, id);
      trace(world);
      if (!tapes.has(id)) tapes.set(id, world.echo!.stages.map(s => s.fragment));
      world.finishRun('extracted');
      expect(echoProgress(world.save).recovered).toBe(tapes.size);
    }
    const restored = new GameWorld({ storage: null });
    expect(restored.importSaveJson(world.exportSaveJson())).toBe(true);
    expect(echoProgress(restored.save).complete).toBe(true);
    for (const [id, tape] of tapes) expect(readEchoTape(restored.save, id)).toEqual(tape);
    restored.enterHub(true);
    expect(echoProgress(restored.save).recovered).toBe(0);
  });

  it('keeps the fastest extraction and all records across repeat runs, saves and failed revival', () => {
    const world = start();
    world.save.points = -100;
    trace(world);
    wait(world, 1);
    world.finishRun('extracted');
    expect(world.lastRunResult!.netPointsDelta).toBe(2 * (1200 + ECHO_REWARD));
    for (const seconds of [3, 1]) {
      startFixture(world, 'zero_express');
      world.enemies = [];
      wait(world, seconds);
      world.finishRun('extracted');
      expect(world.lastRunResult!.newBestTime).toBe(true);
    }
    startFixture(world, 'zero_express');
    wait(world, 2);
    world.finishRun('extracted');
    expect(world.lastRunResult!.newBestTime).toBe(false);
    const records = {
      abyss_hive: { extractions: 1, bestTimeSec: 1, echoClears: 1, echoTape: world.save.dungeonRecords.abyss_hive!.echoTape },
      zero_express: { extractions: 3, bestTimeSec: 1, echoClears: 0 },
    };
    expect(world.save.dungeonRecords).toEqual(records);
    startFixture(world, 'abyss_hive');
    world.save.points = 499;
    world.finishRun('died');
    expect(world.lastRunResult!.reincarnationReset).toBe(true);
    expect(world.save.dungeonRecords).toEqual(records);
    const manager = new SaveManager(null);
    const imported = manager.importJson(world.exportSaveJson());
    expect(imported.ok && imported.save.dungeonRecords).toEqual(records);
    const old = { ...createDefaultSave(), dungeonRecords: undefined, expeditionRecord: { extractions: 7 } };
    const legacy = manager.importJson(JSON.stringify(old));
    expect(legacy.ok && legacy.save.dungeonRecords).toEqual({});
    expect(legacy.ok && legacy.save.expeditionRecord.extractions).toBe(7);
  });

  it('preserves separately stored copies and reports overflow without touching existing slots', () => {
    const world = start();
    const items = ['item:med_spray', 'item:med_spray', 'item:flare_stick'];
    world.save.safeBoxItemIds = [...items];
    world.finishRun('died');
    expect(world.save.safeBoxItemIds).toEqual(items);
    startFixture(world, 'zero_express');
    world.quest!.pendingSafeBoxLoots.push('列车加密黑匣子', '孤狼战利品芯片');
    world.finishRun('extracted');
    expect(world.save.safeBoxItemIds).toEqual([...items, '列车加密黑匣子']);
    expect(world.lastRunResult!.safeBoxOverflow).toEqual(['孤狼战利品芯片']);
  });
});
