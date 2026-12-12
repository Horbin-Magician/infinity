import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { REVISION } from 'three';
import { checkTraveller, inspectModel, sha256 } from './inspect-model.mjs';
import { createStudy } from './traveller/study.mjs';
import { prepareViews } from './turnaround.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const workspace = join(root, '.model-build');
const shipped = join(root, 'public/assets/models/traveller.glb');
const backups = join(workspace, 'backups');
const staging = (variant) => join(workspace, variant === 'hd' ? 'traveller' : 'traveller-lite');
const json = (data) => JSON.stringify(data, null, 2) + '\n';

function run(cmd, args, env = {}) {
  execFileSync(cmd, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } });
}

function blender(script, ...files) {
  const home = join(workspace, 'blender-home');
  mkdirSync(home, { recursive: true });
  try {
    run(
      process.env.BLENDER_BIN || 'blender',
      [
        '-b',
        '--factory-startup',
        '--disable-autoexec',
        '--python-exit-code',
        '1',
        '-P',
        `scripts/art/blender/${script}.py`,
        '--',
        ...files,
      ],
      { HOME: home, BLENDER_USER_RESOURCES: home }
    );
  } catch (error) {
    if (error.code === 'ENOENT')
      throw new Error('找不到 Blender。请安装 Blender 并设置 BLENDER_BIN 为可执行文件路径');
    throw error;
  }
}

async function verify(file, variant) {
  const bytes = readFileSync(file);
  const report = await inspectModel(bytes);
  checkTraveller(report, variant);
  console.log(
    `${variant.toUpperCase()} · ${report.vertices} 顶点 · ${report.triangles} 三角面 · ${report.shadowTriangles} 阴影三角面 · ${report.bytes} B`
  );
  console.log(
    `${report.skins[0].length} 关节 · ${report.clips.length} 动作 · glTF 0 错误 / 0 警告 · SHA-256 ${report.sha256}`
  );
  run(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'src/tests/ink-traveller.test.ts'], {
    INFINITY_TRAVELLER_GLB: file,
    INFINITY_TRAVELLER_VARIANT: variant,
  });
  if (!bytes.equals(readFileSync(file))) throw new Error('验收期间模型被更改，请重新运行');
  return { bytes, report };
}

function temporaryDir() {
  mkdirSync(workspace, { recursive: true });
  return mkdtempSync(join(workspace, 'run-'));
}

async function prepare(source, imagesOnly, high = []) {
  if (high.length > 2 || (imagesOnly && high.length))
    throw new Error('可对照一至两份 --high 文件，需要 Blender');
  const work = temporaryDir();
  try {
    const plan = prepareViews(source, work);
    let batch = plan.asset + '-' + plan.sha256.slice(0, 12);
    const names = ['views.json', ...plan.views.map((v) => join('images', v.file))];
    const imports = [];
    const incoming = [];
    for (const file of high) {
      const data = readFileSync(resolve(file));
      const summary = await inspectModel(data);
      if (summary.externalResources || !summary.triangles) throw new Error('对照需要内嵌资源的三角网格 GLB');
      if (incoming.some((item) => item.sha256 === summary.sha256)) throw new Error('两份候选文件完全相同');
      const slot = incoming.length === 0 ? 'A' : 'B';
      batch += '-' + summary.sha256.slice(0, 8);
      const snapshot = join(work, slot + '.glb');
      writeFileSync(snapshot, data);
      imports.push('--high', snapshot);
      incoming.push({ slot, file: basename(file), ...summary });
      console.log(`${slot} · ${summary.triangles} 三角面 · ${summary.validation.numWarnings} 警告`);
    }
    const out = join(workspace, 'inputs', batch);
    if (incoming.length) {
      writeFileSync(join(work, 'incoming.json'), json(incoming));
      names.push('incoming.json', plan.asset + '-comparison.blend');
    }
    if (!imagesOnly) {
      blender('build-reference', join(work, 'views.json'), ...imports);
      names.push(plan.asset + '-reference.blend');
    }
    mkdirSync(join(out, 'images'), { recursive: true });
    for (const name of names) renameSync(join(work, name), join(out, name));
    console.log(`已整理 ${relative(root, out)}/ · 仅限本地`);
    for (const v of plan.views) console.log(`${v.file} ← ${v.original} · ${v.width}×${v.height}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

async function build(variant, compare) {
  const out = staging(variant);
  const work = temporaryDir();
  try {
    const study = join(work, 'study.glb'),
      candidate = join(work, 'traveller.glb');
    const views = prepareViews(join(root, 'art/traveller/reference'), work);
    writeFileSync(study, createStudy({ lite: variant === 'lite' }));
    blender('vertex-ao', study);
    run(process.execPath, ['scripts/art/animate-traveller.mjs', study, candidate]);
    const { report, bytes } = await verify(candidate, variant);
    blender('build-reference', join(work, 'views.json'), '--game', candidate);
    writeFileSync(
      join(work, 'report.json'),
      json({
        ...report,
        variant,
        studySha256: sha256(readFileSync(study)),
        viewsSha256: views.sha256,
        node: process.version,
        threeRevision: REVISION,
        runtimeTest: 'src/tests/ink-traveller.test.ts',
        blenderImport: JSON.parse(readFileSync(join(work, 'blender.json'), 'utf8')),
      })
    );
    // A failed bake or test must never make an unvalidated model visible to review.
    mkdirSync(out, { recursive: true });
    for (const name of [
      'study.glb',
      'traveller-reference.blend',
      'traveller-game.blend',
      'traveller.glb',
      'report.json',
    ]) {
      renameSync(join(work, name), join(out, name));
    }
    const same = existsSync(shipped) && bytes.equals(readFileSync(shipped));
    console.log(
      `已生成 ${relative(root, out)}/ · ${same ? '与游戏模型逐字节一致' : '独立候选，游戏模型保持原样'}`
    );
    console.log(
      `npm run dev:review → http://127.0.0.1:5174/review/models.html?set=characters&focus=0&candidate=${variant}`
    );
    if (compare && !same) throw new Error('候选与当前游戏文件不同，请核对 report.json 和造型检视页');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

async function publish(restore) {
  if (restore !== undefined && !/^[a-f0-9]{64}$/.test(restore)) throw new Error('恢复需要完整的小写 SHA-256');
  const hd = staging('hd');
  const file = restore ? join(backups, restore + '.glb') : join(hd, 'traveller.glb');
  const fingerprint = restore ?? JSON.parse(readFileSync(join(hd, 'report.json'), 'utf8')).sha256;
  const { bytes, report } = await verify(file, 'hd');
  if (report.sha256 !== fingerprint) throw new Error('文件与验收记录不匹配，请重新构建');
  const previous = existsSync(shipped) ? readFileSync(shipped) : undefined;
  if (previous && bytes.equals(previous)) {
    console.log('已与游戏文件一致，跳过写入');
    return;
  }
  if (previous) {
    mkdirSync(backups, { recursive: true });
    const hash = sha256(previous),
      backup = join(backups, hash + '.glb');
    if (!existsSync(backup)) writeFileSync(backup, previous, { flag: 'wx' });
    if (!readFileSync(backup).equals(previous)) throw new Error('备份校验失败，已停止替换');
    console.log(`原模型已备份。回退命令为 npm run model:publish -- --restore ${hash}`);
  }
  const work = temporaryDir();
  try {
    const verified = join(work, 'verified.glb');
    writeFileSync(verified, bytes);
    renameSync(verified, shipped);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  console.log('已替换本地 public/assets/models/traveller.glb，请再运行 npm test 和 npm run build');
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const flag = { type: 'boolean' };
  const options = {
    prepare: { 'images-only': flag, high: { type: 'string', multiple: true } },
    build: { lite: flag, compare: flag },
    check: { candidate: flag, lite: flag },
    inspect: {},
    publish: { restore: { type: 'string' } },
  };
  if (!Object.hasOwn(options, command)) throw new Error('请选择 prepare、build、check、inspect 或 publish');
  const { values, positionals } = parseArgs({
    args,
    options: options[command],
    allowPositionals: ['inspect', 'prepare'].includes(command),
  });
  const variant = values.lite ? 'lite' : 'hd';
  if (command === 'prepare') {
    if (positionals.length > 1) throw new Error('用法为 npm run model:prepare -- 四视图目录');
    return prepare(resolve(positionals[0] ?? 'art/traveller/reference'), values['images-only'], values.high);
  }
  if (command === 'inspect') {
    if (positionals.length !== 1) throw new Error('用法为 npm run model:inspect -- 文件路径.glb');
    const report = await inspectModel(readFileSync(resolve(positionals[0])));
    process.stdout.write(json(report));
    if (report.externalResources) throw new Error('模型引用了外部资源，未读取。请先嵌入所需资源再交付');
    return;
  }
  if (command === 'check') {
    const file = values.candidate || values.lite ? join(staging(variant), 'traveller.glb') : shipped;
    await verify(file, variant);
    return;
  }
  if (command === 'publish') return publish(values.restore);
  if (values.lite && values.compare) throw new Error('只有精细版与正式模型做字节比对');
  await build(variant, values.compare);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
