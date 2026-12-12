import * as THREE from 'three';

const CAMERA_STEP = 0.85;
// The overhead key projects a three-metre wall about 1.45 m across the floor.
const SHADOW_MARGIN = 2;

interface Batch {
  mesh: THREE.InstancedMesh;
  matrices: THREE.BufferAttribute;
  colors: THREE.BufferAttribute | null;
  bounds: THREE.Sphere[];
  slots: Uint32Array;
}

/** Pack nearby static instances into the draw range without reallocating GPU buffers. */
export class StaticInstanceCulling {
  private readonly batches: Batch[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly projectionView = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly orientation = new THREE.Quaternion();
  private readonly lastPosition = new THREE.Vector3(Infinity, 0, 0);
  private readonly lastOrientation = new THREE.Quaternion();
  private readonly lastProjection = new THREE.Matrix4();

  constructor(...roots: THREE.Object3D[]) {
    const local = new THREE.Matrix4();
    for (const root of roots) {
      root.updateWorldMatrix(true, true);
      root.traverse(mesh => {
        if (!(mesh instanceof THREE.InstancedMesh) || !mesh.count || mesh.morphTexture) return;
        // Keep Three's aggregate bound for the *entire* batch. Auto-computing
        // it after packing the first view would hide later rooms on camera moves.
        mesh.computeBoundingSphere();
        const margin = CAMERA_STEP + (mesh.castShadow ? SHADOW_MARGIN : 0);
        const bounds: THREE.Sphere[] = [];
        const slots = new Uint32Array(mesh.count);
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, local);
          const sphere = mesh.geometry.boundingSphere!.clone().applyMatrix4(local).applyMatrix4(mesh.matrixWorld);
          sphere.radius += margin;
          bounds.push(sphere);
          slots[i] = i;
        }
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.batches.push({
          mesh, bounds, slots,
          matrices: mesh.instanceMatrix.clone(),
          colors: mesh.instanceColor?.clone() ?? null,
        });
      });
    }
  }

  update(camera: THREE.PerspectiveCamera): void {
    camera.getWorldQuaternion(this.orientation);
    this.position.setFromMatrixPosition(camera.matrixWorld);
    if (this.position.distanceToSquared(this.lastPosition) < CAMERA_STEP ** 2 &&
      Math.abs(this.orientation.dot(this.lastOrientation)) > 1 - 1e-10 &&
      this.lastProjection.equals(camera.projectionMatrix)) return;

    this.lastPosition.copy(this.position);
    this.lastOrientation.copy(this.orientation);
    this.lastProjection.copy(camera.projectionMatrix);
    this.projectionView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projectionView, camera.coordinateSystem);
    for (const { mesh, bounds, slots, matrices, colors } of this.batches) {
      let count = 0;
      let changed = false;
      for (let i = 0; i < bounds.length; i++) {
        if (!this.frustum.intersectsSphere(bounds[i]!)) continue;
        if (slots[count] !== i) {
          mesh.instanceMatrix.copyAt(count, matrices, i);
          if (colors) mesh.instanceColor!.copyAt(count, colors, i);
          slots[count] = i;
          changed = true;
        }
        count++;
      }
      mesh.count = count;
      if (changed) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  }
}
