// Which documents a search may read: the vault's scope, the project's scope, and what Git ignores.
import { accessSync, constants, existsSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ConfigError, git, isFolder, PARA, readObject, real, requireProject, type Config, type GitResult, type Project } from './places.ts';

export const GIT_UNAVAILABLE =
  "vault: git is missing or refused this folder, so .gitignore can't be applied; the vault was not searched";

const byCodeUnit = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;
const names = (out: string): string[] => out.split('\0').filter(Boolean);
const insideGit = (folder: string): boolean => existsSync(join(folder, '.git')) || dirname(folder) !== folder && insideGit(dirname(folder));

export const vaultScope = (root: string, cfg: Config): string[] =>
  cfg.scope === 'para' ? PARA.map(key => cfg[key]!).filter(name => isFolder(join(root, name))) : ['.'];

// Every .md file below `root` that is not hidden, as paths with /. `enter` can keep the walk out of a folder.
function walk(root: string, enter: (path: string) => boolean): string[] {
  const found: string[] = [];
  const visit = (folder: string): void => {
    let entries;
    try { entries = readdirSync(join(root, folder), { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.name.startsWith('.')) continue;
      if (entry.isDirectory()) { if (enter(path)) visit(path); }
      else if (entry.isFile() && entry.name.endsWith('.md')) found.push(path);
    }
  };
  visit('');
  return found;
}

// null when Git's ignore rules can't be known, so that no private note is read.
export function vaultFiles(root: string, cfg: Config): string[] | null {
  const folders = vaultScope(root, cfg), para = cfg.scope === 'para';
  const visible = (path: string): boolean => {
    const parts = path.split('/');
    return path.endsWith('.md') && parts[0] !== 'tow' && !parts.some(part => part.startsWith('.'))
      && (!para || folders.includes(parts[0]!) && !parts.slice(1, -1).includes(cfg.projectArchive!));
  };
  const check = git(root, 'rev-parse', '--is-inside-work-tree');
  if (check?.ok && check.out.trim() === 'true') {
    const listed = git(root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...folders);
    if (listed?.ok) return [...new Set(names(listed.out).filter(visible))].sort(byCodeUnit);
  }
  if (insideGit(root)) return null;
  return walk(root, path => path !== 'tow' && (!para || path.includes('/') || folders.includes(path))).filter(visible).sort(byCodeUnit);
}

// The paths that are files not reached through a symbolic link, and how many can't be read. The core refuses links,
// and stops at a document it can't read.
export function plainFiles(root: string, paths: readonly string[]): { files: string[]; closed: number } {
  const base = real(root), files: string[] = [];
  let closed = 0;
  for (const path of paths) {
    const file = join(base, path);
    try {
      if (!statSync(file).isFile() || realpathSync(file) !== file) continue;
      accessSync(file, constants.R_OK);
      files.push(path);
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? error.code : '';
      if (code === 'EACCES' || code === 'EPERM') closed++;
    }
  }
  return { files, closed };
}

const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');

function globs(patterns: readonly string[]): (path: string) => boolean {
  const known: Record<string, string> = { '**/': '(?:.*/)?', '**': '.*', '*': '[^/]*', '?': '[^/]' };
  const rules = patterns.map(pattern => new RegExp(`^${pattern.replace(/^\.\//, '').replace(/\/+$/, '')
    .replace(/\*\*\/|\*\*|[\\^$.*+?()[\]{}|]/g, sign => known[sign] ?? `\\${sign}`)}$`, 'u'));
  return path => rules.some(rule => rule.test(path));
}

export interface ProjectFiles { tracked: string[]; other: string[] }

// The project's documents, apart by whether they are in Git. Nothing is opened.
export function projectFiles(project: Project): ProjectFiles {
  requireProject(project);
  const { docs = [], exclude = [] } = readObject(join(project.home, '.tow', 'config.json'));
  if (!strings(docs) || !strings(exclude)) throw new ConfigError('project config docs and exclude must be lists of strings');
  const excluded = globs(exclude), scope = docs.map(doc => doc.replace(/\/+$/, ''));
  const files = walk(project.root, path => !excluded(path))
    .filter(path => !excluded(path) && (!scope.length || scope.some(doc => path === doc || path.startsWith(`${doc}/`))))
    .sort(byCodeUnit);
  const top = git(project.root, 'rev-parse', '--show-toplevel');
  if (!top?.ok || !top.out.trim()) {
    if (!insideGit(project.root)) return { tracked: [], other: files };
    throw new ConfigError(`Git failed for project ${project.root} (${top?.error || 'git executable is unavailable'}); repair Git access before continuing`);
  }
  const tracked = git(project.root, 'ls-files', '-z');
  if (!tracked?.ok) throw new ConfigError(`Git failed while determining project file status: ${problem(tracked)}`);
  const known = new Set(names(tracked.out));
  // A nested repository's files belong to neither: Git names only its folder.
  const others = git(project.root, 'ls-files', '-z', '--others');
  if (!others?.ok) throw new ConfigError(`Git failed while determining project file status: ${problem(others)}`);
  const loose = new Set(names(others.out));
  return { tracked: files.filter(path => known.has(path)), other: files.filter(path => !known.has(path) && loose.has(path)) };
}

const problem = (result: GitResult | null): string => result === null ? 'git executable is unavailable' : result.error || 'git failed';
