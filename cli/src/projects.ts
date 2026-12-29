// Projects: `tow project init`, the tags of documents in .tow/ (`tow set`), and what `tow check` finds there.
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, rmdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { serialize, validate, type RawDictionary } from 'tag-ontology';
import { DOCUMENTS, fromVault, PROJECT_DICTIONARY, projectTags, readEntries } from './dictionaries.ts';
import { createFile, findVault, hasFile, isStoredPath, replaceFile } from 'tag-ontology/vault';
import { gitTop, isAnyIgnored, isIgnored, plainFiles, projectFiles, projectIgnored, trackedFiles, trackedSet } from './files.ts';
import { ConfigError, isFile, isInside, isSamePlace, messageOf, readText, realPlace, requireProject, type Project, type Vault } from './places.ts';
import { oneLine, pathText } from './text.ts';

export type Mode = 'local' | 'shared';

// Written inside .tow/, so that the project's own .gitignore stays as it is.
const GITIGNORE: Record<Mode, string> = {
  local: `# Created by TOW: keeps .tow/ out of Git (local mode).
# To commit .tow/ (shared mode), replace the line below with: documents.local.json
*
`,
  shared: `# Created by TOW: keeps the tags of untracked documents out of Git (shared mode).
documents.local.json
`,
};

export function initProject({ root, home }: Project, vault: Vault, mode: Mode, exclude: string[], apply: boolean): number {
  if (findVault({ cwd: root, home: root, env: {}, root })!.layout !== 'plain') throw new ConfigError(`this folder is a vault, not a project: ${root}`);
  if (vault.layout === 'plain') throw new ConfigError(`not a TOW vault yet: ${vault.root}; tow --root <vault> init sets it up`);
  if (isSamePlace(root, homedir())) throw new ConfigError('the home folder can\'t be a project');
  if (home !== root) throw new ConfigError(`this worktree already uses ${join(home, '.tow')}`);
  const folder = vault.layout === 'tow' ? 'tow' : vault.layout === 'dot' ? '.tow' : null;
  const manual = folder && join(vault.root, folder, 'tags.md');
  const files: Record<string, string> = {
    '.tow/.gitignore': GITIGNORE[mode],
    '.tow/config.json': `${JSON.stringify({ kind: 'project', ...exclude.length ? { exclude } : {} }, null, 2)}\n`,
    '.tow/documents.json': serialize({}), '.tow/tag-dictionary.json': serialize({}),
    ...manual && isFile(manual) ? { '.tow/tags.md': readText(manual) } : {},
  };
  if (lstatSync(join(root, '.tow'), { throwIfNoEntry: false })?.isSymbolicLink()) {
    throw new ConfigError('.tow must not be a symbolic link');
  }
  for (const path of Object.keys(files)) {
    if (lstatSync(join(root, path), { throwIfNoEntry: false })) throw new ConfigError(`${path} already exists in the project`);
    if (!isInside(root, join(root, path))) throw new ConfigError(`${path} leads out of the project`);
  }
  const inGit = gitTop(root) !== null;
  if (inGit && mode === 'shared' && isAnyIgnored(root, Object.keys(files))) {
    throw new ConfigError('Git ignores .tow/, so it can\'t be shared; remove that ignore rule first');
  }
  if (inGit && mode === 'local' && trackedFiles(root, '.tow').length) throw new ConfigError('local mode is not possible while .tow/ has files in Git');

  const had = lstatSync(join(root, '.tow'), { throwIfNoEntry: false }) !== undefined, created: string[] = [];
  if (apply) {
    try {
      mkdirSync(join(root, '.tow'), { recursive: true });
      for (const [path, text] of Object.entries(files)) { createFile(join(root, path), text); created.push(path); }
      const secret = mode === 'local' ? '.tow/config.json' : '.tow/documents.local.json';
      if (inGit && !isIgnored(root, secret)) throw new ConfigError(`Git doesn't ignore ${secret} in spite of .tow/.gitignore; nothing was kept`);
    } catch (error) {
      for (const path of created) rmSync(join(root, path), { force: true });
      if (!had) try { rmdirSync(join(root, '.tow')); } catch { /* It was never made, or holds something of another program. */ }
      throw error;
    }
  }
  for (const path of Object.keys(files)) console.log(`${apply ? 'created' : 'would create'} ${path}`);
  if (!files['.tow/tags.md']) console.log('The vault has no tow/tags.md to copy; tow init creates it there.');
  if (!apply) console.log('Nothing was changed. Add --apply to do this.');
  return 0;
}

// Shared when Git would take .tow/, and local when it is ignored or there is no Git.
const isShared = (home: string): boolean => gitTop(home) !== null && !isIgnored(home, '.tow/config.json');

function digest(root: string, path: string): string {
  try {
    return createHash('sha256').update(readFileSync(join(root, path))).digest('hex');
  } catch (error) {
    throw new ConfigError(`can't read ${path}: ${messageOf(error)}`);
  }
}

const isDocument = (root: string, path: string): boolean => path.endsWith('.md') && isStoredPath(path) && isInside(root, join(root, path));

const tagsOf = (entry: { tags?: unknown } | undefined): string[] => Array.isArray(entry?.tags) ? entry.tags.filter(tag => typeof tag === 'string') : [];
const shownName = (name: string): string => name.replaceAll('\\', '/');

// Gives documents their whole tag lists. The documents aren't written; what their tags need from the vault's
// dictionary, with everything above it, is added to the project's.
export function tagDocuments(project: Project, vault: RawDictionary | null, documents: Record<string, string[]>, apply: boolean): number {
  requireProject(project);
  const { root, home } = project;
  const rawBytes = (name: string): Buffer | null => {
    const file = join(home, name);
    return lstatSync(file, { throwIfNoEntry: false }) ? readFileSync(file) : null;
  };
  const trackedFilesToWatch = [PROJECT_DICTIONARY, ...DOCUMENTS];
  const beforeBytes = new Map(trackedFilesToWatch.map(name => [name, rawBytes(name)]));
  const own = projectTags(project), shared = isShared(home);
  const tracked = shared ? trackedSet(root) : new Set<string>();
  const old = DOCUMENTS.map(name => readEntries(project, name)), next = old.map(entries => ({ ...entries }));
  for (const [path, tags] of Object.entries(documents)) {
    if (!isDocument(root, path)) throw new ConfigError(`${path} is not a .md document of the project`);
    const unknown = tags.find(tag => !Object.hasOwn(own, tag) && !Object.hasOwn(vault ?? {}, tag));
    if (unknown !== undefined) throw new ConfigError(`${path} has the tag ${unknown}, which no dictionary has; register it with tow dict add, or take it off with --remove`);
    for (const entries of next) delete entries[path];
    if (!tags.length) continue;
    if (!hasFile(root, path)) throw new ConfigError(`there is no document with exactly this name: ${path}`);
    if (realPlace(join(root, path)) !== join(realPlace(root), path)) throw new ConfigError(`${path} is or goes through a link`);
    // In a shared project, the tags of a document that is not in Git stay out of Git too.
    next[shared && !tracked.has(path) ? 1 : 0]![path] = { tags, sha256: digest(root, path) };
  }
  const changes = old.map((entries, index) => difference(DOCUMENTS[index]!, entries, next[index]!));
  if (shared && changes[1]!.length && !isIgnored(home, '.tow/documents.local.json')) {
    throw new ConfigError('Git doesn\'t ignore .tow/documents.local.json; add the line documents.local.json to .tow/.gitignore first');
  }
  const used = (shared ? [next[0]!] : next).flatMap(entries => Object.values(entries).flatMap(tagsOf));
  const dictionary = { ...own, ...fromVault(vault ?? {}, own, [...used, ...Object.values(own).flatMap(entry => entry.broader ?? [])]) };
  const errors = validate(dictionary, { errorsOnly: true });
  if (errors.length) throw new ConfigError(`the project's dictionary would have errors: ${errors.map(item => item.message).join('; ')}`);

  const added = difference(PROJECT_DICTIONARY, own, dictionary), lines = [...changes.flat(), ...added];
  if (!lines.length) { console.log('no changes'); return 0; }
  if (!apply) {
    for (const line of lines) console.log(`would ${line}`);
    console.log('Nothing was changed. Add --apply to do this.');
    return 0;
  }
  for (const [name, expected] of beforeBytes) {
    const now = rawBytes(name);
    if ((expected === null) !== (now === null) || (expected !== null && now !== null && !expected.equals(now))) {
      throw new ConfigError('the project files changed while this ran; run the command again');
    }
  }
  // Additions land before removals, so an entry that moves between the two files is never missing from both. Each entry
  // is the whole list of a document's tags, so running the command again completes one that was cut off.
  const save = (name: string, entries: object) => { replaceFile(join(home, name), serialize(entries as RawDictionary)); };
  if (added.length) save(PROJECT_DICTIONARY, dictionary);
  for (const index of [0, 1]) if (Object.keys(next[index]!).length && changes[index]!.length) save(DOCUMENTS[index]!, { ...old[index], ...next[index] });
  for (const index of [0, 1]) if (changes[index]!.length) save(DOCUMENTS[index]!, next[index]!);
  for (const line of lines) console.log(line.replace(/^(add|update|remove)e?/, word => word.endsWith('e') ? `${word}d` : `${word}ed`));
  return 0;
}

function difference(name: string, before: object, after: object): string[] {
  const old = new Map(Object.entries(before)), now = new Map(Object.entries(after));
  const safe = (key: string) => name === PROJECT_DICTIONARY ? oneLine(key, 200) : pathText(key);
  return [...new Set([...old.keys(), ...now.keys()])].sort().flatMap(key => {
    const [was, is] = [old.get(key), now.get(key)].map(value => JSON.stringify(value));
    const shown = safe(key);
    return was === is ? [] : [is === undefined ? `remove ${shown} from ${shownName(name)}` : `${was === undefined ? 'add' : 'update'} ${shown} ${was === undefined ? 'to' : 'in'} ${shownName(name)}`];
  });
}

// Documents that changed or moved since they were tagged, and tags that no dictionary has.
export function projectFindings(project: Project, vault: RawDictionary | null): string[] {
  requireProject(project);
  const { root, home } = project, own = projectTags(project), shared = isShared(home);
  const tracked = shared ? trackedSet(root) : new Set<string>();
  const reports: { path: string; findings: string[]; lost?: string }[] = [];
  for (const [index, name] of DOCUMENTS.entries()) {
    for (const [path, entry] of Object.entries(readEntries(project, name))) {
      if (!isDocument(root, path)) continue;
      const exists = hasFile(root, path), sha256 = typeof entry?.sha256 === 'string' ? entry.sha256 : undefined, findings: string[] = [];
      if (shared && index === 0 && exists && !tracked.has(path)) findings.push(`local-entry-in-shared ${path}`);
      if (!exists) findings.push(`missing ${path}`);
      else if (sha256 !== undefined && digest(root, path) !== sha256) findings.push(`stale ${path}`);
      reports.push({ path, findings, ...!exists && sha256 !== undefined ? { lost: sha256 } : {} });
      for (const tag of tagsOf(entry)) if (!Object.hasOwn(own, tag) && !Object.hasOwn(vault ?? {}, tag)) findings.push(`unknown-tag ${path} ${tag}`);
    }
  }
  if (reports.some(report => report.lost !== undefined)) {
    const { tracked, other } = projectFiles(project), ignored = projectIgnored(root);
    const { files } = plainFiles(root, [...tracked, ...other.filter(path => !ignored.has(path))]);
    const found = new Map<string, string[]>();
    for (const path of files) { const hash = digest(root, path); found.set(hash, [...found.get(hash) ?? [], path]); }
    for (const { path, findings, lost } of reports) for (const other of found.get(lost ?? '') ?? []) if (other !== path) findings.push(`  moved? ${other}`);
  }
  return reports.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0).flatMap(report => report.findings);
}
