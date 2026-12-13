// ImageGen source sheets are 4 × 3. Cut at the dark gutters, which vary a
// little from the mathematical grid: keep the tassels, flames and ink flecks.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const sheets = [
  ['supplies', [362, 724, 1076], [360, 706], [
    'med_spray', 'frag_grenade', 'flare_stick', 'seal_talisman',
    'paper_substitute', 'energy_shield', 'dew', 'earbuds',
    'antidote', 'espresso', 'spark_cell', 'snow_globe',
  ]],
  ['field-kit', [360, 716, 1086], [352, 722], [
    'duck', 'hourglass', 'hotpot', 'rain_ticket',
    'iou', 'broom', 'occult_enchant_module', 'blood_capacitor',
    'acoustic_suppressor', 'adrenaline_overclock', 'spirit_conduit', 'armor_pierce_core',
  ]],
  ['relics', [358, 724, 1086], [352, 718], [
    'spring_shoes', 'second_heart', 'roll_call', 'red_thread',
    'soul_jar', 'first_stamp', 'thorn_coat', 'coupon_book',
    'jade_guard', 'lucky_coin', 'broken_watch', 'oven_mitts',
  ]],
  ['lineages', [362, 722, 1088], [362, 714], [
    'mortal', 't_virus_basic', 'vampire_fledgling', 'maoshan_initiate',
    'stone', 'swift', 'phoenix', 'dreamer',
    'salvager', 'cat', 'advisor', 'gene',
  ]],
  ['arts', [362, 722, 1092], [356, 718], [
    'recess', 'spring_wind', 'recall', 'mirror',
    'gale', 'night_watch', 'vortex', 'borrow_time',
    'courier', 'canteen', 'techniques', 'trophy',
  ]],
  ['equipment', [362, 726, 1080], [352, 708], [
    'pistol_9mm', 'shotgun_pump', 'fire_axe', 'vibro_blade',
    'cinnabar_revolver', 'peachwood_sword', 'pan', 'fan',
    'lantern', 'brush', 'disco', 'sunwheel',
  ]],
];

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = root + 'public/assets/icons/';
mkdirSync(out, { recursive: true });
const ids = new Set();
for (const [sheet, columns, rows, names] of sheets) {
  const png = root + 'art/icons/' + sheet + '.png';
  const header = readFileSync(png);
  if (header.readUInt32BE(16) !== 1448 || header.readUInt32BE(20) !== 1086 || names.length !== 12) {
    throw new Error('Check sheet dimensions and grid for ' + sheet);
  }
  const xs = [0, ...columns, 1448], ys = [0, ...rows, 1086];
  names.forEach((id, i) => {
    if (ids.has(id)) throw new Error('Duplicate icon ' + id);
    ids.add(id);
    const c = i % 4, r = Math.floor(i / 4);
    const rect = [xs[c], ys[r], xs[c+1] - xs[c], ys[r+1] - ys[r]];
    execFileSync('cwebp', ['-quiet', '-q', '91', '-m', '6', '-sharp_yuv', '-crop', ...rect.map(String),
      '-resize', '352', '352', png, '-o', out + id + '.webp']);
  });
}
console.log('Packed ' + ids.size + ' inventory icons');
