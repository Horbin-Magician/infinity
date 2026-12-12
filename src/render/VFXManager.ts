import * as THREE from 'three';
import { disposeModel, getSoftGlowTexture } from './models/materials';
import type { EventBus } from '@/core/EventBus';

interface TimedEffect {
  object: THREE.Object3D;
  age: number;
  lifetime: number;
  update: (t: number, dt: number) => void;
}

export class VFXManager {
  readonly root = new THREE.Group();
  private effects: TimedEffect[] = [];
  private unsubscribers: Array<() => void> = [];
  private shakeCallback: ((amount: number) => void) | null = null;

  setShakeCallback(cb: (amount: number) => void): void {
    this.shakeCallback = cb;
  }

  bindEvents(events: EventBus): void {
    this.unbindEvents();
    this.unsubscribers.push(
      events.on('fire', (e) => {
        const color =
          e.damageType === 'occult'
            ? 0xf43f5e
            : e.isCrit
              ? 0xfacc15
              : e.weaponId === 'shotgun_pump'
                ? 0xfb923c
                : 0x7dd3fc;
        this.spawnTracer(e.x, e.z, e.endX, e.endZ, color);
        this.spawnMuzzleFlash(e.x, e.z, color);
        this.shakeCallback?.(e.weaponId === 'shotgun_pump' ? 0.28 : 0.08);
      }),
      events.on('melee_swing', (e) => {
        const color =
          e.damageType === 'occult' ? 0x34d399 : e.damageType === 'piercing' ? 0x38bdf8 : 0xf8fafc;
        this.spawnMeleeArc(e.x, e.z, e.angle, e.range, e.arcDeg, color);
        this.shakeCallback?.(0.1);
      }),
      events.on('hit', (e) => {
        const color =
          e.target === 'player'
            ? 0xef4444
            : e.resisted
              ? 0x94a3b8
              : e.weakness || e.isCrit
                ? 0xfacc15
                : 0xf97316;
        this.spawnImpactBurst(e.x, e.z, color, e.isCrit ? 1.5 : 1.0);
        if (e.target === 'player') {
          this.shakeCallback?.(0.32);
        }
      }),
      events.on('sound_ripple', (e) => {
        const color =
          e.source === 'enemy'
            ? 0xef4444
            : e.source === 'hallucination'
              ? 0xc084fc
              : e.source === 'environment'
                ? 0xfacc15
                : 0x85ddd6;
        this.spawnSoundRipple(e.x, e.z, Math.min(e.radius * 0.55, 5.2), color);
      }),
      events.on('echo', (e) => {
        if (e.status === 'expired' || e.progress === 0) return;
        this.spawnSoundRipple(e.x, e.z, 2.7, 0x85ddd6);
        this.spawnImpactBurst(e.x, e.z, 0xa2fffa, 1.2);
      }),
      events.on('explosion', (e) => {
        this.spawnExplosion(e.x, e.z, e.radius);
        this.shakeCallback?.(0.55);
      }),
      events.on('seal_cast', (e) => {
        this.spawnSoundRipple(e.x, e.z, e.radius, 0xfbbf24);
      }),
      events.on('dash', (e) => {
        const color =
          e.kind === 'blood_mist' ? 0xdc2626 : e.kind === 'spirit_step' ? 0x34d399 : 0x7dd3fc;
        this.spawnImpactBurst(e.x, e.z, color, 1.3);
      }),
      events.on('heal', (e) => {
        this.spawnSoundRipple(e.x, e.z, 2.0, 0x4ade80);
      }),
      events.on('gene_lock_start', (e) => {
        this.spawnSoundRipple(e.x, e.z, e.tier >= 2 ? 8.5 : 6.0, e.tier >= 2 ? 0xf97316 : 0xfacc15);
        this.shakeCallback?.(e.tier >= 2 ? 0.5 : 0.38);
      }),
      events.on('sonar_pulse', (e) => {
        this.spawnSoundRipple(e.x, e.z, Math.min(e.radius * 0.45, 10), 0x22d3ee);
      }),
      events.on('parry', (e) => {
        this.spawnImpactBurst(e.x, e.z, e.reflected ? 0x38bdf8 : 0xfacc15, 1.9);
        this.spawnSoundRipple(e.x, e.z, 3.2, 0xfacc15);
        this.shakeCallback?.(0.24);
      }),
      events.on('enemy_fire', (e) => {
        this.spawnMuzzleFlash(e.x, e.z, 0xf43f5e);
      })
    );
  }

  spawnGodLightPillar(x: number, z: number, color = 0xe0f2fe, duration = 1.6): void {
    const geo = new THREE.CylinderGeometry(1.1, 1.35, 18, 24, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 9, z);
    mesh.renderOrder = 25;
    this.root.add(mesh);

    this.effects.push({
      object: mesh,
      age: 0,
      lifetime: duration,
      update: (t) => {
        const scale = 1 - t * 0.35;
        mesh.scale.set(scale, 1, scale);
        mat.opacity = Math.sin(t * Math.PI) * 0.8;
      },
    });
  }

  private spawnTracer(x1: number, z1: number, x2: number, z2: number, color: number): void {
    const points = [new THREE.Vector3(x1, 0.95, z1), new THREE.Vector3(x2, 0.95, z2)];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
    });
    const line = new THREE.Line(geo, mat);
    line.renderOrder = 15;
    this.root.add(line);

    this.effects.push({
      object: line,
      age: 0,
      lifetime: 0.09,
      update: (t) => {
        mat.opacity = 1 - t;
      },
    });
  }

  private spawnMuzzleFlash(x: number, z: number, color: number): void {
    // A transient point light changes the shader light count and can recompile every PBR material.
    const light = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getSoftGlowTexture(),
        color,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    light.position.set(x, 1.1, z);
    light.scale.set(2.3, 2.3, 1);
    this.root.add(light);

    this.effects.push({
      object: light,
      age: 0,
      lifetime: 0.06,
      update: (t) => {
        light.material.opacity = 0.8 * (1 - t);
      },
    });
  }

  private spawnMeleeArc(
    x: number,
    z: number,
    angle: number,
    range: number,
    arcDeg: number,
    color: number
  ): void {
    const arcRad = (arcDeg * Math.PI) / 180;
    const geo = new THREE.RingGeometry(range * 0.38, range, 18, 1, -arcRad / 2, arcRad);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = angle;
    mesh.position.set(x, 0.85, z);
    mesh.renderOrder = 16;
    this.root.add(mesh);

    this.effects.push({
      object: mesh,
      age: 0,
      lifetime: 0.16,
      update: (t) => {
        mat.opacity = 0.72 * (1 - t);
        mesh.scale.setScalar(0.85 + t * 0.25);
      },
    });
  }

  private spawnSoundRipple(x: number, z: number, maxRadius: number, color: number): void {
    const geo = new THREE.RingGeometry(0.971, 1.0, 64);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: false,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.16, z);
    ring.renderOrder = 22;
    this.root.add(ring);

    this.effects.push({
      object: ring,
      age: 0,
      lifetime: 0.85,
      update: (t) => {
        const s = 0.25 + t * maxRadius;
        ring.scale.setScalar(s);
        mat.opacity = (1 - t) * 0.59;
      },
    });
  }

  private spawnImpactBurst(x: number, z: number, color: number, scale: number): void {
    const geo = new THREE.SphereGeometry(0.22 * scale, 8, 8);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.9, z);
    this.root.add(mesh);

    this.effects.push({
      object: mesh,
      age: 0,
      lifetime: 0.18,
      update: (t) => {
        mesh.scale.setScalar(1 + t * 1.6);
        mat.opacity = 0.9 * (1 - t);
      },
    });
  }

  private spawnExplosion(x: number, z: number, radius: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0.4, z);

    const sphereGeo = new THREE.SphereGeometry(radius * 0.45, 16, 12);
    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    group.add(sphere);

    const light = new THREE.PointLight(0xfb923c, 16, radius * 3.5);
    light.position.y = 1.0;
    group.add(light);

    this.root.add(group);

    this.effects.push({
      object: group,
      age: 0,
      lifetime: 0.42,
      update: (t) => {
        sphere.scale.setScalar(0.5 + t * 1.9);
        sphereMat.opacity = 0.85 * (1 - t);
        light.intensity = 16 * (1 - t);
      },
    });
  }

  update(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i]!;
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.lifetime);
      fx.update(t, dt);
      if (fx.age >= fx.lifetime) {
        this.root.remove(fx.object);
        disposeModel(fx.object);
        this.effects.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const fx of this.effects) {
      this.root.remove(fx.object);
      disposeModel(fx.object);
    }
    this.effects = [];
  }

  unbindEvents(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  dispose(): void {
    this.clear();
    this.unbindEvents();
  }
}
