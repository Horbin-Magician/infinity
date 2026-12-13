import { Pose } from './pose.mjs';
import { PI, TAU, sides, side, sin, cos, ramp, clamp, add } from './forms.mjs';

const gaits = {
  zombie: [1.4, 2.6, 1.02, 0.74],
  tyrant: [1.53, 3.3, 1.22, 0.83],
  automaton: [1.43, 3.1, 0.96, 0.62],
  rival: [1.66, 4.3, 0.88, 0.48],
  bride: [1.6, 3.6, 2.68, 1.61],
  wraith: [1.38, 3.2, 2.13, 1.42],
  stalker: [1.75, 4.5, 0.67, 0.36],
};
const arc = (t, a, high, b) => ramp(a, high, t) * (1 - ramp(high, b, t));
const tag = (role) => (['rival', 'tyrant', 'bride'].includes(role) ? 0.42 : 0.28);

function cue(model, name, t, duration) {
  const id = model.spec.id,
    run = name.startsWith('Run'),
    walk = name.startsWith('Walk'),
    moving = run || walk;
  const phase = t * TAU,
    beat = sin(phase),
    sway = cos(phase),
    lift = sin(phase * 2 - 0.55);
  const wind = name === 'Punch' ? arc(t * duration, 0, tag(id) * 0.62, tag(id) * 0.97) : 0;
  const strike = name === 'Punch' ? arc(t * duration, tag(id) * 0.62, tag(id), duration) : 0;
  const recoil = name === 'Fire' ? arc(t, 0, 0.25, 1) : 0;
  const hit = name === 'HitReact' ? arc(t, 0, 0.25, 1) : 0;
  const fall = name === 'Death' ? ramp(0.06, 0.93, t) : 0;
  const evade = name === 'Dash' ? arc(t, 0, 0.41, 1) : 0;
  const charge = name === 'Charge' ? ramp(0, .74, t) : 0;
  const launch = name === 'Charge' ? ramp(.78, 1, t) : 0;
  const focus = name === 'Focus_Gun' ? ramp(0, .60, t) : 0;
  const veil = name === 'Veil' ? ramp(0, .81, t) : 0;
  return { id, name, t, run, walk, moving, phase, beat, sway, lift, wind, strike, recoil, hit, fall, evade,
    charge, launch, focus, veil };
}

// The feet travel backwards at the true ground speed throughout the planted
// interval. A cubic swing brings them forward with a soft toe-off and landing.
function stepPath(phase, stride, stance, clearance) {
  const u = phase - Math.floor(phase),
    v = clamp((u - stance) / (1 - stance));
  const z = (stance * 0.5 - u + ramp(0, 1, v)) * stride;
  return [z, clearance * sin(v * PI) ** 2, v];
}

function walking(p, c) {
  const { id, run, moving, beat, sway, lift, wind, strike, hit, fall, evade, recoil, phase, name } = c;
  const { charge, launch, focus } = c;
  const heavy = id === 'tyrant',
    k = id === 'rival',
    rigid = id === 'automaton',
    sick = id === 'zombie';
  const [slow, fast, time, quick] = gaits[id];
  const stride = ((run ? fast * quick : slow * time) * 1000) / p.model.spec.height;
  const lean = (sick ? 11 : heavy ? 6 : rigid ? 0 : 2) + (moving ? (run ? 9 : 3) : 0);
  const drop = moving ? (run ? 43 : 22) + (3.6 - lift * (run ? 9 : 6)) : 6 + 3 * sway;
  // Pelvis turns with the advancing foot. The opposite shoulder leads by
  // counter-rotating the chest. The shorter running stance peaks earlier.
  const leadFoot = cos(phase + (run ? 0.46 : 0.12));
  const twist = moving ? leadFoot * (run ? 12 : 9) : sway * 2.5;
  const heft = heavy ? 0.58 : rigid ? 0.75 : 1;
  const chest = moving ? -twist * 1.12 * heft : twist * 0.84 * heft;
  const slump = fall * (k ? 84 : 93);
  p.shift(
    'Hips',
    moving ? -8 * beat : sway * 2,
    -drop - wind * 42 - hit * 25 - evade * 91 - charge * 69 + launch * 28 - focus * 31,
    wind * -28 + strike * 46 + hit * -32 + evade * 24 - charge * 56 + launch * 113 - focus * 14
  );
  p.turn('Hips', -slump, twist * 0.29 - 9 * strike, heft * beat * (moving ? 2.7 : 1) + fall * 7 + evade * 26);
  p.turn(
    'Torso',
    lean + heft * sway * 1.6 - wind * 13 + strike * 19 - hit * 22 + fall * 7 + evade * 24 - recoil * 7 +
      charge * 14 + launch * 12 + focus * 11,
    chest + wind * 24 - strike * 29 + hit * 14 - evade * 32 + charge * 16 - launch * 25 - focus * 16,
    heft * (sick ? 4 + beat * 3 : -beat * 2) + wind * 6 - hit * 6 - evade * 53 + charge * 5 - focus * 6
  );
  const counter = moving ? -(chest + twist * 0.29) : -0.83 * twist;
  p.turn('Neck', -lean * 0.28 + 1.3 * beat - 10 * hit + fall * 13 - charge * 13 - focus * 9,
    counter * 0.42 - charge * 12 + launch * 19 + focus * 14, (sick ? -4 : 0) + focus * 15);
  p.turn(
    'Head',
    -lean * 0.38 + sway * 2 + 5 * wind - 13 * hit + 6 * fall + evade * 9,
    counter * 0.58 + beat * 4 - 8 * wind + strike * 13,
    (sick ? -10 : 0) + 2.7 * beat + 16 * hit - 23 * fall
  );
  for (const s of sides) {
    const a = side(s);
    if (name === 'Death') {
      // Fold at the knees early, then extend as the torso meets the floor.
      const fold = arc(c.t, 0, 0.43, 0.98);
      p.turn('UpperLeg' + a, -57 * fold - 11 * fall, 7 * s * fall, s * (9 * fall + 7 * fold));
      p.turn('LowerLeg' + a, 98 * fold + 12 * fall);
      p.turn('Foot' + a, 14 * fold + 14 * fall);
    } else {
      const [z, y, air] = moving
        ? stepPath(c.t + (s > 0 ? 0.5 : 0), stride, run ? 0.384 : 0.555, run ? (rigid ? 93 : 122) : 52)
        : [0, 0, 0];
      const names = ['UpperLeg' + a, 'LowerLeg' + a, 'Foot' + a],
        goal = p.rest(names[2]);
      goal.x += s * (evade * 74 + (moving ? -5 : 4));
      goal.y += y;
      goal.z += z + s * (strike * 55 + evade * 35 + (sick ? 15 : 0));
      p.reach(names, goal, [s * 0.15, 0, 1], [sin(air * TAU) * (run ? 19 : 9), s * 7, 0]);
    }
    const tip = 10 + 3 * sin(phase + s * 0.72);
    // The front panels follow the advancing thigh. The back pair lags.
    const thigh =
      (-2 * Math.atan2(p.frame.get('UpperLeg' + a).rotation.x, p.frame.get('UpperLeg' + a).rotation.w) * 180) /
      PI;
    p.turn(
      'Panel' + a,
      -Math.max(0, thigh) * 0.74 - 4 * strike + 4 * fall,
      s * tip * 0.56,
      s * (3 + Math.max(0, thigh) * 0.17 + 2 * beat)
    );
    p.turn(
      'Tail' + a,
      (moving ? (run ? 25 : 12) : 3) + 4 * sin(phase * 2 + s * 0.7) + hit * 9 + 18 * evade - 11 * fall,
      s * tip,
      s * (4 + 4 * sway + 9 * evade)
    );
    const lead = s < 0 ? 1 : 0.35;
    const swing = (moving ? -(run ? 33 : 21) * cos(phase + (run ? 0.24 : -0.08)) : 5 * beat) * s * heft;
    p.turn(
      'UpperArm' + a,
      (sick ? -19 : 2) + swing + lead * (62 * wind - 88 * strike) - hit * 36 + fall * (s < 0 ? 23 : -15) +
        charge * (s * 32 - 9) - launch * s * 56,
      s * (sick ? 12 : 5) + wind * 11 - strike * 24,
      s * (4 + heft * 2 * sway + wind * 38 + strike * 13 + hit * 22 + fall * 51 + charge * 23)
    );
    p.turn(
      'LowerArm' + a,
      -7 - (run ? 28 : 0) - (sick ? 9 : 0) - wind * 62 * lead + strike * 6 + hit * 5 - 12 * fall - charge * 48,
      s * 4 + strike * 21,
      -s * (sick ? 2 : 5)
    );
    p.turn('Hand' + a, 3 * sin(phase + s) + hit * 8, 5 * s, -s * (3 + fall * 11));
  }
  if (sick) {
    p.turn('Vials', 4 + beat * 6 + wind * 8 - strike * 24, 3 * beat, sway * 7);
    p.turn('Bandage', -13 * sway + 22 * strike, -13 * beat, -5 + sway * 8);
  }
  if (heavy) p.scale('weakspot', 1 + beat * 0.014 + wind * 0.112 + hit * 0.09 + charge * .17);
  if (rigid) {
    const angle = 360 * c.t;
    p.turn('WindingKey', 0, 0, angle);
    p.turn('DriveWheel', 0, 0, angle);
    p.turn('Escapement', 0, 0, -2 * angle);
  }
  if (k) {
    p.turn('Pony', 4 + 8 * sway + (moving ? 13 : 0) + 16 * hit, 6 * beat, 4 * beat - evade * 18);
    p.turn(
      'Cape',
      2 + 6 * beat + (moving ? 15 : 0) + 14 * evade,
      4 * sway + 12 * strike,
      4 + 5 * sway + 7 * wind
    );
    p.turn('CapeEnd', 5 * sway + evade * 27 + strike * 14, 9 * beat, 5 * beat + 9 * evade);
    for (const s of sides)
      p.turn(
        'Ribbon' + side(s),
        (moving ? 14 : 2) + s * 7 * sway,
        9 * beat,
        4 * sin(phase + 2 * s) + evade * 28
      );
    if (name.endsWith('_Gun') || ['Fire', 'Dash', 'Punch'].includes(name)) kGrip(p, c);
  }
  p.ground();
}

function kGrip(p, c) {
  const { run, beat, sway, evade, recoil, strike, wind } = c;
  // Keep the two wrists on the same prop frame through the whole gait.
  const torso = p.world('Torso').p;
  const bob = (run ? 11 : 3) * sway;
  const base = [
    -62 + evade * 47 + 22 * c.focus,
    torso.y + 73 + bob * (1 - c.focus) - evade * 37 + strike * 32 + 14 * recoil + 68 * c.focus,
    torso.z + 163 + 10 * beat * (1 - c.focus) - recoil * 17 + strike * 66 - wind * 40 + c.focus * 34,
  ];
  const angle = run ? 13 * sway + 12 : (-1 + 3 * beat) * (1 - c.focus) - evade * 36 - 12 * recoil;
  const yaw = run ? 12 : 3 * (1 - c.focus) + wind * 24 - strike * 9;
  p.reach(['UpperArmR', 'LowerArmR', 'HandR'], base, [-1, -2, -0.36], [angle, yaw, 0]);
  const reach = 119,
    a = (angle * PI) / 180,
    b = (yaw * PI) / 180;
  p.reach(
    ['UpperArmL', 'LowerArmL', 'HandL'],
    add(base, [56 + reach * sin(b), -23 - reach * sin(a), reach * cos(a) * cos(b)]),
    [0.68, -1, -0.65],
    [48, yaw - 44, 65]
  );
}

function floating(p, c) {
  const { id, run, moving, beat, sway, wind, strike, hit, fall, phase } = c;
  const { veil } = c;
  const close = c.name === 'Veil' ? ramp(.71, 1, c.t) : 0;
  const bride = id === 'bride',
    force = run ? 1 : moving ? 0.6 : 0;
  const bow = force * (bride ? 5 : 13) + hit * -17 + strike * 16 - wind * 9;
  p.shift('Hips', beat * 12, 0, -25 * wind + 71 * strike - 22 * hit);
  p.turn('Hips', 1.5 * sway, 4 * beat - 12 * strike + fall * 63, 1.6 * beat);
  p.turn('Torso', bow - 2 * sway + fall * 22 - 8 * veil + 19 * close,
    wind * 11 - strike * 18 + beat * 3 + 24 * veil - 38 * close, hit * 11);
  p.turn('Neck', -bow * 0.27 + beat * 2, -3 * sway, 2 * beat);
  p.turn(
    'Head',
    (bride ? -2 : 6) - bow * 0.38 + hit * -23 + 8 * wind + fall * 29,
    beat * 6 + wind * 10 - 20 * veil + 29 * close,
    (bride ? 3 : 8) * sway + hit * 9 + 19 * fall + 18 * veil
  );
  for (const s of sides) {
    const a = side(s),
      wave = sin(phase + s * 0.78);
    p.turn('Panel' + a, 2 * wave + force * 5 - 6 * strike, 2 * wave, s * (2 + 3 * force + fall * 9));
    p.turn(
      'Tail' + a,
      2 * wave + force * 17 + 11 * strike,
      3 * sway,
      s * (3 + 2 * beat + 6 * force + 14 * fall)
    );
    p.turn(
      'Train' + a,
      4 * wave + force * 21 + 12 * strike - 4 * wind + 19 * veil,
      5 * wave,
      s * (3 + 5 * sway + fall * 17)
    );
    p.turn('TrainEnd' + a, 5 * sway + force * 14 + 18 * hit, 6 * beat, s * (9 * wave + 11 * wind));
    p.turn('Knot' + a, 3 * wave - 9 * strike, 4 * sway, 4 * wave);
    p.turn('Pendulum' + a, 4 * beat + force * 11 + 13 * hit + 15 * close,
      6 * sway, 5 * wave - 14 * hit - 17 * veil + 19 * close);
    const reach = bride ? 0.83 - s * 0.16 : 1;
    p.turn(
      'UpperArm' + a,
      -7 + wave * 7 - force * (bride ? 22 : 42) - wind * 12 - strike * 65 * reach + hit * 12 + fall * 39 -
        (27 + 14 * s) * veil - 42 * close,
      s * (force * 10 + wind * 19 + strike * 28),
      s * (6 + 3 * beat + force * 9 + wind * 46 - strike * 4 + hit * 13 + fall * 41 + 64 * veil - 57 * close)
    );
    p.turn(
      'LowerArm' + a,
      -4 + wave * 6 - wind * 40 + strike * 7 - 13 * hit - 26 * veil - 13 * close,
      5 * s * beat,
      -s * (3 + wind * 6)
    );
    p.turn('Sleeve' + a, 6 * wave + 12 * force + 22 * strike + 42 * veil + 23 * close,
      5 * beat, s * (6 * sway - 43 * veil + 36 * close));
    p.turn('Hand' + a, 6 * beat + strike * 31 - wind * 38, -11 * s * wave, -14 * s * sway);
  }
  if (fall) p.scale('Hips', 1 + 0.09 * fall, 1 - 0.82 * fall, 1 + 0.09 * fall);
  p.ground((1 - fall) * (bride ? 12 + 9 * sway : 39 + 24 * sway) + 29 * wind + 49 * veil);
}

function scuttle(p, c) {
  const { run, moving, beat, sway, lift, wind, strike, hit, fall, t } = c;
  const [slow, fast, time, quick] = gaits.stalker;
  const length = (run ? fast * quick : slow * time) * 1000;
  p.shift(
    'Hips',
    moving ? 15 * sway : 0,
    (moving ? lift * 22 : sway * 8) - wind * 64 + strike * 27,
    -62 * wind + 83 * strike
  );
  p.turn('Hips', 3 * sway + 5 * wind - 8 * hit, 3 * beat, beat * (moving ? 4 : 1) - fall * 4);
  p.turn('Torso', -3 * beat + 17 * wind - 6 * strike - 14 * hit, 6 * sway, 3 * beat + fall * 4);
  p.turn('Crest', -7 * beat - 16 * wind + 31 * hit - fall * 42, 2 * beat, 5 * sway);
  p.turn('Neck', -4 * beat - 23 * wind + 13 * strike, -4 * sway, 0);
  p.turn('Head', 6 * beat + 6 * strike - 15 * hit - 29 * fall, -2 * sway, 2 * beat);
  for (const s of sides) {
    const a = side(s);
    p.turn(
      'Jaw' + a,
      6 * beat - 14 * wind + 9 * strike - 28 * fall,
      s * (3 + 3 * sway + wind * 38 + hit * 15),
      -8 * s
    );
    for (let i = 0; i < 3; i++) {
      const suffix = a + i;
      const [z, y, air] = moving
        ? stepPath(t + ((s > 0 ? i + 1 : i) % 2) * 0.5, length, run ? 0.39 : 0.54, run ? 126 : 81)
        : [0, 0, 0];
      const names = ['Coxa' + suffix, 'Shin' + suffix, 'Claw' + suffix];
      const goal = p.rest(names[2]);
      goal.x += s * (air > 0 ? sin(PI * air) * 28 : 0);
      goal.z += z * 0.69;
      goal.y += y + (i === 0 ? wind * 136 + strike * 55 : 0);
      if (fall) {
        p.turn(names[0], -s * 7 * fall, 12 * fall * (i - 1), -s * fall * 32);
        p.turn(names[1], 15 * (i - 1) * fall, -s * 19 * fall, s * fall * 84);
        p.turn(names[2], -19 * fall, 0, s * fall * 107);
      } else {
        p.reach(names, goal, [0.52 * s, 1, 0.15 * (1 - i)], [11 * sin(air * PI), 0, s * 4 * sin(air * PI)]);
      }
      if (i !== 1) p.turn('Tie' + suffix, 9 * beat + 14 * wind + fall * 64, 7 * s * sway, 9 * beat);
    }
  }
  p.ground();
}

export function timing(id) {
  return { gait: gaits[id].slice(0, 2), windup: tag(id) };
}
export function motion(model) {
  const { id } = model.spec,
    [, , walkTime, runTime] = gaits[id];
  const lengths = {
    Idle: 2.66,
    Walk: walkTime,
    Run: runTime,
    Punch: tag(id) + 0.27,
    HitReact: 0.35,
    Death: id === 'bride' || id === 'wraith' ? 1.54 : 0.83,
  };
  if (id === 'rival')
    Object.assign(lengths, { Idle_Gun: 2.66, Walk_Gun: walkTime, Run_Gun: runTime, Dash: 0.39,
      Fire: 0.25, Focus_Gun: 0.58 });
  if (id === 'tyrant') lengths.Charge = .7;
  if (id === 'bride') lengths.Veil = .85;
  return Object.entries(lengths).map(([name, duration]) => {
    const planted = !['bride', 'wraith'].includes(id) && /^(Run|Walk)/.test(name);
    const count = planted ? 40 : name === 'HitReact' || name === 'Fire' ? 10 : name === 'Dash' ? 12 : 20;
    const poses = [];
    for (let i = 0; i <= count; i++) {
      const p = new Pose(model);
      const animate = id === 'stalker' ? scuttle : id === 'bride' || id === 'wraith' ? floating : walking;
      animate(p, cue(model, name, i / count, duration));
      poses.push(p.frame);
    }
    return { name, duration, frames: poses };
  });
}
