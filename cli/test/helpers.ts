import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

export const PLUGIN = fileURLToPath(new URL('../../', import.meta.url));
export const TOW = join(PLUGIN, 'scripts', 'tow.js');
export const WINDOWS = process.platform === 'win32';

export function write(root: string, files: Record<string, unknown>): string {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof content === 'string' ? content : JSON.stringify(content));
  }
  return root;
}

export function git(cwd: string, ...args: string[]): string {
  const identity = ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.autocrlf=false'];
  const result = spawnSync('git', ['-C', cwd, ...identity, ...args], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout;
}

// Folders of its own for each test, with a home that has no settings.
export function place(context: TestContext) {
  const at = (WINDOWS ? realpathSync.native : realpathSync)(mkdtempSync(join(tmpdir(), 'tow cli ')));
  context.after(() => rmSync(at, { recursive: true, force: true, maxRetries: 3 }));
  const home = join(at, 'home');
  mkdirSync(home);
  const { TOW_VAULT, TOW_HOME, CLAUDE_CONFIG_DIR, CODEX_HOME, ...rest } = process.env;
  const env: NodeJS.ProcessEnv = { ...rest, HOME: home, USERPROFILE: home };
  const node = (script: string, cwd: string, args: string[], more: NodeJS.ProcessEnv = {}) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', env: { ...env, ...more } });
    return { code: status, out: stdout, err: stderr };
  };
  return { at, home, env, node, tow: (cwd: string, args: string[], more?: NodeJS.ProcessEnv) => node(TOW, cwd, args, more) };
}

// The names in a folder, without the ._ files that macOS adds on a USB disk.
export const namesIn = (folder: string): string[] => readdirSync(folder).filter(name => !name.startsWith('._')).sort();
