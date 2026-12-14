import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '@/core/EventBus';
import { GameWorld } from '@/core/GameWorld';
import { BOSS_WARNING } from '@/core/systems/EnemyAISystem';
import { AudioManager } from '@/render/AudioManager';
import { VFXManager } from '@/render/VFXManager';
import { BossWarnings } from '@/render/models/bossWarnings';
import { disposeModel } from '@/render/models/materials';
import { RealmLight } from '@/render/RealmLight';
import { FogOfWarPass } from '@/render/FogOfWarPass';
import { startFixture } from './startFixture';

function effects() {
  const bus = new EventBus(), fx = new VFXManager();
  fx.bindEvents(bus);
  const layer = (name: string) =>
    fx.root.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  return { bus, fx, ink: layer('field_strokes'), sound: layer('audible_strokes') };
}

function snapshot(geo: THREE.BufferGeometry) {
  const indices = geo.index!.array.slice(0, geo.drawRange.count);
  const n = Math.max(-1, ...indices) + 1;
  const pos = geo.getAttribute('position');
  return { n, indices, points: pos.array.slice(0, n * 3), color: geo.getAttribute('color').array.slice(0, n * 4) };
}

it('plays only real boot contacts, with distinct soles and quieter sneaking and suppression', () => {
  const audio = new AudioManager(), bus = new EventBus();
  const tone = vi.fn(), noise = vi.fn();
  Object.assign(audio, { playTone: tone, playNoiseBurst: noise });
  audio.bindEvents(bus);
  bus.emit('sound_ripple', { x: 0, z: 1, radius: 6.4, intensity: .6, source: 'player', step: 'run' });
  expect(tone).not.toHaveBeenCalled();
  const run = { foot: 'R', speed: 4.6, sneak: false, muffled: false } as const;
  bus.emit('footfall', run);
  bus.emit('footfall', { ...run, foot: 'L' });
  bus.emit('footfall', { ...run, muffled: true });
  bus.emit('footfall', { ...run, speed: 2.53, sneak: true });
  audio.dispose();
  bus.emit('footfall', run);
  expect(tone).toHaveBeenCalledTimes(4);
  expect(noise).toHaveBeenCalledTimes(4);
  const [right, left, padded, soft] = tone.mock.calls;
  expect(left![0]).not.toBe(right![0]);
  expect(padded![4]).toBeLessThan(right![4]);
  expect(soft![4]).toBeLessThan(padded![4]);
});

describe('Combat light strokes', () => {
  it.each([-1, 1])('uses the signed gameplay Z axis (%i) and freezes the last visible frame', sign => {
    const { bus, fx, ink } = effects();
    bus.emit('melee_swing', {
      x: -4, z: 7, weaponId: 'fan', angle: Math.PI / 2 * sign, arcDeg: 92, range: 2.5, damageType: 'occult', contacts: 0,
    });
    fx.update(.08);
    const first = snapshot(ink.geometry);
    expect(first.n).toBeGreaterThan(30);
    for (let i = 2; i < first.points.length; i += 3) expect((first.points[i]! - 7) * sign).toBeGreaterThan(0);
    fx.update(0);
    expect(snapshot(ink.geometry)).toEqual(first);
    fx.update(.01, false, .22);
    // Only the drifting flakes remain once the stroke has died.
    expect(snapshot(ink.geometry).n).toBeLessThan(first.n);
    expect(ink.visible).toBe(true);
    fx.update(0, true);
    expect(ink.visible).toBe(false);
    fx.update(.21);
    expect(ink.visible).toBe(false);
    expect(ink.geometry.drawRange.count).toBe(0);
    fx.dispose();
  });

  it('keeps the hub pillar in a small buffer without a combat sonar layer', () => {
    const hub = new VFXManager('hub');
    hub.spawnGodLightPillar(0, 4);
    hub.update(.2);
    expect(hub.root.children).toHaveLength(1);
    const geo = (hub.root.children[0] as THREE.Mesh).geometry;
    expect(geo.getAttribute('position').count).toBeLessThanOrEqual(1024);
    const frame = snapshot(geo);
    expect(frame.n).toBeGreaterThan(150);
    expect(frame.n).toBeLessThan(geo.getAttribute('position').count);
    hub.dispose();
  });

  it('shows damage on the incoming side and holds the landing through a pause', () => {
    const { bus, fx, ink } = effects();
    bus.emit('hit', { target: 'player', amount: 5, fromAngle: -Math.PI / 2, damageType: 'physical',
      x: 0, z: 1, resisted: false, isCrit: false, weakness: false });
    // Separate the contact arc from the burst by advancing only player time last.
    fx.update(.35, false, .1);
    const arc = snapshot(ink.geometry);
    expect(arc.n).toBeGreaterThan(0);
    for (let i = 2; i < arc.points.length; i += 3) expect(arc.points[i]!).toBeLessThan(1);
    fx.clear();
    bus.emit('landing', { kind: 'spirit_step', x: 3, z: -1, angle: Math.PI });
    fx.update(.05);
    const ground = snapshot(ink.geometry);
    expect(ground.n).toBeGreaterThan(40);
    fx.update(0);
    expect(snapshot(ink.geometry)).toEqual(ground);
    fx.update(.22);
    expect(ink.visible).toBe(false);
    fx.dispose();
  });

  it.each(['disco', 'sunwheel', 'brush'])('carries %s ornament to the endpoint without adding draws', weaponId => {
    const { bus, fx, ink } = effects();
    bus.emit('fire', { x: 2, z: 1, endX: 5, endZ: -3, weaponId, isCrit: false, damageType: 'occult', ray: 'primary' });
    fx.update(.16);
    const frame = snapshot(ink.geometry);
    expect(frame.n).toBeGreaterThan(12);
    expect(frame.points.every(Number.isFinite)).toBe(true);
    expect(fx.root.children.filter(layer => layer.visible)).toEqual([ink]);
    fx.update(.1);
    expect(ink.visible).toBe(false);
    fx.dispose();
  });

  it('keeps distant noise audible through walls and the player’s own steps on the floor', () => {
    const { bus, fx, ink, sound } = effects();
    const pulse = { x: 4, z: 3, radius: 5, intensity: 1 };
    bus.emit('sound_ripple', { ...pulse, source: 'enemy' });
    fx.update(.1);
    expect(sound.material.depthTest).toBe(false);
    expect(ink.material.depthTest).toBe(true);
    expect(sound.visible).toBe(true);
    expect(ink.visible).toBe(false);
    bus.emit('sound_ripple', { ...pulse, source: 'player' });
    fx.update(.01);
    expect(ink.visible).toBe(true);
    fx.clear();
    expect(fx.root.children.some(c => c.visible)).toBe(false);
    fx.dispose();
  });

  it('does not replay the recoil for extra or reflected rays and survives event rebinding', () => {
    const { bus, fx, ink } = effects();
    const impulse = vi.fn();
    fx.setShakeCallback(impulse);
    const other = new EventBus();
    fx.bindEvents(other);
    const shot = { x: 2, z: 1, endX: 5, endZ: -3, weaponId: 'brush', damageType: 'occult', isCrit: false } as const;
    bus.emit('fire', { ...shot, ray: 'primary' });
    for (const ray of ['primary', 'extra', 'echo'] as const) other.emit('fire', { ...shot, ray });
    fx.update(.025);
    expect(impulse).toHaveBeenCalledTimes(1);
    expect(ink.geometry.drawRange.count).toBeGreaterThan(0);
    const dispose = vi.spyOn(ink.geometry, 'dispose');
    fx.dispose();
    other.emit('fire', { ...shot, ray: 'primary' });
    expect(impulse).toHaveBeenCalledTimes(1);
    expect(dispose).toHaveBeenCalledOnce();
  });

  it('keeps flashes but removes flying fragments when motion is reduced', () => {
    const { bus, fx, ink } = effects();
    bus.emit('explosion', { x: 1, z: -5, radius: 2.8 });
    fx.update(.04);
    const live = snapshot(ink.geometry);
    fx.update(0, true);
    const calm = snapshot(ink.geometry);
    expect(calm.n).toBeGreaterThan(0);
    expect(calm.n).toBeLessThan(live.n);
    fx.update(1, true);
    expect(ink.visible).toBe(false);
    fx.dispose();
  });

  it('bounds a large burst, reuses its buffers, and drops all expired strokes', () => {
    const { bus, fx, ink } = effects();
    const pos = ink.geometry.getAttribute('position');
    const index = ink.geometry.index!;
    for (let i = 0; i < 180; i++) bus.emit('seal_cast', { x: i, z: -i, radius: 4 });
    fx.update(.12);
    const frame = snapshot(ink.geometry);
    expect(frame.n).toBeGreaterThan(0);
    expect(frame.n).toBeLessThanOrEqual(pos.count);
    expect(frame.points.every(Number.isFinite)).toBe(true);
    expect(frame.color.every(Number.isFinite)).toBe(true);
    expect(ink.geometry.drawRange.count).toBeLessThanOrEqual(index.count);
    expect(ink.geometry.drawRange.count % 6).toBe(0);
    fx.update(.7);
    expect(ink.visible).toBe(false);
    bus.emit('shield_hit', { x: 4, z: -3, absorbed: 15, broken: true });
    bus.emit('evade', { x: 5, z: 2, angle: -Math.PI / 3 });
    bus.emit('boss_arrival', { x: 7, z: 2, origin: { x: 2, z: 2 }, kind: 'rush' });
    bus.emit('boss_arrival', { x: 3, z: 2, kind: 'blink' });
    fx.update(.05);
    expect(ink.visible).toBe(true);
    expect(ink.geometry.getAttribute('position')).toBe(pos);
    expect(ink.geometry.index).toBe(index);
    expect(fx.root.children).toHaveLength(2);
    expect(snapshot(ink.geometry).points.every(Number.isFinite)).toBe(true);
    fx.dispose();
  });
});

it('fits the entire warning path to the world endpoints and shows the simulation lock threshold', () => {
  const w = new GameWorld({ storage: null, seed: 31 });
  startFixture(w, 'zero_express');
  const e = w.enemies[0]!, warning = new BossWarnings();
  e.tell = { kind: 'shot', remaining: BOSS_WARNING.lock + .001, duration: BOSS_WARNING.shot, x: e.x - 3, z: e.z + 4 };
  warning.update(e);
  const u = warning.target.material.uniforms;
  expect(u.locked!.value).toBe(0);
  expect(warning.path.material.uniforms).toBe(u);
  const start = warning.path.localToWorld(new THREE.Vector3(-1, 0, 0));
  const end = warning.path.localToWorld(new THREE.Vector3(1, 0, 0));
  expect(start.x).toBeCloseTo(e.x);
  expect(start.z).toBeCloseTo(e.z);
  expect(end.x).toBeCloseTo(e.tell.x);
  expect(end.z).toBeCloseTo(e.tell.z);
  e.tell.remaining = BOSS_WARNING.lock;
  warning.update(e, true);
  expect(u.locked!.value).toBe(1);
  const radius = warning.target.scale.x, f = u.fraction!.value;
  e.tell.remaining -= .12;
  warning.update(e, true);
  expect(warning.target.scale.x).toBe(radius);
  expect(u.fraction!.value).toBeGreaterThan(f);
  warning.update(undefined);
  expect(warning.path.visible || warning.target.visible).toBe(false);
  disposeModel(warning.target);
  disposeModel(warning.path);
});

it.each(['abyss_hive', 'huaiyin_manor', 'zero_express'])('keeps light and dust in two static buffers in %s', theme => {
  const world = new GameWorld({ storage: null, seed: 42 });
  startFixture(world, theme);
  const { x, z } = world.player!;
  const air = new RealmLight(world.nav!, theme, [{ x, z, dx: 0, dz: 1 }]);
  expect(air.root.children).toHaveLength(2);
  for (const name of ['lamp_shafts', 'air_flecks']) {
    const layer = air.root.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
    const pos = layer.geometry.getAttribute('position') as THREE.BufferAttribute;
    expect(pos.count).toBeGreaterThan(0);
    expect(pos.array.every(Number.isFinite)).toBe(true);
    const initial = pos.version;
    air.update(11.5, false);
    expect(layer.material.uniforms.time!.value).toBe(11.5);
    expect(pos.version).toBe(initial);
    air.update(0, true);
    expect(air.root.visible).toBe(false);
    air.update(0, false);
    expect(air.root.visible).toBe(true);
  }
  disposeModel(air.root);
});

it('skips stationary fog uploads, invalidating on door, exploration, light, position, angle or candle changes', () => {
  const w = new GameWorld({ storage: null, seed: 1 });
  startFixture(w, 'abyss_hive');
  const p = w.player!, nav = w.nav!;
  const gradient = { addColorStop() {} };
  const noop = () => {};
  const ctx = {
    createImageData: (x: number, y: number) => ({ data: new Uint8ClampedArray(x * y * 4) }),
    createRadialGradient: () => gradient, clearRect: noop, fillRect: noop, putImageData: noop, drawImage: noop,
    beginPath: noop, arc: noop, fill: noop, moveTo: noop, lineTo: noop, closePath: noop,
  };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  try {
    const fog = new FogOfWarPass(nav);
    const texture = (fog.mesh.material as THREE.MeshBasicMaterial).map!;
    const cast = vi.spyOn(nav, 'raycastWall');
    let version = texture.version;
    const check = (changed: boolean, dark = false) => {
      cast.mockClear();
      fog.update(nav, p, w.flares, dark);
      expect(cast).toHaveBeenCalledTimes(changed ? 37 : 0);
      if (changed) version++;
      expect(texture.version).toBe(version);
    };
    check(true);
    check(false);
    nav.setDoorClosed(3, 3, true);
    check(true);
    nav.setDoorClosed(3, 3, true);
    check(false);
    nav.setDoorClosed(3, 3, false);
    check(true);
    nav.markExplored(0, 0);
    check(true);
    w.flares.push({ id: 'test', x: 2, z: 3, radius: 5, remainingSec: 3 });
    check(true);
    w.flares[0]!.remainingSec--;
    check(false);
    w.flares[0]!.x++;
    check(true);
    w.flares.pop();
    check(true);
    p.z += .04;
    check(true);
    p.facingAngle += .1;
    check(true);
    check(true, true);
    check(false, true);
    disposeModel(fog.mesh);
  } finally {
    vi.unstubAllGlobals();
  }
});
