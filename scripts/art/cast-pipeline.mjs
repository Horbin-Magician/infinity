import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { REVISION } from 'three';
import { Model } from './cast/forms.mjs';
import { motion } from './cast/motion.mjs';
import { pack } from './cast/pack.mjs';
import { inspectModel, sha256 } from './inspect-model.mjs';
import { root, workspace, run, blender } from './offline.mjs';
import { prepareViews } from './turnaround.mjs';

const targets = JSON.parse(readFileSync(join(root, 'art/cast/targets.json'), 'utf8'));
const game = join(root, 'public/assets/models'),
  stage = join(workspace, 'cast');
const model = (dir, id) => join(dir, `enemy_${id}.glb`);
const report = (dir, id) => join(dir, `enemy_${id}.json`);
const backupDir = join(workspace, 'backups/cast');
const args = { only: { type: 'string' } },
  flag = { type: 'boolean' };
const modes = {
  build: { ...args, compare: flag },
  check: { ...args, candidate: flag },
  review: { ...args, candidate: flag },
  publish: { ...args, restore: { type: 'string' } },
};
const [mode, ...argv] = process.argv.slice(2);
if (!Object.hasOwn(modes, mode)) throw Error('请选择 build、check、review 或 publish');
/** @type {{only?:string,compare?:boolean,candidate?:boolean,restore?:string}} */
const values = parseArgs({ args: argv, options: modes[mode] }).values;
if (values.only !== undefined && !Object.hasOwn(targets, values.only)) throw Error('未知角色 ' + values.only);
const ids = values.only ? [values.only] : Object.keys(targets);

async function verify(dir, id, hash) {
  const bytes = readFileSync(model(dir, id)),
    spec = targets[id];
  const r = await inspectModel(bytes);
  const demand = (ok, why) => {
    if (!ok) throw Error(`${id} · ${why}`);
  };
  demand(hash === undefined || hash === r.sha256, 'GLB 和验收记录不一致');
  demand(r.generator === 'Infinity | Painted cast' && r.softShading && r.vertexAO, '缺少角色标记或环境遮蔽');
  demand(
    !r.validation.numWarnings &&
      !r.validation.truncated &&
      !r.externalResources &&
      !r.requiredExtensions.length,
    '需要自包含 GLB，且 glTF 校验无警告'
  );
  demand(
    r.triangles <= spec.maxTriangles && r.bytes <= spec.maxBytes && r.vertices < 65536,
    '超过面数或体积预算'
  );
  demand(
    r.drawCalls === 1 && r.materials === 1 && !r.images.length && r.meshes[0].name === 'InkCast',
    '需要一个顶点色网格、一个材质、一个绘制调用'
  );
  demand(
    r.shadowTriangles > 0 && r.shadowTriangles < r.triangles * 0.79 && Number.isInteger(r.shadowTriangles),
    '投影索引区间错误'
  );
  const fieldTriangles = r.meshes[0].fieldIndexCount / 3;
  demand(
    Number.isInteger(fieldTriangles) &&
      fieldTriangles > r.shadowTriangles &&
      fieldTriangles <= spec.maxFieldTriangles &&
      fieldTriangles < r.triangles,
    '远景索引或面数错误'
  );
  demand(r.skins.length === 1 && r.skins[0].length > 20 && r.maxInfluences === 4, '关节或权重不符');
  demand(
    ['POSITION', 'NORMAL', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0', '_INK'].every((a) =>
      r.meshes[0].primitives[0].attributes.includes(a)
    ),
    '蒙皮或材质标识缺失'
  );
  demand(
    ['Idle', 'Walk', 'Run', 'Punch', 'HitReact', 'Death'].every((a) => r.clips.includes(a)),
    '缺少动作'
  );
  const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'));
  const meta = doc.nodes.find((n) => n.name === 'InkCast')?.extras;
  demand(meta?.role === id && meta?.boardHeight === spec.height, '角色或米制标尺错误');
  console.log(
    `${id} · 近景 ${r.triangles} 面 / 远景 ${fieldTriangles} 面 / 阴影 ${r.shadowTriangles} 面 · ${r.skins[0].length} 关节 · ${r.clips.length} 动作 · ${r.bytes} B`
  );
  return { bytes, report: r };
}

function test(dir) {
  run(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'src/tests/ink-cast.test.ts'], {
    INFINITY_CAST_DIRECTORY: dir,
    INFINITY_CAST_IDS: ids.join(','),
  });
}

async function batch(dir) {
  const assets = new Map();
  for (const id of ids) {
    const receipt = dir === stage ? JSON.parse(readFileSync(report(stage, id), 'utf8')) : undefined;
    if (dir === stage && (!receipt?.sha256 || receipt.referenceSha256 !== referenceDigest(id)))
      throw Error(id + ' 候选记录缺失或原画有变动，请重新构建');
    assets.set(id, await verify(dir, id, receipt?.sha256));
  }
  test(dir);
  for (const [id, asset] of assets)
    if (!readFileSync(model(dir, id)).equals(asset.bytes)) throw Error(id + ' 验收期间文件被更改');
  return assets;
}

function referenceDigest(id) {
  return sha256(readFileSync(join(root, 'art/cast/reference', targets[id].realm + '.png')));
}

async function build(work) {
  for (const id of ids) {
    const config = { id, ...targets[id] },
      mesh = new Model(config);
    const author = await import(`./cast/${config.realm}.mjs`);
    author[id](mesh);
    writeFileSync(model(work, id), pack(mesh, motion(mesh)));
  }
  blender('vertex-ao', ...ids.map((id) => model(work, id)));
  const assets = await batch(work);
  mkdirSync(stage, { recursive: true });
  const changed = [];
  for (const [id, asset] of assets) {
    const receipt = {
      ...asset.report,
      referenceSha256: referenceDigest(id),
      node: process.version,
      threeRevision: REVISION,
    };
    writeFileSync(report(work, id), JSON.stringify(receipt, null, 2) + '\n');
    for (const path of [model, report]) renameSync(path(work, id), path(stage, id));
    if (!existsSync(model(game, id)) || !readFileSync(model(game, id)).equals(asset.bytes)) changed.push(id);
  }
  if (changed.length) console.log('与正式版不同的候选 · ' + changed.join(' / '));
  else console.log('候选与正式文件逐字节一致');
  if (values.compare && changed.length) throw Error('本地候选和游戏不同');
}

async function review(work, dir) {
  const assets = await batch(dir);
  const out = join(workspace, 'cast-review');
  mkdirSync(out, { recursive: true });
  for (const [id, asset] of assets) writeFileSync(model(work, id), asset.bytes);
  blender('cast-review', ...ids.map((id) => model(work, id)));
  for (const [id, asset] of assets) {
    const src = join(work, 'enemy_' + id);
    const check = join(work, id);
    mkdirSync(check);
    prepareViews(src, check);
    const replay = JSON.parse(readFileSync(join(src, 'blender.json'), 'utf8'));
    if (replay.joints !== asset.report.skins[0].length || replay.actions !== asset.report.clips.length)
      throw Error(id + ' 的 Blender 回读和 GLB 关节或动作数量不一致');
    if (replay.vertices !== asset.report.vertices || replay.triangles !== asset.report.triangles)
      throw Error(id + ' 的 Blender 回读和 GLB 顶点或三角面数量不一致');
  }
  for (const [id, asset] of assets) {
    const src = join(work, 'enemy_' + id),
      output = join(out, id);
    mkdirSync(output, { recursive: true });
    for (const name of [
      'front.png',
      'back.png',
      'left.png',
      'right.png',
      'turnaround.json',
      'rig.blend',
      'study.png',
      'blender.json',
    ])
      renameSync(join(src, name), join(output, name));
    writeFileSync(join(output, 'source.sha256'), asset.report.sha256 + '\n');
  }
  console.log('四向标尺、可编辑工程和斜视图 · ' + out);
}

async function publish(work) {
  const restore = values.restore;
  let source = stage;
  if (restore !== undefined) {
    if (!values.only || !/^[0-9a-f]{64}$/.test(restore)) throw Error('回退需指定 --only 和完整 SHA-256');
    const original = readFileSync(join(backupDir, restore + '.glb'));
    if (sha256(original) !== restore) throw Error('备份校验失败');
    writeFileSync(model(work, values.only), original);
    source = work;
  }
  const assets = await batch(source);
  const changed = [];
  mkdirSync(backupDir, { recursive: true });
  // Validate and back up the entire selection before replacing any game file.
  for (const [id, { bytes }] of assets) {
    const dest = model(game, id);
    if (existsSync(dest)) {
      const previous = readFileSync(dest);
      if (previous.equals(bytes)) continue;
      const digest = sha256(previous),
        backup = join(backupDir, digest + '.glb');
      if (!existsSync(backup)) writeFileSync(backup, previous, { flag: 'wx' });
      if (!readFileSync(backup).equals(previous)) throw Error('备份校验失败');
      console.log(`回退 · npm run cast:publish -- --only ${id} --restore ${digest}`);
    }
    writeFileSync(model(work, id), bytes);
    changed.push(id);
  }
  for (const id of changed) renameSync(model(work, id), model(game, id));
  console.log('已替换 ' + changed.length + ' 个角色文件');
}

mkdirSync(workspace, { recursive: true });
const dir = mkdtempSync(join(workspace, 'cast-job-'));
try {
  if (mode === 'build') await build(dir);
  else if (mode === 'publish') await publish(dir);
  else if (mode === 'review') await review(dir, values.candidate ? stage : game);
  else await batch(values.candidate ? stage : game);
} finally {
  rmSync(dir, { force: true, recursive: true });
}
