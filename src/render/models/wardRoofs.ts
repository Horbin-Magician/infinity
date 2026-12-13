import type { Building } from '@/core/city/CityMap';
import type { Pieces } from './cityBuildings';

const ink = 0x1b2431, rail = 0x516678, white = 0xdad9cc, bronze = 0xde933a;
const warning = 0xff523c, mint = 0x7be6d1, brass = 0xffcb72;

function container(top: Pieces, x: number, y: number, z: number, color: number) {
  top.box(x, y+.67, z, 3.3, 1.28, 1.45, color);
  for (const d of [-1,1]) {
    top.box(x, y+1.3, z+d*.69, 3.32, .07, .1, ink);
    top.box(x+d*1.62, y+.69, z, .09, 1.3, 1.44, rail);
    for (let i=0; i<12; i++) top.box(x-1.4+i*.25, y+.67, z+d*.73, .075, 1.09, .045, rail);
  }
}

function mast(top: Pieces, light: Pieces, x: number, y: number, z: number, height: number) {
  const r = height * .115;
  for (const d of [-1,1]) {
    top.box(x+d*r*.52, y+height/2, z, .15, height, .15, white, 0, 0, d*.1);
    top.box(x, y+height*.36, z, .095, height*.73, .11, 0x99483e, 0, 0, d*.25);
    top.box(x, y+height*.75, z+d*.5, 1.6, .08, .13, rail);
    top.box(x+d*.66, y+height*.75, z, .13, .67, 1.09, white);
    top.box(x, y+height*.54, z, 1.6, .12, .48, 0xa6543d);
  }
  top.box(x, y+height*.75, z, .09, height*.94, .09, rail);
  light.box(x, y+height*1.22, z, .16, .2, .16, warning);
  light.box(x, y+height*.54, z+.25, 1.57, .065, .055, warning);
}

// All the landmarks fit on one plot. The roof, its lights and its sign share
// the same cutaway and collapse transforms as the walls below them.
export function wardRoof(ward: number, top: Pieces, light: Pieces, y: number) {
  switch (ward) {
    case 0: { // Port crane, double rails, counterweight and a suspended hook.
      for (const sign of [-1,1]) {
        top.box(sign*4.4, y+.14, 0, .5, .29, 6.9, ink);
        for (const back of [-1,1])
          top.box(sign*4.4, y+1.72, back*.78, .31, 3.75, .33, bronze, 0, -back*.44);
        top.box(0, y+3.57, sign*.65, 11.9, .52, .25, bronze);
        light.box(sign*5.83, y+3.94, .58, .16, .22, .16, warning);
        top.box(1+sign*.3, y+2.5, 0, .05, 2.1, .05, ink);
      }
      top.box(-3, y+3.92, 0, 1.9, 1.1, 1.6, ink);
      light.box(-3, y+4.05, .81, 1.5, .39, .05, brass);
      top.box(1, y+3.5, 0, 1.35, .68, 1.7, rail);
      top.box(1, y+1.43, 0, .84, .28, .48, bronze);
      container(top, -2, y, 2, 0x944835);
      container(top, 2, y, -2.4, 0x357279);
      break;
    }
    case 1: { // A lit hospital landing pad.
      top.box(0,y+.11,0,8,.22,8,0x39575b);
      for (let i=0; i<32; i++) {
        const a = i * Math.PI/16;
        const x = Math.cos(a), z = Math.sin(a);
        top.box(x*3.29, y+.24, z*3.29, .14, .042, .66, white, -a);
        if (!(i%4)) light.box(x*3.72, y+.27, z*3.72, .18,.15,.18,mint);
      }
      for (const d of [-1,1]) top.box(d*.92, y+.24, 0, .56, .05, 3.67, white);
      top.box(0,y+.24,0,1.4,.05,.55,white);
      for (const d of [-1,1]) {
        top.box(d*5.36,y+1,2,1.9,2,.58,ink);
        light.box(d*5.36,y+1,2.32,1.48,.48,.06,warning);
        light.box(d*5.36,y+1,2.32,.48,1.48,.07,warning);
      }
      break;
    }
    case 2: { // Striped stacks and the high voltage bus.
      for (let i=0;i<3;i++) {
        const x = -3.6 + i*3.6;
        top.box(x,y+.83,.8,2.4,1.55,5.5,rail);
        for (let j=0; j<10; j++) top.box(x,y+1.1,.38+j*.31,2.6,1.37,.12,ink);
        for (let j=0;j<5;j++) top.box(x,y+1.85+j*.82,-1.6,1.35,.83,1.35,j%2 ? white : 0xb74636);
        top.box(x,y+5.64,-1.6,1.51,.23,1.51,ink);
        light.box(x,y+5.71,-.83,1.42,.08,.08,warning);
        for (let j=0;j<3;j++) top.box(x,y+2+j*.22,2,.45,.12,.45,0xe6ad61);
      }
      top.box(0,y+2.6,2,8.5,.08,.08,bronze);
      break;
    }
    case 3: { // Tiered cinema marquee and a sunburst.
      for (let i=-3;i<=3;i++) {
        const height = 3.1 - Math.abs(i)*.54;
        top.box(i*1.28,y+height/2,.7,1.2,height,3.9,0x923c38);
        for (const k of [-1,1]) light.box(i*1.28+k*.38,y+height/2,2.67,.055,height,.06,brass);
        light.box(i*1.28,y+height,2.67,1.2,.055,.055,warning);
      }
      for (let i=0;i<10;i++) {
        const roll = i*Math.PI/5;
        light.box(Math.sin(roll)*.79,y+3.14+Math.cos(roll)*.79,2.82,.09,1.39,.09,brass,0,0,-roll);
      }
      break;
    }
    case 5: { // Glasshouse panes slope towards a long ridge.
      for (const d of [-1,1]) {
        top.box(0,y+.78,d*2.71,9.25,1.5,.15,0x348575);
        light.box(0,y+.93,d*2.8,8.96,.36,.05,0x53b9ac);
        for (let i=-4;i<=4;i++) {
          top.box(i,y+2.15,d*1.42,.96,.13,3.08,0x448990,0,d*.46);
          top.box(i+.48,y+2.2,d*1.42,.074,.13,3.08,white,0,d*.46);
          top.box(i+.48,y+.78,d*2.84,.065,1.46,.06,white);
        }
      }
      top.box(0,y+2.97,0,9.58,.18,.2,white);
      break;
    }
    case 6: {
      for (let i=0; i<3; i++) {
        for (const d of [-1,1]) container(top, d*2.13, y, i*2.25-2.25, [0x357779,0xce7843,0x9b3d31][(i+d+1)%3]!);
      }
      container(top, -2.13, y+1.35, 0, 0x5e8d74);
      container(top, 2.13, y+1.35, -2.25, 0xd3a34b);
      for (const d of [-1,1]) light.box(d*5.7, y+.07, 0, .16,.06,7,brass);
      break;
    }
    case 7: { // Residential roof terrace, clothes lines and hot water tanks.
      for (const d of [-1,1]) {
        top.box(d*4.1,y+1.24,1.4,.12,2.44,.12,rail);
        top.box(d*2.63,y+.47,-2,4.53,.6,2.39,ink,0,.34);
        for (let i=-4;i<=4;i++) top.box(d*2.63+i*.48,y+.8,-1.9,.39,.12,2.16,0x527792,0,.34);
        top.box(d*2.6,y+1.34,-3,4.4,.71,.72,white);
      }
      top.box(0,y+2.33,1.4,8.36,.034,.034,white);
      for(let i=0; i<6; i++) top.box(i*1.13-2.87,y+1.67,1.42,.86,1.33,.065,
        [0xcc774a,white,0x428289][i%3]!,0,.1*i-.25);
      light.box(0,y+2.46,1.4,.29,.17,.25,brass);
      break;
    }
    case 8: {
      mast(top,light,0,y,0,5);
      for (const d of [-1,1]) {
        top.box(d*3.65,y+.54,.9,1.91,.84,2.15,rail);
        top.box(d*3.65,y+1.54,.9,.21,1.52,.22,white);
        for (let j=-3; j<=3; j++)
          top.box(d*3.65+j*.38,y+2+j*j*.06,.9,.42,.15,2.55-Math.abs(j)*.38,white,0,0,j*.26);
        top.box(d*3.65,y+2.54,.9,.08,1.14,.08,ink);
        light.box(d*3.65,y+3.16,.9,.24,.21,.24,warning);
      }
    }
  }
}

export function shopRoof(b: Building, top: Pieces, light: Pieces, y: number) {
  if (b.shop === 'clinic') {
    top.box(.98,y+.4,.62,3.1,.47,3.1,0xe8ded0);
    light.box(.98,y+.65,.62,2.5,.046,.69,warning);
    light.box(.98,y+.65,.62,.69,.052,2.5,warning);
  } else if (b.shop === 'garage') {
    container(top, .67,y,.5,0xc8703c);
  } else if (b.shop === 'radio') {
    mast(top, light, 1.15,y,.93,2.76);
  } else if (b.shop === 'diner') {
    for (const x of [.25,1.62]) {
      top.box(x,y+.8,.98,.9,1.48,.91,0x9a614a);
      top.box(x,y+1.6,.98,1.17,.22,1.17,rail);
      top.box(x,y+1.73,.98,.71,.05,.7,ink);
    }
  } else {
    top.box(1.15,y+.13,.46,3,.24,2.45,ink);
    for (let i=0; i<4; i++) top.box(.16+i*.68,y+.28,.46,.59,.08,2.2,0x4c707e);
  }
}

// Street-level features stay readable when a roof is above the camera.
// Their footprint hugs the blocked perimeter, leaving entrances unobstructed.
export function streetFront(b: Building, wall: Pieces, light: Pieces, side: number, front: number, h: number, glow: number) {
  const z = front + .12;
  const edge = side - .74;
  for (const d of [-1,1]) {
    const x = d*edge;
    if (b.ward === 0 || b.ward === 6) {
      const dock = b.ward === 0;
      // Bollards and hazard striping around the loading bays.
      wall.box(x,h/2,z,.82,h,.12,ink);
      for (let j=0;j<5;j++) wall.box(x,.3+j*h*.19,z+.1,.74,.18,.14,
        dock ? j%2 ? white : 0xcd4e36 : bronze,0,0,d*.38);
      wall.box(x,.34,z+.23,.33,.7,.38,rail);
      wall.box(x,.72,z+.23,.52,.12,.41,ink);
    } else if (b.ward === 3) {
      wall.box(x,h-.2,z+.28,.09,.12,.76,ink);
      light.box(x,h-.67,z+.59,.46,.65,.46,0xff5332);
      for (const n of [-1,1]) wall.box(x,h-.67+n*.32,z+.59,.49,.08,.49,bronze);
      light.box(x,h-1.23,z+.6,.06,.36,.06,brass);
      wall.box(x,h*.5,z,.3,h,.18,0xa4362b);
    } else if (b.ward === 5 || b.ward === 7) {
      // Planters, with separate hanging fronds for the school greenhouse.
      wall.box(x,.3,z+.03,1.23,.48,.59,0x8c5a48);
      for(let i=0;i<6;i++) {
        wall.box(x+i*.18-.46,.71+Math.sin(i)*.14,z+.14,.22,.56,.18,
          i%2 ? 0x46825e : 0x367566,0,0,(i-2.5)*.22);
      }
      wall.box(x,h*.69,z,.76,.88,.09,b.ward===5 ? 0x478486 : 0xa67055);
      light.box(x,h*.76,z+.065,.48,.05,.03,glow);
    } else {
      wall.box(x,h*.5,z,.46,h,.16,b.ward===4 ? 0xa5987a : ink);
      if (b.ward === 1) {
        wall.box(x,h*.61,z+.08,1.15,1.15,.19,ink);
        light.box(x,h*.61,z+.2,.92,.28,.06,mint);
        light.box(x,h*.61,z+.2,.28,.92,.07,mint);
      } else if (b.ward === 4) {
        for (let j=0;j<3;j++) {
          wall.box(x,.14+j*.15,z,.89-j*.14,.14,.38,rail);
          wall.box(x,h-.1-j*.12,z,.89-j*.15,.11,.38,0xb59465);
        }
        for(const k of [-1,1]) wall.box(x+.122*k,h*.51,z+.09,.035,h*.57,.04,ink);
      } else {
        for (let i=0;i<7;i++) light.box(x,h*.27+h*i*.083,z+.12,
          b.ward===2 ? .26 : .22+(i%4)*.14,.078,.07,i>=5 ? warning : glow);
        for (const k of [-1,1]) wall.box(x+.38*k,h*.5,z,.14,h,.14,rail);
      }
    }
    // A tinted number band wraps around both sides, visible from cross streets.
    const sx = side*d;
    wall.box(sx,h-.18,0,.23,.22,front*2,ink);
    for (let i=0; i<3; i++) light.box(sx+.13*d, h-.18, front-.83-i*.34,.065,.13,.18,glow);
  }
  if (b.plot !== 4) return;
  if (b.ward === 3) {
    // Cinema lightbox.
    wall.box(0,h-.08,z+.73,10,.46,2.06,0x8f3c2a);
    for(let i=0;i<30;i++) light.box(-4.74+i*.326,h-.11,z+1.78,.13,.125,.094,i%2 ? brass : 0xff835e);
  } else if (b.ward === 0 || b.ward === 6) {
    for (const d of [-1,1]) for (let i=0;i<6;i++)
      wall.box(d*(3.23+i*.52),.058,z+.46,.23,.04,.85,bronze,-.38);
  } else if (b.ward === 4) {
    // Fluted pilasters and a brass threshold on the clock square.
    for (const d of [-1,1]) {
      const x = d*2.39;
      wall.box(x,h/2,z,.46,h,.2,0x998b73);
      for(const k of [-1,1]) wall.box(x+k*.1,h/2,z+.117,.05,h-.17,.055,0x403e42);
      wall.box(x,.25,z,.73,.5,.33,rail);
      wall.box(x,h-.18,z,.71,.32,.29,0xb5976c);
    }
    for (let i=0;i<6;i++) wall.box(0,.051,z+i*.26,3.44,.022,.044,0xc79c61);
  } else {
    for (const d of [-1,1]) {
      wall.box(d*4.25,h+.18,front,4,.15,.3,rail);
      light.box(d*4.25,h+.17,front+.17,3.92,.065,.05,glow);
    }
  }
}
