import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import { createDefaultSave, SaveManager } from '@/core/save/SaveManager';
import { ANOMALIES, createExpedition } from '@/core/systems/ExpeditionSystem';
import { getDungeon, VALIDATED_DUNGEONS } from '@/data';
import { findNearbyInteractable } from '@/core/systems/QuestSystem';
import { GridNav } from '@/core/nav/GridNav';

function world(seed = 42) {
  const w = new GameWorld({ storage: null, seed });
  w.startDungeon('abyss_hive');
  return w;
}
function interact(w: GameWorld, id: string) {
  const item = w.interactables.find((i) => i.id === id)!;
  w.player!.x = item.x;
  w.player!.z = item.z;
  const input = createEmptyInput();
  input.interactPressed = true;
  w.tick(0.016, input);
}

describe('Expedition progression and settlement', () => {
  it('migrates old saves without losing currency, equipment or progress', () => {
    const old = {
      ...createDefaultSave(),
      points: 3210,
      expeditionRecord: undefined,
    };
    const result = new SaveManager(null).importJson(JSON.stringify(old));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.save.points).toBe(3210);
      expect(result.save.equippedWeaponIds).toEqual(old.equippedWeaponIds);
      expect(result.save.expeditionRecord.extractions).toBe(0);
    }
  });

  it('continues combat and timers immediately after completing an objective', () => {
    const w = world();
    w.player!.invulnTimer = 999;
    const target = w.interactables.find((i) => i.id === 'gen_north')!;
    w.player!.x = target.x;
    w.player!.z = target.z;
    const time = w.quest!.timeRemainingSec;
    const ammo = w.player!.weapons[0].ammoInMag;
    const input = createEmptyInput();
    input.interactPressed = true;
    input.fireDown = true;
    w.tick(0.016, input);
    expect(w.quest!.mainObjectiveProgress).toBe(1);
    expect(w.quest!.timeRemainingSec).toBeCloseTo(time - 0.016);
    expect(w.player!.weapons[0].ammoInMag).toBe(ammo - 1);
    w.tick(0.05, createEmptyInput());
    expect(w.quest!.timeRemainingSec).toBeCloseTo(time - 0.066);
    interact(w, 'gen_north');
    expect(w.quest!.mainObjectiveProgress).toBe(1);
  });

  it('imports retired threat and relic fields without resetting existing progress', () => {
    const old = {
      ...createDefaultSave(),
      points: 3210,
      runCount: 12,
      expeditionRecord: {
        extractions: 8,
        bestTier: 5,
        relicPoints: 5000,
        discoveredRelicIds: ['heart'],
      },
    };
    const result = new SaveManager(null).importJson(JSON.stringify(old));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.save.points).toBe(3210);
    expect(result.save.runCount).toBe(12);
    expect(result.save.expeditionRecord).toEqual({ extractions: 8 });
    expect(result.save.equippedWeaponIds).toEqual(old.equippedWeaponIds);
    const w = new GameWorld({ storage: null, seed: 42 });
    w.save = result.save;
    w.startDungeon('abyss_hive');
    expect(w.dungeon!.mainQuest.rewardPoints).toBe(getDungeon('abyss_hive').mainQuest.rewardPoints);
    expect(w.dungeon!.extractionHoldSec).toBe(getDungeon('abyss_hive').extractionHoldSec);
  });

  it('opens ordinary supply crates once, grants points and ammo without a loot decision', () => {
    const w = world();
    const crate = w.interactables.find((i) => i.kind === 'supply_crate')!;
    const beforeAmmo = w.player!.weapons[0].reserveAmmo;
    interact(w, crate.id);
    expect(crate.completed).toBe(true);
    expect(w.quest!.pointsEarnedInRun).toBe(crate.lootPoints);
    expect(w.player!.weapons[0].reserveAmmo).toBe(beforeAmmo + crate.lootAmmo!);
    interact(w, crate.id);
    expect(w.quest!.pointsEarnedInRun).toBe(crate.lootPoints);
    expect(w.player!.weapons[0].reserveAmmo).toBe(beforeAmmo + crate.lootAmmo!);
    w.finishRun('extracted');
    expect(w.save.points).toBe(500 + 1200 + crate.lootPoints!);
  });

  it.each(['died', 'timeout'] as const)(
    'loses unextracted quest items on %s and settles only ordinary rewards',
    (outcome) => {
      const w = world();
      w.quest!.pointsEarnedInRun = 200;
      w.quest!.pendingSafeBoxLoots.push('T-01 原液样本');
      w.finishRun(outcome);
      expect(w.save.points).toBe(70);
      expect(w.save.safeBoxItemIds).not.toContain('T-01 原液样本');
      expect(w.save.expeditionRecord.extractions).toBe(0);
      w.finishRun(outcome);
      expect(w.save.points).toBe(70);
    }
  );

  it('keeps debt reset and repayment correct with ordinary rewards', () => {
    const w = world();
    w.save.points = -1000;
    w.save.debtStrikes = 1;
    w.finishRun('died');
    expect(w.lastRunResult!.reincarnationReset).toBe(true);
    expect(w.save.points).toBe(500);
    const repaid = world();
    repaid.save.points = -10;
    repaid.save.debtStrikes = 1;
    repaid.quest!.pointsEarnedInRun = 2000;
    repaid.finishRun('died');
    expect(repaid.lastRunResult!.reincarnationReset).toBe(false);
    expect(repaid.save.points).toBe(190);
    expect(repaid.save.debtStrikes).toBe(0);
  });

  it('pauses completely and blocks held combat input through the slow-motion watch', () => {
    const w = world();
    w.togglePause(true);
    const before = JSON.stringify({
      player: w.player,
      enemies: w.enemies,
      quest: w.quest,
    });
    const input = createEmptyInput();
    input.fireDown = true;
    input.moveX = 1;
    input.geneLockPressed = true;
    w.tick(0.05, input);
    expect(JSON.stringify({ player: w.player, enemies: w.enemies, quest: w.quest })).toBe(before);
    w.togglePause(false);
    w.toggleWatch(true);
    const x = w.player!.x,
      ammo = w.player!.weapons[0].ammoInMag;
    w.tick(0.05, input);
    expect(w.player!.x).toBe(x);
    expect(w.player!.weapons[0].ammoInMag).toBe(ammo);
    expect(w.quest!.timeRemainingSec).toBeLessThan(600);
  });

  it('does not allow interacting through a solid wall', () => {
    const w = world();
    const nav = new GridNav(['#####', '#.#.#', '#####'], 1);
    w.player!.x = 1.5;
    w.player!.z = 1.5;
    const item = {
      ...w.interactables[0]!,
      x: 3.5,
      z: 1.5,
      kind: 'supply_crate' as const,
    };
    expect(findNearbyInteractable(w.player!, [item], w.quest!, nav)).toBeNull();
  });
});

describe('Replay generation and content integrity', () => {
  it.each(VALIDATED_DUNGEONS.map((d) => d.id))(
    'completes consecutive objectives and extraction without interruptions in %s',
    (dungeonId) => {
      const w = new GameWorld({ storage: null, seed: 2026 });
      w.startDungeon(dungeonId);
      w.player!.invulnTimer = 999;
      const initialMaxHp = w.player!.maxHp;
      const initialMaxStamina = w.player!.maxStamina;
      const initialReserveAmmo = w.player!.weapons[0].reserveAmmo;
      let progress = 0;
      for (const item of w.interactables.filter((i) =>
        ['generator', 'copper_coin', 'brake_lock'].includes(i.kind)
      )) {
        const time = w.quest!.timeRemainingSec;
        interact(w, item.id);
        expect(w.quest!.mainObjectiveProgress).toBe(++progress);
        expect(w.quest!.timeRemainingSec).toBeLessThan(time);
        expect(w.paused).toBe(false);
        expect(w.activeNoteModal).toBeNull();
        expect(w.player!.maxHp).toBe(initialMaxHp);
        expect(w.player!.maxStamina).toBe(initialMaxStamina);
        expect(w.player!.weapons[0].reserveAmmo).toBe(initialReserveAmmo);
      }
      expect(w.quest!.mainReadyToExtract).toBe(true);
      const extraction = w.interactables.find((i) => i.kind === 'extraction')!;
      interact(w, extraction.id);
      expect(w.quest!.extractionActive).toBe(true);
      expect(
        w.enemies.some((e) => ['tyrant_zero', 'ghost_bride', 'rival_wolf_k'].includes(e.defId))
      ).toBe(true);
      w.quest!.extractionRemainingSec = 0.01;
      w.tick(0.05, createEmptyInput());
      if (w.phase === 'dungeon') interact(w, extraction.id);
      expect(w.lastRunResult!.outcome).toBe('extracted');
      expect(w.save.expeditionRecord.extractions).toBe(1);
      expect(w.lastRunResult!.mainRewardPoints).toBe(getDungeon(dungeonId).mainQuest.rewardPoints);
      const oldDef = w.dungeon;
      w.returnToHub();
      w.startDungeon(dungeonId);
      expect(w.dungeon).not.toBe(oldDef);
      expect(w.interactables.some((i) => i.completed)).toBe(false);
    }
  );

  it('reproduces the same anomaly for a given seed', () => {
    const a = createExpedition(9102, false),
      b = createExpedition(9102, false);
    expect(a.anomalyIndex).toBe(b.anomalyIndex);
    expect(
      new Set(Array.from({ length: 100 }, (_, i) => createExpedition(i, false).anomalyIndex)).size
    ).toBe(ANOMALIES.length);
  });

  it.each(VALIDATED_DUNGEONS.map((d) => d.id))(
    'retains original reachable supplies and fixed rewards in %s across replays',
    (dungeonId) => {
      const original = JSON.stringify(getDungeon(dungeonId));
      for (let seed = 1; seed <= 12; seed++) {
        const w = new GameWorld({ storage: null, seed });
        w.save.runCount = 1;
        w.startDungeon(dungeonId);
        const caches = w.interactables.filter((i) => i.kind === 'supply_crate');
        expect(caches.map((i) => i.id)).toEqual(
          getDungeon(dungeonId)
            .interactables.filter((i) => i.kind === 'supply_crate')
            .map((i) => i.id)
        );
        expect(w.dungeon!.mainQuest.rewardPoints).toBe(
          getDungeon(dungeonId).mainQuest.rewardPoints
        );
        expect(w.dungeon!.extractionHoldSec).toBe(getDungeon(dungeonId).extractionHoldSec);
        for (const cache of caches)
          expect(
            w.nav!.findPath(w.player!.x, w.player!.z, cache.x, cache.z).length
          ).toBeGreaterThan(0);
        for (const e of w.enemies) {
          const tile = w.nav!.worldToGrid(e.x, e.z);
          expect(w.nav!.isWalkable(tile.gx, tile.gz)).toBe(true);
        }
      }
      expect(JSON.stringify(getDungeon(dungeonId))).toBe(original);
    }
  );
});
