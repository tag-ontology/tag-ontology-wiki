// `tow check`: what doesn't fit the dictionaries. It reads and reports; it changes nothing.
import { existsSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { isWellFormed, usage, validate, type Issue, type RawDictionary } from 'tag-ontology';
import { PathError, readDictionary, readNotes } from 'tag-ontology/vault';
import { projectTags, readCategories } from './dictionaries.ts';
import { changedInVault } from './dict.ts';
import { GIT_UNAVAILABLE, plainFiles, vaultFiles, vaultScope } from './files.ts';
import { itemsOf } from './note.ts';
import { ConfigError, configFile, isFolder, readConfig, real, type Project, type Vault } from './places.ts';
import { projectFindings } from './projects.ts';
import { oneLine } from './text.ts';

export const scopeFix = ({ layout }: Vault): string => layout === 'tow' ? `set "scope": "vault" in ${configFile(layout)}` : 'preview tow init --scope vault';

export function checkProject(project: Project, vault: RawDictionary | null): number {
  const { renamed, differ } = vault ? changedInVault(vault, projectTags(project)) : { renamed: [], differ: [] };
  const found = [...projectFindings(project, vault), ...renamed];
  if (!vault) console.log('The vault has no tag dictionary here, so only the project\'s was compared.');
  for (const line of found) console.log(line);
  if (differ.length) console.log(`The project and the vault describe these differently, which can be intended: ${differ.join(', ')}`);
  if (!found.length) console.log('OK');
  return found.length ? 1 : 0;
}

export function checkVault(vault: Vault, cwd: string, given: string[], json: boolean): number {
  const cfg = readConfig(vault), file = join(vault.root, cfg.tagDictionary!);
  if (!given.length && !vaultScope(vault.root, cfg).length) {
    throw new ConfigError('the search scope is empty (no PARA folders), so no note was read; name notes or folders, or read every folder: ' + scopeFix(vault));
  }
  const paths = vaultFiles(vault.root, cfg);
  if (paths === null && !given.length) throw new ConfigError(GIT_UNAVAILABLE);
  const wanted = given.map(path => relative(vault.root, resolve(real(cwd), path)).split(sep).join('/'));
  // A folder means the notes of the search scope below it; a note is read because it was named.
  const chosen = !given.length ? paths! : wanted.flatMap(path => {
    if (path.startsWith('..')) throw new ConfigError(`${path} is outside the vault`);
    if (!path.endsWith('.md') && !isFolder(join(vault.root, path))) throw new ConfigError(`${path} is not a note or a folder of the vault`);
    return path.endsWith('.md') ? [path] : (paths ?? []).filter(item => path === '' || item.startsWith(`${path}/`));
  });
  let read;
  try {
    read = readNotes(vault.root, { paths: given.length ? chosen : plainFiles(vault.root, chosen).files });
  } catch (error) {
    if (error instanceof PathError) throw new ConfigError(error.message);
    throw error;
  }

  const has = existsSync(file), { raw, issues } = has ? readDictionary(file) : { raw: {}, issues: [] as Issue[] };
  const dictionary = issues.length ? issues : validate(raw, { names: 'kebab' });
  const usable = has && isWellFormed(raw, dictionary) && !dictionary.some(item => item.severity === 'error');
  const tags = usable ? usage(raw, read.notes.map(({ path, tags, bodyTags }) => ({ path, tags: [...tags, ...bodyTags] }))) : null;
  const categories = readCategories(vault, cfg), unknown = new Map<string, string[]>(), repeated: { path: string; tag: string }[] = [];
  for (const { path, frontmatter, tags: own } of read.notes) {
    for (const value of categories ? itemsOf(frontmatter, 'category') : []) {
      if (!categories!.has(String(value))) unknown.set(String(value), [...unknown.get(String(value)) ?? [], path]);
    }
    const seen = new Set<string>();
    for (const tag of own) {
      if (seen.has(tag.toLowerCase())) repeated.push({ path, tag });
      seen.add(tag.toLowerCase());
    }
  }
  const result = {
    notes: read.notes.length, dictionary, frontmatter: read.issues, unregistered: tags?.unregistered ?? [], aliases: tags?.nonCanonical ?? [],
    categories: [...unknown].map(([category, notes]) => ({ category, notes })), repeated,
    // To look at, not problems: a tag beside a narrower one, and tags on none of the notes that were read.
    broaderWithNarrower: tags?.redundant ?? [], ...given.length ? {} : { unused: tags?.unused ?? [] },
  };
  const problems = result.dictionary.length + result.frontmatter.length + result.unregistered.length + result.aliases.length + result.categories.length + repeated.length;
  if (json) console.log(JSON.stringify(result));
  else {
    const where = (list: string[]) => `${list.slice(0, 3).join(', ')}${list.length > 3 ? ` and ${list.length - 3} more` : ''}`;
    const lines = [
      ...result.dictionary.map(item => `dictionary ${item.severity}: ${item.message}`), ...result.frontmatter.map(item => `frontmatter: ${item.message}`),
      ...result.unregistered.map(({ tag, notes, similar }) => `not in the dictionary: ${tag}${similar.length ? ` (similar: ${similar.slice(0, 3).join(', ')})` : ''}, in ${where(notes)}`),
      ...result.aliases.map(({ path, tag, canonical }) => `alias: ${tag} is ${canonical} in the dictionary, in ${path}`),
      ...result.categories.map(({ category, notes }) => `not in the category dictionary: ${category}, in ${where(notes)}`),
      ...repeated.map(({ path, tag }) => `twice: ${tag}, in ${path}`),
    ];
    for (const line of lines) console.log(oneLine(line, 400));
    if (!has) console.log('The vault has no tag dictionary, so tags were not compared with one.');
    else if (!usable) console.log('Tags were not compared with the dictionary because it has errors.');
    const more = [result.broaderWithNarrower.length && `${result.broaderWithNarrower.length} pair(s) of a broader and a narrower tag on one note`, result.unused?.length && `${result.unused.length} tag(s) on no note`].filter(Boolean);
    if (more.length) console.log(`To look at with --json: ${more.join(', ')}.`);
    console.log(`${problems ? `${problems} problem(s)` : 'No problems'} in ${read.notes.length} note(s).`);
  }
  return problems ? 1 : 0;
}
