import * as THREE from 'three';
import type { GameWorld } from '@/core/GameWorld';
import { createRng } from '@/core/math/vec2';
import type { GridNav } from '@/core/nav/GridNav';
import type { EchoState, InteractableEntity } from '@/core/types';
import { batchDetails, detail } from './models/craft';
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

/** Localized light pools avoid multiplying the point-light count into every PBR shader. */
function addPracticalLights(parent: THREE.Group, nav: GridNav, theme: string) {
  const manor = theme === 'huaiyin_manor',
    rail = theme === 'zero_express';
  const casings = new THREE.Group();
  const trim = new THREE.MeshStandardMaterial({
    color: manor ? 0x74372a : 0x415451,
    metalness: 0.5,
    roughness: 0.46,
  });
  const emit = new THREE.MeshBasicMaterial({
    color: manor ? 0xff6337 : rail ? 0xffdf9e : 0xb8f5f3,
    toneMapped: false,
  });
  const glow = getSoftGlowTexture();
  const halo = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: glow,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    color: manor ? 0xff3d14 : rail ? 0xff9432 : 0x65cde3,
    opacity: manor ? 0.75 : 0.52,
  });
  const wash = halo.clone();
  wash.opacity = 0.26;
  const pools = new THREE.Group();
  const lamp = new THREE.Group();
  const step = nav.tileSize;
  // +Z faces are visible to the camera. The rows of carriage windows face the aisle.
  for (let gz = 0; gz < nav.height - 1; gz++) {
    for (let gx = 1; gx < nav.width - 1; gx++) {
      if (nav.getTile(gx, gz) !== 'wall' || !nav.isWalkable(gx, gz + 1)) continue;
      const shortWall = nav.getTile(gx - 1, gz) !== 'wall' || nav.getTile(gx + 1, gz) !== 'wall';
      if (!shortWall && (gx + gz) % (rail ? 3 : 4) !== 0) continue;
      const { x, z } = nav.gridToWorldCenter(gx, gz);
      const front = z + step / 2;
      if (manor) {
        // Ribbed silk lanterns with a copper cap and hanging tassel.
        const silk = detail(
          casings,
          new THREE.SphereGeometry(0.186, 9, 6),
          emit,
          x,
          2.08,
          front + 0.03
        );
        silk.scale.y = 1.32;
        for (const y of [1.86, 2.3])
          detail(
            casings,
            new THREE.CylinderGeometry(0.12, 0.12, 0.064, 10),
            trim,
            x,
            y,
            front + 0.03
          );
        detail(
          casings,
          new THREE.CylinderGeometry(0.022, 0.043, 0.24, 6),
          emit,
          x,
          1.72,
          front + 0.03
        );
      } else {
        const width = rail ? 0.46 : 0.93;
        detail(
          casings,
          new THREE.BoxGeometry(width + 0.16, 0.13, 0.28),
          trim,
          x,
          2.38,
          front - 0.12
        );
        detail(casings, new THREE.BoxGeometry(width, 0.064, 0.12), emit, x, 2.435, front - 0.03);
      }
      const aura = detail(
        lamp,
        new THREE.PlaneGeometry(manor ? 2.15 : 2.5, manor ? 2.15 : 1.35),
        halo,
        x,
        manor ? 2.1 : 2.51,
        front + 0.14
      );
      aura.rotation.x = -0.92;
      const pool = detail(
        pools,
        new THREE.PlaneGeometry(rail ? 2.6 : 4.9, rail ? 5.2 : 3.95),
        wash,
        x,
        0.065,
        front + 0.55
      );
      pool.rotation.x = -Math.PI / 2;
      pool.rotation.z = rail ? 0.26 : 0;
    }
  }
  for (const group of [casings, lamp, pools]) {
    batchDetails(group);
    for (const child of group.children) child.castShadow = false;
    parent.add(group);
  }
  // Dynamic darkness suppresses the practicals as the red candle goes out.
  return { casings, lamp, pools, wash };
}

function buildAsh(nav: GridNav, theme: string) {
  const random = createRng(624);
  const positions: number[] = [];
  for (let i = 0; i < 520; i++) {
    const x = random() * nav.width * nav.tileSize;
    const z = random() * nav.height * nav.tileSize;
    if (nav.getTileAtWorld(x, z) === 'wall') continue;
    positions.push(x, random() * 2.45, z);
  }
  const ash = new THREE.Points(
    new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    ),
    new THREE.PointsMaterial({
      color: theme === 'huaiyin_manor' ? 0xff9354 : theme === 'zero_express' ? 0xffcc88 : 0x96dfdc,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.56,
      size: 0.05,
    })
  );
  return ash;
}

export class DungeonAtmosphere {
  readonly root = new THREE.Group();
  private readonly lights;
  private readonly ash;
  private readonly echo = new EchoBeacon();
  private readonly exit: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly rail: boolean;

  constructor(nav: GridNav, theme: string, landmark: THREE.Group) {
    this.rail = theme === 'zero_express';
    this.lights = addPracticalLights(this.root, nav, theme);
    this.ash = buildAsh(nav, theme);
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
    this.root.add(this.ash, this.echo.root, this.exit);
  }

  update(world: GameWorld, time: number, dt: number, dark: boolean) {
    this.echo.update(world.echo, time);
    const { lamp, casings, pools, wash } = this.lights;
    lamp.visible = casings.visible = pools.visible = !dark;
    wash.opacity = this.rail ? 0.22 + 0.09 * Math.sin(time * 3.15) : 0.24;
    const positions = this.ash.geometry.getAttribute('position');
    this.ash.visible = !dark;
    if (dt > 0 && !dark) {
      for (let i = 0; i < positions.count; i++) {
        const y = (positions.getY(i) + dt * (0.1 + (i % 9) * 0.035)) % 2.45;
        positions.setY(i, y);
      }
      positions.needsUpdate = true;
      this.ash.position.x = 0.24 * Math.sin(time * 0.74);
    }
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
