import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import { findNearbyInteractable } from '@/core/systems/InteractionSystem';
import { PURGE_RADIUS } from '@/core/systems/HiveLockdown';
import { refreshExtraction, routeObjectives } from '@/core/systems/RouteSystem';
import { FieldSignals } from '@/render/DungeonAtmosphere';
import type { InteractableEntity } from '@/core/types';

function hive(signed = 7, contacts: number[] = []) {
  const w = new GameWorld({ storage: null, seed: 42 });
  w.enterHub();
  w.startDungeon();
  const city = w.city!, p = w.player!;
  city.stats.signed = signed;
  city.signatures.push(...contacts);
  const gate = city.points.find(t => t.role === 'gate' && t.building.ward === 4)!;
  p.x = gate.x;
  p.z = gate.z;
  city.interact();
  expect(w.descend()).toBe(true);
  const q = w.quest!, lock = q.lockdown!;
  const enemy = w.enemies[0]!;
  w.enemies = [];
  const byId = (id: string) => w.interactables.find(i => i.id === id)!;
  const stand = (i: InteractableEntity, dx = 0) => { p.x = i.x + dx; p.z = i.z; };
  const press = (i: InteractableEntity) => {
    stand(i);
    w.tick(.05, { ...createEmptyInput(), interactPressed: true });
  };
  const waitUntil = (test: () => boolean, seconds = 8) => {
    for (let i = 0; !test() && i < seconds * 20; i++) w.tick(.05, createEmptyInput());
    expect(test()).toBe(true);
  };
  function overload(i: InteractableEntity) {
    press(i);
    for (let n = 0; n < lock.layers && !i.completed; n++) {
      stand(i);
      waitUntil(() => !!lock.pulse);
      stand(i, PURGE_RADIUS + 1);
      waitUntil(() => !lock.pulse);
    }
    expect(i.completed).toBe(true);
  }
  return { w, p, q, lock, enemy, byId, stand, press, waitUntil, overload };
}

describe('B7 resonance lockdown', () => {
  it('reconnects only signed callers and delivers their respective support once', () => {
    const { p, w, q, lock, overload, byId, press } = hive(7, [4, 7, 6, 3, 0, 1, 2]);
    expect(Object.isFrozen(lock.contacts)).toBe(true);
    const calls: number[] = [];
    w.events.on('telephone', e => calls.push(e.strength));
    overload(byId('res_dream'));
    expect(p.eyeOfHeavenTimer).toBe(30);
    expect(q.discoveredNotes.at(-1)?.body).toContain('放映师说');
    press(byId('res_dream'));
    expect(p.eyeOfHeavenTimer).toBeLessThan(30);
    overload(byId('res_pulse'));
    expect(p.shield).toBe(36);
    expect(q.discoveredNotes.at(-1)?.body).toContain('司炉工说');
    const ammo = p.weapons[0].reserveAmmo;
    p.spirit = 1;
    overload(byId('res_pool'));
    expect(p.weapons[0].reserveAmmo - ammo).toBe(24);
    expect(p.spirit).toBeGreaterThanOrEqual(25);
    expect(q.discoveredNotes.at(-1)?.body).toContain('货运司机说');
    expect(calls).toHaveLength(3);
  });

  it('holds all three endings until any two chambers overload and preserves earlier objectives', () => {
    const { w, q, lock, byId, press, overload } = hive();
    for (const id of ['gen_north', 'gen_west', 'gen_southeast']) press(byId(id));
    expect(q.mainObjectiveProgress).toBe(3);
    expect(q.mainReadyToExtract).toBe(false);
    q.flags.has_t01_sample = true;
    const targets = () => routeObjectives(w.interactables, q).map(i => i.id);
    expect(targets()).toHaveLength(3);
    for (const id of ['hive_scan', 'hive_challenge', 'hive_extraction']) {
      press(byId(id));
      expect(findNearbyInteractable(w.player!, w.interactables, q, w.nav!)?.locked).toBe(true);
      expect(q.committedRoute).toBeNull();
    }
    overload(byId('res_pool'));
    expect(targets()).toHaveLength(2);
    expect(q.mainReadyToExtract).toBe(false);
    overload(byId('res_pulse'));
    expect(q.mainReadyToExtract).toBe(true);
    expect(targets()).toEqual(['hive_extraction']);
    expect(lock.broken).toBe(2);
    expect(q.discoveredNotes.filter(n => n.id.startsWith('res_'))).toHaveLength(2);
    expect(w.getSnapshot().quest?.lockdown?.hits).not.toBe(lock.hits);
    press(byId('hive_extraction'));
    expect(q.committedRoute).toBe('standard');
    expect(w.enemies.some(e => e.defId === 'tyrant_zero')).toBe(true);
  });

  it('locks the real impact point, avoids damage on exit and double-charges an enemy lure without killing it', () => {
    const { w, q, p, lock, enemy, byId, press, stand, waitUntil } = hive();
    const i = byId('res_dream');
    const signals = new FieldSignals();
    press(i);
    waitUntil(() => !!lock.pulse);
    const { x, z } = lock.pulse!;
    stand(i, PURGE_RADIUS + 1);
    signals.update(w, 1);
    expect(signals.root.children.some(mesh => mesh.visible && mesh.position.x === x &&
      mesh.position.z === z && mesh.scale.x === PURGE_RADIUS && mesh.position.y === .14)).toBe(true);
    expect(lock.pulse).toMatchObject({ x: i.x, z: i.z });
    enemy.x = x;
    enemy.z = z;
    enemy.stunTimer = 3;
    w.enemies.push(enemy);
    const hp = enemy.hp;
    waitUntil(() => !lock.pulse);
    expect(p.hp).toBe(p.maxHp);
    expect(enemy.hp).toBe(hp);
    expect(enemy.stunTimer).toBeGreaterThan(2);
    expect(q.kills).toBe(0);
    expect(lock.hits[i.id]).toBe(2);
    w.enemies = [];
    waitUntil(() => !!lock.pulse);
    waitUntil(() => !lock.pulse);
    expect(p.hp).toBeLessThan(p.maxHp);
    expect(lock.hits[i.id]).toBe(2);
    stand(byId('hive_extraction'));
    waitUntil(() => !lock.active);
    expect(lock.hits[i.id]).toBe(2);
    press(i);
    waitUntil(() => !!lock.pulse);
    stand(i, 4);
    waitUntil(() => !lock.pulse);
    expect(i.completed).toBe(true);
  });

  it('rewards the nine signatures, optional third pillar and no-kill cold chain escape', () => {
    const { w, q, lock, byId, press, overload, waitUntil } = hive(9);
    expect(lock.layers).toBe(2);
    for (const id of ['res_dream', 'res_pulse', 'res_pool']) overload(byId(id));
    expect(lock.broken).toBe(3);
    expect(q.completedSideQuestIds).toContain('hive_silence');
    q.flags.has_t01_sample = true;
    press(byId('hive_scan'));
    expect(q.committedRoute).toBe('alternate');
    waitUntil(() => !!q.flags.coldBurst);
    w.enemies = [];
    for (let i = 0; i < 200; i++) {
      w.tick(.05, createEmptyInput());
      expect(lock.pulse).toBeNull();
    }
    press(byId('hive_escape'));
    expect(w.lastRunResult).toMatchObject({ outcome: 'extracted', route: 'alternate', kills: 0 });
  });

  it('starts the last pulses after scanning and lets the cold discharge immobilize pursuers once', () => {
    const { w, q, lock, enemy, byId, press, waitUntil } = hive();
    lock.broken = 2;
    refreshExtraction(q);
    q.flags.has_t01_sample = true;
    const scanner = byId('hive_scan');
    press(scanner);
    waitUntil(() => q.branchRemainingSec < .15);
    expect(lock.pulse).toBeNull();
    enemy.x = scanner.x;
    enemy.z = scanner.z + 3;
    w.enemies = [enemy];
    waitUntil(() => !!q.flags.coldBurst);
    expect(enemy.stunTimer).toBeGreaterThan(4);
    waitUntil(() => !!lock.pulse);
    expect(enemy.stunTimer).toBeLessThan(3);
    expect(w.phase).toBe('dungeon');
  });
});
