// `tow connect`, `tow config` and `tow init`: the vault's connection, settings and files.
import { lstatSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, normalize, relative, sep } from 'node:path';
import { serialize, type RawDictionary } from 'tag-ontology';
import { categoriesIn } from './dictionaries.ts';
import { createFile, findVault, PARA, plainName, plainPath, replaceFile, settingsFile, userVault, VAULT_DEFAULTS } from 'tag-ontology/vault';
import { vaultScope } from './files.ts';
import { bodyOf } from './send.ts';
import { requireInside } from './set.ts';
import { ConfigError, expanded, isFile, isFolder, isInside, isProject, isSamePlace, messageOf, parseVaultSettings, readConfig, readObject, readText, realPlace, type Config, type Json, type Vault } from './places.ts';

export function connect(given: string | undefined, cwd: string, apply: boolean): number {
  const fixed = process.env.TOW_VAULT, saved = fixed ? expanded(fixed, cwd) : userVault(homedir());
  if (given === undefined) {
    console.log(saved === null ? 'not connected' : `connected: ${saved} (from ${fixed ? 'TOW_VAULT; overrides ~/.tow/config.json' : '~/.tow/config.json'})`);
    return 0;
  }
  const root = expanded(given, cwd);
  if (!isFolder(root) || findVault({ cwd: root, home: root, env: {}, root })!.layout === 'plain') {
    throw new ConfigError(`not a TOW vault yet: ${root}; tow --root <vault> init sets it up`);
  }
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
  console.error(`tow: vault ${root} (from ${source === 'root' ? '--root' : source}, ${layout})`);
  if (layout === 'dot' || layout === 'legacy') {
    console.error(`tow: this vault keeps the files of TOW in ${layout === 'dot' ? '.tow/' : 'the vault root'}; tow init copies them to tow/, which Obsidian Sync carries to every device`);
  }
  const warning = pluginWarning(root, cfg);
  if (warning) console.error(`tow: warning: ${warning}`);
  return 0;
}

// The Obsidian plugin has a dictionary path of its own; without a chosen one it finds the vault's as TOW does.
const PLUGIN_SETTINGS = '.obsidian/plugins/tag-ontology/data.json';
function pluginPath(root: string): string | null {
  const { dictionaryPath, dictionaryPathExplicit } = readObject(join(root, PLUGIN_SETTINGS), true);
  return dictionaryPathExplicit === true && typeof dictionaryPath === 'string' ? dictionaryPath : null;
}
function pluginWarning(root: string, cfg: Config): string | null {
  if (!isFile(join(root, PLUGIN_SETTINGS))) return `plugin settings not checked (no ${PLUGIN_SETTINGS})`;
  let dictionaryPath: string | null;
  try { dictionaryPath = pluginPath(root); } catch (error) { return `plugin settings not checked (${messageOf(error)})`; }
  if (dictionaryPath === null || isSame(root, dictionaryPath, cfg.tagDictionary!)) return null;
  return `plugin dictionary path differs: TOW uses ${cfg.tagDictionary}, Tag Ontology plugin uses ${dictionaryPath}`;
}

// ---- init

// A new file, made from the older one that `from` names, which stays where it is. One that is there gets the text of a
// rule file added at its end, or is filled when it is a dictionary without entries.
interface File { text: string | Buffer; from?: string; there?: 'add' | 'fill' }

export function init(vault: Vault, cwd: string, plugin: string, { scope, dictionaries, apply }: { scope?: string; dictionaries: boolean; apply: boolean }): number {
  const { root, layout } = vault;
  if (apply) requireInside(vault, cwd, 'init --apply');
  if (scope !== undefined && scope !== 'para' && scope !== 'vault') throw new ConfigError('--scope must be para or vault');
  if (layout !== 'tow' && isFile(join(root, 'tow/config.json'))) throw new ConfigError('tow/config.json is there but can\'t be read as the settings of a vault ({"kind": "vault"}); correct or remove it first');
  const cfg = readConfig(vault), old = settingsFile(layout), raw: Json = old !== null && isFile(join(root, old)) ? readObject(join(root, old)) : {};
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
  // A new vault goes on with the dictionary that the user chose in the plugin.
  const chosen = pluginDictionary(root);
  if (layout === 'plain' && chosen !== null && !hasEntries(VAULT_DEFAULTS.tagDictionary!, textAt(root, VAULT_DEFAULTS.tagDictionary!))) settings.tagDictionary = chosen;
  const { kind, ...rest } = settings, now = parseVaultSettings({ kind, ...rest }, VAULT_DEFAULTS);
  if (now.tagDictionary === now.categoryDictionary) throw new ConfigError(`the settings use ${now.tagDictionary} for two things`);
  const starter = (name: string) => readFileSync(join(plugin, 'scripts', 'starters', name), 'utf8');
  const add = (path: string, file: File) => { if (!files.has(path)) files.set(path, file); };

  // TOW 0.4 kept the categories in a Markdown list, and the plugin made its dictionary at the root before its version 0.10.
  const list = cfg.categoryDictionary!.endsWith('.md') ? cfg.categoryDictionary! : 'Category-Dictionary.md';
  for (const [key, first] of [['tagDictionary', 'Tag-Dictionary.json'], ['categoryDictionary', list]] as const) {
    const path = now[key]!;
    if (path !== VAULT_DEFAULTS[key] || !isFile(join(root, first))) continue;
    // Once the vault has a newer one with entries, this one is not read any more.
    if (layout !== 'legacy' && (files.has(path) || hasEntries(path, textAt(root, path)))) continue;
    const text = textIn(root, first);
    if (hasEntries(first, text)) files.set(path, { text: first.endsWith('.md') ? serialize(categoriesIn(text) as RawDictionary) : text, from: first });
  }
  add('tow/tags.md', { text: starter('tags.md') });
  add('tow/categories.md', { text: starter('categories.md') });
  // What is there stays. A copy that would differ means two versions of one file, and only the user knows which is right.
  for (const [path, file] of files) {
    if (file.from === undefined || !isFile(join(root, path)) || readFileSync(join(root, path)).equals(Buffer.from(file.text))) continue;
    if (path.endsWith('.json') && !hasEntries(path, textIn(root, path))) file.there = 'fill';
    else throw new ConfigError(`${path} is already there and differs from ${file.from}; keep one of them, then run this again`);
  }
  if (older) {
    addRules(root, files, 'Tag-Dictionary.md', 'tow/tags.md');
    addRules(root, files, list, 'tow/categories.md');
  }
  stopIfHidden(root, files, now, old ?? 'tow/config.json', raw, chosen);
  if (now.scope === 'para' || dictionaries) for (const key of ['tagDictionary', 'categoryDictionary'] as const) add(now[key]!, { text: serialize({}) });
  const used = new Set([...files.values()].flatMap(({ from }) => from ?? []));
  const left = [...olderFiles(root), ...['tow/tag-dictionary.json', 'tow/category-dictionary.json'].filter(path => !files.has(path) && hasEntries(path, textAt(root, path)))]
    .filter(path => !used.has(path) && path !== old && !Object.values(now).some(other => isSame(root, path, other)));
  // Last, because the folder counts as set up from then on.
  if (layout !== 'tow') files.set('tow/config.json', { text: Object.keys(rest).length ? `${JSON.stringify({ kind, ...rest }, null, 2)}\n` : '{"kind": "vault"}\n', ...old !== null && isFile(join(root, old)) ? { from: old } : {} });
  if (older && scope === undefined && raw.scope === undefined && !vaultScope(root, now).length) {
    throw new ConfigError('this vault has none of the PARA folders, so searches would read no note; add --scope vault to search every folder, or --scope para to create the PARA folders');
  }
  // A vault that has some of the folders is in use as it is; --scope para adds the others.
  const folders = now.scope === 'para' && (scope === 'para' || layout === 'plain' || !vaultScope(root, now).length) ? ([...PARA, 'inbox'] as const).map(key => now[key]!) : [];
  checkTargets(root, folders, [...files.keys()]);

  for (const [path, { there }] of files) if (!there && isFile(join(root, path))) files.delete(path);
  if (layout === 'plain' && !vaultScope(root, now).length && hasOtherNotes(root, now)) {
    console.error('tow: this vault has notes outside the PARA folders; to keep its folders and search all of them, preview "tow init --scope vault" instead');
  }
  if (layout === 'plain' && isFile(join(root, 'Tag-Dictionary.json')) && !olderFiles(root).includes('Tag-Dictionary.json')) console.error('tow: Tag-Dictionary.json is the empty one that the plugin started with; the plugin uses tow/tag-dictionary.json once it exists, and you can delete the old one');

  const missing = folders.filter(path => !isFolderAt(root, path)), would = apply ? '' : 'would ';
  if (left.length) console.log(`TOW does not read these files: ${left.join(', ')}. Look whether they hold something you need before you delete them.`);
  const other = chosen !== null && !isSame(root, chosen, now.tagDictionary!) ? chosen : null;
  if (other !== null) console.log(`The Tag Ontology plugin uses another dictionary, ${other}: choose ${now.tagDictionary} in its settings, or name that one as "tagDictionary" in tow/config.json.`);
  if (!missing.length && !files.size) { console.log('nothing to create'); return 0; }
  for (const path of missing) {
    if (apply) mkdirSync(join(root, path), { recursive: true });
    console.log(`${would}create${apply ? 'd' : ''} ${path}/`);
  }
  for (const [path, { text, from, there }] of files) {
    if (apply) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      if (there) replaceFile(realPlace(join(root, path)), text); else createFile(join(root, path), text);
    }
    console.log(there === 'add' ? `${would}add${apply ? 'ed' : ''} the text of ${from} to ${path}` : there ? `${would}fill${apply ? 'ed' : ''} ${path}, which had no entries, from ${from}` : `${would}create${apply ? 'd' : ''} ${path}${from === undefined ? '' : ` from ${from}`}`);
  }
  const sources = [...new Set([...files.values()].flatMap(({ from }) => from ?? []))];
  if (sources.length) {
    console.log(`The old files stay as they are, and TOW ${apply ? 'no longer reads' : 'would no longer read'} them: ${sources.join(', ')}. They can be deleted once every device has the Tag Ontology plugin 0.10.1 or later${other === null ? '' : ', with its setting changed'}.`);
  }
  if (!apply) {
    console.log(isInside(vault.root, cwd)
      ? 'Nothing was changed. Add --apply to do this.'
      : `Nothing was changed. Run this inside ${root} with --apply to do this.`);
  }
  return 0;
}

const isFolderAt = (root: string, path: string): boolean => statSync(join(root, path), { throwIfNoEntry: false })?.isDirectory() ?? false;

const textAt = (root: string, path: string): string => isFile(join(root, path)) ? textIn(root, path) : '';

function textIn(root: string, path: string): string {
  if (!isInside(root, join(root, path))) throw new ConfigError(`${path} leads out of the vault`);
  return readText(join(root, path));
}

const hasEntries = (path: string, text: string): boolean =>
  path.endsWith('.md') ? Object.keys(categoriesIn(text)).length > 0 : !/^\s*(\{\s*\})?\s*$/.test(text);

// The files of an older TOW or plugin. A project's .tow/ is its own, also in a folder that becomes a vault.
const olderNames = (root: string): string[] => ['tow.json', 'Tag-Dictionary.json', 'Tag-Dictionary.md', 'Category-Dictionary.md',
  ...isProject(root) || !isFolderAt(root, '.tow') ? [] : (readdirSync(join(root, '.tow'), { recursive: true, withFileTypes: true }))
    .filter(entry => !entry.isDirectory() && !entry.name.startsWith('.'))
    .map(entry => plainPath(root, relative(root, join(entry.parentPath, entry.name)).split(sep).join('/')))
    .filter(path => !path.split('/').slice(1).some(part => part.startsWith('.')))
    .sort()];

// Those that are there, also when they can't be read. An empty dictionary is the plugin's first one.
const olderFiles = (root: string): string[] => olderNames(root).filter(path => {
  if (!lstatSync(join(root, path), { throwIfNoEntry: false })) return false;
  try { return path.endsWith('.md') || hasEntries(path, readFileSync(join(root, path), 'utf8')); } catch { return true; }
});

// The dictionary that the user chose in the plugin's settings, when it is in the vault and has entries.
function pluginDictionary(root: string): string | null {
  let path: string | null;
  try { path = pluginPath(root); } catch { return null; }
  if (path === null || isAbsolute(path) || !path.endsWith('.json') || !isInside(root, join(root, path))) return null;
  return hasEntries(path, textAt(root, path)) ? normalize(path).split(sep).join('/') : null;
}

// Also by another spelling, or through a link.
const isSame = (root: string, a: string, b: string): boolean => isSamePlace(join(root, a), join(root, b));

// TOW must not go on with an empty or missing dictionary while the user has one with entries somewhere else.
function stopIfHidden(root: string, files: Map<string, File>, now: Config, config: string, raw: Json, chosen: string | null): void {
  for (const [key, name] of [['tagDictionary', 'tag-dictionary.json'], ['categoryDictionary', 'category-dictionary.json']] as const) {
    const path = now[key]!;
    if (hasEntries(path, files.get(path)?.text.toString() ?? textAt(root, path))) continue;
    const known = [`tow/${name}`, ...olderNames(root).filter(item => item.toLowerCase().endsWith(name)), ...key === 'categoryDictionary' ? ['Category-Dictionary.md'] : chosen === null ? [] : [chosen]];
    const full = known.find(item => !isSame(root, item, path) && hasEntries(item, textAt(root, item)));
    if (full === undefined) continue;
    const set = typeof raw[key] === 'string', copy = `copy ${full} to ${path}`;
    const fix = full.endsWith('.md') ? `remove "${key}" from ${config}, and TOW makes its dictionary from ${full}`
      : path.endsWith('.md') ? `write "${key}": "${full}" in ${config}` : set ? `correct "${key}" in ${config}, or ${copy}` : copy;
    throw new ConfigError(`TOW would use ${path}, which has no entries, and ${full} has some; ${fix}, then run this again`);
  }
}

// TOW 0.5.0 kept its files in .tow/, which Obsidian Sync leaves out.
function copyDotFolder(root: string, settings: Json, files: Map<string, File>): void {
  if (!isInside(root, join(root, '.tow'))) throw new ConfigError('.tow leads out of the vault');
  for (const [key, value] of Object.entries(settings)) if (typeof value === 'string') settings[key] = plainPath(root, value).replace(/^\.tow(?=\/|$)/, 'tow');
  const visit = (folder: string): void => {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
      // What macOS keeps beside each file on a USB disk.
      if (entry.name.startsWith('._')) continue;
      const path = `${folder}/${plainName(join(root, folder), entry.name)}`;
      if (entry.isDirectory()) visit(path);
      else if (!entry.isFile()) throw new ConfigError(`${path} is a link; replace it with the file first`);
      // A dictionary without entries has nothing to copy.
      else if (path !== '.tow/config.json' && !(path.endsWith('.json') && !hasEntries(path, textIn(root, path)))) {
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
  const raw = readFileSync(join(root, from));
  let bodyBytes: Buffer;
  try {
    bodyBytes = bodyOf(raw);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    bodyBytes = raw.length >= 3 && raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf ? raw.subarray(3) : raw;
  }
  const body = bodyBytes.toString('utf8').replace(/\r\n?/g, '\n').replace(/^(?:[^\S\n]*\n)+|(?:\n[^\S\n]*)+$/g, '');
  const exists = isFile(join(root, to)), copied = files.get(to)!, base = exists ? textIn(root, to) : copied.from === undefined ? copied.text.toString() : textIn(root, copied.from);
  if (!body || base.includes(body)) return;
  files.set(to, { text: `${base.replace(/\n+$/, '')}\n\n## Moved from ${from}\n\n${body}\n`, from, ...exists ? { there: 'add' } : {} });
}

function checkTargets(root: string, folders: string[], files: string[]): void {
  const all = [...folders, ...files].map(path => path.replace(/^\.\//, ''));
  for (const [index, path] of all.entries()) {
    const isFolder = index < folders.length, found = lstatSync(join(root, path), { throwIfNoEntry: false }) && statSync(join(root, path), { throwIfNoEntry: false });
    if (!isInside(root, join(root, path))) throw new ConfigError(`${path} leads out of the vault`);
    if (found === undefined ? lstatSync(join(root, path), { throwIfNoEntry: false }) : isFolder ? !found.isDirectory() : !found.isFile()) throw new ConfigError(`${path} should be a ${isFolder ? 'folder' : 'file'}, and something else is there`);
    for (let above = dirname(path); above !== '.'; above = dirname(above)) if (!isFolderAt(root, above) && lstatSync(join(root, above), { throwIfNoEntry: false })) throw new ConfigError(`${above} should be a folder, and something else is there`);
    if (!isFolder && all.some((other, at) => at !== index && (other === path || other.startsWith(`${path}/`)))) throw new ConfigError(`the settings use ${path} for two things`);
  }
}

const hasOtherNotes = (root: string, cfg: Config): boolean => {
  const known = [...([...PARA, 'inbox'] as const).map(key => cfg[key]), 'tow'];
  return readdirSync(root, { withFileTypes: true }).some(entry => !entry.name.startsWith('.') && !known.includes(entry.name) && (entry.isDirectory() || entry.name.endsWith('.md') && !['Tag-Dictionary.md', 'Category-Dictionary.md'].includes(entry.name)));
};
