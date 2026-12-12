import { clamp, sides, side } from './coordinates.mjs';

const { PI, cos, sin } = Math,
  TAU = PI * 2;
// The support phase advances in a straight line. Solve each knee analytically to
// plant the sole at a known height; all axes below use the character's rest frame.
function sampleKeys(k, p) {
  let i = 0;
  while (i < k.length - 2 && p > k[i + 1][0]) i++;
  const [t, a, d = 0] = k[i],
    [u, b, e = 0] = k[i + 1],
    f = clamp((p - t) / (u - t));
  return a + (b - a) * f * f * (3 - 2 * f) + (u - t) * (d * f * (1 - f) ** 2 - e * f * f * (1 - f));
}
const D2R = PI / 180,
  R2D = 1 / D2R;
const soleTips = [
  [99, -61],
  [99, 140],
  [90, -61],
  [90, 140],
  [98, 127],
];
function placeFoot(p, fast, drop) {
  const z = fast
    ? sampleKeys(
        [
          [0, 207, -1250],
          [0.34, -218, -1250],
          [0.49, -329, 0],
          [0.75, 40, 2220],
          [0.93, 269, 0],
          [1, 207, -1250],
        ],
        p
      )
    : sampleKeys(
        [
          [0, 191, -683],
          [0.56, -191, -683],
          [0.625, -218, 0],
          [0.82, 71, 1890],
          [0.966, 202, 0],
          [1, 191, -683],
        ],
        p
      );
  const lift = fast
    ? sampleKeys(
        [
          [0, 0],
          [0.34, 0],
          [0.455, 100, 980],
          [0.61, 209],
          [0.78, 126, -560],
          [0.933, 46, -440],
          [1, 0],
        ],
        p
      )
    : sampleKeys(
        [
          [0, 0],
          [0.56, 0],
          [0.69, 30, 165],
          [0.77, 41],
          [0.923, 19, -119],
          [1, 0],
        ],
        p
      );
  const pitch = fast
    ? sampleKeys(
        [
          [0, -4],
          [0.065, 0],
          [0.233, 0],
          [0.34, 20, 330],
          [0.49, 53],
          [0.63, 39, -230],
          [0.82, 1, -90],
          [0.945, -8],
          [1, -4],
        ],
        p
      )
    : sampleKeys(
        [
          [0, -5],
          [0.074, 0],
          [0.443, 0],
          [0.56, 11, 155],
          [0.66, 22],
          [0.8, 7, -128],
          [0.95, -8],
          [1, -5],
        ],
        p
      );
  const rad = pitch * D2R,
    dy = Math.max(...soleTips.map(([y, z]) => y * cos(rad) + z * sin(rad)));
  const grounded = 1423 - 601 - drop - dy - lift;
  const dz = z + 3;
  const l1 = Math.hypot(365, 17),
    l2 = Math.hypot(358, 18),
    dist = clamp(Math.hypot(grounded, dz), 20, l1 + l2 - 0.4);
  const rel = Math.atan2(-dz, grounded);
  const a =
    (rel - Math.acos(clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1)) + Math.atan2(17, 365)) *
    R2D;
  const b =
    (Math.acos(clamp((dist * dist - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)) -
      Math.atan2(17, 365) -
      Math.atan2(18, 358)) *
    R2D;
  return [a, b, pitch - a - b, z];
}
export function pose(t, run = 0) {
  const breath = sin(t),
    jogging = run > 0,
    fast = run > 0.8,
    loop = (t / TAU) % 1;
  const drop = fast
    ? sampleKeys(
        [
          [0, 49, 250],
          [0.155, 94],
          [0.31, 62, -350],
          [0.413, 28],
          [0.5, 49, 250],
        ],
        loop % 0.5
      )
    : jogging
      ? sampleKeys(
          [
            [0, 45],
            [0.07, 47],
            [0.28, 17],
            [0.5, 45],
          ],
          loop % 0.5
        )
      : 0;
  const q = {
    'Hips@': [jogging ? (fast ? 5 : 10) * sin(t + 0.16) : 0, drop + 3, 0],
    Hips: [0, 0, 0],
    Abdomen: [run * 7 - 0.49 * breath, 0, 0],
    Torso: [run * 6 - 0.62 * breath, (jogging ? -10 * run : 1.25) * cos(t + 0.32), -run * 1.6 * sin(t)],
    Neck: [-run * 6 + 0.53 * breath, 0, 0],
    Head: [-run * 4 + 1.05 * cos(t), jogging ? 7 * run * cos(t + 0.32) : 4 * sin(t), 0],
  };
  for (const s of sides) {
    const a = side(s),
      p = (loop + (s > 0 ? 0 : 0.5)) % 1,
      swing = cos(p * TAU + 0.29);
    const [thigh, knee, foot] = jogging ? placeFoot(p, fast, drop) : [0, 0, 0];
    q['UpperArm' + a] = [
      jogging ? (fast ? 15 + 34 * swing : 7 + 18 * swing) : 2 + 1.8 * breath,
      s * (jogging ? 5 - 6 * swing : 0),
      s * ((jogging ? -10 : -9) + cos(t) * 0.7),
    ];
    q['LowerArm' + a] = [jogging ? -(fast ? 58 : 21) + 8 * swing : -8 + breath, s * 7, s * -1];
    q['Hand' + a] = [1, -s * 4, 0];
    const curl = jogging ? (fast ? 1 : 0.55) : 0.3;
    q['Knuckle' + a] = [-11 * curl, s * 1, -s * 38 * curl];
    q['Fingertips' + a] = [-9 * curl, 0, -s * 52 * curl];
    q['Thumb' + a] = [16 * curl, s * 25 * curl, s * 11 * curl];
    q['UpperLeg' + a] = [thigh, 0, 0];
    q['LowerLeg' + a] = [knee, 0, 0];
    q['Foot' + a] = [foot, 0, 0];
    q['CoatFront' + a] = [jogging ? Math.min(-2, thigh - 4) : -1 + 0.5 * breath, 0, s * (1.35 + run * 2.5)];
    q['CoatBack' + a] = [
      jogging ? Math.max(6, thigh + 7) + 7 * run : 2 + 1.4 * cos(t),
      s * 2 * run,
      s * (1.4 + run * 2),
    ];
    for (let k = 1; k <= 3; k++)
      q['Wind' + k + a] = [
        sin(t - k * 0.75 + s * 0.4) * (jogging ? 5 : 3),
        run * (k === 1 ? 14 : 3) + sin(t - k + s * 0.5) * 3,
        cos(t - 0.85 * k) * 3,
      ];
  }
  return q;
}
