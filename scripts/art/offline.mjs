import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const workspace = join(root, '.model-build');

export function run(cmd, args, env = {}) {
  execFileSync(cmd, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } });
}

export function blender(script, ...files) {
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
