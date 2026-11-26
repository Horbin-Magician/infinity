import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';

describe('Headless GameWorld Simulation', () => {
  it('applies 70% physical resistance vs 150% occult weakness on paper_wraith', () => {
    const world = new GameWorld({ storage: null, seed: 42 });
    world.save.ownedWeaponIds.push('cinnabar_revolver');
    world.save.equippedWeaponIds = ['pistol_9mm', 'cinnabar_revolver'];
    world.startDungeon('huaiyin_manor');

    const player = world.player!;
    const wraith = world.enemies.find((e) => e.defId === 'paper_wraith')!;
    // Place wraith directly in front of player with clear LOS
    wraith.x = player.x + 2.0;
    wraith.z = player.z;
    const initialHp = wraith.hp;

    // 1. Fire physical 9mm pistol (base 22 * 0.3 = ~7 dmg)
    const input = createEmptyInput();
    input.aimX = wraith.x;
    input.aimZ = wraith.z;
    input.fireDown = true;
    input.firePressed = true;
    world.tick(0.016, input);
    const dmgPhysical = initialHp - wraith.hp;
    expect(dmgPhysical).toBeLessThanOrEqual(12); // heavily resisted (30%)

    // 2. Switch to Cinnabar Revolver (occult base 46 * 1.5 = ~69 dmg)
    const hpBeforeOccult = wraith.hp;
    const swapInput = createEmptyInput();
    swapInput.switchWeaponPressed = true;
    swapInput.aimX = wraith.x;
    swapInput.aimZ = wraith.z;
    world.tick(0.016, swapInput);

    // Wait out switch cooldown
    for (let i = 0; i < 12; i++) {
      const wait = createEmptyInput();
      wait.aimX = wraith.x;
      wait.aimZ = wraith.z;
      world.tick(0.02, wait);
    }

    const fireOccult = createEmptyInput();
    fireOccult.aimX = wraith.x;
    fireOccult.aimZ = wraith.z;
    fireOccult.fireDown = true;
    fireOccult.firePressed = true;
    world.tick(0.016, fireOccult);
    const dmgOccult = hpBeforeOccult - wraith.hp;
    expect(dmgOccult).toBeGreaterThanOrEqual(60); // 150% occult weakness!
  });

  it('splits timeScale during Gene Lock (0.5 world / 1.3 player) and Watch slow-mo (0.15)', () => {
    const world = new GameWorld({ storage: null, seed: 7 });
    world.startDungeon('abyss_hive');
    const player = world.player!;
    player.geneCharge = 100;

    const input = createEmptyInput();
    input.geneLockPressed = true;
    world.tick(0.02, input);

    expect(player.geneActiveTimer).toBeGreaterThan(5.9);
    expect(world.worldTimeScale).toBeCloseTo(0.5);
    expect(world.playerTimeScale).toBeCloseTo(1.3);

    // Opening Main God Watch slows both to 0.15
    world.toggleWatch(true);
    world.tick(0.02, createEmptyInput());
    expect(world.worldTimeScale).toBeCloseTo(0.15);
    expect(world.playerTimeScale).toBeCloseTo(0.15);
  });

  it('enforces Red Candle movement violation and lets Paper Substitute block lethal damage', () => {
    const world = new GameWorld({ storage: null, seed: 99 });
    world.save.equippedConsumables[3] = { id: 'paper_substitute', count: 1 };
    world.startDungeon('huaiyin_manor');

    const player = world.player!;
    player.hp = 40; // Less than 55 red candle strike -> would be lethal without paper_substitute!
    world.rules!.redCandle.phase = 'active';
    world.rules!.redCandle.timer = 3.5;

    let violationEmitted = false;
    let mitigated = false;
    world.events.on('rule_violation', (e) => {
      violationEmitted = true;
      mitigated = e.mitigatedBySubstitute;
    });

    // Move during Red Candle active phase -> violates rule!
    const moveInput = createEmptyInput();
    moveInput.moveX = 1;
    world.tick(0.05, moveInput);

    expect(violationEmitted).toBe(true);
    expect(mitigated).toBe(true);
    expect(player.hp).toBeGreaterThan(0);
    expect(player.consumables[3]).toBeNull(); // Paper substitute consumed
    expect(player.traumas).toContain('yin_curse');
  });

  it('respects T-virus immunity in Viral Air zone vs mortal toxin accumulation', () => {
    const worldMortal = new GameWorld({ storage: null, seed: 1 });
    worldMortal.startDungeon('abyss_hive');
    const viralPos = worldMortal.nav!.gridToWorldCenter(25, 10);
    worldMortal.player!.x = viralPos.x;
    worldMortal.player!.z = viralPos.z;
    for (let i = 0; i < 40; i++) {
      worldMortal.tick(0.05, createEmptyInput());
    }
    expect(worldMortal.player!.viralToxin).toBeGreaterThan(20);

    const worldTVirus = new GameWorld({ storage: null, seed: 1 });
    worldTVirus.save.unlockedBloodlineIds.push('t_virus_basic');
    worldTVirus.save.equippedBloodlineId = 't_virus_basic';
    worldTVirus.startDungeon('abyss_hive');
    worldTVirus.player!.x = viralPos.x;
    worldTVirus.player!.z = viralPos.z;
    for (let i = 0; i < 40; i++) {
      worldTVirus.tick(0.05, createEmptyInput());
    }
    expect(worldTVirus.player!.viralToxin).toBe(0);
  });

  it('completes a full Abyss Hive run with Side Quest A and settles rewards into SaveDataV1', () => {
    const world = new GameWorld({ storage: null, seed: 123 });
    const startPoints = world.save.points;
    world.startDungeon('abyss_hive');
    const player = world.player!;

    const interactAt = (id: string) => {
      const target = world.interactables.find((i) => i.id === id)!;
      player.x = target.x;
      player.z = target.z;
      const inp = createEmptyInput();
      inp.interactPressed = true;
      world.tick(0.02, inp);
      world.closeNoteModal();
    };

    // Complete Side Quest A: Security Terminal -> T-01 Sample
    interactAt('sec_terminal');
    expect(world.quest!.flags['hive_access_code']).toBe(true);
    interactAt('t01_sample_case');
    expect(world.quest!.completedSideQuestIds).toContain('hive_t01_sample');

    // Restart all 3 generators
    interactAt('gen_north');
    interactAt('gen_west');
    interactAt('gen_southeast');
    expect(world.quest!.mainReadyToExtract).toBe(true);

    // Start extraction -> Tyrant Zero spawns
    interactAt('hive_extraction');
    expect(world.quest!.extractionActive).toBe(true);
    expect(world.enemies.some((e) => e.defId === 'tyrant_zero')).toBe(true);

    // Simulate holdout completion while standing on extraction pad (grant invuln for clean timer test)
    world.quest!.extractionRemainingSec = 0.05;
    player.invulnTimer = 1.0;
    world.tick(0.05, createEmptyInput());
    world.tick(0.05, createEmptyInput());

    expect(world.phase).toBe('result');
    expect(world.lastRunResult?.outcome).toBe('extracted');
    // Main 1200 + Side Quest A 600 = 1800 points + 1xD side quest!
    expect(world.save.points).toBe(startPoints + 1800);
    expect(world.save.sideQuests.D).toBe(1);
    expect(world.save.safeBoxItemIds).toContain('T-01 原液样本');
  });
});
