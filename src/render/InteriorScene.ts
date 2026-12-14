import * as THREE from 'three';
import type { GameWorld } from '@/core/GameWorld';
import type { Vec2 } from '@/core/math/vec2';
import type { InteractableEntity } from '@/core/types';
import { DungeonAtmosphere, placeDoor } from './DungeonAtmosphere';
import { FogOfWarPass } from './FogOfWarPass';
import type { PlayerCutaway } from './PlayerCutaway';
import { StaticInstanceCulling } from './StaticInstanceCulling';
import { buildArchitecture } from './models/architecture';
import { buildExtractionLandmark } from './models/extractionLandmark';
import { weatherFloor } from './models/floorPatina';
import { buildInteractableMesh } from './models/interactables';
import { createDungeonTextures } from './models/materials';
import { buildRoomDressing } from './models/roomDressing';
import { createMechanism } from './models/routeProps';

function tileBatch(
  positions: readonly Vec2[], height: number, geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[], flat = false,
) {
  const mesh = new THREE.InstancedMesh(geometry, material, positions.length);
  const matrix = new THREE.Matrix4();
  if (flat) matrix.makeRotationX(-Math.PI / 2);
  else mesh.castShadow = mesh.receiveShadow = true;
  positions.forEach(({ x, z }, i) => mesh.setMatrixAt(i, matrix.setPosition(x, height, z)));
  return mesh;
}

function trackItem(item: InteractableEntity, mesh: THREE.Group) {
  const beacon = mesh.getObjectByName('status_beacon') as
    THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
  return {
    item, mesh, lamp: beacon?.material,
    panel: mesh.getObjectByName('door_panel'),
    spin: mesh.getObjectByName('spin_target'),
    mechanism: item.kind === 'brake_lock' || item.id === 'manor_gong' ? createMechanism(mesh) : null,
  };
}

/** Static interior and its moving machinery share the lifetime of the dungeon root. */
export class InteriorScene {
  readonly culling: StaticInstanceCulling;
  private readonly atmosphere: DungeonAtmosphere;
  private readonly reflections: THREE.Uniform<number>;
  private readonly fog: FogOfWarPass;
  private readonly hazard?: THREE.MeshBasicMaterial;
  private readonly items: ReturnType<typeof trackItem>[] = [];

  constructor(root: THREE.Group, world: GameWorld, cutaway: PlayerCutaway) {
    const def = world.dungeon!;
    const rail = def.id === 'zero_express';
    const nav = world.nav!;
    const worldW = nav.width * nav.tileSize;
    const worldH = nav.height * nav.tileSize;

    const textures = createDungeonTextures(
      def.id,
      def.theme.floorPrimary,
      def.theme.floorAccent,
      def.theme.wallColor,
      nav.width,
      nav.height
    );

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(worldW, worldH),
      new THREE.MeshStandardMaterial({
        map: textures.floorMap,
        bumpMap: textures.floorBump,
        bumpScale: 0.04,
        roughness: def.id === 'abyss_hive' ? 0.62 : 0.78,
        metalness: def.id === 'abyss_hive' ? 0.34 : def.id === 'zero_express' ? 0.28 : 0.12,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(worldW / 2, 0, worldH / 2);
    floorMesh.receiveShadow = true;
    root.add(floorMesh);
    const dressing = buildRoomDressing(def, nav);
    root.add(dressing);
    const landmark = buildExtractionLandmark(nav, def.id);
    this.atmosphere = new DungeonAtmosphere(nav, def.id, landmark);
    root.add(landmark, this.atmosphere.root);
    cutaway.attach(this.atmosphere.housings);
    this.reflections = weatherFloor(floorMesh.material, nav, def.id, this.atmosphere.reflections);

    const vesselTiles = dressing.userData.vesselTiles as Set<string> | undefined;
    const wallPositions: Vec2[] = [];
    const viralPositions: Vec2[] = [];
    const extractPositions: Vec2[] = [];

    for (let gz = 0; gz < nav.height; gz++) {
      for (let gx = 0; gx < nav.width; gx++) {
        const tile = nav.getTile(gx, gz);
        if (tile === 'wall' && !vesselTiles?.has(`${gx},${gz}`)) wallPositions.push(nav.gridToWorldCenter(gx, gz));
        else if (tile === 'viral') viralPositions.push(nav.gridToWorldCenter(gx, gz));
        else if (tile === 'extraction') extractPositions.push(nav.gridToWorldCenter(gx, gz));
      }
    }

    const wallHeight = 2.4;
    const wallGeo = new THREE.BoxGeometry(nav.tileSize - 0.18, wallHeight, nav.tileSize - 0.18);
    const wallSideMat = new THREE.MeshStandardMaterial({
      map: textures.wallMap,
      bumpMap: textures.wallBump,
      bumpScale: 0.05,
      roughness: def.id === 'huaiyin_manor' ? 0.78 : 0.56,
      metalness: def.id === 'huaiyin_manor' ? 0.14 : 0.42,
    });
    const wallCapMat = new THREE.MeshStandardMaterial({
      map: textures.wallCapMap,
      roughness: 0.72,
      metalness: 0.35,
    });
    // BoxGeometry face order: +x, -x, +y (top cap), -y (bottom), +z, -z
    const wallMaterials = [
      wallSideMat,
      wallSideMat,
      wallCapMat,
      wallCapMat,
      wallSideMat,
      wallSideMat,
    ];
    const wallInst = tileBatch(wallPositions, wallHeight / 2, wallGeo, wallMaterials);
    const caps = tileBatch(wallPositions, wallHeight - .04,
      new THREE.BoxGeometry(nav.tileSize, .12, nav.tileSize), wallCapMat);
    const architecture = buildArchitecture(nav, def.id, new Set(dressing.userData.fixtureFaces as string[]));
    root.add(wallInst, caps, architecture);
    for (const structure of [wallInst, caps, architecture, dressing]) cutaway.attach(structure);

    if (viralPositions.length) {
      if (rail) textures.hazardMap.wrapS = THREE.RepeatWrapping;
      this.hazard = new THREE.MeshBasicMaterial({
        map: textures.hazardMap, transparent: true, opacity: .72, depthWrite: false,
      });
      const size = nav.tileSize * .98;
      root.add(tileBatch(viralPositions, .032, new THREE.PlaneGeometry(size, size), this.hazard, true));
    } else textures.hazardMap.dispose();

    if (extractPositions.length) {
      const size = nav.tileSize * .95;
      root.add(tileBatch(extractPositions, .03, new THREE.PlaneGeometry(size, size),
        new THREE.MeshBasicMaterial({
          color: def.theme.accentLightColor, transparent: true, opacity: .045, depthWrite: false,
        }), true));
    }

    this.fog = new FogOfWarPass(nav, def.id);
    root.add(this.fog.mesh);
    for (const item of world.interactables) {
      const mesh = buildInteractableMesh(item.kind, def.id);
      mesh.position.set(item.x, 0, item.z);
      if (item.kind === 'door') {
        placeDoor(mesh, item, nav);
        cutaway.attach(mesh);
      }
      root.add(mesh);
      this.items.push(trackItem(item, mesh));
    }
    this.culling = new StaticInstanceCulling(wallInst, caps, architecture, dressing, this.atmosphere.root);
  }

  update(world: GameWorld, dt: number, time: number, reduced: boolean, dark: boolean, power: number) {
    this.atmosphere.update(world, time, dark, reduced);
    this.reflections.value = dark ? 0 : .94 + .06 * Math.sin(time * 3);
    if (this.hazard) {
      this.hazard.opacity = .72 * (1 - power);
      if (world.dungeon!.id === 'zero_express') this.hazard.map!.offset.x = (time * .65) % 1;
    }
    this.fog.update(world.nav!, world.player!, world.flares, dark);

    for (const { item, mesh, lamp, spin, panel, mechanism } of this.items) {
      if (mechanism) mechanism(item.completed, dt, reduced);
      else if (spin) {
        spin.visible = !item.completed;
        spin.rotation.y = time * 2.2;
        if (item.kind === 'copper_coin' || item.kind === 'clue_letter' || item.kind === 'lore_note') {
          spin.position.y = (item.kind === 'copper_coin' ? 1.12 : .54) + Math.sin(time * 3) * .06;
        }
      }
      if (panel) {
        const target = item.doorOpen ? -1.1 : 1.08;
        panel.position.y = reduced ? target : THREE.MathUtils.damp(panel.position.y, target, 24, dt);
        panel.visible = panel.position.y > -1.06;
      }
      if (lamp) {
        let color: number | undefined;
        if (item.kind === 'generator') color = item.completed ? 0x22c55e : 0xef4444;
        else if (item.kind === 'extraction') {
          color = world.quest?.extractionActive ? 0xfacc15 : world.quest?.mainReadyToExtract ? 0x22c55e : 0x38bdf8;
        } else if (item.kind === 'door') color = item.doorOpen ? 0x22c55e : 0xf59e0b;
        else if (item.completed && item.kind !== 'brake_lock') lamp.emissiveIntensity = .2;
        if (color !== undefined) {
          lamp.color.setHex(color);
          lamp.emissive.setHex(color);
        }
      }
      if (item.kind === 'copper_coin' || item.kind === 'clue_letter' || item.kind === 'black_box') {
        mesh.visible = !item.completed;
      }
    }
  }
}
