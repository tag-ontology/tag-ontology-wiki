// Which vault and project a command is about, and the vault's settings.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

// Wrong usage, or settings that are invalid or unavailable: exit code 2.
export class ConfigError extends Error {}
export class NoVaultError extends ConfigError {}

export type Layout = 'tow' | 'dot' | 'legacy' | 'plain';
export interface Vault { root: string; layout: Layout; source: '--root' | 'ancestor' | 'TOW_VAULT' | 'user' }
export type Config = Record<string, string>;
export type Json = Record<string, unknown>;

export const PARA = ['projects', 'areas', 'resources', 'archives'] as const;
const FOLDER_KEYS: readonly string[] = [...PARA, 'projectArchive', 'inbox', 'misc'];
const DEFAULTS: Config = {
  projects: '01_Projects',
  areas: '02_Areas',
  resources: '03_Resources',
  archives: '04_Archives',
  projectArchive: 'archive',
  tagDictionary: 'Tag-Dictionary.json',
  categoryDictionary: 'Category-Dictionary.md',
  inbox: '00_Inbox',
  attachments: '99_Etc/attachments',
  dailyNotes: '02_Areas/daily-notes',
  misc: '99_Etc',
  scope: 'para',
};
const dictionariesIn = (folder: string): Config => ({
  ...DEFAULTS, tagDictionary: `${folder}/tag-dictionary.json`, categoryDictionary: `${folder}/category-dictionary.json`,
});
export const TOW_DEFAULTS = dictionariesIn('tow');

const isRecord = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
export const messageOf = (error: unknown): string => error instanceof Error ? error.message : String(error);
const missing = (error: unknown): boolean => error instanceof Error && 'code' in error && error.code === 'ENOENT';
export const isFile = (path: string): boolean => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
export const isFolder = (path: string): boolean => {
  try { return statSync(path).isDirectory(); } catch { return false; }
};
// The path without symbolic links. It keeps the case it was given, as the notes' paths do; on Windows it is the full
// name instead, because a folder can also be given by a short one (RUNNER~1), which Git never prints.
const realPath = process.platform === 'win32' ? realpathSync.native : realpathSync;
export const real = (path: string): string => {
  const full = resolve(path);
  try { return realPath(full); } catch { return full; }
};
// The same for a path that may not exist yet: its folders are followed as far as they do.
export const realTarget = (path: string): string => {
  try { return realPath(path); } catch { return dirname(path) === path ? path : join(realTarget(dirname(path)), basename(path)); }
};
export const isInside = (path: string, folder: string): boolean => {
  const from = relative(folder, path);
  return from === '' || !(from === '..' || from.startsWith(`..${sep}`) || isAbsolute(from));
};

// Strict: a file in another encoding would lose the characters that are not UTF-8 when it is written again.
export function readText(path: string): string {
  const bytes = readFileSync(path);
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new ConfigError(`${path} is not UTF-8 text; save it as UTF-8 first`);
  }
}

export function readObject(path: string, missingOk = false): Json {
  let raw: unknown;
  try {
    raw = JSON.parse(readText(path));
  } catch (error) {
    if (error instanceof ConfigError) throw error;
    if (missing(error)) {
      if (missingOk) return {};
      throw new ConfigError(`can't find ${path}`);
    }
    throw new ConfigError(`can't read ${path}: ${messageOf(error)}`);
  }
  if (!isRecord(raw)) throw new ConfigError(`${path} must hold a JSON object`);
  return raw;
}

function configKind(path: string): unknown {
  try {
    const raw: unknown = JSON.parse(readFileSync(path, 'utf8'));
    return isRecord(raw) ? raw.kind : undefined;
  } catch {
    return undefined;
  }
}

export const isProject = (folder: string): boolean => configKind(join(folder, '.tow', 'config.json')) === 'project';

export function vaultLayout(folder: string): Layout {
  if (configKind(join(folder, 'tow', 'config.json')) === 'vault') return 'tow';
  if (configKind(join(folder, '.tow', 'config.json')) === 'vault') return 'dot';
  if (isFile(join(folder, 'tow.json')) || isFile(join(folder, 'Category-Dictionary.md'))) return 'legacy';
  const dictionary = join(folder, 'Tag-Dictionary.json');
  if (!isFile(dictionary)) return 'plain';
  // An empty dictionary is the Obsidian plugin's starter, not a sign of a vault.
  try {
    const raw: unknown = JSON.parse(readFileSync(dictionary, 'utf8'));
    return isRecord(raw) && !Object.keys(raw).length ? 'plain' : 'legacy';
  } catch {
    return 'legacy';
  }
}

// `start` and the folders above it, without the home folder and what is above it when `start` is inside.
function* upward(start: string): Generator<string> {
  let current = real(start);
  const home = real(homedir()), underHome = isInside(current, home);
  while (!(underHome && current === home)) {
    yield current;
    const parent = dirname(current);
    if (parent === current) return;
    current = parent;
  }
}

export const expanded = (value: string, cwd: string): string => real(resolve(cwd, value.replace(/^~(?=$|[\\/])/, () => homedir())));

function configuredVault(value: string, cwd: string, source: Vault['source']): Vault {
  const root = expanded(value, cwd);
  if (!isFolder(root)) throw new ConfigError(`configured vault does not exist or is not a directory: ${root}`);
  return { root, layout: vaultLayout(root), source };
}

export function userVault(): string | null {
  const path = join(homedir(), '.tow', 'config.json');
  const expected = `invalid user config ${path}: expected {"kind": "user", "vault": <absolute path>}`;
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    if (missing(error)) return null;
    throw new ConfigError(`invalid user config ${path}: ${messageOf(error)}`);
  }
  if (!isRecord(raw) || Object.keys(raw).length !== 2 || raw.kind !== 'user' || typeof raw.vault !== 'string' || !isAbsolute(raw.vault)) {
    throw new ConfigError(expected);
  }
  return raw.vault;
}

// --root, then a vault around the current folder, then the personal connection.
export function resolveVault(cwd: string, root: string | undefined): Vault {
  if (root !== undefined) return configuredVault(root, cwd, '--root');
  for (const folder of upward(cwd)) if (vaultLayout(folder) !== 'plain') return configuredVault(folder, cwd, 'ancestor');
  if (process.env.TOW_VAULT) return configuredVault(process.env.TOW_VAULT, cwd, 'TOW_VAULT');
  const connected = userVault();
  if (connected !== null) return configuredVault(connected, cwd, 'user');
  throw new NoVaultError('no vault found; run tow-setup');
}

// null for a folder that is not a vault yet.
export const configFile = (layout: Layout): string | null => ({ tow: 'tow/config.json', dot: '.tow/config.json', legacy: 'tow.json', plain: null })[layout];

export function readConfig({ root, layout }: Vault): Config {
  const defaults = layout === 'tow' ? TOW_DEFAULTS : layout === 'dot' ? dictionariesIn('.tow') : DEFAULTS, file = configFile(layout);
  if (file === null || layout === 'legacy' && !existsSync(join(root, file))) return defaults;
  try {
    return loadConfig(JSON.parse(readText(join(root, file))), defaults);
  } catch (error) {
    throw new ConfigError(`${file}: ${messageOf(error)}`);
  }
}

export function loadConfig(raw: unknown, defaults: Config): Config {
  if (!isRecord(raw)) throw new ConfigError('must be a JSON object');
  const { kind, ...settings } = raw;
  if ('kind' in raw && kind !== 'vault') throw new ConfigError('kind: must be "vault"');
  const unknown = Object.keys(settings).filter(key => !(key in defaults)).sort();
  if (unknown.length) throw new ConfigError(`unknown keys: ${unknown.join(', ')}`);
  for (const [key, value] of Object.entries(settings)) {
    if (typeof value !== 'string' || !value) throw new ConfigError(`${key}: must be a non-empty string`);
    const parts = value.split('/').filter(part => part && part !== '.');
    if (FOLDER_KEYS.includes(key)) {
      if (value.includes('/') || value === '.' || value === '..') throw new ConfigError(`${key}: must be a single folder name, without '/'`);
    } else if (key === 'scope') {
      if (value !== 'para' && value !== 'vault') throw new ConfigError('scope: must be one of para, vault');
    } else {
      if (key.endsWith('Dictionary') && value.endsWith('/')) throw new ConfigError(`${key}: must name a file, without a trailing '/'`);
      if (isAbsolute(value) || parts.includes('..') || !parts.length) throw new ConfigError(`${key}: must be a vault-relative path without '..'`);
    }
  }
  return { ...defaults, ...settings as Config };
}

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
  const current = real(cwd);
  if (vault !== null && isInside(current, real(vault))) return null;
  const found = git(current, 'rev-parse', '--show-toplevel', '--git-common-dir');
  const [top, common] = found?.ok ? found.out.trim().split(/\r?\n/).map(path => real(resolve(current, path))) : [];
  const own = [...upward(current)].find(isProject);
  const main = common !== undefined && basename(common) === '.git' ? dirname(common) : undefined;
  if (top !== undefined && main !== undefined && main !== top && !(own !== undefined && isInside(own, top))) {
    for (const folder of upward(current)) {
      if (!isInside(folder, top)) break;
      const home = join(main, relative(top, folder));
      if (isProject(home)) return { project: { root: folder, home }, registered: true };
    }
  }
  if (own !== undefined) return { project: { root: own, home: own }, registered: true };
  const root = top ?? current;
  // A config of an unknown kind is reported by the search, not taken for a missing one.
  return { project: { root, home: root }, registered: existsSync(join(root, '.tow', 'config.json')) };
}

export function requireProject({ home }: Project): void {
  if (!isProject(home)) throw new ConfigError(`not a TOW project; run tow project init first: ${home}`);
  const folder = join(home, '.tow');
  if (!isFolder(folder) || real(folder) !== folder) throw new ConfigError(`project .tow must be a folder inside the project: ${home}`);
}
