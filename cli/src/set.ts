// `tow set`: changes chosen frontmatter values of vault notes, and the tags of project documents in .tow/.
import { join } from 'node:path';
import type { RawDictionary } from 'tag-ontology';
import { readFrontmatter } from 'tag-ontology/vault';
import { DOCUMENTS, foldTag, freeTag, joinTags, knownCategory, knownTag, projectTags, readCategories, readEntries, vaultTags } from './dictionaries.ts';
import { itemsOf, propertyOf, readNote, setProperty, writeNote, type Items, type NoteFile } from './note.ts';
import { tagDocuments } from './projects.ts';
import { ConfigError, isInside, isOutside, pathFrom, readConfig, realPlace, requireProject, type Project, type Vault } from './places.ts';
import { oneLine, pathText } from './text.ts';

export interface Change { kind: 'add' | 'remove' | 'set'; name: string; value?: string }

export function changeOf(kind: Change['kind'], text: string): Change {
  const at = text.indexOf('='), name = (at === -1 ? text : text.slice(0, at)).trim();
  if (!name || at === -1 && kind !== 'remove') throw new ConfigError(`--${kind} needs name=value, not ${text || 'nothing'}`);
  if (/[\p{Cc}:#]/u.test(name)) throw new ConfigError(`${name} is not a property name`);
  return { kind, name: /^tags$/i.test(name) ? 'tags' : name, ...at === -1 ? {} : { value: text.slice(at + 1).trim() } };
}

// The names a value may have: a tag or category of the dictionary, or anything where there is none.
interface Rules { tag: (given: string) => string; category: (value: string) => string }
const equal = (name: string, a: string, b: string): boolean =>
  name === 'tags' ? foldTag(a) === foldTag(b) : name === 'category' ? a.normalize('NFC') === b.normalize('NFC') : a === b;

function checkChanges(changes: Change[]): void {
  const kindsByName = new Map<string, Set<Change['kind']>>();
  for (const { kind, name, value } of changes) {
    if (value === '') throw new ConfigError(`${name}: the value is empty; tow set --remove ${name} removes the property`);
    let kinds = kindsByName.get(name);
    if (!kinds) kindsByName.set(name, kinds = new Set());
    kinds.add(kind);
  }
  for (const [name, kinds] of kindsByName) {
    if (kinds.has('set') && (kinds.has('add') || kinds.has('remove'))) {
      throw new ConfigError(`${name}: cannot combine --set with --add or --remove on the same property`);
    }
  }
}

function edit(note: NoteFile, changes: Change[], rules: Rules): { text: string; done: string[] } {
  let text = note.text;
  const done: string[] = [], replaced = new Set<string>(), setValues = new Map<string, string[]>();
  for (const { kind, name, value } of changes) {
    const { frontmatter } = readFrontmatter(text), items = itemsOf(frontmatter, name), all: Items = items.map((_, index) => index);
    if (value === undefined) {
      if (propertyOf(frontmatter, name) === undefined) continue;
      text = setProperty(text, name, null);
      done.push(`${name} removed`);
      continue;
    }
    const wanted = kind === 'remove' ? value.replace(name === 'tags' ? /^#/ : /^$/, '') : name === 'tags' ? rules.tag(value) : name === 'category' ? rules.category(value) : value;
    const has = (item: unknown) => equal(name, String(item), wanted), exact = (item: unknown) => String(item) === wanted;
    if (kind === 'remove') {
      if (!items.some(has)) continue;
      text = setProperty(text, name, all.filter(index => !has(items[index as number])));
      done.push(`${name} - ${wanted}`);
    } else if (kind === 'add') {
      if (items.some(exact) && items.filter(has).length === 1) continue;
      if (items.some(has)) {
        let placed = false;
        const next = all.flatMap((index): (number | string)[] => {
          if (!has(items[index as number])) return [index];
          if (placed) return [];
          placed = true;
          return [wanted];
        });
        text = setProperty(text, name, next);
      } else {
        text = setProperty(text, name, [...all, wanted]);
      }
      done.push(`${name} + ${wanted}`);
    } else {
      const key = propertyOf(frontmatter, name), old = key === undefined ? undefined : frontmatter![key];
      // One --set gives one value; more of the same name, or a property that holds a list, give the whole list in order.
      const wants = changes.filter(change => change.kind === 'set' && change.name === name).length;
      if (wants === 1 && !Array.isArray(old) && name !== 'tags' && name !== 'category') {
        if (old !== undefined && old !== null && String(old) === wanted) continue;
        text = setProperty(text, name, { scalar: wanted });
      } else {
        if (name === 'tags' || name === 'category') {
          const prior = setValues.get(name) ?? [];
          if (prior.some(item => equal(name, item, wanted))) continue;
          setValues.set(name, [...prior, wanted]);
        }
        const kept = replaced.has(name) ? all : [], place = items.findIndex(exact);
        if (!replaced.has(name) && wants === 1 && items.length === 1 && place === 0) continue;
        replaced.add(name);
        text = setProperty(text, name, [...kept, !kept.length && place >= 0 ? place : wanted]);
      }
      done.push(`${name} = ${wanted}`);
    }
  }
  return { text, done };
}

export function requireInside(vault: Vault, cwd: string, command: string): void {
  if (!isInside(vault.root, cwd)) throw new ConfigError(`${command} changes the vault; run it inside ${vault.root}`);
}

export function rulesOf(vault: Vault, { inside = true }: { inside?: boolean } = {}): Rules & { unchecked: string[] } {
  const cfg = readConfig(vault), tags = vaultTags(vault, cfg), categories = readCategories(vault, cfg);
  return {
    tag: given => tags ? knownTag(tags, given, inside ? undefined : '--source vault') : freeTag(given),
    category: value => categories ? knownCategory(categories, value, inside ? undefined : vault.root) : value,
    unchecked: tags ? [] : ['tags'],
  };
}

export function setInVault(vault: Vault, cwd: string, paths: string[], changes: Change[], apply: boolean): number {
  requireInside(vault, cwd, 'set');
  checkChanges(changes);
  const rules = rulesOf(vault);
  // Every note is worked out before the first is written, so a refused one leaves all of them as they were.
  const wanted = new Map(paths.map(given => [pathFrom(vault.root, cwd, given), given]));
  const plans = [...wanted].map(([path, given]) => {
    const parts = path.split('/');
    if (isOutside(path) || !path.endsWith('.md') || parts.some(part => part.startsWith('.')) || parts[0]?.toLowerCase() === 'tow') {
      throw new ConfigError(`${given} is not a note of the vault`);
    }
    if (realPlace(join(vault.root, path)) !== join(vault.root, path)) throw new ConfigError(`${path} is or goes through a link`);
    const note = readNote(vault.root, path);
    return { note, ...edit(note, changes, rules) };
  });
  for (const { note, text, done } of plans) {
    if (!done.length || text === note.text) { console.log(`${pathText(note.path)}: no change`); continue; }
    if (apply) writeNote(note, text);
    console.log(`${pathText(note.path)}: ${apply ? '' : 'would change '}${oneLine(done.join(', '), 400)}`);
  }
  if (rules.unchecked.length && changes.some(change => change.name === 'tags' && change.kind !== 'remove')) console.log('The vault has no tag dictionary, so the tags were not checked.');
  console.log(apply ? 'Only frontmatter was changed; the text of every note is as it was.' : 'Nothing was changed. Add --apply to do this.');
  return 0;
}

export function setInProject(project: Project, vault: RawDictionary | null, cwd: string, paths: string[], changes: Change[], apply: boolean): number {
  requireProject(project);
  checkChanges(changes);
  if (changes.some(change => change.name !== 'tags' || change.value === undefined || change.kind === 'set')) {
    throw new ConfigError('project documents are not edited: only their tags change, in .tow/, with --add tags=… and --remove tags=…');
  }
  const known = joinTags(vault ?? {}, projectTags(project));
  const now = Object.assign({}, ...DOCUMENTS.map(name => readEntries(project, name))) as Record<string, { tags?: string[] }>;
  const documents: Record<string, string[]> = {};
  for (const given of paths) {
    const path = pathFrom(project.root, cwd, given);
    let tags = [...now[path]?.tags ?? []];
    for (const { kind, value } of changes) {
      const wanted = kind === 'remove' ? value!.replace(/^#/, '') : knownTag(known, value!);
      if (kind === 'remove') tags = tags.filter(item => !equal('tags', item, wanted));
      else if (tags.includes(wanted) && tags.filter(item => equal('tags', item, wanted)).length === 1) continue;
      else if (tags.some(item => equal('tags', item, wanted))) {
        let placed = false;
        tags = tags.flatMap(item => {
          if (!equal('tags', item, wanted)) return [item];
          if (placed) return [];
          placed = true;
          return [wanted];
        });
      } else tags.push(wanted);
    }
    documents[path] = tags;
  }
  return tagDocuments(project, vault, documents, apply);
}

// A note that is sent to the vault has only tags and categories that the vault knows, by their own names.
export function checkDraft(vault: Vault, text: string, cwd = process.cwd()): void {
  const { frontmatter, error } = readFrontmatter(text), rules = rulesOf(vault, { inside: isInside(vault.root, cwd) });
  if (error) throw new ConfigError(`the draft's frontmatter can't be read: ${error}`);
  for (const [name, known] of [['tags', rules.tag], ['category', rules.category]] as const) {
    for (const item of itemsOf(frontmatter, name)) {
      const given = String(item), right = known(given);
      if (right !== given.replace(/^#/, '')) throw new ConfigError(`write ${right} instead of ${given} in the draft: that is its name in the dictionary`);
    }
  }
  if (rules.unchecked.length && itemsOf(frontmatter, 'tags').length) console.log('The vault has no tag dictionary, so the tags were not checked.');
}
