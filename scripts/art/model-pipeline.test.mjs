import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, it } from 'vitest';
import { checkTraveller, inspectModel, sha256 } from './inspect-model.mjs';
import { createStudy } from './traveller/study.mjs';
import { prepareViews } from './turnaround.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const hero = join(root, 'art/traveller');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const targets = readJson(join(hero, 'targets.json'));
const paths = [];
function scratch() {
  const path = mkdtempSync(join(tmpdir(), 'infinity-turnaround-'));
  paths.push(path);
  return path;
}
afterEach(() => {
  for (const path of paths.splice(0)) rmSync(path, { recursive: true, force: true });
});

it.each(['reference', 'projection'])(
  'packs just four %s PNGs in provider order without modifying them',
  (set) => {
    const source = join(hero, set),
      work = scratch();
    const plan = prepareViews(source, work);
    expect(plan.views.map((v) => v.direction)).toEqual(['front', 'left', 'back', 'right']);
    expect(readdirSync(join(work, 'images')).sort()).toEqual([
      '01-front.png',
      '02-left.png',
      '03-back.png',
      '04-right.png',
    ]);
    for (const { file, original, sha256: hash } of plan.views) {
      expect(sha256(readFileSync(join(source, original)))).toBe(hash);
      expect(sha256(readFileSync(join(work, 'images', file)))).toBe(hash);
    }
    expect(readJson(join(work, 'views.json'))).toEqual(plan);
    expect(prepareViews(source, scratch()).sha256).toEqual(plan.sha256);
  }
);

it('rejects duplicate images and out-of-frame calibration before a reference board is built', () => {
  const source = scratch(),
    front = '01-front.png';
  const setup = readJson(join(hero, 'reference/turnaround.json'));
  writeFileSync(join(source, front), readFileSync(join(hero, 'reference', front)));
  setup.views.left.file = front;
  writeFileSync(join(source, 'turnaround.json'), JSON.stringify(setup));
  expect(() => prepareViews(source, scratch())).toThrow(/完全相同/);
  setup.views.front.soleY = 9999;
  writeFileSync(join(source, 'turnaround.json'), JSON.stringify(setup));
  expect(() => prepareViews(source, scratch())).toThrow(/越界/);
});

it('keeps the optional provider drafts offline and consistent with the prepared inputs', () => {
  const dir = join(root, 'art/presets');
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort();
  const input = prepareViews(join(hero, 'reference'), scratch());
  const urls = input.views.map((v) => 'https://example.invalid/' + v.file);
  expect(files).toHaveLength(7);
  for (const file of files) {
    const data = JSON.stringify(readJson(join(dir, file)));
    expect(data).not.toMatch(/authorization|api[_-]?key|bearer /i);
    expect(data.match(/https?:[^"]+/g)).toEqual(
      file.startsWith('07-') ? ['https://example.invalid/approved-high.glb'] : urls
    );
  }
});

it.each(['hd', 'lite'])(
  'constructs an independent %s three-loop study from the authored mesh',
  async (variant) => {
    const model = createStudy({ lite: variant === 'lite' });
    const report = await inspectModel(model);
    expect(report.validation.numWarnings).toBe(0);
    expect(report.clips).toEqual(['Idle', 'Walk', 'Run']);
    expect(report.triangles).toBe(targets[variant].triangles);
    expect(report.shadowTriangles).toBe(targets[variant].shadowTriangles);
    expect(report.vertexAO || report.softShading).toBe(false);
    expect(report.skins[0]).toHaveLength(37);
    expect(() => checkTraveller(report, variant)).toThrow(/AO/);
  }
);

it('keeps generic inspection separate from the player release gates', async () => {
  const bytes = readFileSync(join(root, 'public/assets/models/traveller.glb'));
  await expect(inspectModel(bytes.subarray(0, -4))).rejects.toThrow(/glTF 2.0/);
  const report = await inspectModel(bytes);
  expect(() => checkTraveller(report, 'hd')).not.toThrow();
  expect(() => checkTraveller(report, 'lite')).toThrow(/档位/);
  expect(() => checkTraveller({ ...report, externalResources: 1 }, 'hd')).toThrow(/外部/);
  report.meshes[0].shadowIndexCount += 1;
  expect(() => checkTraveller(report, 'hd')).toThrow(/索引/);
});
