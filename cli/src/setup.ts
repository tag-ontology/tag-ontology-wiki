// `tow connect`, `tow config` and `tow init`: the vault's connection, settings and files.
import { lstatSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { serialize, type RawDictionary } from 'tag-ontology';
import { categoriesIn } from './dictionaries.ts';
import { createFile, replaceFile, vaultScope } from './files.ts';
import { bodyOf } from './send.ts';
import { requireInside } from './set.ts';
import { ConfigError, configFile, expanded, isFile, isInside, isProject, loadConfig, messageOf, PARA, readConfig, readObject, readText, real, realTarget, TOW_DEFAULTS, userVault, vaultLayout, type Config, type Json, type Vault } from './places.ts';

export function connect(given: string | undefined, cwd: string, apply: boolean): number {
  const fixed = process.env.TOW_VAULT, saved = fixed ? expanded(fixed, cwd) : userVault();
  if (given === undefined) {
    console.log(saved === null ? 'not connected' : `connected: ${saved} (from ${fixed ? 'TOW_VAULT; overrides ~/.tow/config.json' : '~/.tow/config.json'})`);
    return 0;
  }
  const root = expanded(given, cwd);
  if (vaultLayout(root) === 'plain') throw new ConfigError(`not a TOW vault yet: ${root}; tow --root <vault> init sets it up`);
  if (apply) {
    const file = join(homedir(), '.tow', 'config.json');
    mkdirSync(dirname(file), { recursive: true });
    replaceFile(file, `${JSON.stringify({ kind: 'user', vault: root }, null, 2)}\n`);
  }
  console.log(apply ? `connected ${root}` : `would connect ${saved ?? 'not connected'} → ${root}\nNothing was changed. Add --apply to do this.`);
  if (fixed) console.error('tow: warning: TOW_VAULT still overrides ~/.tow/config.json');
  return 0;
}

export function showConfig(vault: Vault): number {
  const cfg = readConfig(vault), { root, source, layout } = vault;
  console.log(JSON.stringify(cfg, null, 2));
  console.error(`tow: vault ${root} (from ${source}, ${layout})`);
  if (layout === 'dot' || layout === 'legacy') {
    console.error(`tow: this vault keeps the files of TOW in ${layout === 'dot' ? '.tow/' : 'the vault root'}; tow init copies them to tow/, which Obsidian Sync carries to every device`);
  }
  const warning = pluginWarning(root, cfg);
  if (warning) console.error(`tow: warning: ${warning}`);
  return 0;
}

// The Obsidian plugin has a dictionary path of its own; without a chosen one it finds the vault's as TOW does.
function pluginWarning(root: string, cfg: Config): string | null {
  const file = '.obsidian/plugins/tag-ontology/data.json', path = join(root, file);
  if (!isFile(path)) return `plugin settings not checked (no ${file})`;
  let settings: Json;
  try { settings = readObject(path); } catch (error) { return `plugin settings not checked (${messageOf(error)})`; }
  const { dictionaryPath, dictionaryPathExplicit } = settings;
  if (dictionaryPathExplicit !== true || typeof dictionaryPath !== 'string' || dictionaryPath === cfg.tagDictionary) return null;
  return `plugin dictionary path differs: TOW uses ${cfg.tagDictionary}, Tag Ontology plugin uses ${dictionaryPath}`;
}

// ---- init

// What `from` names was copied or added to; it stays where it is.
interface File { text: string | Buffer; from?: string; replaces?: boolean }

export function init(vault: Vault, cwd: string, plugin: string, { scope, dictionaries, apply }: { scope?: string; dictionaries: boolean; apply: boolean }): number {
  const { root, layout } = vault;
  if (apply) requireInside(vault, cwd, 'init --apply');
  if (scope !== undefined && scope !== 'para' && scope !== 'vault') throw new ConfigError('--scope must be para or vault');
  if (layout !== 'tow' && isFile(join(root, 'tow/config.json'))) throw new ConfigError('tow/config.json is there but can\'t be read as the settings of a vault ({"kind": "vault"}); correct or remove it first');
  const cfg = readConfig(vault), old = configFile(layout), raw: Json = old !== null && isFile(join(root, old)) ? readObject(join(root, old)) : {};
  if (scope !== undefined && (layout === 'tow' || raw.scope !== undefined) && cfg.scope !== scope) {
    throw new ConfigError(`this vault already has settings; set "scope": "${scope}" in ${old}`);
  }
  const older = layout === 'dot' || layout === 'legacy';
  const files = new Map<string, File>(), settings: Json = { ...raw, kind: 'vault', ...scope === undefined ? {} : { scope } };
  if (layout === 'dot') copyDotFolder(root, settings, files);
  if (layout === 'legacy') {
    if (cfg.tagDictionary === 'Tag-Dictionary.json') delete settings.tagDictionary;
    if (cfg.categoryDictionary!.endsWith('.md')) delete settings.categoryDictionary;
  }
  const { kind, ...rest } = settings, now = loadConfig({ kind, ...rest }, TOW_DEFAULTS);
  if (now.tagDictionary === now.categoryDictionary) throw new ConfigError(`the settings use ${now.tagDictionary} for two things`);
  const starter = (name: string) => readFileSync(join(plugin, 'scripts', 'starters', name), 'utf8');
  const add = (path: string, file: File) => { if (!files.has(path)) files.set(path, file); };

  // TOW 0.4 kept the categories in a Markdown list.
  const list = cfg.categoryDictionary!.endsWith('.md') ? cfg.categoryDictionary! : 'Category-Dictionary.md';
  if (isFile(join(root, list)) && now.categoryDictionary === TOW_DEFAULTS.categoryDictionary && (layout === 'legacy' || !isFile(join(root, now.categoryDictionary!)))) {
    add(now.categoryDictionary!, { text: serialize(categoriesIn(textIn(root, list)) as RawDictionary), from: list });
  }
  // The plugin made its dictionary at the root before its version 0.10, and an empty one before that was filled.
  const first = isFile(join(root, 'Tag-Dictionary.json')) ? textIn(root, 'Tag-Dictionary.json') : '', empty = /^\s*\{\s*\}\s*$/.test(first);
  if (first && !empty && now.tagDictionary === TOW_DEFAULTS.tagDictionary && (layout === 'legacy' || !isFile(join(root, now.tagDictionary!)))) {
    add(now.tagDictionary!, { text: readFileSync(join(root, 'Tag-Dictionary.json')), from: 'Tag-Dictionary.json' });
  }
  add('tow/tags.md', { text: starter('tags.md') });
  add('tow/categories.md', { text: starter('categories.md') });
  // What is there stays. A copy that would differ means two versions of one file, and only the user knows which is right.
  for (const [path, { text, from }] of files) {
    if (from !== undefined && isFile(join(root, path)) && !readFileSync(join(root, path)).equals(Buffer.from(text))) throw new ConfigError(`${path} is already there and differs from ${from}; keep one of them, then run this again`);
  }
  if (older) {
    addRules(root, files, 'Tag-Dictionary.md', 'tow/tags.md');
    addRules(root, files, list, 'tow/categories.md');
  }
  if (now.scope === 'para' || dictionaries) for (const key of ['tagDictionary', 'categoryDictionary']) add(now[key]!, { text: serialize({}) });
  stopIfHidden(root, files, now);
  const used = new Set([...files.values()].flatMap(({ from }) => from ?? [])), inUse = Object.values(now).map(path => normalize(path));
  const left = olderFiles(root).filter(path => !used.has(path) && path !== old && !inUse.includes(normalize(path)));
  // Last, because the folder counts as set up from then on.
  if (layout !== 'tow') files.set('tow/config.json', { text: Object.keys(rest).length ? `${JSON.stringify({ kind, ...rest }, null, 2)}\n` : '{"kind": "vault"}\n', ...old !== null && isFile(join(root, old)) ? { from: old } : {} });
  if (older && scope === undefined && raw.scope === undefined && !vaultScope(root, now).length) {
    throw new ConfigError('this vault has none of the PARA folders, so searches would read no note; add --scope vault to search every folder, or --scope para to create the PARA folders');
  }
  // An older vault has the folders it needs.
  const folders = now.scope === 'para' && (!older || scope === 'para') ? [...PARA, 'inbox'].map(key => now[key]!) : [];
  checkTargets(root, folders, [...files.keys()]);

  for (const [path, { replaces }] of files) if (!replaces && isFile(join(root, path))) files.delete(path);
  if (layout === 'plain' && !vaultScope(root, now).length && hasOtherNotes(root, now)) {
    console.error('tow: this vault has notes outside the PARA folders; to keep its folders and search all of them, preview "tow init --scope vault" instead');
  }
  if (empty && layout === 'plain') console.error('tow: Tag-Dictionary.json is the empty one that the plugin started with; the plugin uses tow/tag-dictionary.json once it exists, and you can delete the old one');

  const missing = folders.filter(path => !isFolderAt(root, path)), would = apply ? '' : 'would ';
  if (left.length) console.log(`TOW does not read these older files: ${left.join(', ')}. Look whether they hold something you need before you delete them.`);
  if (!missing.length && !files.size) { console.log('nothing to create'); return 0; }
  for (const path of missing) {
    if (apply) mkdirSync(join(root, path), { recursive: true });
    console.log(`${would}create${apply ? 'd' : ''} ${path}/`);
  }
  for (const [path, { text, from, replaces }] of files) {
    if (apply) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      if (replaces) replaceFile(join(root, path), text); else createFile(join(root, path), text);
    }
    console.log(replaces ? `${would}add${apply ? 'ed' : ''} the text of ${from} to ${path}` : `${would}create${apply ? 'd' : ''} ${path}${from === undefined ? '' : ` from ${from}`}`);
  }
  const sources = [...new Set([...files.values()].flatMap(({ from }) => from ?? []))];
  if (sources.length) {
    console.log(`The old files stay as they are, and TOW ${apply ? 'no longer reads' : 'would no longer read'} them: ${sources.join(', ')}. They can be deleted once every device has the Tag Ontology plugin 0.10.1 or later.`);
  }
  if (!apply) console.log('Nothing was changed. Add --apply to do this.');
  return 0;
}

const isFolderAt = (root: string, path: string): boolean => statSync(join(root, path), { throwIfNoEntry: false })?.isDirectory() ?? false;

function textIn(root: string, path: string): string {
  if (!isInside(real(join(root, path)), root)) throw new ConfigError(`${path} leads out of the vault`);
  return readText(join(root, path));
}

const hasEntries = (path: string, text: string): boolean =>
  path.endsWith('.md') ? Object.keys(categoriesIn(text)).length > 0 : !/^\s*(\{\s*\})?\s*$/.test(text);

// The files of an older TOW or plugin. A project's .tow/ is its own, also in a folder that becomes a vault.
const olderNames = (root: string): string[] => ['tow.json', 'Tag-Dictionary.json', 'Tag-Dictionary.md', 'Category-Dictionary.md',
  ...isProject(root) ? [] : ['config.json', 'tags.md', 'categories.md', 'tag-dictionary.json', 'category-dictionary.json'].map(name => `.tow/${name}`)];

// Those that are there, also when they can't be read. An empty dictionary is the plugin's first one.
const olderFiles = (root: string): string[] => olderNames(root).filter(path => {
  if (!lstatSync(join(root, path), { throwIfNoEntry: false })) return false;
  try { return path.endsWith('.md') || hasEntries(path, readFileSync(join(root, path), 'utf8')); } catch { return true; }
});

// TOW must not go on with an empty or missing dictionary while the user has one with entries somewhere else.
function stopIfHidden(root: string, files: Map<string, File>, now: Config): void {
  for (const [key, name] of [['tagDictionary', 'tag-dictionary.json'], ['categoryDictionary', 'category-dictionary.json']] as const) {
    const path = now[key]!, planned = files.get(path);
    if (planned ? hasEntries(path, planned.text.toString()) : isFile(join(root, path))) continue;
    const known = [`tow/${name}`, ...olderNames(root).filter(item => item.toLowerCase().endsWith(name)), ...key === 'categoryDictionary' ? ['Category-Dictionary.md'] : []];
    const full = known.find(item => {
      if (normalize(item) === normalize(path)) return false;
      if (!isFile(join(root, item))) return hasEntries(item, files.get(item)?.text.toString() ?? '');
      try { return hasEntries(item, readFileSync(join(root, item), 'utf8')); } catch { return true; }
    });
    if (full !== undefined) throw new ConfigError(`TOW would use ${path}, which has no entries, and ${full} has some; copy that one to ${path}, or correct the settings, then run this again`);
  }
}

// TOW 0.5.0 kept its files in .tow/, which Obsidian Sync leaves out.
function copyDotFolder(root: string, settings: Json, files: Map<string, File>): void {
  for (const [key, value] of Object.entries(settings)) if (typeof value === 'string') settings[key] = value.replace(/^\.tow(?=\/|$)/, 'tow');
  const visit = (folder: string): void => {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
      const path = `${folder}/${entry.name}`;
      if (entry.isDirectory()) visit(path);
      else if (!entry.isFile()) throw new ConfigError(`${path} is a link; replace it with the file first`);
      else if (path !== '.tow/config.json') {
        if (/\.(md|json)$/.test(path)) textIn(root, path);
        files.set(path.slice(1), { text: readFileSync(join(root, path)), from: path });
      }
    }
  };
  visit('.tow');
}

// Rules that the user wrote in the Markdown dictionaries of TOW 0.4 go below the new rules.
function addRules(root: string, files: Map<string, File>, from: string, to: string): void {
  if (!isFile(join(root, from))) return;
  textIn(root, from);
  const body = bodyOf(readFileSync(join(root, from))).toString('utf8').replace(/\r\n?/g, '\n').replace(/^(?:[^\S\n]*\n)+|(?:\n[^\S\n]*)+$/g, '');
  const replaces = isFile(join(root, to)), copied = files.get(to)!, base = replaces ? textIn(root, to) : copied.from === undefined ? copied.text.toString() : textIn(root, copied.from);
  if (!body || base.includes(body)) return;
  files.set(to, { text: `${base.replace(/\n+$/, '')}\n\n## Moved from ${from}\n\n${body}\n`, from, replaces });
}

function checkTargets(root: string, folders: string[], files: string[]): void {
  const all = [...folders, ...files].map(path => path.replace(/^\.\//, ''));
  for (const [index, path] of all.entries()) {
    const isFolder = index < folders.length, found = lstatSync(join(root, path), { throwIfNoEntry: false }) && statSync(join(root, path), { throwIfNoEntry: false });
    if (!isInside(realTarget(join(root, path)), root)) throw new ConfigError(`${path} leads out of the vault`);
    if (found === undefined ? lstatSync(join(root, path), { throwIfNoEntry: false }) : isFolder ? !found.isDirectory() : !found.isFile()) throw new ConfigError(`${path} should be a ${isFolder ? 'folder' : 'file'}, and something else is there`);
    for (let above = dirname(path); above !== '.'; above = dirname(above)) if (!isFolderAt(root, above) && lstatSync(join(root, above), { throwIfNoEntry: false })) throw new ConfigError(`${above} should be a folder, and something else is there`);
    if (!isFolder && all.some((other, at) => at !== index && (other === path || other.startsWith(`${path}/`)))) throw new ConfigError(`the settings use ${path} for two things`);
  }
}

const hasOtherNotes = (root: string, cfg: Config): boolean => {
  const known = [...[...PARA, 'inbox'].map(key => cfg[key]), 'tow'];
  return readdirSync(root, { withFileTypes: true }).some(entry => !entry.name.startsWith('.') && !known.includes(entry.name) && (entry.isDirectory() || entry.name.endsWith('.md') && !['Tag-Dictionary.md', 'Category-Dictionary.md'].includes(entry.name)));
};
