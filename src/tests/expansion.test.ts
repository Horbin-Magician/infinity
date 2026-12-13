import { expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput, type InputState } from '@/core/InputState';
import { createDefaultSave, parseSaveJson } from '@/core/save/SaveManager';
import { chooseTechnique, signContract } from '@/core/systems/EconomySystem';
import { TECHNIQUES, VALIDATED_BLOODLINES, VALIDATED_CONSUMABLES, VALIDATED_WEAPONS } from '@/data';
import { startFixture } from './startFixture';

function setup(lineage = 'mortal', technique: string | null = null, weapon = 'pan', items: string[] = []) {
  const w = new GameWorld({ storage: null, seed: 42 });
  Object.assign(w.save, {
    equippedTechniqueId: technique, ownedTechniqueIds: technique ? [technique] : [],
    equippedBloodlineId: lineage, unlockedBloodlineIds: [lineage, 'mortal'],
    equippedWeaponIds: [weapon, null], ownedWeaponIds: [weapon],
    equippedPassiveItemIds: [items[0] ?? null, items[1] ?? null], ownedPassiveItemIds: items,
  });
  startFixture(w, 'abyss_hive');
  const p = w.player!;
  const e = w.enemies[0]!;
  Object.assign(e, { x: p.x + 1, z: p.z, hp: 500, maxHp: 500, defId: 'zombie_normal', attackCooldown: 5 });
  w.enemies = [e];
  const tick = (input: Partial<InputState> = {}) =>
    w.tick(.02, { ...createEmptyInput(), aimX: p.x + 2, aimZ: p.z, ...input });
  const shot = () => w.enemyProjectiles.push({
    id: 'shot', x: p.x, z: p.z + 1.5, vx: 0, vz: -1, damage: 20, damageType: 'mental',
    lifeTimer: 3, fromEnemyId: e.id, reflected: false,
  });
  return { w, p, e, tick, shot };
}

it('migrates v1 and rejects unowned, unknown or invalid selections', () => {
  const old = { ...createDefaultSave(), ownedTechniqueIds: undefined, equippedTechniqueId: undefined, contracts: undefined };
  const read = (extra = {}) => parseSaveJson(JSON.stringify({ ...old, ...extra }));
  expect(read()).toMatchObject({ ok: true, save: { ownedTechniqueIds: [], equippedTechniqueId: null, contracts: [] } });
  expect(read({ equippedTechniqueId: 'recess' }).ok).toBe(false);
  expect(read({ ownedTechniqueIds: ['fake'] }).ok).toBe(false);
  expect(read({ contracts: ['fake'] }).ok).toBe(false);
});

it('charges once for a technique, switches for free and preserves purchases on extraction', () => {
  const save = createDefaultSave();
  expect(chooseTechnique(save, 'borrow_time').ok).toBe(false);
  const learned = chooseTechnique(save, 'recess').save;
  expect(learned.points).toBe(220);
  expect(chooseTechnique(chooseTechnique(learned, null).save, 'recess').save).toEqual(learned);
  const w = new GameWorld({ storage: null, seed: 42 });
  w.save = { ...learned, points: 3000 };
  expect(w.commandSignContract('courier')).toBe(true);
  expect(signContract(w.save, 'courier').ok).toBe(false);
  expect(w.commandSignContract('canteen')).toBe(true);
  startFixture(w, 'abyss_hive');
  expect(w.player!.shield).toBe(45);
  expect(w.player!.canteen).toBe(true);
  w.finishRun('extracted');
  expect(parseSaveJson(w.exportSaveJson())).toMatchObject({ ok: true, save: {
    equippedTechniqueId: 'recess', contracts: ['courier', 'canteen'],
  } });
});

it.each(TECHNIQUES)('casts $name once and tracks its independent cooldown', t => {
  const { w, p, tick, e, shot } = setup('cat', t.id, 'pan', ['broken_watch']);
  p.hp -= 40;
  p.geneCharge = 50;
  p.stamina = 20;
  if (t.id === 'mirror') shot();
  tick({ techniquePressed: true, skillPressed: true });
  expect(p.activeSkillCooldown).toBe(15);
  expect(p.techniqueCooldown).toBe(t.cooldown * .75);
  expect(w.getSnapshot().player!.techniqueId).toBe(t.id);
  switch (t.id) {
    case 'mirror': expect(w.enemyProjectiles[0]!.reflected).toBe(true); break;
    case 'borrow_time':
      expect(p.geneCharge).toBe(25);
      tick();
      expect(w.worldTimeScale).toBe(.25);
      break;
    case 'spring_wind': expect(p.hp).toBe(p.maxHp - 5); break;
    case 'recess': expect(e.stunTimer).toBeCloseTo(1.98); break;
    case 'night_watch': expect(w.flares).toHaveLength(1); break;
    case 'gale': expect(p.stamina).toBe(p.maxStamina); break;
    case 'vortex': expect(e.x).toBeGreaterThan(p.x + 1.5); break;
    case 'recall': {
      const origin = p.x;
      p.x += 1;
      tick({ techniquePressed: true });
      expect(p.x).toBeCloseTo(origin);
      expect(p.recall).toBeNull();
      expect(p.invulnTimer).toBeGreaterThan(0);
    }
  }
});

it.each(VALIDATED_BLOODLINES.filter(b => b.activeSkillId))('triggers $name active skill and prevents immediate recast', b => {
  const { p, tick } = setup(b.id);
  tick({ skillPressed: true });
  expect(p.activeSkillCooldown).toBe(b.activeSkillCooldown);
  tick({ skillPressed: true });
  expect(p.activeSkillCooldown).toBeCloseTo(b.activeSkillCooldown! - .02);
});

it.each(VALIDATED_CONSUMABLES.slice(6))('applies one $name and persists its remaining stack', item => {
  const { w, p, e, tick, shot } = setup();
  p.hp = item.id === 'spark_cell' ? 70 : 20;
  p.spirit = 5;
  p.sanity = 5;
  p.viralToxin = 50;
  p.consumables[3] = { id: item.id, count: 2 };
  w.quest!.pointsEarnedInRun = 100;
  if (item.id === 'broom') shot();
  tick({ consumableSlotPressed: 3 });
  switch (item.effectType) {
    case 'sweep': expect(w.enemyProjectiles).toHaveLength(0); expect(p.spirit).toBe(25); break;
    case 'feast': expect(p.hp).toBe(52); expect(p.sanity).toBe(37); break;
    case 'restore_spirit': expect(p.spirit).toBe(40); break;
    case 'restore_sanity': expect(p.sanity).toBe(55); break;
    case 'purify': expect(p.viralToxin).toBe(0); break;
    case 'coffee': expect(p.hasteTimer).toBe(7); break;
    case 'ice': expect(e.slowTimer).toBeGreaterThan(5); break;
    case 'air_horn': expect(e.stunTimer).toBeGreaterThan(1); break;
    case 'charge': expect(p.geneCharge).toBe(35); break;
    case 'blink': expect(p.invulnTimer).toBe(1.8); break;
    case 'stasis': expect(p.stasisTimer).toBe(4); break;
    case 'bargain': expect(w.quest!.pointsEarnedInRun).toBe(0); expect(p.hp).toBe(85); break;
    default: throw new Error(item.id);
  }
  w.finishRun('extracted');
  expect(w.save.equippedConsumables[3]).toEqual({ id: item.id, count: 1 });
});

it('keeps failed supplies and skills, including mutually exclusive time effects', () => {
  const { p, tick } = setup('mortal', 'mirror');
  for (const id of ['broom', 'dew', 'earbuds', 'antidote', 'hotpot', 'iou']) {
    p.consumables[3] = { id, count: 1 };
    tick({ techniquePressed: true, consumableSlotPressed: 3 });
    expect(p.techniqueCooldown).toBe(0);
    expect(p.consumables[3]).toEqual({ id, count: 1 });
  }
  p.consumables[3] = { id: 'hourglass', count: 1 };
  p.geneCharge = 100;
  tick({ geneLockPressed: true, consumableSlotPressed: 3 });
  expect(p.stasisTimer).toBe(0);
  expect(p.consumables[3]).not.toBeNull();
});

it('recovers spirit on idle talismans and keeps independent low-life charge gains', () => {
  const { p, tick } = setup('mortal', null, 'brush');
  p.spirit = 0;
  p.hp = 20;
  tick();
  expect(p.geneCharge).toBeCloseTo(.08);
  expect(p.spirit).toBeCloseTo(.06);
  tick({ fireDown: true });
  expect(p.spirit).toBeCloseTo(.06);
});

it.each(VALIDATED_WEAPONS.slice(6))('uses $name with its actual damage and resource cost', weapon => {
  const { w, p, tick, e } = setup('mortal', null, weapon.id);
  const second = { ...e, id: 'second', z: e.z + 1.5 };
  w.enemies.push(second);
  e.state = 'windup';
  e.windupTimer = .6;
  tick({ firePressed: true });
  expect(e.hp).toBeLessThan(500);
  expect(p.spirit).toBe(40 - (weapon.spiritCost ?? 0));
  expect(p.weapons[0].ammoInMag).toBe(0);
  if (weapon.id === 'disco') expect(second.hp).toBeLessThan(500);
  if (weapon.id === 'pan') expect(e.stunTimer).toBeGreaterThan(1);
  if (weapon.id === 'fan') expect(e.slowTimer).toBeGreaterThan(1);
  if (weapon.spiritCost) {
    p.spirit = p.fireCooldown = 0;
    const hp = e.hp;
    tick({ firePressed: true });
    expect(e.hp).toBe(hp);
  }
});

it.each([0, 1, 2, 3, 4])('reports only one lantern sweep for %i contacts, refunding at three', n => {
  const { w, p, tick, e } = setup('mortal', null, 'lantern');
  w.enemies = Array.from({ length: n }, (_, i) => ({
    ...e, id: 'paper-' + i, x: p.x + Math.cos(i), z: p.z + Math.sin(i),
  }));
  const swings: { contacts: number; bonus?: string }[] = [];
  w.events.on('melee_swing', ({ contacts, bonus }) => swings.push({ contacts, bonus }));
  tick({ firePressed: true });
  expect(swings).toEqual([{ contacts: n, bonus: n >= 3 ? 'refund' : undefined }]);
  expect(p.spirit).toBe(n >= 3 ? 40 : 34);
});

it('distinguishes a miss, ordinary contact and a real windup interruption', () => {
  const { w, p, tick, e } = setup();
  const contacts: number[] = [];
  const bonuses: string[] = [];
  w.events.on('melee_swing', c => {
    contacts.push(c.contacts);
    if (c.bonus) bonuses.push(c.bonus);
  });
  w.enemies = [];
  tick({ firePressed: true });
  w.enemies = [e];
  p.fireCooldown = 0;
  tick({ firePressed: true });
  Object.assign(e, { x: p.x + 1, z: p.z, state: 'windup', windupTimer: .21 });
  p.fireCooldown = 0;
  tick({ firePressed: true });
  expect(contacts).toEqual([0, 1, 1]);
  expect(bonuses).toEqual(['interrupt']);
});

it('stacks roll call with the bell and awards critical hit earnings', () => {
  const { w, tick, e } = setup('mortal', 'recess', 'pan', ['roll_call', 'first_stamp']);
  tick({ techniquePressed: true, firePressed: true });
  const plain = setup('mortal', 'recess', 'pan', ['first_stamp', 'lucky_coin']);
  plain.tick({ techniquePressed: true, firePressed: true });
  expect(500 - e.hp).toBeCloseTo((500 - plain.e.hp) * 1.35, -1);
  expect(w.quest!.pointsEarnedInRun).toBe(0);
  expect(plain.w.quest!.pointsEarnedInRun).toBe(3);
});

it('borrows a cat life once before spending a substitute', () => {
  const { p, e, tick } = setup('cat');
  p.hp = 1;
  p.consumables[3] = { id: 'paper_substitute', count: 1 };
  for (let i = 0; i < 2; i++) {
    p.invulnTimer = 0;
    e.state = 'windup';
    e.windupTimer = .01;
    tick();
    expect(p.catSaveUsed).toBe(true);
    expect(!!p.consumables[3]).toBe(i === 0);
  }
});

it.each([['bio_crate', 15], ['med_crate', 45]] as const)('combines %s bonuses without paying twice', (id, healing) => {
  const { w, p, tick } = setup('salvager', null, 'pan', ['coupon_book']);
  const crate = w.interactables.find(i => i.id === id)!;
  const restored: number[] = [];
  w.events.on('heal', e => restored.push(e.amount));
  Object.assign(p, { x: crate.x, z: crate.z, spirit: 0, hp: 30, sanity: 50, canteen: true });
  tick({ interactPressed: true });
  tick({ interactPressed: true });
  expect(p.spirit).toBe(25);
  expect(p.hp).toBe(30 + healing);
  expect(restored).toEqual([healing]);
  expect(p.sanity).toBe(60);
  expect(w.quest!.pointsEarnedInRun).toBe((crate.lootPoints ?? 150) + 45);
});

it('combines dodge rebates, shortened cooldowns and enhanced recovery', () => {
  const { p, tick } = setup('swift', null, 'pan', ['spring_shoes', 'second_heart']);
  tick({ dashPressed: true });
  expect(p.stamina).toBe(81);
  expect(p.dashCooldown).toBeCloseTo(.525);
  p.dashTimer = 0;
  tick();
  expect(p.stamina).toBeCloseTo(81.66);
});

it('reflects contact damage only when hurt and heals on a clean parry', () => {
  const { p, tick, e } = setup('stone', null, 'pan', ['thorn_coat', 'jade_guard']);
  const windup = () => Object.assign(e, { state: 'windup', windupTimer: .01 });
  p.hp = 50;
  windup();
  tick();
  expect(p.hp).toBe(38);
  expect(e.hp).toBeLessThan(500);
  const before = e.hp;
  windup();
  tick({ secondaryDown: true, secondaryPressed: true });
  expect(e.hp).toBe(before);
  expect(p.hp).toBe(56);
});

it('replenishes spirit and sanity after fire damage finishes a target', () => {
  const { p, tick, e } = setup('phoenix', null, 'lantern', ['soul_jar', 'oven_mitts']);
  e.hp = 100;
  p.spirit = 10;
  p.sanity = 50;
  tick({ firePressed: true });
  expect(e.hp).toBe(0);
  expect(p.spirit).toBeCloseTo(16.13);
  expect(p.sanity).toBe(54);
});

it('uses missing health to boost damage before the kill', () => {
  const { p, tick, e } = setup('mortal', null, 'pan', ['red_thread', 'first_stamp']);
  p.hp = 25;
  tick({ firePressed: true });
  const plain = setup('mortal', null, 'pan', ['first_stamp']);
  plain.tick({ firePressed: true });
  expect(500 - e.hp).toBeGreaterThan((500 - plain.e.hp) * 1.35);
});
