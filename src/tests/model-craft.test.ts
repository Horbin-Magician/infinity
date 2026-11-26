import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { buildProceduralEnemyMesh, animateEnemyMesh } from '@/render/models/enemies';
import {
  buildProceduralPlayerParts,
  attachPlayerGameplayAttachments,
  animatePlayerMesh,
} from '@/render/models/player';
import { buildInteractableMesh } from '@/render/models/interactables';
import { setActiveWeaponModel } from '@/render/models/weapons';
import { buildArchitecture } from '@/render/models/architecture';
import { disposeModel } from '@/render/models/materials';
import { VALIDATED_DUNGEONS, VALIDATED_ENEMIES } from '@/data';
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
  it('preserves all enemy animation pivots and bounded, finite geometry', () => {
    const world = new GameWorld({ storage: null, seed: 42 });
    world.startDungeon('abyss_hive');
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
  it('keeps weapon switching and the articulated hero intact', () => {
    const hero = new THREE.Group();
    buildProceduralPlayerParts(hero);
    attachPlayerGameplayAttachments(hero);
    const world = new GameWorld({ storage: null, seed: 42 });
    world.startDungeon('abyss_hive');
    animatePlayerMesh(hero, world.player, 3.2);
    const mount = hero.getObjectByName('player_weapon')!;
    for (const weapon of mount.children) {
      setActiveWeaponModel(hero, weapon.name.replace('weapon_model_', ''));
      expect(mount.children.filter((c) => c.visible)).toEqual([weapon]);
    }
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
    template.name = 'glb_player';
    const glbGeo = new THREE.BoxGeometry();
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
