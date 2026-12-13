import type { Building } from '@/core/city/CityMap';
import { createRng } from '@/core/math/vec2';
import type { Pieces } from './cityBuildings';

const brass = 0xcd9953, bone = 0xddd2ad, ink = 0x14222e;
const paper = [0xdbceaf, 0xa3bdb8, 0xb6a495, 0x668788];
const stock = [0xb36d49, 0xe3bf85, 0x858e7c, 0x618794, 0x662e34];

// Fit the furnishings to the wall shelves. Everything in an open cell stays
// flat, so the art never hides a shortcut or blocks the escort cart.
export function fitInterior(b: Building, floor: Pieces, wall: Pieces, light: Pieces,
  side: number, front: number, unit: number, glow: number) {
  const random = createRng(b.id + 2049);
  const sx = side - unit, sz = front - unit;
  const left = -sx + unit / 2;
  const label = (x: number, z: number, w: number, d: number, color: number, yaw = 0, y = .055) =>
    floor.box(x, y, z, w, .012, d, color, yaw);
  const medical = b.shop === 'clinic' || (!b.shop && b.ward === 1);
  const theatre = b.shop === 'diner' || (!b.shop && b.ward === 3);
  const freight = b.shop === 'garage' || (!b.shop && [0, 2, 6].includes(b.ward));
  for (let col = 0; col < b.w - 2; col++) {
    const x = left + col * unit;
    if (col === 0) continue; // leave a clear silhouette for the lost case
    if (b.shop === 'radio' || (!b.shop && b.ward === 8)) {
      wall.box(x, 1.17, -sz+.17, .88, .64, .23, ink);
      light.box(x, 1.17, -sz+.3, .74, .48, .04, col % 3 ? 0x396582 : glow);
      for (let i = 0; i < 4; i++) wall.box(x, 1+i*.105, -sz+.33, .75, .025, .01, ink);
    } else if (theatre && col % 2) {
      wall.box(x, 1.21, -sz+.19, 1.01, 1.68, .12, brass);
      wall.box(x, 1.21, -sz+.27, .93, 1.61, .055, 0x892a22);
      for (let i = 0; i < 5; i++) wall.box(x, 1.7-i*.22, -sz+.31, i < 2 ? .3 : .62, .097, .03, bone);
    } else {
      const size = freight ? .45 : medical ? .18 : .24;
      const count = Math.floor(1 / size);
      for (let i = 0; i < count; i++) {
        if (random() < .27) continue;
        const h = .17 + random()*.24, px = x + (i-(count-1)*.5)*size;
        const tint = medical ? (i % 2 ? 0x66aba8 : bone) : stock[Math.floor(random()*stock.length)]!;
        const y = (col % 2 ? .36 : .81) + h/2;
        wall.box(px, y, -sz+.23, size*.86, h, .25, tint);
        if (medical || freight) wall.box(px, y, -sz+.36, size*.78, .068, .025, medical ? 0x90372e : bone);
      }
    }
  }
  if (b.nest) {
    // Hairline red roots feed into the raised partitions and survive as scars.
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, length = 1.1 + random() * 2.1;
      const x = Math.cos(a), z = Math.sin(a);
      label(x*length*.5, z*length*.5, length, .115, 0x722e38, -a);
      label(x*length, z*length, .85, .07, 0xa63e34, .55-a, .063);
    }
  } else if (medical) {
    for (const sign of [-1, 1]) label(1.4*sign, 0, .14, sz*2, 0x629b98);
    label(0, 0, 2.12, .68, 0xabccc2);
    label(0, 0, .68, 2.12, 0xabccc2, 0, .058);
  } else if (theatre || b.shop === 'outfit') {
    const carpet = theatre ? 0x782f2a : 0x37494b;
    label(0, 0, 3.44, sz*2, carpet, 0, .043);
    for (const sign of [-1, 1]) {
      label(1.57*sign, 0, .07, sz*2, brass);
      label(1.36*sign, 0, .035, sz*2, brass);
    }
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * i / 2;
      label(.72*Math.cos(a), .72*Math.sin(a), .33, .33, 0xb58048, Math.PI/4);
    }
  } else if (freight) {
    for (const sign of [-1, 1]) {
      label(sign*1.25, 0, .083, sz*2, brass);
      for (let i = 0; i < 3; i++) label(.37*sign, i-1, .9, .145, 0xc9ac77, -.5*sign);
      for (let i = 0; i < 5; i++) label(sign*(sx-.61), -.9 + i*.46, .65, .19, brass, .52);
    }
  } else if (b.ward === 4 && !b.shop) {
    // The square's clocks all agree, even the one inlaid in the lobby floor.
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI/6;
      label(Math.cos(a)*1.57, Math.sin(a)*1.57, i%3 ? .18 : .37, .1, brass, -a);
    }
    label(0, -.62, .075, 1.36, bone);
    label(-.22, .38, .134, .92, brass, -Math.PI/6);
  } else {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI/12;
      label(-Math.cos(a)*1.48, -Math.sin(a)*1.48, .12, .32, glow, -a);
      label(Math.cos(a)*1.48, Math.sin(a)*1.48, .12, .32, glow, -a);
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = (random()-.5)*(sx-.48)*2, z = (random()-.5)*(sz-.44)*2;
    if (Math.abs(x) < 1.5) continue;
    label(x, z, .23, .32, paper[i%4]!, random()*Math.PI, .069+i*.001);
  }
}

// Two batches. First the outer plaster cracks, then the roof buckles and
// exposes its underlay. Hide the roof batch along with the roof on entry.
export function fractureScars(b: Building, facade: Pieces, roof: Pieces, side: number, front: number, h: number) {
  const rng = createRng(9201 + b.id);
  for (const sign of [-1, 1]) {
    for (const face of [-1, 1]) {
      const x = sign * (side - 1.95);
      const z = face * (front + (face > 0 ? .13 : .05));
      let dx = 0;
      for (let i = 0; i < 6; i++) {
        const dy = (h-.36)/6, y = h-.23-dy*(i+.5);
        const step = (rng()*.35+.055) * (i%2 ? 1 : -1);
        const a = Math.atan2(step, dy), length = Math.hypot(step, dy)+.065;
        facade.box(x+dx+step*.5, y, z, .085, length, .036, 0x100e11, 0, 0, a);
        facade.box(x+dx+step*.5+.055, y, z-.006*face, .037, length, .028, 0x967660, 0, 0, a);
        if (i === 2 || i === 4) facade.box(x+dx+.22, y, z, .07, .63, .022, ink, 0, 0, -.8);
        dx += step;
      }
    }
    const x = side*sign;
    for (let j=0; j<5; j++) {
      facade.box(x+.09*sign, h*(j+.5)/5, -1.6 + (j%2)*.1, .07, h*.27, .095, 0x101319, 0, (j%2 ? .44 : -.44));
    }
    for (let i = 0; i < 9; i++) {
      const x = (rng()-.5) * 2.4, z = (front-1.36)*sign + (rng()-.5)*1.4;
      roof.box(x, h+.212, z, rng()+.24, .095, .78, 0x111820, rng()-.5);
      roof.box(x-.095, h+.274, z+.18, .58, .105, .34, i%2 ? 0x595858 : 0x7f7770, rng()*2, rng()*.5);
    }
    for (let i=0; i<5; i++) roof.box(i*.43-1, h+.28, (front-1.3)*sign, .045, .058, 1.46, 0x744c37, -.2);
  }
}
