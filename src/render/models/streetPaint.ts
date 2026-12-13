import * as THREE from 'three';
import { createRng } from '@/core/math/vec2';
import { PLOT_HEIGHT, PLOT_WIDTH, type Building } from '@/core/city/CityMap';

function surface(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d')!;
}

function texture(ctx: CanvasRenderingContext2D) {
  const t = new THREE.CanvasTexture(ctx.canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Broken reflections on the bay beyond the quarantine wall.
export function harbourWater() {
  const water = surface(512, 512);
  water.fillStyle = '#122636';
  water.fillRect(0, 0, 512, 512);
  const random = createRng(4402);
  for (let j = 0; j < 3600; j++) {
    const x = random()*512, y = random()*512;
    const len = 2 + random()*28;
    const reflection = Math.sin(x*.05 + Math.sin(y*.13)) > .91;
    water.fillStyle = reflection && random() < .22 ? '#8aa6af' : j%2 ? '#081e2d' : '#294659';
    water.globalAlpha = .14 + random()*.59;
    water.fillRect(x, y, len, 1.9);
    if (x+len > 512) water.fillRect(x-512, y, len, 1.9);
  }
  const map = texture(water);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(11, 14);
  return map;
}

// A repeating district, painted in grid units. Paving, junction lines and
// reflected shop lights are separate layers so a collapsed shop goes dark.
export function pavement() {
  const rng = createRng(713);
  const unit = 40;
  const w = PLOT_WIDTH * 3, h = PLOT_HEIGHT * 3;
  const ctx = surface(w * unit, h * unit);
  ctx.scale(unit, unit);
  function box(x: number, z: number, width: number, height: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, z, width, height);
  }
  box(0, 0, w, h, '#262f3c');
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = col * PLOT_WIDTH, z = row * PLOT_HEIGHT;
      ctx.save();
      ctx.translate(x, z);
      // Painted edges, drainage grooves and slightly staggered pavers.
      ctx.shadowColor = '#03090e';
      ctx.shadowBlur = 13;
      box(1.35, 1.48, 11.3, 9.04, '#66727a');
      ctx.shadowBlur = 0;
      box(1.44, 1.56, 11.12, 8.88, '#2a3440');
      for (let j = 0; j < 14; j++) for (let i = 0; i < 13; i++) {
        box(1.5 + .85 * i, 1.6 + .63 * j, .827, .606, ['#47505c', '#454d59', '#414e5a', '#4a555c'][Math.floor(rng() * 4)]!);
      }
      for (let i = 0; i < 12; i++) {
        box(1.6 + i * .92, 10.44, .4, .08, '#b38547');
        box(1.6 + i * .92, 1.48, .4, .08, '#b38547');
      }
      for (const side of [0, 1]) {
        const stripe = side ? 13.96 : 0;
        for (let j = 2; j < 10; j += 2) box(stripe, j, .04, 1, '#bba56e');
        box(side ? 12.87 : 1.1, 2, .035, 8, '#919695');
        box(2.8, side ? 10.83 : 1.13, 8.4, .035, '#919695');
        for (let i = 0; i < 4; i++) {
          box(side ? 11.62 : 1.7, (side ? 10.74 : .12) + .3*i, .68, .15, '#969c9f');
          box((side ? 12.74 : .12) + .3*i, side ? 1.69 : 9.63, .15, .68, '#969c9f');
        }
      }
      // Stencilled lane dashes and a one-way arrow.
      for (let i = 3; i < 12; i += 2) {
        box(i, 0, 1, .045, '#b69963');
        box(i, 11.955, 1, .045, '#b69963');
      }
      box(6.15, 11.34, 1.2, .095, '#959994');
      ctx.fillStyle = '#959994';
      ctx.beginPath();
      ctx.moveTo(7.8, 11.39); ctx.lineTo(7.12, 11.14); ctx.lineTo(7.12, 11.64); ctx.fill();
      for (let j = 0; j < 3; j++) {
        const tx = 2.2 + rng() * 8.6;
        box(tx, 10.6, 1.18, .21, '#0b1620');
        for (let k = 1; k < 11; k++) box(tx + k * .105, 10.61, .04, .19, '#46515a');
      }
      for (let i = 0; i < 55; i++) {
        ctx.fillStyle = rng() < .5 ? '#1326353d' : '#56728b30';
        ctx.beginPath();
        ctx.ellipse(rng()*14, rng()*12, .12 + rng()*.85, .09 + rng()*.22, rng() * .5, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 20; i++) {
        ctx.save();
        ctx.translate(rng() * 14, rng() * 12);
        ctx.rotate(rng() * 3);
        box(0, 0, .08 + rng()*.13, .08, '#b7b5a977');
        ctx.restore();
      }
      ctx.restore();
    }
  }
  const image = ctx.getImageData(0, 0, w*unit, h*unit);
  for (let i = 0; i < image.data.length; i += 4) {
    const noise = (rng() - .5) * 20;
    for (let c = 0; c < 3; c++) image.data[i + c] = image.data[i + c]! + noise;
  }
  ctx.putImageData(image, 0, 0);
  const map = texture(ctx);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  return map;
}

const PALETTE = [0xf19555, 0x6cddd7, 0xffcc72, 0xef7067, 0xffbb65, 0x78d2ff, 0xff974b, 0x91c3a1, 0xaaaaff];
export function storeColor(b: Building) {
  if (b.nest) return 0xf64739;
  if (b.shop) return ({
    clinic: 0x70ffd3, outfit: 0xe2c48a, garage: 0xff933d,
    diner: 0xff7c55, grocer: 0x92ebc6, radio: 0x87c7ff,
  })[b.shop];
  return PALETTE[b.ward]!;
}

// All facade names occupy one atlas. UVs stay fixed as the building falls.
export function signAtlas(buildings: Building[]) {
  const ctx = surface(9 * 256, 9 * 72);
  for (const b of buildings) {
    const color = '#' + storeColor(b).toString(16).padStart(6,'0');
    ctx.save();
    ctx.translate(b.plot * 256, b.ward * 72);
    ctx.fillStyle = '#0c1821';
    ctx.fillRect(0, 0, 256, 72);
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.strokeRect(5, 6, 246, 60);
    ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 6;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 40px "Songti SC","Noto Serif CJK SC",serif';
    ctx.fillText(b.name, 128, 38, 198);
    for (const x of [17, 239]) {
      ctx.beginPath();
      ctx.arc(x, 36, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  return texture(ctx);
}

export function signGeometry(b: Building) {
  const geo = new THREE.PlaneGeometry(b.plot === 4 ? 4.8 : 3.45, b.plot === 4 ? 1.32 : .95);
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (b.plot + uv.getX(i)) / 9, (8 - b.ward + uv.getY(i)) / 9);
  return geo;
}

export function clockFace() {
  const ctx = surface(256, 256);
  ctx.translate(128, 128);
  ctx.fillStyle = '#101923'; ctx.fillRect(-128, -128, 256, 256);
  ctx.strokeStyle = '#ffe9b5'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0,0,114,0,2*Math.PI); ctx.stroke();
  ctx.fillStyle = '#fbce80';
  for (let i = 0; i < 60; i++) {
    ctx.fillRect(-2, -106, 4, i%5 ? 6 : 19);
    ctx.rotate(Math.PI / 30);
  }
  ctx.fillStyle = '#ffeac1';
  ctx.fillRect(-5,-89,10,98);
  ctx.rotate(Math.PI * 7/6);
  ctx.fillRect(-7,-60,14,78);
  ctx.beginPath(); ctx.arc(0,0,13,0,2*Math.PI); ctx.fill();
  return texture(ctx);
}
