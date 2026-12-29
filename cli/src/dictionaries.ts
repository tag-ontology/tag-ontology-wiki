// The tag and category dictionaries of the vault and of a project, and the names they know.
import { join } from 'node:path';
import { isWellFormed, similar, tagNameError, validate, type RawDictionary, type RawEntry } from 'tag-ontology';
import { plainPath, readDictionary } from 'tag-ontology/vault';
import { ConfigError, isFile, messageOf, readObject, readText, type Config, type Project, type Vault } from './places.ts';

export const PROJECT_DICTIONARY = join('.tow', 'tag-dictionary.json');
export const DOCUMENTS = [join('.tow', 'documents.json'), join('.tow', 'documents.local.json')];

export type Entries = Record<string, { tags?: string[]; sha256?: unknown }>;
// The tags of documents in one of the DOCUMENTS files, by the paths that the documents have now.
export function readEntries({ root, home }: Project, name: string): Entries {
  const entries: Entries = {};
  for (const [key, entry] of Object.entries(readObject(join(home, name), true) as Entries)) {
    const path = plainPath(root, key);
    entries[path] = Object.hasOwn(entries, path) ? { ...entry, tags: [...new Set([...entries[path]!.tags ?? [], ...entry.tags ?? []])] } : entry;
  }
  return entries;
}

// null when there is no dictionary: tags are then free. One with errors is refused, so that nothing is judged by it.
export function readTags(file: string): RawDictionary | null {
  if (!isFile(file)) return null;
  readText(file);
  const { raw, issues } = readDictionary(file);
  const problems = issues.length ? issues : validate(raw, { errorsOnly: true });
  if (problems.length || !isWellFormed(raw, problems)) {
    throw new ConfigError(`${file} has errors, tow check lists them: ${problems.slice(0, 3).map(item => item.message).join('; ')}`);
  }
  return raw;
}
export const vaultTags = (vault: Vault, cfg: Config): RawDictionary | null => readTags(join(vault.root, cfg.tagDictionary!));
export const projectTags = (project: Project): RawDictionary => readTags(join(project.home, PROJECT_DICTIONARY)) ?? {};

// A project knows its own tags and the vault's. A tag in both is the project's, with the aliases of both, unless an
// alias is the name of another tag.
export function joinTags(vault: RawDictionary, project: RawDictionary): RawDictionary {
  const joined: RawDictionary = { ...vault, ...project };
  const names = new Set(Object.keys(joined).map(name => name.toLowerCase()));
  for (const [tag, entry] of Object.entries(project)) {
    const more = (Object.hasOwn(vault, tag) ? aliasesOf(vault[tag]) : []).filter(alias => !aliasesOf(entry).includes(alias) && !names.has(alias.toLowerCase()));
    if (more.length) joined[tag] = { ...entry, aliases: [...aliasesOf(entry), ...more] };
  }
  return Object.fromEntries(Object.keys(joined).sort().map(tag => [tag, joined[tag]!]));
}

// The search joins dictionaries before it checks them, so an entry can still have any shape here.
export const aliasesOf = (entry: RawEntry | undefined): string[] => Array.isArray(entry?.aliases) ? entry.aliases.filter(alias => typeof alias === 'string') : [];

// The dictionary's name for a tag, given as a name or an alias in any case.
export function nameOf(tags: RawDictionary, given: string): string | undefined {
  const lower = given.toLowerCase(), names = Object.keys(tags);
  return names.find(name => name === given) ?? names.find(name => name.toLowerCase() === lower)
    ?? names.find(name => aliasesOf(tags[name]).some(alias => alias.toLowerCase() === lower));
}

export function knownTag(tags: RawDictionary, given: string, extra?: string): string {
  const tag = given.replace(/^#/, ''), known = nameOf(tags, tag);
  if (known !== undefined) return known;
  const near = Object.keys(tags).filter(name => similar(name.toLowerCase(), tag.toLowerCase())).slice(0, 5);
  const how = extra ? `tow dict add … ${extra}` : 'tow dict add';
  throw new ConfigError(`${tag} is not in the tag dictionary.${near.length ? ` Similar: ${near.join(', ')}.` : ''} Use a tag it has, or register this one first with ${how}, after the user agrees`);
}

export function freeTag(given: string): string {
  const tag = given.replace(/^#/, ''), error = tagNameError(tag);
  if (error) throw new ConfigError(`${tag || 'empty tag'}: ${error}`);
  return tag;
}

// Entries of the vault that a project's tags need, with everything above them.
export function fromVault(vault: RawDictionary, project: RawDictionary, tags: readonly string[]): RawDictionary {
  const added: RawDictionary = {}, pending = [...tags];
  while (pending.length) {
    const tag = pending.pop()!;
    if (Object.hasOwn(added, tag) || nameOf(project, tag) !== undefined || !Object.hasOwn(vault, tag)) continue;
    added[tag] = structuredClone(vault[tag]!);
    pending.push(...added[tag]!.broader ?? []);
  }
  for (const entry of Object.values(added)) {
    // The other dictionary can know a tag by a name that is an alias here.
    const here = (tag: string) => Object.hasOwn(added, tag) ? tag : nameOf(project, tag);
    if (entry.broader) entry.broader = [...new Set(entry.broader.map(tag => here(tag) ?? tag))];
    const related = [...new Set(entry.related?.flatMap(tag => here(tag) ?? []) ?? [])];
    if (related.length) entry.related = related; else delete entry.related;
  }
  return added;
}

// null when the vault has no category dictionary: category is then a property like any other.
export function readCategories(vault: Vault, cfg: Config): Set<string> | null {
  const file = join(vault.root, cfg.categoryDictionary!);
  if (!isFile(file)) return null;
  if (file.endsWith('.json')) return new Set(Object.keys(readObject(file)));
  try {
    return new Set(Object.keys(categoriesIn(readText(file))));
  } catch (error) {
    throw new ConfigError(`can't read ${file}: ${messageOf(error)}`);
  }
}

// The category dictionary of TOW 0.4 was a Markdown list.
export const categoriesIn = (markdown: string): Record<string, { description: string }> =>
  Object.fromEntries([...markdown.matchAll(/^(?:- |### )`([^`]+)`(.*)$/gm)].map(([, value, rest]) => [value!, { description: rest!.replace(/^[\s:—-]+/, '').trim() }]));

export function knownCategory(categories: Set<string>, value: string, vaultRoot?: string): string {
  if (categories.has(value)) return value;
  const near = [...categories].filter(name => name.split('/').at(-1) === value.split('/').at(-1) || similar(name, value)).slice(0, 5);
  const where = vaultRoot ? ` inside ${vaultRoot}` : '';
  throw new ConfigError(`${value} is not in the category dictionary.${near.length ? ` Similar: ${near.join(', ')}.` : ''} Use one it has, or register this one first with tow dict category${where}, after the user agrees`);
}
