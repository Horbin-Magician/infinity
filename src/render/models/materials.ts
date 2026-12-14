import * as THREE from 'three';

/**
 * Procedural PBR textures, lighting environment map, and geometry/material utilities
 * for crisp stylized 3D rendering without external image dependencies.
 */

export function createProceduralEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  return createProceduralEnvTarget(renderer).texture;
}

export function createProceduralEnvTarget(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b1220);

  // Cool overhead sky dome panel
  const topLight = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: 0x86afab, side: THREE.DoubleSide })
  );
  topLight.position.set(0, 12, 0);
  topLight.rotation.x = Math.PI / 2;
  envScene.add(topLight);

  // Warm side accent panel (helps brass, gold, crimson pop)
  const warmPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 10),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  warmPanel.position.set(12, 4, 6);
  warmPanel.lookAt(0, 0, 0);
  envScene.add(warmPanel);

  // Cool cyan rim panel
  const coolPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 10),
    new THREE.MeshBasicMaterial({ color: 0x64cabe, side: THREE.DoubleSide })
  );
  coolPanel.position.set(-12, 5, -6);
  coolPanel.lookAt(0, 0, 0);
  envScene.add(coolPanel);

  // Soft white specular strip
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 4),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide })
  );
  strip.position.set(0, 8, 12);
  strip.lookAt(0, 0, 0);
  envScene.add(strip);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  // Cleanup temp env scene
  envScene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      (obj as THREE.Mesh).geometry.dispose();
      ((obj as THREE.Mesh).material as THREE.Material).dispose();
    }
  });

  return rt;
}

interface DungeonSurfaceTextures {
  floorMap: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  wallMap: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  wallCapMap: THREE.CanvasTexture;
  hazardMap: THREE.CanvasTexture;
}

function setupRepeatTexture(tex: THREE.CanvasTexture, rx: number, ry: number, isColor = true): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

export function createDungeonTextures(
  dungeonId: string,
  floorPrimary: string,
  floorAccent: string,
  wallColorHex: number,
  tilesX: number,
  tilesZ: number
): DungeonSurfaceTextures {
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 256;
  floorCanvas.height = 256;
  const fCtx = floorCanvas.getContext('2d')!;

  const floorBumpCanvas = document.createElement('canvas');
  floorBumpCanvas.width = 256;
  floorBumpCanvas.height = 256;
  const fbCtx = floorBumpCanvas.getContext('2d')!;

  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 256;
  wallCanvas.height = 256;
  const wCtx = wallCanvas.getContext('2d')!;

  const wallBumpCanvas = document.createElement('canvas');
  wallBumpCanvas.width = 256;
  wallBumpCanvas.height = 256;
  const wbCtx = wallBumpCanvas.getContext('2d')!;

  const wallColor = `#${wallColorHex.toString(16).padStart(6, '0')}`;

  // Subtle deterministic noise helper
  const drawNoise = (ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number) => {
    let seed = dungeonId.length * 1337 + 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 420; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const s = 1 + rand() * 3;
      const v = rand() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
      ctx.fillRect(x, y, s, s);
    }
  };

  if (dungeonId === 'huaiyin_manor') {
    // Aged bluestone & carved courtyard tiles
    fCtx.fillStyle = '#2e3037';
    fCtx.fillRect(0, 0, 256, 256);
    fbCtx.fillStyle = '#808080';
    fbCtx.fillRect(0, 0, 256, 256);

    const cells = [
      [0, 0, 128, 128],
      [128, 0, 128, 128],
      [0, 128, 128, 128],
      [128, 128, 128, 128],
    ] as const;
    for (const [cx, cy, cw, ch] of cells) {
      fCtx.fillStyle = floorAccent;
      fCtx.globalAlpha = 0.28;
      fCtx.fillRect(cx + 6, cy + 6, cw - 12, ch - 12);
      fCtx.globalAlpha = 1;
      // Stone bevel border
      fCtx.strokeStyle = '#090608';
      fCtx.lineWidth = 2;
      fCtx.strokeRect(cx + 2, cy + 2, cw - 4, ch - 4);
      fCtx.strokeStyle = 'rgba(210,163,129,0.11)';
      fCtx.lineWidth = 2;
      fCtx.strokeRect(cx + 12, cy + 12, cw - 24, ch - 24);

      fbCtx.strokeStyle = '#202020';
      fbCtx.lineWidth = 5;
      fbCtx.strokeRect(cx + 2, cy + 2, cw - 4, ch - 4);
      fbCtx.strokeStyle = '#b0b0b0';
      fbCtx.lineWidth = 2;
      fbCtx.strokeRect(cx + 12, cy + 12, cw - 24, ch - 24);
    }
    drawNoise(fCtx, 256, 256, 0.05);

    // Traditional timber & aged brick wall with crimson lacquered wainscot
    wCtx.fillStyle = wallColor;
    wCtx.fillRect(0, 0, 256, 256);
    wbCtx.fillStyle = '#707070';
    wbCtx.fillRect(0, 0, 256, 256);

    // Upper aged brick courses
    for (let row = 0; row < 6; row++) {
      const y = row * 24;
      wCtx.strokeStyle = 'rgba(10,5,7,0.55)';
      wCtx.lineWidth = 2;
      wCtx.beginPath();
      wCtx.moveTo(0, y);
      wCtx.lineTo(256, y);
      wCtx.stroke();
      wbCtx.strokeStyle = '#303030';
      wbCtx.lineWidth = 3;
      wbCtx.beginPath();
      wbCtx.moveTo(0, y);
      wbCtx.lineTo(256, y);
      wbCtx.stroke();
      const offset = (row % 2) * 32;
      for (let x = offset; x < 256; x += 64) {
        wCtx.beginPath();
        wCtx.moveTo(x, y);
        wCtx.lineTo(x, y + 24);
        wCtx.stroke();
      }
    }
    // Lower dark crimson carved wood paneling
    wCtx.fillStyle = '#2d1216';
    wCtx.fillRect(0, 148, 256, 108);
    wCtx.fillStyle = '#5c191e';
    wCtx.fillRect(0, 144, 256, 8);
    wCtx.strokeStyle = '#7f1d1d';
    wCtx.lineWidth = 3;
    wCtx.strokeRect(18, 162, 92, 76);
    wCtx.strokeRect(146, 162, 92, 76);
    // Vertical timber pillars
    wCtx.fillStyle = '#1f0d10';
    wCtx.fillRect(0, 0, 12, 256);
    wCtx.fillRect(244, 0, 12, 256);
    // Top roof cornice trim
    wCtx.fillStyle = '#1a1214';
    wCtx.fillRect(0, 0, 256, 16);
    wCtx.fillStyle = '#991b1b';
    wCtx.fillRect(0, 16, 256, 4);

    wbCtx.fillStyle = '#c8c8c8';
    wbCtx.fillRect(0, 144, 256, 10);
    wbCtx.fillRect(0, 0, 12, 256);
    wbCtx.fillRect(244, 0, 12, 256);
    drawNoise(wCtx, 256, 256, 0.045);
  } else if (dungeonId === 'zero_express') {
    // Steampunk riveted iron & dark mahogany train floorboards with brass inlay
    fCtx.fillStyle = floorPrimary;
    fCtx.fillRect(0, 0, 256, 256);
    fbCtx.fillStyle = '#7a7a7a';
    fbCtx.fillRect(0, 0, 256, 256);

    // Plank strips
    for (let y = 0; y < 256; y += 32) {
      fCtx.fillStyle = y % 64 === 0 ? floorAccent : floorPrimary;
      fCtx.fillRect(0, y, 256, 30);
      fCtx.fillStyle = '#0d0907';
      fCtx.fillRect(0, y + 30, 256, 2);
      fbCtx.fillStyle = '#252525';
      fbCtx.fillRect(0, y + 30, 256, 2);
    }
    // Brass runner strips & rivets
    fCtx.fillStyle = '#92400e';
    fCtx.fillRect(0, 0, 256, 6);
    fCtx.fillRect(0, 250, 256, 6);
    fCtx.fillStyle = '#c58e42';
    for (let x = 16; x < 256; x += 32) {
      fCtx.beginPath();
      fCtx.arc(x, 12, 2.5, 0, Math.PI * 2);
      fCtx.arc(x, 244, 2.5, 0, Math.PI * 2);
      fCtx.fill();
      fbCtx.fillStyle = '#ffffff';
      fbCtx.beginPath();
      fbCtx.arc(x, 12, 2.5, 0, Math.PI * 2);
      fbCtx.arc(x, 244, 2.5, 0, Math.PI * 2);
      fbCtx.fill();
    }
    drawNoise(fCtx, 256, 256, 0.04);

    // Riveted brass & mahogany bulkhead wall
    wCtx.fillStyle = wallColor;
    wCtx.fillRect(0, 0, 256, 256);
    wbCtx.fillStyle = '#787878';
    wbCtx.fillRect(0, 0, 256, 256);

    // Upper recessed brass-trimmed carriage panel
    wCtx.fillStyle = '#2e2118';
    wCtx.fillRect(16, 24, 224, 110);
    wCtx.strokeStyle = '#b45309';
    wCtx.lineWidth = 5;
    wCtx.strokeRect(18, 26, 220, 106);

    // Brass mid-rail & lower armored iron plate
    wCtx.fillStyle = '#b45309';
    wCtx.fillRect(0, 142, 256, 12);
    wCtx.fillStyle = '#261e1a';
    wCtx.fillRect(0, 154, 256, 102);

    // Rivets along rail and bottom
    wCtx.fillStyle = '#f59e0b';
    wbCtx.fillStyle = '#e8e8e8';
    for (let x = 14; x < 256; x += 28) {
      wCtx.beginPath();
      wCtx.arc(x, 148, 3, 0, Math.PI * 2);
      wCtx.arc(x, 240, 3, 0, Math.PI * 2);
      wCtx.fill();
      wbCtx.beginPath();
      wbCtx.arc(x, 148, 3, 0, Math.PI * 2);
      wbCtx.arc(x, 240, 3, 0, Math.PI * 2);
      wbCtx.fill();
    }
    drawNoise(wCtx, 256, 256, 0.04);
  } else {
    // Matte service slabs: sparse seams let room markings carry the visual hierarchy.
    fCtx.fillStyle = '#343d3d'; fCtx.fillRect(0, 0, 256, 256);
    fbCtx.fillStyle = '#808080'; fbCtx.fillRect(0, 0, 256, 256);
    for (let qy=0;qy<2;qy++) for(let qx=0;qx<2;qx++) {
      const x=qx*128,y=qy*128;
      fCtx.fillStyle=(qx+qy)%2===0?'#374142':'#303a3b';fCtx.fillRect(x+2,y+2,124,124);
      fCtx.strokeStyle='#1d2729';fCtx.lineWidth=2;fCtx.strokeRect(x+1,y+1,126,126);
      fbCtx.strokeStyle='#555555';fbCtx.lineWidth=2;fbCtx.strokeRect(x+1,y+1,126,126);
      fCtx.fillStyle='#626b68';
      for(const [dx,dy] of [[8,8],[120,120]]){fCtx.beginPath();fCtx.arc(x+dx!,y+dy!,1.3,0,Math.PI*2);fCtx.fill();}
    }
    drawNoise(fCtx,256,256,0.045);
    drawNoise(fbCtx,256,256,0.025);

    // Sci-Fi armored laboratory bulkhead wall with horizontal conduit & subtle cyan strip
    wCtx.fillStyle = wallColor;
    wCtx.fillRect(0, 0, 256, 256);
    wbCtx.fillStyle = '#757575';
    wbCtx.fillRect(0, 0, 256, 256);

    // Upper beveled armor plates
    wCtx.fillStyle = '#1e293b';
    wCtx.fillRect(10, 18, 112, 106);
    wCtx.fillRect(134, 18, 112, 106);
    wCtx.strokeStyle = '#334155';
    wCtx.lineWidth = 3;
    wCtx.strokeRect(10, 18, 112, 106);
    wCtx.strokeRect(134, 18, 112, 106);

    // Mid-height dark conduit & subtle cyan tech indicator stripe
    wCtx.fillStyle = '#0f172a';
    wCtx.fillRect(0, 134, 256, 22);
    wCtx.fillStyle = '#0284c7';
    wCtx.fillRect(14, 143, 96, 4);
    wCtx.fillRect(146, 143, 96, 4);

    // Lower heavy skirting plate with faint caution trim
    wCtx.fillStyle = '#17202b';
    wCtx.fillRect(0, 156, 256, 100);
    wCtx.fillStyle = '#334155';
    wCtx.fillRect(0, 232, 256, 24);
    wCtx.fillStyle = 'rgba(234,179,8,0.28)';
    for (let sx = -32; sx < 288; sx += 28) {
      wCtx.beginPath();
      wCtx.moveTo(sx, 256);
      wCtx.lineTo(sx + 12, 236);
      wCtx.lineTo(sx + 22, 236);
      wCtx.lineTo(sx + 10, 256);
      wCtx.closePath();
      wCtx.fill();
    }

    wbCtx.fillStyle = '#b8b8b8';
    wbCtx.fillRect(10, 18, 112, 106);
    wbCtx.fillRect(134, 18, 112, 106);
    wbCtx.fillStyle = '#303030';
    wbCtx.fillRect(0, 134, 256, 22);
    drawNoise(wCtx, 256, 256, 0.03);
  }

  // Hazard tile texture (viral mist / yin sigil / gale deck chevrons)
  const hazardCanvas = document.createElement('canvas');
  hazardCanvas.width = 128;
  hazardCanvas.height = 128;
  const hCtx = hazardCanvas.getContext('2d')!;
  if (dungeonId === 'zero_express') {
    // Follow the westward wind along the train, from engine to caboose.
    hCtx.fillStyle = 'rgba(245,158,11,0.14)';
    hCtx.fillRect(0, 0, 128, 128);
    hCtx.strokeStyle = 'rgba(255,205,96,0.62)';
    hCtx.lineWidth = 7;
    for (let i = 0; i < 128; i += 64) {
      hCtx.beginPath();
      hCtx.moveTo(i + 46, 26);
      hCtx.lineTo(i + 17, 64);
      hCtx.lineTo(i + 46, 102);
      hCtx.stroke();
    }
  } else if (dungeonId === 'huaiyin_manor') {
    // Eerie jade Yin mist circle + subtle rune ring
    const grad = hCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(16,185,129,0.55)');
    grad.addColorStop(0.65, 'rgba(6,95,70,0.32)');
    grad.addColorStop(1, 'rgba(6,95,70,0.0)');
    hCtx.fillStyle = grad;
    hCtx.fillRect(0, 0, 128, 128);
    hCtx.strokeStyle = 'rgba(52,211,153,0.45)';
    hCtx.lineWidth = 2;
    hCtx.beginPath();
    hCtx.arc(64, 64, 42, 0, Math.PI * 2);
    hCtx.stroke();
  } else {
    // Bio-hazard glowing T-01 mist pool
    const grad = hCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(74,222,128,0.55)');
    grad.addColorStop(0.55, 'rgba(34,197,94,0.28)');
    grad.addColorStop(1, 'rgba(22,101,52,0.05)');
    hCtx.fillStyle = grad;
    hCtx.fillRect(0, 0, 128, 128);
    hCtx.strokeStyle = 'rgba(134,239,172,0.4)';
    hCtx.lineWidth = 2;
    hCtx.strokeRect(6, 6, 116, 116);
  }

  // Crisp architectural wall top-cap texture so walls keep clear silhouette from top-down camera
  const capCanvas = document.createElement('canvas');
  capCanvas.width = 128;
  capCanvas.height = 128;
  const cCtx = capCanvas.getContext('2d')!;
  if (dungeonId === 'zero_express') {
    // Continuous longitudinal ribs keep the broad carriage roof distinct
    // from the brighter brass trim around walkable compartments.
    for (let y = 0; y < 128; y += 32) {
      const rib = cCtx.createLinearGradient(0, y, 0, y + 32);
      rib.addColorStop(0, '#0a0b0b');
      rib.addColorStop(0.12, '#323030');
      rib.addColorStop(0.22, '#17181b');
      rib.addColorStop(0.83, '#151517');
      rib.addColorStop(1, '#0a0b0b');
      cCtx.fillStyle = rib;
      cCtx.fillRect(0, y, 128, 32);
    }
    cCtx.fillStyle = '#070809';
    cCtx.fillRect(0, 0, 6, 128);
    cCtx.fillStyle = '#332d26';
    cCtx.fillRect(1, 0, 3, 128);
    for (let y = 16; y < 128; y += 32) {
      cCtx.fillStyle = '#63503a';
      cCtx.fillRect(1, y, 3, 3);
    }
  } else {
    const manor = dungeonId === 'huaiyin_manor';
    cCtx.fillStyle = manor ? '#160d0f' : '#29373c';
    cCtx.fillRect(0, 0, 128, 128);
    cCtx.strokeStyle = manor ? '#5c2b29' : '#657278';
    cCtx.lineWidth = 6;
    cCtx.strokeRect(3, 3, 122, 122);
    cCtx.strokeStyle = manor ? 'rgba(153,27,27,0.35)' : 'rgba(56,189,248,0.28)';
    cCtx.lineWidth = 2;
    cCtx.strokeRect(12, 12, 104, 104);
  }

  const floorMap = setupRepeatTexture(new THREE.CanvasTexture(floorCanvas), tilesX / 2, tilesZ / 2, true);
  const floorBump = setupRepeatTexture(new THREE.CanvasTexture(floorBumpCanvas), tilesX / 2, tilesZ / 2, false);
  const wallMap = setupRepeatTexture(new THREE.CanvasTexture(wallCanvas), 1, 1, true);
  const wallBump = setupRepeatTexture(new THREE.CanvasTexture(wallBumpCanvas), 1, 1, false);
  const wallCapMap = setupRepeatTexture(new THREE.CanvasTexture(capCanvas), 1, 1, true);
  const hazardMap = new THREE.CanvasTexture(hazardCanvas);
  hazardMap.colorSpace = THREE.SRGBColorSpace;

  return { floorMap, floorBump, wallMap, wallBump, wallCapMap, hazardMap };
}

/**
 * Creates a glowing screen/display texture for sci-fi terminals & consoles.
 */
export function createScreenTexture(primaryHex = '#22d3ee', accentHex = '#38bdf8'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 80;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#04121c';
  ctx.fillRect(0, 0, 128, 80);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(56,189,248,0.12)';
  for (let y = 0; y < 80; y += 4) {
    ctx.fillRect(0, y, 128, 1);
  }

  // Border frame
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 120, 72);

  // Header bar
  ctx.fillStyle = accentHex;
  ctx.fillRect(10, 10, 72, 6);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(96, 10, 22, 6);

  // Fake telemetry bars & waveform
  ctx.fillStyle = primaryHex;
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(12, 24 + i * 11, 32 + ((i * 19) % 44), 5);
  }
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(74, 54);
  ctx.lineTo(84, 42);
  ctx.lineTo(94, 58);
  ctx.lineTo(104, 34);
  ctx.lineTo(116, 48);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft radial glow sprite texture for halos, lantern aura, and volumetric effects.
 */
let cachedGlowTexture: THREE.CanvasTexture | null = null;
export function getSoftGlowTexture(): THREE.CanvasTexture {
  if (cachedGlowTexture) return cachedGlowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  cachedGlowTexture = new THREE.CanvasTexture(canvas);
  cachedGlowTexture.colorSpace = THREE.SRGBColorSpace;
  cachedGlowTexture.userData.shared = true;
  return cachedGlowTexture;
}

/**
 * Helper to apply shadow flags recursively to every mesh in a group.
 */
export function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mat = (child as THREE.Mesh).material as THREE.Material | THREE.Material[];
      const isAdditive = !Array.isArray(mat) && (mat.blending === THREE.AdditiveBlending || mat.transparent);
      if (!isAdditive) {
        child.castShadow = cast;
        child.receiveShadow = receive;
      }
    }
  });
}

// Actors release their own mixer and skeleton via releaseModel. Shared geometry
// outlives each instance and belongs to its template or dedicated effect owner.
export function disposeModel(root: THREE.Object3D, owner: 'instance' | 'template' = 'instance'): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const skeletons = new Set<THREE.Skeleton>();

  const collect = (material: THREE.Material) => {
    if (materials.has(material)) return;
    materials.add(material);
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture && !value.userData.shared) textures.add(value);
    }
  };

  root.traverse(obj => {
    if (typeof obj.userData.releaseModel === 'function') {
      obj.userData.releaseModel();
      delete obj.userData.releaseModel;
    }
    if (obj instanceof THREE.SpotLight || obj instanceof THREE.DirectionalLight || obj instanceof THREE.PointLight) {
      obj.shadow.dispose();
    }
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
    if (owner === 'template' && obj instanceof THREE.SkinnedMesh) skeletons.add(obj.skeleton);
    const { geometry, material } = obj as THREE.Mesh;
    // All THREE.Sprite instances share a single internal quad.
    if (geometry && !(obj instanceof THREE.Sprite) && (owner === 'template' || !geometry.userData.shared)) {
      geometries.add(geometry);
    }
    if (Array.isArray(material)) material.forEach(collect);
    else if (material) collect(material);
  });

  skeletons.forEach(skeleton => skeleton.dispose());
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  textures.forEach(texture => texture.dispose());
}
