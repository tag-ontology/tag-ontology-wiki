// Which documents a search may read: the vault's scope, the project's scope, and what Git ignores.
import { accessSync, constants, existsSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { inDocs, PARA, plainName, plainPath, readProjectSettings } from 'tag-ontology/vault';
import { ConfigError, git, isFolder, realPlace, requireProject, type Config, type GitResult, type Project } from './places.ts';
import { pathText } from './text.ts';

export const GIT_UNAVAILABLE =
  "vault: git is missing or refused this folder, so .gitignore can't be applied; the vault was not searched";

const byCodeUnit = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;
// The paths that Git prints, in the form that the walk has too.
const names = (root: string, out: string): string[] => out.split('\0').filter(Boolean).map(path => plainPath(root, path));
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
      const name = plainName(join(root, folder), entry.name), path = folder ? `${folder}/${name}` : name;
      if (entry.name.startsWith('.')) continue;
      if (entry.isDirectory()) { if (enter(path)) visit(path); }
      else if (entry.isFile() && entry.name.endsWith('.md')) found.push(path);
    }
  };
  visit('');
  return found;
}

// Paths that Git ignores in a project; empty when the project is not in Git.
export function projectIgnored(root: string): Set<string> {
  if (gitTop(root) === null) return new Set();
  const listed = git(root, 'ls-files', '-z', '--others', '--ignored', '--exclude-standard');
  if (!listed?.ok) throw new ConfigError(`Git failed while determining project file status: ${problem(listed)}`);
  return new Set(names(root, listed.out));
}

// null when Git's ignore rules can't be known, so that no private note is read.
export function vaultFiles(root: string, cfg: Config): string[] | null {
  const folders = vaultScope(root, cfg), para = cfg.scope === 'para';
  const visible = (path: string): boolean => {
    const parts = path.split('/');
    return path.endsWith('.md') && parts[0] !== 'tow' && !parts.some(part => part.startsWith('.'))
      && (!para || folders.includes(parts[0]!) && !parts.slice(1, -1).some(part => part.normalize('NFC') === cfg.projectArchive.normalize('NFC')));
  };
  const check = git(root, 'rev-parse', '--is-inside-work-tree');
  if (check?.ok && check.out.trim() === 'true') {
    // Git can hold Korean or accented names in another form than the settings, so it is asked for all, and `visible` chooses.
    const where = folders.some(name => /[^\x00-\x7f]/.test(name)) ? ['.'] : folders;
    const listed = git(root, '--literal-pathspecs', 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...where);
    if (listed?.ok) return [...new Set(names(root, listed.out).filter(visible))].sort(byCodeUnit);
  }
  if (insideGit(root)) return null;
  return walk(root, path => path !== 'tow' && (!para || path.includes('/') || folders.includes(path))).filter(visible).sort(byCodeUnit);
}

// The paths that are files not reached through a symbolic link, and how many can't be read. The core refuses links,
// and stops at a document it can't read.
export function plainFiles(root: string, paths: readonly string[]): { files: string[]; closed: number } {
  const base = realPlace(root), files: string[] = [];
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

function globs(patterns: readonly string[]): (path: string) => boolean {
  const known: Record<string, string> = { '**/': '(?:.*/)?', '**': '.*', '*': '[^/]*', '?': '[^/]' };
  // What is left out can be private, so either form of its name leaves it out.
  const rules = patterns.flatMap(pattern => [pattern, pattern.normalize('NFC')]).map(pattern => new RegExp(`^${pattern
    .replace(/^\.\//, '')
    .replace(/\/+$/, '')
    .replace(/\*{3,}/g, '**')
    .replace(/(?:\*\*\/)+\*\*/g, '**')
    .replace(/\*\*\/|\*\*|[\\^$.*+?()[\]{}|]/g, sign => known[sign] ?? `\\${sign}`)}$`, 'u'));
  return path => rules.some(rule => rule.test(path) || rule.test(path.normalize('NFC')));
}

export interface ProjectFiles { tracked: string[]; other: string[] }

// The project's documents, apart by whether they are in Git. Nothing is opened.
export function projectFiles(project: Project): ProjectFiles {
  requireProject(project);
  const { docs, exclude } = readProjectSettings(project.home)!, excluded = globs(exclude), scope = docs.map(doc => plainPath(project.root, doc));
  const files = walk(project.root, path => !excluded(path))
    .filter(path => !excluded(path) && inDocs(path, scope))
    .sort(byCodeUnit);
  if (gitTop(project.root) === null) return { tracked: [], other: files };
  const tracked = git(project.root, 'ls-files', '-z');
  if (!tracked?.ok) throw new ConfigError(`Git failed while determining project file status: ${problem(tracked)}`);
  const known = new Set(names(project.root, tracked.out));
  // A nested repository's files belong to neither: Git names only its folder.
  const others = git(project.root, 'ls-files', '-z', '--others');
  if (!others?.ok) throw new ConfigError(`Git failed while determining project file status: ${problem(others)}`);
  const loose = new Set(names(project.root, others.out));
  return { tracked: files.filter(path => known.has(path)), other: files.filter(path => !known.has(path) && loose.has(path)) };
}

// The checkout around a project; null when there is none. One that Git refuses is an error, so that nothing private is
// taken for a file of the project.
export function gitTop(root: string): string | null {
  const top = git(root, 'rev-parse', '--show-toplevel');
  if (top?.ok && top.out.trim()) return top.out.trim();
  if (!insideGit(root)) return null;
  throw new ConfigError(`Git failed for project ${root} (${top?.error || 'git executable is unavailable'}); repair Git access before continuing`);
}

export function isIgnored(root: string, path: string): boolean {
  const result = git(root, 'check-ignore', '-q', '--', path);
  if (result?.status === 0 || result?.status === 1) return result.status === 0;
  throw new ConfigError(`Git failed while looking for ignore rules: ${problem(result)}`);
}

export function isAnyIgnored(root: string, paths: readonly string[]): boolean {
  if (!paths.length) return false;
  const result = git(root, 'check-ignore', '--', ...paths);
  if (result?.status === 0 || result?.status === 1) return result.status === 0;
  throw new ConfigError(`Git failed while looking for ignore rules: ${problem(result)}`);
}

export function trackedSet(root: string): Set<string> {
  if (gitTop(root) === null) return new Set();
  const result = git(root, 'ls-files', '-z');
  if (!result?.ok) throw new ConfigError(`Git failed while determining project file status: ${problem(result)}`);
  return new Set(names(root, result.out));
}

export function trackedFiles(root: string, path: string): string[] {
  if (gitTop(root) === null) return [];
  const result = git(root, '--literal-pathspecs', 'ls-files', '-z', '--', path, path.normalize('NFD'));
  if (!result?.ok) throw new ConfigError(`Git failed while determining project file status: ${problem(result)}`);
  const found = names(root, result.out);
  // Git can also hold a name with parts in different forms. It is then found only by reading all of them.
  if (found.length || !/[^\x00-\x7f]/.test(path)) return found;
  const all = git(root, 'ls-files', '-z');
  return all?.ok ? names(root, all.out).filter(item => item === path) : [];
}

// `tow project files`: names only, with their Git status, so that the user can choose what may be read.
export function listProject(project: Project): number {
  const { tracked, other } = projectFiles(project), ignored = projectIgnored(project.root);
  for (const path of tracked) console.log(`tracked ${pathText(path)}`);
  for (const path of other) if (!ignored.has(path)) console.log(`untracked ${pathText(path)}`);
  for (const path of other) if (ignored.has(path)) console.log(`ignored ${pathText(path)}`);
  return 0;
}

const problem = (result: GitResult | null): string => result === null ? 'git executable is unavailable' : result.error || 'git failed';
