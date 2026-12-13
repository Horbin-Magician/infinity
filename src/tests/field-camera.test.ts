import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FieldCamera } from '@/render/FieldCamera';
import { DEFAULT_MOTION, readMotionPreferences } from '@/render/motionPreferences';

function setup() {
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 140);
  const subject = { x: 16, z: 19, isAiming: false };
  const rig = new FieldCamera();
  rig.reset(camera, subject);
  return { rig, camera, subject };
}

describe('field camera', () => {
  it('keeps a saved zero, validates each channel and ignores unrelated settings', () => {
    expect(readMotionPreferences(null)).toEqual(DEFAULT_MOTION);
    expect(readMotionPreferences({ follow: null, shake: NaN, reduced: 'false' })).toEqual(DEFAULT_MOTION);
    expect(readMotionPreferences({ follow: 0, shake: .45, reduced: true, extra: 8 }))
      .toEqual({ follow: 0, shake: .45, reduced: true });
    expect(readMotionPreferences({ follow: 5, shake: -1 })).toEqual({ follow: 1, shake: 0, reduced: false });
  });

  it('scales look-ahead and impulse independently, and drops old impulses at zero strength', () => {
    const run = (follow: number, shake: number) => {
      const { rig, camera, subject } = setup();
      const prefs = { follow, shake, reduced: false };
      const origin = camera.position.clone();
      rig.point(.8, -.3);
      subject.isAiming = true;
      rig.update(camera, subject, 5, false, prefs);
      const settled = camera.position.clone();
      const before = rig.project(camera, subject)!;
      rig.impulse(.47);
      rig.update(camera, subject, .016, false, prefs);
      const delta = camera.position.distanceTo(settled);
      const after = rig.project(camera, subject)!;
      expect(after.x).toBeCloseTo(before.x, 6);
      expect(after.z).toBeCloseTo(before.z, 6);
      if (!shake) {
        rig.update(camera, subject, .016, false, DEFAULT_MOTION);
        expect(camera.position.distanceTo(settled)).toBeCloseTo(0);
      }
      return { offset: settled.distanceTo(origin), delta };
    };
    const a = run(1, 0), b = run(0, 1), c = run(.35, .6);
    expect(a.delta).toBeCloseTo(0);
    expect(a.offset).toBeGreaterThan(2);
    expect(b.offset).toBeCloseTo(0);
    expect(b.delta).toBeGreaterThan(.01);
    expect(c.offset).toBeCloseTo(a.offset * .35, 6);
    expect(c.delta).toBeCloseTo(b.delta * .6, 6);
  });

  it('preserves facing under the pointer and keeps screen axes fixed during turns', () => {
    const { rig, camera, subject } = setup();
    const rotation = camera.quaternion.clone();
    rig.point(0.004, -0.001);
    rig.update(camera, subject, 0.1, false);
    expect(rig.project(camera, subject)).toEqual({ x: 16, z: 19 });
    for (const sign of [-1, 1]) {
      rig.point(sign * 0.8, 0);
      rig.update(camera, subject, 0.1, false);
      expect(camera.quaternion.angleTo(rotation)).toBeLessThan(1e-6);
      const target = rig.project(camera, subject)!;
      expect((target.x - subject.x) * sign).toBeGreaterThan(0);
      expect(target.z).toBeCloseTo(subject.z);
    }
  });

  it('has the same lead at 30 and 120 Hz and projects back to the same pixel', () => {
    function simulate(fps: number) {
      const { rig, camera, subject } = setup();
      rig.point(-0.45, 0.5);
      for (let i = 0; i < fps / 2; i++) rig.update(camera, subject, 1 / fps, false);
      const hit = rig.project(camera, subject)!;
      const projected = new THREE.Vector3(hit.x, 1, hit.z).project(camera);
      expect(projected.x).toBeCloseTo(-0.45);
      expect(projected.y).toBeCloseTo(0.5);
      return camera.position;
    }
    expect(simulate(30).distanceTo(simulate(120))).toBeLessThan(1e-6);
  });

  it('separates shake from aim and disables both shake and lead for reduced motion', () => {
    const { rig, camera, subject } = setup();
    const start = camera.position.clone();
    rig.point(0.61, 0.44);
    rig.update(camera, subject, 5, false);
    const hit = rig.project(camera, subject)!;
    const unshaken = camera.position.clone();
    rig.impulse(0.4);
    rig.update(camera, subject, 0.016, false);
    expect(camera.position.distanceTo(unshaken)).toBeGreaterThan(0.01);
    const next = rig.project(camera, subject)!;
    expect(next.x).toBeCloseTo(hit.x);
    expect(next.z).toBeCloseTo(hit.z);
    rig.update(camera, subject, 0.016, true);
    expect(camera.position).toEqual(start);
  });
});
