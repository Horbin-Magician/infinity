import * as THREE from 'three';
import { expect, it } from 'vitest';
import { GridNav } from '@/core/nav/GridNav';
import { VALIDATED_DUNGEONS } from '@/data';
import { FieldCamera } from '@/render/FieldCamera';
import { StaticInstanceCulling } from '@/render/StaticInstanceCulling';
import { buildArchitecture } from '@/render/models/architecture';
import { disposeModel } from '@/render/models/materials';
import { buildRoomDressing } from '@/render/models/roomDressing';

function makeRow(xs: number[]) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial(), xs.length);
  xs.forEach((x, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, -8)));
  return mesh;
}

it('restores skipped transforms and colors after moving between rooms and resizing', () => {
  const row = makeRow([-20, 0, 20]);
  for (let i = 0; i < 3; i++) row.setColorAt(i, new THREE.Color(i / 2, 0, 0));
  const matrices = row.instanceMatrix.array.slice();
  const colors = row.instanceColor!.array.slice();
  const camera = new THREE.PerspectiveCamera(60, 1);
  const culling = new StaticInstanceCulling(row);
  for (const x of [0, 20, -20, 0]) {
    camera.position.x = x;
    culling.update(camera);
    expect(row.count).toBe(1);
    expect(row.instanceMatrix.array[12]).toBe(x);
    expect(row.instanceColor!.array[0]).toBe(x / 40 + 0.5);
    const view = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    expect(new THREE.Frustum().setFromProjectionMatrix(view).intersectsObject(row)).toBe(true);
  }
  camera.rotation.y = Math.PI;
  culling.update(camera);
  expect(row.count).toBe(0);
  camera.rotation.y = 0;
  culling.update(camera);
  camera.aspect = 6;
  camera.updateProjectionMatrix();
  culling.update(camera);
  expect(row.count).toBe(3);
  expect(row.instanceMatrix.array).toEqual(matrices);
  expect(row.instanceColor!.array).toEqual(colors);
  disposeModel(row);
});

it('keeps a margin for camera motion and projected shadows in world space', () => {
  const root = new THREE.Group();
  root.position.x = 10;
  const row = makeRow([-4.6, -3.7, -2.4]);
  root.add(row);
  const casters = makeRow([5.4, 6.3, 7.6]);
  casters.castShadow = true;
  const camera = new THREE.PerspectiveCamera(60, 1);
  const culling = new StaticInstanceCulling(root, casters);
  culling.update(camera);
  expect(row.count).toBe(1);
  expect(casters.count).toBe(3);
  const version = row.instanceMatrix.version;
  camera.position.x = 0.8;
  culling.update(camera);
  expect(row.count).toBe(1);
  camera.position.x = 1;
  culling.update(camera);
  expect(row.count).toBe(2);
  // Growing a prefix already in source order only changes the draw count.
  expect(row.instanceMatrix.version).toBe(version);
  disposeModel(root);
  disposeModel(casters);
});

it.each(VALIDATED_DUNGEONS)('trims facade geometry at spawn in $id', dungeon => {
  const nav = new GridNav(dungeon.layout, dungeon.tileSize);
  const dressing = buildRoomDressing(dungeon, nav);
  const architecture = buildArchitecture(nav, dungeon.id, new Set(dressing.userData.fixtureFaces));
  const triangles = () => architecture.children.reduce((sum, child) => {
    const mesh = child as THREE.InstancedMesh;
    return sum + (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) * mesh.count / 3;
  }, 0);
  const before = triangles();
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 140);
  const p = nav.gridToWorldCenter(dungeon.playerSpawn.gridX, dungeon.playerSpawn.gridZ);
  new FieldCamera().reset(camera, { ...p, isAiming: false });
  new StaticInstanceCulling(architecture, dressing).update(camera);
  expect(triangles()).toBeGreaterThan(0);
  expect(triangles()).toBeLessThan(before * 0.8);
  disposeModel(architecture);
  disposeModel(dressing);
});
