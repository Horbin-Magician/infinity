import { PerspectiveCamera, Vector3, type SkinnedMesh } from 'three';

export function fitSkinShadow(mesh: SkinnedMesh): void {
  // The GLB puts the silhouette before embroidery and small fasteners.
  // Three r177 invokes both callbacks around each individual shadow draw.
  const count = mesh.userData.shadowIndexCount;
  if (!Number.isInteger(count) || count < 3 || count % 3 || count > (mesh.geometry.index?.count ?? 0)) return;
  let start = 0,
    length = Infinity;
  mesh.onBeforeShadow = (_renderer, _object, _camera, _light, geometry) => {
    start = geometry.drawRange.start;
    length = geometry.drawRange.count;
    geometry.setDrawRange(start, Math.max(0, Math.min(count - start, length)));
  };
  mesh.onAfterShadow = (_renderer, _object, _camera, _light, geometry) => {
    geometry.setDrawRange(start, length);
  };
}

/** The last index block contains only complete small ornaments. Keep the
 * full mesh in orthographic review and when the actor is large on screen.
 * Estimate the footprint of 1 cm in the drawing buffer, including zoom.
 * onBeforeRender runs before Three updates modelViewMatrix in r177. */
export function fitFieldDetail(mesh: SkinnedMesh): void {
  const count = mesh.userData.fieldIndexCount;
  if (
    !Number.isInteger(count) ||
    count % 3 ||
    count <= mesh.userData.shadowIndexCount ||
    count >= (mesh.geometry.index?.count ?? 0)
  )
    return;

  const point = new Vector3();
  let reduced = false,
    start = 0,
    length = Infinity;
  mesh.onBeforeRender = (renderer, _scene, camera, geometry) => {
    if (!(camera instanceof PerspectiveCamera) || !mesh.boundingSphere) {
      reduced = false;
      return;
    }
    point
      .copy(mesh.boundingSphere.center)
      .applyMatrix4(mesh.matrixWorld)
      .applyMatrix4(camera.matrixWorldInverse);
    const pixelsPerCm =
      (renderer.domElement.height *
        camera.projectionMatrix.elements[5] *
        mesh.matrixWorld.getMaxScaleOnAxis()) /
      Math.max(1, -200 * point.z);
    // Hysteresis prevents a trim from flashing as a character turns at the boundary.
    reduced = point.z < 0 && pixelsPerCm < (reduced ? 1.25 : 1.06);
    if (!reduced) return;
    start = geometry.drawRange.start;
    length = geometry.drawRange.count;
    geometry.setDrawRange(start, Math.max(0, Math.min(count - start, length)));
  };
  mesh.onAfterRender = (_renderer, _scene, _camera, geometry) => {
    if (reduced) geometry.setDrawRange(start, length);
  };
}
