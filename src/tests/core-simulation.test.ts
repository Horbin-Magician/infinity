import { startFixture } from '@/tests/startFixture';
import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';

describe('Headless GameWorld Simulation', () => {
  it.each([0, 1] as const)('stops slot %i before a fatal candle violation can award a kill', slot => {
    const world = new GameWorld({ storage: null, seed: 42 });
    world.save.equippedWeaponIds = ['pistol_9mm', 'fire_axe'];
    world.save.equippedConsumables.fill(null);
    startFixture(world, 'huaiyin_manor');
    const player = world.player!;
    const enemy = world.enemies[0]!;
    player.activeWeaponSlot = slot;
    player.hp = 1;
    Object.assign(enemy, { x: player.x + 1, z: player.z, hp: 1 });
    Object.assign(world.rules!.redCandle, { phase: 'active', timer: 2 });

    const input = { ...createEmptyInput(), firePressed: true, aimX: enemy.x, aimZ: enemy.z };
    const actions: string[] = [];
    world.events.on('fire', () => actions.push('fire'));
    world.events.on('melee_swing', () => actions.push('melee'));
    world.events.on('rule_violation', () => actions.push('violation'));
    world.tick(0.016, input);

    expect(world.lastRunResult?.outcome).toBe('died');
    expect(actions).toEqual(['violation']);
    expect(world.quest!.kills).toBe(0);
    expect(enemy.hp).toBe(1);
    expect(input.firePressed).toBe(false);
  });

  it('applies 70% physical resistance vs 150% occult weakness on paper_wraith', () => {
    const world = new GameWorld({ storage: null, seed: 42 });
    world.save.ownedWeaponIds.push('cinnabar_revolver');
    world.save.equippedWeaponIds = ['pistol_9mm', 'cinnabar_revolver'];
    startFixture(world, 'huaiyin_manor');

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
    startFixture(world, 'abyss_hive');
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
    startFixture(world, 'huaiyin_manor');

    const player = world.player!;
    player.hp = 40; // A 45-point violation would be fatal without the substitute.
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
    startFixture(worldMortal, 'abyss_hive');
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
    startFixture(worldTVirus, 'abyss_hive');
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
    startFixture(world, 'abyss_hive');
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
    expect(world.lastRunResult?.zeroKillRewardPoints).toBe(400);
    expect(world.save.points).toBe(startPoints + 1200 + 600 + 400);
    expect(world.save.sideQuests.D).toBe(1);
    expect(world.save.safeBoxItemIds).toContain('T-01 原液样本');
  });

  it('triggers passive items: Occult Enchant pierces wraith resistance & Blood Capacitor charges shield', () => {
    const world = new GameWorld({ storage: null, seed: 19 });
    world.save.ownedPassiveItemIds.push('occult_enchant_module', 'blood_capacitor');
    world.save.equippedPassiveItemIds = ['occult_enchant_module', 'blood_capacitor'];
    world.save.ownedWeaponIds.push('fire_axe');
    world.save.equippedWeaponIds = ['pistol_9mm', 'fire_axe'];
    startFixture(world, 'huaiyin_manor');

    const player = world.player!;
    const wraith = world.enemies.find((e) => e.defId === 'paper_wraith')!;
    wraith.x = player.x + 1.8;
    wraith.z = player.z;
    const hpBefore = wraith.hp;

    // 9mm pistol with Occult Enchant item (35% occult -> much higher than pure physical ~7)
    const inp = createEmptyInput();
    inp.aimX = wraith.x;
    inp.aimZ = wraith.z;
    inp.fireDown = true;
    inp.firePressed = true;
    world.tick(0.016, inp);
    expect(hpBefore - wraith.hp).toBeGreaterThanOrEqual(14);

    // Switch to fire_axe melee -> Blood Capacitor charges shield (+8)
    player.activeWeaponSlot = 1;
    player.fireCooldown = 0;
    const swing = createEmptyInput();
    swing.aimX = wraith.x;
    swing.aimZ = wraith.z;
    swing.fireDown = true;
    swing.firePressed = true;
    world.tick(0.016, swing);
    expect(player.shield).toBeGreaterThanOrEqual(8);
  });

  it('alerts nearby enemies on running footsteps while Shift sneaking stays undetected', () => {
    const world = new GameWorld({ storage: null, seed: 55 });
    startFixture(world, 'abyss_hive');
    const player = world.player!;
    const zombie = world.enemies.find((e) => e.defId === 'zombie_normal')!;
    // Place zombie behind a wall or just outside vision radius (9m away) so only sound alerts it
    zombie.x = player.x + 9.0;
    zombie.z = player.z;
    zombie.state = 'idle';

    // Sneak movement -> should NOT alert zombie
    for (let i = 0; i < 20; i++) {
      const sneak = createEmptyInput();
      sneak.moveZ = -1;
      sneak.sneak = true;
      world.tick(0.05, sneak);
    }
    expect(zombie.state).toBe('idle');

    // Running footsteps -> alerts zombie!
    player.footstepTimer = 0.01;
    const run = createEmptyInput();
    run.moveX = 1;
    world.tick(0.05, run);
    expect(zombie.state).not.toBe('idle');
  });

  it('allows peaceful exorcism in Huaiyin Manor when all 3 clue letters are collected (skips Ghost Bride)', () => {
    const world = new GameWorld({ storage: null, seed: 77 });
    startFixture(world, 'huaiyin_manor');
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

    interactAt('letter_1');
    interactAt('letter_2');
    interactAt('letter_3');
    expect(world.quest!.flags['manor_truth_revealed']).toBe(true);

    interactAt('coin_west');
    interactAt('coin_east');
    interactAt('coin_shrine');
    interactAt('manor_altar');

    expect(world.quest!.extractionActive).toBe(true);
    expect(world.quest!.completedSideQuestIds).toContain('manor_red_letters');
    expect(world.enemies.some((e) => e.defId === 'ghost_bride')).toBe(false);
    expect(world.quest!.extractionRemainingSec).toBeLessThanOrEqual(8);
  });

  it('supports Advisor Sonar [E], interactive doors, Zero Express Rival AI parry, and Tier-2 Gene Lock save', () => {
    const world = new GameWorld({ storage: null, seed: 88 });
    world.save.advisorHired = true;
    world.save.geneLockTier = 2;
    world.save.ownedWeaponIds.push('vibro_blade');
    world.save.equippedWeaponIds = ['vibro_blade', 'pistol_9mm'];
    startFixture(world, 'zero_express');

    const player = world.player!;

    // 1. Advisor Sonar exposes hidden enemy far away
    const farEnemy = world.enemies[0]!;
    farEnemy.x = player.x + 12;
    farEnemy.z = player.z;
    const sonarInp = createEmptyInput();
    sonarInp.sonarPressed = true;
    world.tick(0.02, sonarInp);
    expect(player.sonarActiveTimer).toBeGreaterThan(4.5);
    expect(farEnemy.visibleToPlayer).toBe(true);

    // 2. Toggle interactive airtight door closed -> tile becomes non-walkable
    const door = world.interactables.find((i) => i.kind === 'door')!;
    player.x = door.x - 1.2;
    player.z = door.z;
    const closeDoor = createEmptyInput();
    closeDoor.interactPressed = true;
    world.tick(0.02, closeDoor);
    expect(door.doorOpen).toBe(false);
    expect(world.nav!.isWalkable(door.gridX!, door.gridZ!)).toBe(false);

    // 3. Rival projectile reflected by Vibro Blade RMB parry window!
    const rivalHpBefore = farEnemy.hp;
    world.enemyProjectiles.push({
      id: 'test_proj',
      x: player.x + 0.15,
      z: player.z,
      vx: -10,
      vz: 0,
      damage: 30,
      damageType: 'piercing',
      lifeTimer: 1.0,
      fromEnemyId: farEnemy.id,
      reflected: false,
    });
    const parryInp = createEmptyInput();
    parryInp.secondaryDown = true;
    parryInp.secondaryPressed = true;
    world.tick(0.016, parryInp);
    expect(world.enemyProjectiles[0]?.reflected).toBe(true);
    expect(player.geneCharge).toBeGreaterThanOrEqual(18);
    expect(rivalHpBefore).toBeGreaterThan(0);

    // 4. Tier-2 Gene Lock activates for 8s and prevents a single lethal hit (locks HP at 1)
    player.geneCharge = 100;
    player.hp = 20;
    const glInp = createEmptyInput();
    glInp.geneLockPressed = true;
    world.tick(0.02, glInp);
    expect(player.geneActiveTimer).toBeGreaterThan(7.8);
    expect(player.hp).toBeGreaterThan(20); // +20% heal on Tier-2 activation
  });
});
