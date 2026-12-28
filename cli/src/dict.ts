// `tow dict`: the tag dictionary of the vault, or of the project the command runs in. Renaming and merging also change
// the tags of the notes or documents that use them; the text of a note is never changed.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { draftOf, emptyDraft, isKebabName, planChanges, serialize, type Change as DictionaryChange, type Draft, type EntryDiff, type RawDictionary } from 'tag-ontology';
import { readDictionary, readNotes, writeDictionary } from 'tag-ontology/vault';
import { DOCUMENTS, freeTag, nameOf, PROJECT_DICTIONARY, projectTags, readTags, vaultTags } from './dictionaries.ts';
import { plainFiles, vaultFiles } from './files.ts';
import { itemsOf, readNote, setProperty, writeNote, type NoteFile } from './note.ts';
import { ConfigError, isInside, readConfig, readObject, real, requireProject, type Config, type Project, type Vault } from './places.ts';
import type { Change } from './set.ts';

export interface Target {
  // Which dictionary is written; `vaultTags` are the vault's when the target is a project.
  name: 'vault' | 'project';
  file: string;
  vault: Vault | null;
  cfg: Config | null;
  project: Project | null;
}

export function targetOf(source: string | undefined, cwd: string, vault: Vault | null, project: Project | null): Target {
  const cfg = vault && readConfig(vault), inside = vault !== null && isInside(real(cwd), vault.root);
  const name = source ?? (inside ? 'vault' : 'project');
  if (name === 'vault') {
    if (!vault || !cfg) throw new ConfigError('no vault found; run tow-setup');
    return { name, file: join(vault.root, cfg.tagDictionary!), vault, cfg, project: null };
  }
  if (name !== 'project') throw new ConfigError('--source must be vault or project');
  if (!project) throw new ConfigError('there is no TOW project here; run the command in the vault or the project, or name one with --source');
  requireProject(project);
  return { name, file: join(project.home, PROJECT_DICTIONARY), vault, cfg, project };
}

const FIELDS = { alias: 'aliases', broader: 'parents', related: 'related' } as const;

// The draft with the --set, --add and --remove values of the command line.
function draftWith(draft: Draft, changes: Change[], resolve: (tag: string) => string): Draft {
  const next = structuredClone(draft);
  for (const { kind, name, value } of changes) {
    if (!value) throw new ConfigError(`--${kind} ${name} needs a value`);
    if (name === 'description') {
      if (kind !== 'set') throw new ConfigError('write the description with --set description=…');
      next.description = value;
      continue;
    }
    const field = Object.hasOwn(FIELDS, name) ? FIELDS[name as keyof typeof FIELDS] : undefined;
    if (!field || kind === 'set') throw new ConfigError(`${name}: a tag has --set description=…, and --add or --remove alias=…, broader=… and related=…`);
    const item = field === 'aliases' ? value : resolve(value);
    if (kind === 'remove') {
      if (!next[field].includes(item)) throw new ConfigError(`${draft.name} has no ${name} ${item}`);
      next[field] = next[field].filter(other => other !== item);
    } else if (!next[field].includes(item)) next[field].push(item);
  }
  return next;
}

const text = (value: unknown): string => Array.isArray(value) ? value.length ? value.join(', ') : 'none' : String(value ?? 'none');
function diffLines(diff: EntryDiff[]): string[] {
  return diff.flatMap(item => {
    if (item.status === 'removed') return [`- ${item.tag}`];
    const fields = [...new Set([...item.status === 'changed' ? Object.keys(item.before) : [], ...Object.keys(item.after)])];
    if (item.status === 'added') return [`+ ${item.tag}`, ...fields.map(field => `    ${field}: ${text(item.after[field])}`)];
    return [`~ ${item.tag}`, ...fields.filter(field => JSON.stringify(item.before[field]) !== JSON.stringify(item.after[field]))
      .map(field => `    ${field}: ${text(item.before[field])} → ${text(item.after[field])}`)];
  });
}

// Entries of the vault that a project's tags need, with everything above them, as `project tag` adds them.
function fromVault(vault: RawDictionary, project: RawDictionary, tags: readonly string[]): RawDictionary {
  const added: RawDictionary = {}, pending = [...tags];
  while (pending.length) {
    const tag = pending.pop()!;
    if (Object.hasOwn(added, tag) || nameOf(project, tag) !== undefined || !Object.hasOwn(vault, tag)) continue;
    added[tag] = structuredClone(vault[tag]!);
    pending.push(...added[tag]!.broader ?? []);
  }
  for (const entry of Object.values(added)) {
    const related = entry.related?.filter(tag => Object.hasOwn(added, tag) || Object.hasOwn(project, tag)) ?? [];
    if (related.length) entry.related = related; else delete entry.related;
  }
  return added;
}

export interface Request { command: 'add' | 'edit' | 'rename' | 'merge' | 'remove' | 'show' | 'import'; words: string[]; changes: Change[]; alias: boolean; apply: boolean }

export function dict(target: Target, cwd: string, { command, words, changes, alias, apply }: Request): number {
  const { vault, cfg, project } = target;
  const need = { add: 1, edit: 1, rename: 2, merge: 2, remove: 1, show: 1, import: 1 }[command];
  if (words.length !== need) throw new ConfigError(`dict ${command} needs ${need === 2 ? 'two tags' : command === 'import' ? 'a project folder' : 'one tag'}; tow help dict explains it`);
  // Adding a tag for a note that is sent from a project is all that may reach the vault from outside.
  if (target.name === 'vault' && !['add', 'show'].includes(command) && !isInside(real(cwd), vault!.root)) {
    throw new ConfigError(`dict ${command} changes the vault; run it inside ${vault!.root}`);
  }
  if (!existsSync(target.file)) throw new ConfigError(`there is no tag dictionary at ${target.file}; tow-setup creates one`);
  const now = readTags(target.file)!, { hash } = readDictionary(target.file);
  const known = (given: string): string => {
    const found = nameOf(now, given.replace(/^#/, ''));
    if (found === undefined) throw new ConfigError(`${given} is not in the ${target.name}'s tag dictionary`);
    return found;
  };
  const [first, second] = words as [string, string];
  const above = target.name === 'project' && vault && cfg ? vaultTags(vault, cfg) ?? {} : {};

  if (command === 'show') {
    const { name, description, aliases, parents, children, related } = draftOf(now, known(first));
    console.log([name, `  ${description}`, `  aliases: ${text(aliases)}`, `  broader: ${text(parents)}`, `  narrower: ${text(children)}`, `  related: ${text(related)}`].join('\n'));
    return 0;
  }

  let base = now;
  const steps: DictionaryChange[] = [];
  let rename: { from: string; to: string } | undefined;
  if (command === 'add') {
    const name = freeTag(first), taken = nameOf(now, name), vaults = nameOf(above, name);
    if (taken !== undefined) throw new ConfigError(taken === name ? `${name} is already in the dictionary` : `${name} is already there as ${taken}; use that tag`);
    if (vaults !== undefined) throw new ConfigError(`the vault has ${vaults}; tag the document with it, and it is added here with its broader tags`);
    if (!isKebabName(name) && /^[\x20-\x7e]+$/.test(name)) throw new ConfigError(`${name}: write tag names in lowercase letters and digits joined by hyphens`);
    const resolve = (tag: string): string => {
      const found = nameOf(base, tag) ?? nameOf(above, tag);
      if (found === undefined) throw new ConfigError(`${tag} is not in the tag dictionary`);
      if (!Object.hasOwn(base, found)) base = { ...base, ...fromVault(above, base, [found]) };
      return found;
    };
    const draft = draftWith({ ...emptyDraft(), name }, changes, resolve);
    if (!draft.description) throw new ConfigError(`say what ${name} means: --set description="…"`);
    steps.push({ kind: 'add', draft });
    if (!draft.parents.length) console.log(`${name} would be a top-level tag; --add broader=… puts it below another.`);
  } else if (command === 'edit') {
    const tag = known(first);
    if (!changes.length) throw new ConfigError('say what to change; tow help dict explains it');
    steps.push({ kind: 'edit', tag, draft: draftWith(draftOf(now, tag), changes, known) });
  } else if (command === 'remove') {
    steps.push({ kind: 'delete', tag: known(first) });
  } else if (command === 'import') {
    const own = projectTags({ root: real(first), home: real(first) }), more = Object.keys(own).filter(tag => nameOf(now, tag) === undefined);
    base = { ...now, ...fromVault(own, now, more) };
  } else {
    const from = known(first);
    if (command === 'rename') {
      const to = freeTag(second), taken = nameOf(now, to), vaults = nameOf(above, to);
      if (vaults === to && !Object.hasOwn(now, to)) {
        // The vault renamed it: the project takes the vault's entry in place of its old copy.
        base = { ...now, ...fromVault(above, now, [to]) };
        steps.push(...merging(base, from, to, false));
      } else {
        if (taken !== undefined && taken !== from) throw new ConfigError(`${taken} is already in the dictionary; tow dict merge ${from} ${taken} joins them`);
        const draft = draftOf(now, from), old = alias && from.toLowerCase() !== to.toLowerCase() ? [from] : [];
        steps.push({ kind: 'edit', tag: from, draft: { ...draft, name: to, aliases: [...draft.aliases.filter(item => item.toLowerCase() !== to.toLowerCase()), ...old] } });
      }
      rename = { from, to };
    } else {
      const to = known(second);
      if (from === to) throw new ConfigError(`${first} and ${second} are the same tag`);
      steps.push(...merging(now, from, to, alias));
      rename = { from, to };
    }
  }

  const plan = planChanges(base, steps, { names: 'kebab' });
  if (!plan.applied) throw new ConfigError(plan.issues.map(item => item.message).join('; '));
  const errors = plan.issues.filter(item => item.severity === 'error');
  if (errors.length) throw new ConfigError(errors.map(item => item.message).join('; '));
  // Compared with the file, so that what came from the vault is shown too.
  const whole = planChanges(now, [], { names: 'kebab' }), old = whole.applied ? whole.issues.map(item => item.message) : [];
  const added = Object.keys(base).filter(tag => !Object.hasOwn(now, tag) && !plan.diff.some(item => item.tag === tag));
  console.log(`${target.name} dictionary: ${target.file}`);
  for (const line of [...diffLines(added.map(tag => ({ tag, status: 'added', after: plan.dictionary[tag]! }))), ...diffLines(plan.diff)]) console.log(`  ${line}`);
  if (!plan.diff.length && !added.length) { console.log('  no change'); return 0; }
  for (const { message } of plan.issues.filter(item => !old.includes(item.message))) console.log(`  warning: ${message}`);

  const users = rename ?? (command === 'remove' ? { from: known(first), to: '' } : undefined);
  const saves = !users ? [] : target.name === 'vault' ? notesWith(vault!, cfg!, users.from, users.to) : documentsWith(project!, users.from, users.to);
  if (apply) {
    if (readDictionary(target.file).hash !== hash) throw new ConfigError('the dictionary changed while this ran; run the command again');
    // The new name is known before any note has it.
    writeDictionary(target.file, plan.dictionary, { eol: readFileSync(target.file, 'utf8').includes('\r\n') ? '\r\n' : '\n' });
    for (const save of saves) save();
  }
  console.log(apply ? 'Done.' : 'Nothing was changed. Add --apply to do this.');
  return 0;
}

function merging(tags: RawDictionary, from: string, to: string, alias: boolean): DictionaryChange[] {
  const source = draftOf(tags, from), target = draftOf(tags, to), not = (...names: string[]) => (tag: string) => !names.includes(tag);
  const union = (...lists: string[][]) => [...new Set(lists.flat())];
  const joined: Draft = {
    ...target,
    parents: union(target.parents.flatMap(tag => tag === from ? source.parents : [tag])).filter(not(to)),
    children: union(target.children, source.children).filter(not(from, to)),
    related: union(target.related, source.related).filter(not(from, to)),
  };
  joined.related = joined.related.filter(tag => !joined.parents.includes(tag) && !joined.children.includes(tag));
  // The old tag gives up its narrower tags first, or removing it would hand them its broader ones too.
  return [
    { kind: 'edit', tag: from, draft: { ...source, children: [], related: [] } },
    { kind: 'edit', tag: to, draft: joined },
    { kind: 'delete', tag: from },
    ...alias ? [{ kind: 'edit', tag: to, draft: { ...joined, aliases: union(target.aliases, source.aliases, [from]).filter(name => name.toLowerCase() !== to.toLowerCase()) } } as const] : [],
  ];
}

// The notes whose frontmatter has the tag: said now, written when the returned functions run.
function notesWith(vault: Vault, cfg: Config, from: string, to: string): (() => void)[] {
  const paths = vaultFiles(vault.root, cfg);
  if (paths === null) throw new ConfigError("git is missing or refused the vault, so the notes that use the tag can't be found");
  const { files, closed } = plainFiles(vault.root, paths), has = (tag: unknown) => String(tag).replace(/^#/, '').toLowerCase() === from.toLowerCase();
  if (closed) console.log(`  no permission to read ${closed} note(s)`);
  const saves: (() => void)[] = [], inText: string[] = [], left: string[] = [];
  for (const { path, frontmatter, tags, bodyTags } of readNotes(vault.root, { paths: files }).notes) {
    if (bodyTags.some(has)) inText.push(path);
    if (!tags.some(has)) continue;
    if (!to) { left.push(path); continue; }
    const items = itemsOf(frontmatter, 'tags'), present = items.some(tag => String(tag).replace(/^#/, '') === to);
    let placed = present;
    const next = items.flatMap((tag, index): (number | string)[] => {
      if (!has(tag)) return [index];
      if (placed) return [];
      placed = true;
      return [to];
    });
    const note: NoteFile = readNote(vault.root, path), changed = setProperty(note.text, 'tags', next);
    saves.push(() => writeNote(note, changed));
    console.log(`  ${path}: tags ${from} → ${to}`);
  }
  if (left.length) console.log(`  ${left.length} note(s) keep the tag, which is then not in the dictionary: ${shown(left)}`);
  if (inText.length) console.log(`  ${inText.length} note(s) have #${from} in their text, which is left as it is: ${shown(inText)}`);
  return saves;
}
const shown = (paths: string[]): string => `${paths.slice(0, 10).join(', ')}${paths.length > 10 ? ` and ${paths.length - 10} more` : ''}`;

function documentsWith(project: Project, from: string, to: string): (() => void)[] {
  return DOCUMENTS.flatMap(name => {
    const file = join(project.home, name), before = existsSync(file) ? readFileSync(file, 'utf8') : null;
    if (before === null) return [];
    const all = readObject(file) as Record<string, { tags?: string[] }>, changed: string[] = [];
    for (const [path, entry] of Object.entries(all)) {
      if (!entry.tags?.includes(from)) continue;
      changed.push(path);
      if (to) entry.tags = [...new Set(entry.tags.map(tag => tag === from ? to : tag))];
    }
    if (!changed.length) return [];
    console.log(to ? `  ${changed.length} document(s) with the tag: ${shown(changed)}` : `  ${changed.length} document(s) keep the tag, which is then not in the dictionary: ${shown(changed)}`);
    if (!to) return [];
    return [() => {
      if (readFileSync(file, 'utf8') !== before) throw new ConfigError(`${file} changed while this ran; run the command again`);
      writeFileSync(`${file}.tmp`, serialize(all as unknown as RawDictionary));
      renameSync(`${file}.tmp`, file);
    }];
  });
}

// What a project's copy of a vault tag has become since: for `tow check`.
export function changedInVault(vault: RawDictionary, project: RawDictionary): { renamed: string[]; differ: string[] } {
  const differ: string[] = [];
  const renamed = Object.keys(project).sort().flatMap(tag => {
    const own = project[tag]!;
    if (Object.hasOwn(vault, tag)) {
      if (own.description !== vault[tag]!.description) differ.push(tag);
      return [];
    }
    const now = nameOf(vault, tag) ?? (own.description ? Object.keys(vault).find(name => vault[name]!.description === own.description && !Object.hasOwn(project, name)) : undefined);
    return now === undefined ? [] : [`${tag}: the vault calls it ${now}; tow dict rename ${tag} ${now} follows it`];
  });
  return { renamed, differ };
}
