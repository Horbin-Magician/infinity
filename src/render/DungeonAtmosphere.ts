import * as THREE from 'three';
import type { GameWorld } from '@/core/GameWorld';
import { PURGE_RADIUS, PURGE_WARNING } from '@/core/systems/HiveLockdown';
import { routeObjectives, SCAN_RADIUS, trackedRoute } from '@/core/systems/RouteSystem';
import { BossWarnings } from './models/bossWarnings';
import { RealmLight } from './RealmLight';
import type { GridNav } from '@/core/nav/GridNav';
import type { EchoState, InteractableEntity } from '@/core/types';
import { batchDetails, detail } from './models/craft';
import { lampHousing } from './models/practicalLights';
import { vesselSites } from './models/hiveVessel';
import { getSoftGlowTexture } from './models/materials';

/** Follow the same aperture as GridNav, including paired pressure doors. */
export function placeDoor(mesh: THREE.Group, item: InteractableEntity, nav: GridNav) {
  const tiles = item.doorTiles;
  if (!tiles?.length) return;
  const { gx, gz } = tiles[0]!;
  const vertical =
    tiles.length > 1
      ? tiles.at(-1)!.gz !== gz
      : nav.getTile(gx, gz - 1) === 'wall' && nav.getTile(gx, gz + 1) === 'wall';
  mesh.rotation.y = vertical ? Math.PI / 2 : 0;
  mesh.scale.x = (tiles.length * nav.tileSize) / 1.5;
  const panel = mesh.getObjectByName('door_panel');
  if (panel && item.doorOpen) {
    panel.position.y = -1.1;
    panel.visible = false;
  }
}

/** Field signal remains distinct from the pickup underneath, even if already collected. */
export class EchoBeacon {
  readonly root = new THREE.Group();
  private readonly bars = new THREE.Group();

  constructor() {
    this.root.name = 'echo_beacon';
    const glass = new THREE.MeshBasicMaterial({
      color: 0x85ddd6,
      toneMapped: false,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });
    const light = new THREE.MeshBasicMaterial({ color: 0xdcfffd, toneMapped: false });
    for (const r of [0.96, 1.13]) {
      const circle = detail(this.root, new THREE.RingGeometry(r - 0.036, r, 48), glass, 0, 0.13, 0);
      circle.rotation.x = -Math.PI / 2;
    }
    const frame = detail(this.root, new THREE.RingGeometry(0.37, 0.43, 4), glass, 0, 2.18, 0);
    frame.rotation.x = -0.92;
    for (let i = -2; i <= 2; i++) {
      detail(this.bars, new THREE.BoxGeometry(0.035, 1, 0.06), light, i * 0.067, 0, 0);
    }
    frame.add(this.bars);
    this.root.visible = false;
  }

  update(echo: EchoState | null, time: number) {
    const stage = echo?.status === 'active' ? echo.stages[echo.progress] : undefined;
    this.root.visible = !!stage;
    if (!stage) return;
    this.root.position.set(stage.x, 0, stage.z);
    this.bars.children.forEach((bar, i) => {
      bar.scale.y = (0.27 - Math.abs(i - 2) * 0.08) * (0.95 + Math.sin(time * 6 + i) * 0.46);
    });
  }
}

function groundRing(color: number) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.948, 1, 64),
    new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  return ring;
}

/** All areas use simulation coordinates. One reusable marker per concurrent objective. */
export class FieldSignals {
  readonly root = new THREE.Group();
  private readonly goals = [groundRing(0xefc071), groundRing(0xefc071), groundRing(0xefc071)];
  private readonly perimeter = groundRing(0xff4628);
  private readonly sweep = groundRing(0xffb087);
  private readonly area = new THREE.Mesh(new THREE.CircleGeometry(PURGE_RADIUS, 64),
    new THREE.MeshBasicMaterial({ color: 0xff321b, transparent: true, depthWrite: false, toneMapped: false }));
  private readonly warning = new BossWarnings();

  constructor() {
    this.area.rotation.x = -Math.PI / 2;
    this.area.visible = false;
    this.root.add(...this.goals, this.warning.target, this.warning.path, this.perimeter, this.area, this.sweep);
  }

  update(world: GameWorld, time: number, reduced = false) {
    const q = world.quest;
    const pulse = q?.lockdown?.pulse;
    this.perimeter.visible = this.area.visible = !!pulse;
    this.sweep.visible = !!pulse && !reduced;
    if (pulse) {
      this.perimeter.position.set(pulse.x, .14, pulse.z);
      this.area.position.set(pulse.x, .13, pulse.z);
      this.sweep.position.set(pulse.x, .15, pulse.z);
      const progress = 1 - pulse.remaining / PURGE_WARNING;
      this.perimeter.scale.setScalar(PURGE_RADIUS);
      this.area.material.opacity = reduced ? .28 : .13 + progress * .3;
      this.sweep.scale.setScalar(PURGE_RADIUS * progress);
    }
    this.warning.update(q ? world.enemies.find(e => e.tell && e.hp > 0) : undefined, reduced);
    if (!q) {
      this.goals.forEach(ring => { ring.visible = false; });
      return;
    }
    const goals = routeObjectives(world.interactables, q).filter(item => item.kind !== 'extraction');
    const route = trackedRoute(q);
    this.goals.forEach((ring, i) => {
      const item = goals[i];
      ring.visible = !!item;
      if (!item) return;
      const scanning = item.id === 'hive_scan' && q.branchRemainingSec > 0;
      ring.position.set(item.x, 0.115, item.z);
      ring.scale.setScalar(item.kind === 'resonator' ? PURGE_RADIUS : scanning ? SCAN_RADIUS : item.kind === 'escape' ? 1.65 : 0.96);
      ring.material.color.setHex(item.kind === 'resonator' ? 0xefc071 : scanning && q.flags.inScanCircle ? 0x85ddd6 :
        item.kind === 'escape' ? 0xcfbff8 : route === 'hunt' ? 0xff7759 : route === 'alternate' ? 0x9cccff : 0xefc071);
      ring.material.opacity = 0.75 + 0.16 * Math.sin(time * 3);
    });
  }
}

/** Localized light pools avoid multiplying the point-light count into every PBR shader. */
function addPracticalLights(parent: THREE.Group, nav: GridNav, theme: string) {
  const manor = theme === 'huaiyin_manor',
    rail = theme === 'zero_express';
  const casings = new THREE.Group();
  casings.name = 'practical_housings';
  const mounts: THREE.Matrix4[] = [];
  const reflections: { x: number; z: number; dx: number; dz: number }[] = [];
  const vessels = theme === 'abyss_hive' ? vesselSites(nav) : new Set<string>();
  const glow = getSoftGlowTexture();
  const halo = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: glow,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    color: manor ? 0xff3110 : rail ? 0xffab3c : 0x35d9ac,
    opacity: manor ? 0.62 : 0.48,
  });
  const wash = halo.clone();
  wash.opacity = 0.26;
  const pools = new THREE.Group();
  const lamp = new THREE.Group();
  const step = nav.tileSize;
  for (let gz = 0; gz < nav.height; gz++) {
    for (let gx = 0; gx < nav.width; gx++) {
      if (nav.getTile(gx, gz) !== 'wall') continue;
      const vessel = vessels.has(`${gx},${gz}`);
      const shortWall = nav.getTile(gx - 1, gz) !== 'wall' || nav.getTile(gx + 1, gz) !== 'wall';
      const center = nav.gridToWorldCenter(gx, gz);
      const face = nav.getTile(gx, gz + 1) !== 'door' && nav.isWalkable(gx, gz + 1);
      let dx = 0;
      if (face) {
        if (!vessel && !shortWall && (gx + gz) % (rail ? 3 : 4) !== 0) continue;
        if (rail && !shortWall && (nav.getTile(gx - 2, gz) !== 'wall' || nav.getTile(gx + 2, gz) !== 'wall')) continue;
      } else {
        // Lanterns on the two side galleries keep the procession visible along the long axis.
        if (!manor || gz % 4 !== 0) continue;
        const left = nav.getTile(gx - 1, gz) === 'floor';
        const right = nav.getTile(gx + 1, gz) === 'floor';
        if (right && (!left || gz % 8)) dx = 1;
        else if (left) dx = -1;
        else continue;
      }
      const dz = dx === 0 ? 1 : 0;
      const x = center.x + dx * step / 2, z = center.z + dz * step / 2;
      if (!vessel)
        mounts.push(new THREE.Matrix4().makeRotationY(dx * Math.PI / 2).setPosition(x, 0, z));
      const size = vessel ? 3.7 : manor ? 2.55 : 2.8;
      const aura = detail(lamp, new THREE.PlaneGeometry(size, vessel || manor ? size : 1.82),
        halo, x + dx * 0.26, vessel ? 1.47 : manor ? 2.05 : 2.47, z + 0.29);
      aura.rotation.x = -0.92;
      reflections.push({ x, z, dx, dz });
      const pool = detail(pools, new THREE.PlaneGeometry(rail ? 2.9 : 4.75, rail ? 6.2 : 5.1),
        wash, x + dx * 0.88, 0.065, z + dz * 0.88);
      pool.rotation.x = -Math.PI / 2;
      pool.rotation.z = rail ? 0.26 : 0;
    }
  }
  if (mounts.length) {
    const unit = lampHousing(theme);
    for (const part of unit.children) {
      if (!(part instanceof THREE.Mesh)) continue;
      part.updateMatrix();
      part.geometry.applyMatrix4(part.matrix);
      const row = new THREE.InstancedMesh(part.geometry, part.material, mounts.length);
      mounts.forEach((m, i) => row.setMatrixAt(i, m));
      casings.add(row);
    }
  }
  batchDetails(lamp);
  batchDetails(pools);
  for (const group of [lamp, pools])
    for (const child of group.children) child.castShadow = false;
  parent.add(casings, lamp, pools);
  // Dynamic darkness suppresses the practicals as the red candle goes out.
  return { casings, lamp, pools, wash, reflections };
}

export class DungeonAtmosphere {
  readonly root = new THREE.Group();
  private readonly lights;
  get housings() {
    return this.lights.casings;
  }
  get reflections() {
    return this.lights.reflections;
  }
  private readonly air;
  private readonly echo = new EchoBeacon();
  private readonly signals = new FieldSignals();
  private readonly exit: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly rail: boolean;

  constructor(nav: GridNav, theme: string, landmark: THREE.Group) {
    this.rail = theme === 'zero_express';
    this.lights = addPracticalLights(this.root, nav, theme);
    this.air = new RealmLight(nav, theme, this.reflections);
    this.exit = new THREE.Mesh(
      new THREE.RingGeometry(1.78, 1.84, 96),
      new THREE.MeshBasicMaterial({
        color: 0xe0d0ff,
        toneMapped: false,
        transparent: true,
        depthWrite: false,
      })
    );
    this.exit.rotation.x = -Math.PI / 2;
    this.exit.position.copy(landmark.position);
    this.exit.position.y = 0.12;
    this.root.add(this.air.root, this.echo.root, this.exit, this.signals.root);
  }

  update(world: GameWorld, time: number, dark: boolean, reduced = false) {
    this.echo.update(world.echo, time);
    this.signals.update(world, time, reduced);
    const { lamp, casings, pools, wash } = this.lights;
    lamp.visible = casings.visible = pools.visible = !dark;
    wash.opacity = this.rail ? 0.22 + 0.09 * Math.sin(time * 3.15) : 0.24;
    this.air.update(time, dark);
    const quest = world.quest;
    this.exit.visible = !!quest?.mainReadyToExtract;
    if (quest?.mainReadyToExtract) {
      const open = quest.extractionActive && quest.extractionRemainingSec <= 0;
      this.exit.material.opacity = open ? 1 : 0.6 + 0.2 * Math.sin(time * 3);
      this.exit.material.color.setHex(open ? 0xf3fff5 : 0xe0d0ff);
      this.exit.scale.setScalar(open ? 1.08 : 1);
    }
  }
}
