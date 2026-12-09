// Launches Vitest with a normalized working directory.
// On Windows a lowercase drive letter in cwd (e.g. "e:\..." as opened by VS Code)
// makes Vitest load two copies of its runner, and every suite fails with
// "Cannot read properties of undefined (reading 'config')".
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const normalize = (p) =>
  process.platform === 'win32' && /^[a-z]:/.test(p) ? p.charAt(0).toUpperCase() + p.slice(1) : p;

const cwd = normalize(process.cwd());
const require = createRequire(path.join(cwd, 'package.json'));
const vitestCli = path.join(path.dirname(require.resolve('vitest/package.json')), 'vitest.mjs');

const result = spawnSync(process.execPath, [vitestCli, ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
  env: process.env,
});
process.exit(result.status ?? 1);
