// `tow check`: what doesn't fit the dictionaries. It reads and reports; it changes nothing.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { isWellFormed, usage, validate, type Issue, type RawDictionary } from 'tag-ontology';
import { PathError, readDictionary, readNotes, settingsFile } from 'tag-ontology/vault';
import { foldTag, projectTags, readCategories } from './dictionaries.ts';
import { changedInVault } from './dict.ts';
import { GIT_UNAVAILABLE, plainFiles, vaultFiles, vaultScope } from './files.ts';
import { itemsOf } from './note.ts';
import { ConfigError, isFolder, isOutside, pathFrom, readConfig, type Project, type Vault } from './places.ts';
import { projectFindings } from './projects.ts';
import { oneLine } from './text.ts';

export const scopeFix = ({ layout }: Vault): string => layout === 'tow' ? `set "scope": "vault" in ${settingsFile(layout)!}` : 'preview tow init --scope vault';

export function checkProject(project: Project, vault: RawDictionary | null): number {
  const { renamed, differ } = vault ? changedInVault(vault, projectTags(project)) : { renamed: [], differ: [] };
  const found = [...projectFindings(project, vault), ...renamed];
  if (!vault) console.log('The vault has no tag dictionary here, so only the project\'s was compared.');
  for (const line of found) {
    const indent = /^ */.exec(line)![0];
    console.log(`${indent}${oneLine(line, 400)}`);
  }
  if (differ.length) console.log(oneLine(`The project and the vault describe these differently, which can be intended: ${differ.join(', ')}`, 400));
  if (!found.length) console.log('OK');
  return found.length ? 1 : 0;
}

export function checkVault(vault: Vault, cwd: string, given: string[], json: boolean): number {
  const cfg = readConfig(vault), file = join(vault.root, cfg.tagDictionary!);
  if (!given.length && !vaultScope(vault.root, cfg).length) {
    throw new ConfigError('the search scope is empty (no PARA folders), so no note was read; name notes or folders, or read every folder: ' + scopeFix(vault));
  }
  const paths = given.length ? null : vaultFiles(vault.root, cfg);
  if (!given.length && paths === null) throw new ConfigError(GIT_UNAVAILABLE);
  const wanted = given.map(raw => ({ raw, path: pathFrom(vault.root, cwd, raw) }));
  for (const { raw, path } of wanted) {
    if (isOutside(path)) throw new ConfigError(`${raw} is outside the vault`);
    if (!path.endsWith('.md') && !isFolder(join(vault.root, path))) throw new ConfigError(`${raw} is not a note or a folder of the vault`);
  }
  // A named folder scans non-ignored notes below it even outside the PARA search scope; a named note is read as given.
  let chosen: string[];
  if (!given.length) chosen = plainFiles(vault.root, paths!).files;
  else {
    const hasFolder = wanted.some(({ path }) => !path.endsWith('.md'));
    const allPaths = hasFolder ? vaultFiles(vault.root, { ...cfg, scope: 'vault' }) : [];
    if (allPaths === null) throw new ConfigError(GIT_UNAVAILABLE);
    const expanded = wanted.flatMap(({ path }) => path.endsWith('.md') ? [] : allPaths.filter(item => path === '' || item.startsWith(`${path}/`)));
    const direct = wanted.filter(({ path }) => path.endsWith('.md')).map(({ path }) => path);
    chosen = [...new Set([...direct, ...expanded.length ? plainFiles(vault.root, expanded).files : []])];
  }
  let read;
  try {
    read = readNotes(vault.root, { paths: chosen });
  } catch (error) {
    if (error instanceof PathError) throw new ConfigError(error.message);
    throw error;
  }

  const has = existsSync(file), { raw, issues } = has ? readDictionary(file) : { raw: {}, issues: [] as Issue[] };
  const dictionary = issues.length ? issues : validate(raw, { names: 'kebab' });
  const usable = has && isWellFormed(raw, dictionary) && !dictionary.some(item => item.severity === 'error');
  const tags = usable ? usage(raw, read.notes.map(({ path, tags, bodyTags }) => ({ path, tags: [...tags, ...bodyTags] }))) : null;
  const frontmatterTags = new Map(read.notes.map(({ path, tags: own }) => [path, new Set(own.map(foldTag))]));
  const inTextOnly = (path: string, tag: string): boolean => !(frontmatterTags.get(path)?.has(foldTag(tag)) ?? false);
  const unregistered = (tags?.unregistered ?? []).map(item => {
    const inText = item.notes.filter(path => inTextOnly(path, item.tag));
    return inText.length ? { ...item, inText } : item;
  });
  const aliases = (tags?.nonCanonical ?? []).map(item => inTextOnly(item.path, item.tag) ? { ...item, inText: true } : item);
  const categories = readCategories(vault, cfg);
  const categorySet = categories ? new Set([...categories].map(name => name.normalize('NFC'))) : null;
  const unknown = new Map<string, string[]>(), repeated: { path: string; tag: string }[] = [];
  for (const { path, frontmatter, tags: own } of read.notes) {
    for (const value of categorySet ? itemsOf(frontmatter, 'category') : []) {
      const key = String(value).normalize('NFC');
      if (!categorySet!.has(key)) {
        const list = unknown.get(key) ?? [];
        if (!list.includes(path)) unknown.set(key, [...list, path]);
      }
    }
    const seen = new Set<string>();
    for (const tag of own) {
      const folded = foldTag(tag);
      if (seen.has(folded)) repeated.push({ path, tag });
      seen.add(folded);
    }
  }
  const result = {
    notes: read.notes.length, dictionary, frontmatter: read.issues, unregistered, aliases,
    categories: [...unknown].map(([category, notes]) => ({ category, notes })), repeated,
    // To look at, not problems: a tag beside a narrower one, and tags on none of the notes that were read.
    broaderWithNarrower: tags?.redundant ?? [], ...given.length ? {} : { unused: tags?.unused ?? [] },
  };
  const problems = result.dictionary.length + result.frontmatter.length + result.unregistered.length + result.aliases.length + result.categories.length + repeated.length;
  if (json) console.log(JSON.stringify(result));
  else {
    const where = (list: string[]) => `${list.slice(0, 3).join(', ')}${list.length > 3 ? ` and ${list.length - 3} more` : ''}`;
    const mark = (tag: string, path: string) => inTextOnly(path, tag) ? `${path} (in text)` : path;
    const lines = [
      ...result.dictionary.map(item => `dictionary ${item.severity}: ${item.message}`), ...result.frontmatter.map(item => `frontmatter: ${item.message}`),
      ...result.unregistered.map(({ tag, notes, similar }) => `not in the dictionary: ${tag}${similar.length ? ` (similar: ${similar.slice(0, 3).join(', ')})` : ''}, in ${where(notes.map(path => mark(tag, path)))}`),
      ...result.aliases.map(item => `alias: ${item.tag} is ${item.canonical} in the dictionary, in ${item.path}${'inText' in item ? ' (in text)' : ''}`),
      ...result.categories.map(({ category, notes }) => `not in the category dictionary: ${category}, in ${where(notes)}`),
      ...repeated.map(({ path, tag }) => `twice: ${tag}, in ${path}`),
    ];
    for (const line of lines) console.log(oneLine(line, 400));
    if (!has) console.log('The vault has no tag dictionary, so tags were not compared with one.');
    else if (!usable) console.log('Tags were not compared with the dictionary because it has errors.');
    if (result.unregistered.some(item => item.notes.slice(0, 3).some(path => inTextOnly(path, item.tag))) || result.aliases.some(item => 'inText' in item)) {
      console.log('Tags marked (in text) are #tags in note text, not frontmatter; tow set changes frontmatter only.');
    }
    const more = [result.broaderWithNarrower.length && `${result.broaderWithNarrower.length} pair(s) of a broader and a narrower tag on one note`, result.unused?.length && `${result.unused.length} tag(s) on no note`].filter(Boolean);
    if (more.length) console.log(`To look at with --json: ${more.join(', ')}.`);
    console.log(`${problems ? `${problems} problem(s)` : 'No problems'} in ${read.notes.length} note(s).`);
  }
  return problems ? 1 : 0;
}
