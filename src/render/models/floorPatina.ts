import * as THREE from 'three';
import { createRng } from '@/core/math/vec2';
import type { GridNav } from '@/core/nav/GridNav';

type Reflection = { x: number; z: number; dx: number; dz: number };

/**
 * A single non-repeating map for a whole level. R holds raised/darkened
 * pigment, G controls roughness, B marks broken reflections from wall lamps.
 * This avoids extra scene passes for pools, streaks and local occlusion.
 */
export function weatherFloor(
  material: THREE.MeshStandardMaterial,
  nav: GridNav,
  theme: string,
  lights: Reflection[]
) {
  const manor = theme === 'huaiyin_manor', rail = theme === 'zero_express';
  const rng = createRng(622);
  const sheet = document.createElement('canvas');
  const unit = 36;
  sheet.width = nav.width * unit;
  sheet.height = nav.height * unit;
  const ctx = sheet.getContext('2d')!;
  ctx.fillStyle = rail ? '#87df00' : '#84b400';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  const step = unit / nav.tileSize;

  // Overlapping dry strokes at multiple scales. Fine marks stay in world
  // space instead of crawling across the screen whenever the camera moves.
  for (let i = 0; i < nav.width * nav.height * 6; i++) {
    const x = rng() * sheet.width, z = rng() * sheet.height;
    const w = 4 + rng() * 45;
    const h = 1 + rng() * (rail ? 3 : 12);
    const slope = rail ? 0 : (rng() - 0.52) * 0.35;
    ctx.fillStyle = rng() < 0.51 ? '#2f5a002e' : '#ff8c0029';
    ctx.setTransform(1, slope, -slope, 1, x, z);
    ctx.fillRect(0, 0, w, h);
    ctx.fillRect(-w * 0.27, h * 0.45, w * 1.45, 1.1);
    ctx.fillRect(w * 0.45, -h * 0.3, w * 0.8, h * 0.32);
  }
  ctx.resetTransform();
  // Recess the foot of walls before adding the pool of reflected light.
  for (let z = 0; z < nav.height; z++) {
    for (let x = 0; x < nav.width; x++) {
      if (nav.getTile(x, z) !== 'wall') continue;
      const x0 = (x + 0.5) * unit, z0 = (z + 0.5) * unit;
      const edge = ctx.createRadialGradient(x0, z0, unit * 0.55, x0, z0, unit * 1.35);
      edge.addColorStop(0, '#041900af');
      edge.addColorStop(1, '#05200000');
      ctx.fillStyle = edge;
      ctx.fillRect(x0 - 1.4 * unit, z0 - 1.4 * unit, unit * 2.8, unit * 2.8);
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const { x, z, dx, dz } of lights) {
    ctx.setTransform(step, 0, 0, step, step * (x + 0.33 * dx), step * (z + 0.13 * dz));
    ctx.rotate(rail ? -0.31 : -dx * 0.35);
    const length = rail ? 4.2 : manor ? 3.2 : 3.6;
    for (let j = 0; j < 135; j++) {
      const v = rng();
      const width = (0.06 + rng() * 0.42) * (1.3 - v);
      const center = (rng() + rng() - 1) * (0.35 + 0.39 * v);
      ctx.globalAlpha = (1 - v * v) * (0.09 + rng() * 0.35);
      ctx.fillStyle = '#0000ff';
      ctx.fillRect(center - width / 2, v * length, width, 0.01 + rng() * 0.041);
    }
  }
  const map = new THREE.CanvasTexture(sheet);
  map.anisotropy = 2;
  material.roughnessMap = map;
  material.roughness = rail ? 0.84 : 0.94;
  const glow = new THREE.Uniform(1);
  const color = new THREE.Uniform(new THREE.Color(manor ? 0xff4521 : rail ? 0xffb950 : 0x50fbd3));
  material.onBeforeCompile = (shader) => {
    shader.uniforms.reflectionLevel = glow;
    shader.uniforms.reflectionTint = color;
    shader.fragmentShader =
      'uniform float reflectionLevel; uniform vec3 reflectionTint;\n' +
      shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
        vec3 patina = texture2D(roughnessMap, vRoughnessMapUv).rgb;
        float roughnessFactor = clamp(roughness * patina.g, 0.31, 0.98);
        diffuseColor.rgb *= mix(0.21, 1.7, patina.r);
        totalEmissiveRadiance += reflectionLevel * reflectionTint * patina.b * (0.11 + 0.24 * patina.r);
      `);
  };
  material.customProgramCacheKey = () => 'weathered-floor';
  return glow;
}
