import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { sha256 } from './inspect-model.mjs';

const view = z
  .object({
    file: z.string().regex(/^[^/\\]+\.png$/i),
    centerX: z.number().nonnegative(),
    topY: z.number().nonnegative(),
    soleY: z.number().positive(),
  })
  .strict();
const sheet = z
  .object({
    asset: z.string().regex(/^[a-z][a-z0-9_-]*$/),
    heightM: z.number().positive().finite(),
    views: z.object({ front: view, left: view, back: view, right: view }).strict(),
  })
  .strict();

// Read and fingerprint the original images as-is. A single directory defines
// a batch so close-ups, props and unrelated projection sets stay out of it.
export function prepareViews(source, work) {
  const input = sheet.parse(JSON.parse(readFileSync(join(source, 'turnaround.json'), 'utf8')));
  const digests = new Set();
  const directory = join(work, 'images');
  mkdirSync(directory);
  let size;
  const views = ['front', 'left', 'back', 'right'].map((direction, index) => {
    const { file, centerX, topY, soleY } = input.views[direction];
    const image = readFileSync(join(source, file));
    if (
      image.length < 33 ||
      image.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
      image.subarray(12, 16).toString() !== 'IHDR'
    )
      throw new Error(`${file} 缺少 PNG 文件头`);
    const width = image.readUInt32BE(16),
      height = image.readUInt32BE(20);
    if (centerX >= width || topY >= soleY || soleY > height)
      throw new Error(`${file} 的中线、头顶或脚底标尺越界`);
    size ??= [width, height];
    if (width !== size[0] || height !== size[1]) throw new Error(`${file} 与正面画布尺寸不同，请统一画布`);
    const hash = sha256(image);
    if (digests.has(hash)) throw new Error(`${file} 与另一方向完全相同，请确认视图`);
    digests.add(hash);
    const name = `0${index + 1}-${direction}.png`;
    writeFileSync(join(directory, name), image);
    return { direction, file: name, original: file, width, height, centerX, topY, soleY, sha256: hash };
  });
  const data = { asset: input.asset, heightM: input.heightM, views };
  const digest = sha256(Buffer.from(JSON.stringify(data)));
  const plan = { ...data, sha256: digest };
  writeFileSync(join(work, 'views.json'), JSON.stringify(plan, null, 2) + '\n');
  return plan;
}
