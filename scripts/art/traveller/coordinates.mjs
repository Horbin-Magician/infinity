import { Vector3 } from 'three';

// Coordinates on the approved front sheet. Anatomical left appears at +X.
// The origin on the ground is below the crown. +Z faces the front camera.
export const floor = 1426;
export const scale = 1.78 / 1420;
export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const v = (p) => (p?.isVector3 ? p.clone() : V(...p));
export const clamp = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t));
export const game = (p) => V(p.x, floor - p.y, p.z).multiplyScalar(scale);
export const delta = (p) => V(p.x, -p.y, p.z).multiplyScalar(scale);
export const sides = [-1, 1];
export const side = (s) => (s > 0 ? '.L' : '.R');
