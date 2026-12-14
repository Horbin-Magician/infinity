import { startFixture } from '@/tests/startFixture';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { buildProceduralEnemyMesh, animateEnemyMesh } from '@/render/models/enemies';
import {
  buildProceduralPlayerParts,
  attachPlayerGameplayAttachments,
  animatePlayerMesh,
} from '@/render/models/player';
import { buildInteractableMesh } from '@/render/models/interactables';
import { createMechanism } from '@/render/models/routeProps';
import { WeaponMount } from '@/render/models/weapons';
import { buildRoomDressing, buildWallFixture } from '@/render/models/roomDressing';
import { buildExtractionLandmark } from '@/render/models/extractionLandmark';
import { buildArchitecture } from '@/render/models/architecture';
import { disposeModel } from '@/render/models/materials';
import { VALIDATED_DUNGEONS, VALIDATED_ENEMIES, VALIDATED_WEAPONS } from '@/data';
import { ActorDeath } from '@/render/models/ActorDeath';
import { GridNav } from '@/core/nav/GridNav';
import { GameWorld } from '@/core/GameWorld';

function assertFiniteGeometry(root: THREE.Object3D): number {
  let triangles = 0;
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    for (const name of ['position', 'normal', 'uv']) {
      const attr = obj.geometry.getAttribute(name);
      if (attr)
        expect(Array.from(attr.array).every(Number.isFinite), `${name} on ${obj.name}`).toBe(true);
    }
    triangles += (obj.geometry.index?.count ?? obj.geometry.attributes.position!.count) / 3;
    expect(obj.matrixWorld.elements.every(Number.isFinite)).toBe(true);
  });
  return triangles;
}

describe('Crafted model integration', () => {
  it('holds the suspended gong still through preview, pause and reduced motion', () => {
    const group = buildInteractableMesh('challenge', 'huaiyin_manor');
    const update = createMechanism(group);
    const pivot = group.getObjectByName('gong_swing')!;
    update(false, .06, false);
    expect(pivot.rotation.x).toBe(0);
    update(true, .06, false);
    const tilt = pivot.rotation.x;
    expect(tilt).toBeGreaterThan(.1);
    update(true, 0, false);
    expect(pivot.rotation.x).toBe(tilt);
    update(true, .02, true);
    expect(pivot.rotation.x).toBe(0);
    update(true, 2, false);
    expect(pivot.rotation.x).toBe(0);
    disposeModel(group);
  });
  it('finishes the brake turn and keeps the status lamp even with motion reduced', () => {
    const group = buildInteractableMesh('brake_lock', 'zero_express');
    const update = createMechanism(group);
    const wheel = group.getObjectByName('spin_target')!;
    const lamp = wheel.getObjectByName('status_beacon') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    update(false, 1, false);
    expect(lamp.material.emissive.getHex()).toBe(0xff431c);
    update(true, .15, false);
    expect(lamp.material.emissive.getHex()).toBe(0x1bcc9e);
    expect(wheel.rotation.y).toBeLessThan(0);
    expect(wheel.rotation.y).toBeGreaterThan(-Math.PI * 1.5);
    update(true, 1, false);
    const finalAngle = wheel.rotation.y;
    update(false, .01, true);
    update(true, .01, true);
    expect(wheel.rotation.y).toBe(finalAngle);
    expect(lamp.visible).toBe(true);
    expect(lamp.material.emissive.getHex()).toBe(0x1bcc9e);
    disposeModel(group);
  });
  it('preserves all enemy animation pivots and bounded, finite geometry', () => {
    const world = new GameWorld({ storage: null, seed: 42 });
    startFixture(world, 'abyss_hive');
    for (const def of VALIDATED_ENEMIES) {
      const enemy = { ...world.enemies[0]!, defId: def.id };
      const mesh = new THREE.Group();
      buildProceduralEnemyMesh(mesh, def.visualKey);
      animateEnemyMesh(mesh, enemy, 12.4);
      expect(assertFiniteGeometry(mesh)).toBeLessThan(25000);
      expect(new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()).y).toBeLessThan(4);
      if (def.visualKey === 'enemy_tyrant') expect(mesh.getObjectByName('weakspot')).toBeDefined();
      disposeModel(mesh);
    }
  });
  it('keeps death poses frozen at zero delta and fades all owned materials without reviving fallbacks', () => {
    for (const kind of ['enemy_stalker','enemy_wraith','enemy_bride','enemy_automaton']) {
      const mesh=new THREE.Group();buildProceduralEnemyMesh(mesh,kind);
      const unregister=vi.fn();mesh.userData.releaseModel=unregister;
      const body=mesh.userData.enemyAnim.bodyRoot as THREE.Group;
      const original=body.matrix.clone();
      const death=new ActorDeath(mesh);death.update(0);body.updateMatrix();
      expect(body.matrix.equals(original)).toBe(true);
      expect(unregister).toHaveBeenCalledOnce();
      death.update(.5);body.updateMatrix();expect(body.matrix.equals(original)).toBe(false);
      death.update(3.5);
      mesh.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])expect(m.opacity).toBe(0);});
      expect(assertFiniteGeometry(mesh)).toBeGreaterThan(0);disposeModel(mesh);
    }
  });
  it('keeps weapon switching and the articulated hero intact', () => {
    const hero = new THREE.Group();
    buildProceduralPlayerParts(hero);
    attachPlayerGameplayAttachments(hero);
    const world = new GameWorld({ storage: null, seed: 42 });
    startFixture(world, 'abyss_hive');
    animatePlayerMesh(hero, world.player, 3.2);
    const mount = hero.getObjectByName('player_weapon') as WeaponMount;
    expect(mount.children).toHaveLength(1);
    const reserve = mount.prepare('fire_axe');
    expect(reserve.visible).toBe(false);
    expect(mount.children).toHaveLength(2);
    expect(mount.select('fire_axe')).toBe(reserve);
    for (const { id } of VALIDATED_WEAPONS) {
      const weapon = mount.select(id);
      expect(mount.children.filter(c => c.visible)).toEqual([weapon]);
    }
    expect(mount.children).toHaveLength(VALIDATED_WEAPONS.length);
    expect(hero.getObjectByName('player_visor')).toBeDefined();
    expect(assertFiniteGeometry(hero)).toBeLessThan(35000);
    disposeModel(hero);
  });
  it('attaches door hardware to the moving panel', () => {
    for (const theme of VALIDATED_DUNGEONS) {
      const door = buildInteractableMesh('door', theme.id);
      const panel = door.getObjectByName('door_panel')!;
      const hardware = panel.children.find((c) => c instanceof THREE.Group)!;
      expect(hardware).toBeDefined();
      door.updateMatrixWorld(true);
      const before = hardware.getWorldPosition(new THREE.Vector3()).y;
      panel.position.y = -0.95;
      door.updateMatrixWorld(true);
      expect(hardware.getWorldPosition(new THREE.Vector3()).y - before).toBeCloseTo(-2.03);
      expect(door.getObjectByName('status_beacon')).toBeDefined();
      disposeModel(door);
    }
  });
  it('instances architecture with fixed draw-call cost and leaves navigation unchanged', () => {
    for (const dungeon of VALIDATED_DUNGEONS) {
      const nav = new GridNav(dungeon.layout, dungeon.tileSize),
        tiles = [...nav.tiles];
      const architecture = buildArchitecture(nav, dungeon.id);
      expect(architecture.children.length).toBeLessThanOrEqual(10);
      expect(architecture.children.every((c) => c instanceof THREE.InstancedMesh)).toBe(true);
      expect(nav.tiles).toEqual(tiles);
      assertFiniteGeometry(architecture);
      const renderedTriangles = architecture.children.reduce((total, child) => {
        const mesh = child as THREE.InstancedMesh;
        return (
          total +
          ((mesh.geometry.index?.count ?? mesh.geometry.attributes.position!.count) / 3) *
            mesh.count
        );
      }, 0);
      expect(renderedTriangles, dungeon.id).toBeLessThan(1000000);
      disposeModel(architecture);
    }
  });
  it('keeps room furniture behind wall boundaries and extraction floors below the feet', () => {
    for (const dungeon of VALIDATED_DUNGEONS) {
      const nav = new GridNav(dungeon.layout, dungeon.tileSize);
      const before = [...nav.tiles];
      const dressing = buildRoomDressing(dungeon, nav);
      expect(nav.tiles).toEqual(before);
      expect(dressing.children.filter((child) => child instanceof THREE.InstancedMesh).length).toBeLessThanOrEqual(12);
      expect(dressing.userData.fixtureFaces.length).toBeGreaterThan(0);
      for (let variant=0;variant<2;variant++) {
        const fixture=buildWallFixture(dungeon.id,variant);
        const box=new THREE.Box3().setFromObject(fixture);
        expect(box.max.z).toBeLessThanOrEqual(0);
        expect(box.max.x-box.min.x).toBeLessThan(nav.tileSize);
        assertFiniteGeometry(fixture);disposeModel(fixture);
      }
      const platform=buildExtractionLandmark(nav,dungeon.id);
      const box=new THREE.Box3().setFromObject(platform, true);
      expect(box.max.y).toBeLessThan(0.08);
      for (const x of [box.min.x,box.max.x]) for (const z of [box.min.z,box.max.z]) {
        const p=nav.worldToGrid(x,z);expect(nav.getTile(p.gx,p.gz), `${dungeon.id}: ${x}, ${z} -> ${p.gx}, ${p.gz}`).toBe('extraction');
      }
      assertFiniteGeometry(platform);disposeModel(platform);disposeModel(dressing);
    }
  });
  it('releases flashlight and key shadow targets with the scene', () => {
    const group=new THREE.Group();
    const light=new THREE.SpotLight();
    light.shadow.map=new THREE.WebGLRenderTarget(8,8);
    const dispose=vi.spyOn(light.shadow.map,'dispose');
    group.add(light);disposeModel(group);
    expect(dispose).toHaveBeenCalledOnce();
  });
  it('releases each owned resource once while preserving shared halos and GLB templates', () => {
    const root = new THREE.Group(),
      geo = new THREE.BoxGeometry(),
      tex = new THREE.Texture(),
      shared = new THREE.Texture();
    shared.userData.shared = true;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: shared,
    });
    root.add(new THREE.Mesh(geo, mat), new THREE.Mesh(geo, mat));
    const template = new THREE.Group();
    root.name = 'glb_player'; // A name alone never exempts owned resources.
    const glbGeo = new THREE.BoxGeometry();
    glbGeo.userData.shared = true;
    template.add(new THREE.Mesh(glbGeo, mat));
    root.add(template);
    const a = vi.spyOn(geo, 'dispose'),
      b = vi.spyOn(mat, 'dispose'),
      c = vi.spyOn(tex, 'dispose'),
      d = vi.spyOn(shared, 'dispose'),
      e = vi.spyOn(glbGeo, 'dispose');
    disposeModel(root);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    expect(c).toHaveBeenCalledTimes(1);
    expect(d).not.toHaveBeenCalled();
    expect(e).not.toHaveBeenCalled();
  });
});
