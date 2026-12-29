// Which vault and project a command is about. How they are found and what their settings are is the core's.
import { spawnSync } from 'node:child_process';
import { lstatSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import {
  findVault, foldersUp, isInside, isProject, isSamePlace, linkBetween, parseVaultSettings, pathWithin, plainPath, posixPath, readText, readVaultSettings, realPlace,
  VaultError, type FoundVault, type VaultSettings,
} from 'tag-ontology/vault';

// Wrong usage, or settings that are invalid or unavailable: exit code 2.
export class ConfigError extends VaultError {}
export class NoVaultError extends ConfigError {}

export type Vault = FoundVault;
export type Config = VaultSettings;
export type Json = Record<string, unknown>;
export { isInside, isProject, isSamePlace, linkBetween, parseVaultSettings, pathWithin, readText, realPlace };

export const isOutside = (path: string): boolean => path === '..' || path.startsWith('../');

const isRecord = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
export const messageOf = (error: unknown): string => error instanceof Error ? error.message : String(error);
const missing = (error: unknown): boolean => error instanceof Error && 'code' in error && error.code === 'ENOENT';
export const isFile = (path: string): boolean => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
const hasEntry = (path: string): boolean => {
  try { return lstatSync(path, { throwIfNoEntry: false }) !== undefined; } catch { return false; }
};
export const isFolder = (path: string): boolean => {
  try { return statSync(path).isDirectory(); } catch { return false; }
};

// The path below `root` that a user means by `given` in `cwd`, with / and without following a link in it. It starts with ..
// when it is somewhere else.
export function pathFrom(root: string, cwd: string, given: string): string {
  const base = isAbsolute(given) ? null : pathWithin(root, cwd);
  let path = posixPath(relative(root, base === null ? resolve(cwd, given) : resolve(root, base, given)));
  if (isOutside(path) || isAbsolute(path)) {
    // The same place by another name of a folder above it.
    const full = resolve(cwd, given), folder = pathWithin(root, dirname(full));
    if (folder !== null) path = folder ? `${folder}/${basename(full)}` : basename(full);
    else if (!isAbsolute(given) && base === null) {
      // Outside `root` (e.g. `tow --root <vault> check 03_Resources/a.md`): resolve relative to `root` without escaping it.
      const fromRoot = posixPath(relative(root, resolve(root, given)));
      if (isOutside(fromRoot) || isAbsolute(fromRoot)) return '..';
      path = fromRoot;
    } else return '..';
  }
  return plainPath(root, path);
}

export function readObject(path: string, missingOk = false): Json {
  let text = '';
  let raw: unknown;
  try {
    text = readText(path);
    raw = JSON.parse(text);
  } catch (error) {
    if (error instanceof VaultError) throw error;
    if (missing(error)) {
      if (missingOk) return {};
      throw new ConfigError(`can't find ${path}`);
    }
    if (text.startsWith('\ufeff')) {
      throw new ConfigError(`can't read ${path}: it starts with a byte order mark (BOM); save it as UTF-8 without one`);
    }
    throw new ConfigError(`can't read ${path}: ${messageOf(error)}`);
  }
  if (!isRecord(raw)) throw new ConfigError(`${path} must hold a JSON object`);
  return raw;
}

export const expanded = (value: string, cwd: string): string => realPlace(resolve(cwd, value.replace(/^~(?=$|[\\/])/, () => homedir())));

export function resolveVault(cwd: string, root: string | undefined): Vault {
  const found = findVault({ cwd, root, env: process.env, home: homedir() });
  if (!found) throw new NoVaultError('no vault found; run tow-setup');
  return found;
}

export const readConfig = ({ root, layout }: Vault): Config => readVaultSettings(root, layout);

// ---- Projects

export interface GitResult { ok: boolean; status: number | null; out: string; error: string }
// null when there is no git to run.
export function git(cwd: string, ...args: string[]): GitResult | null {
  const result = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: Infinity });
  return result.error ? null : { ok: result.status === 0, status: result.status, out: result.stdout, error: result.stderr.trim() };
}

export interface Project {
  // The folder with the documents.
  root: string;
  // The folder whose .tow/ describes them. It differs in a linked Git worktree: .tow/ is not in Git by default, so a
  // worktree has none of its own and uses the one of the folder it was made from.
  home: string;
}

// The project around `cwd`; `registered` is false when it has no TOW config. null inside the vault.
export function resolveProject(cwd: string, vault: string | null): { project: Project; registered: boolean } | null {
  const current = realPlace(cwd);
  if (vault !== null && isInside(vault, current)) return null;
  const found = git(current, 'rev-parse', '--show-toplevel', '--git-common-dir');
  const [top, common] = found?.ok ? found.out.replace(/[\r\n]+$/, '').split(/\r?\n/).map(path => realPlace(resolve(current, path))) : [];
  const own = [...foldersUp(current, homedir())].find(isProject);
  const main = common !== undefined && basename(common) === '.git' ? dirname(common) : undefined;
  if (top !== undefined && main !== undefined && !isSamePlace(main, top) && !(own !== undefined && isInside(top, own))) {
    for (const folder of foldersUp(current, homedir())) {
      const below = pathWithin(top, folder);
      if (below === null) break;
      const home = join(main, below);
      if (isProject(home)) return { project: { root: folder, home }, registered: true };
    }
  }
  if (own !== undefined) return { project: { root: own, home: own }, registered: true };
  const root = top ?? current;
  // A config of an unknown kind (or a broken link) is reported by the command, not taken for a missing one.
  return { project: { root, home: root }, registered: hasEntry(join(root, '.tow', 'config.json')) };
}

export function requireProject({ home }: Project): void {
  if (!isProject(home)) {
    // Settings that are there but broken are named, since tow project init would not repair them.
    const file = join(home, '.tow', 'config.json');
    readObject(file, true);
    if (isFile(file)) throw new ConfigError(`${file}: expected kind "project"`);
    if (lstatSync(file, { throwIfNoEntry: false })) throw new ConfigError(`can't read ${file}: broken link`);
    throw new ConfigError(`not a TOW project; run tow project init first: ${home}`);
  }
  const folder = join(home, '.tow');
  if (!isFolder(folder) || realPlace(folder) !== folder) throw new ConfigError(`project .tow must be a folder inside the project: ${home}`);
}
