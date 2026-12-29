// `tow dict`: the tag dictionary of the vault, or of the project the command runs in. Renaming and merging also change
// the tags of the notes or documents that use them; the text of a note is never changed.
import { accessSync, constants, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { draftOf, emptyDraft, isKebabName, planChanges, serialize, type Change as DictionaryChange, type Draft, type EntryDiff, type RawDictionary } from 'tag-ontology';
import { noteWrite, planOverlayRename, readDictionary, readNotes, replaceFile, writeAll, writeDictionary, WriteError, type Write } from 'tag-ontology/vault';
import { aliasesOf, foldTag, freeTag, fromVault, nameOf, PROJECT_DICTIONARY, projectTags, readTagsWithHash, vaultTags } from './dictionaries.ts';
import { plainFiles, vaultFiles } from './files.ts';
import { itemsOf, readNote, setProperty, type NoteFile } from './note.ts';
import { ConfigError, isFolder, isInside, readConfig, readObject, readText, realPlace, requireProject, resolveProject, type Config, type Project, type Vault } from './places.ts';
import { requireInside, type Change } from './set.ts';
import { oneLine, pathText } from './text.ts';

export interface Target {
  // Which dictionary is written; `vaultTags` are the vault's when the target is a project.
  name: 'vault' | 'project';
  file: string;
  vault: Vault | null;
  cfg: Config | null;
  project: Project | null;
}

export function targetOf(source: string | undefined, cwd: string, vault: Vault | null, project: Project | null): Target {
  const cfg = vault && readConfig(vault), inside = vault !== null && isInside(vault.root, cwd);
  const name = source ?? (inside || vault?.source === 'root' || !project ? 'vault' : 'project');
  if (name === 'vault') {
    if (!vault || !cfg) throw new ConfigError('no vault found; run tow-setup');
    const rawTarget = join(vault.root, cfg.tagDictionary!);
    if (!isInside(vault.root, rawTarget)) throw new ConfigError(`${cfg.tagDictionary!} leads out of the vault`);
    return { name, file: realPlace(rawTarget), vault, cfg, project: null };
  }
  if (name !== 'project') throw new ConfigError('--source must be vault or project');
  if (!project) throw new ConfigError('there is no TOW project here; run the command in the vault or the project, or name one with --source');
  requireProject(project);
  return { name, file: join(project.home, PROJECT_DICTIONARY), vault, cfg, project };
}

const FIELDS = { alias: 'aliases', broader: 'parents', related: 'related' } as const;

// The draft with the --set, --add and --remove values of the command line.
function draftWith(draft: Draft, changes: Change[], resolve: (tag: string, kind: Change['kind']) => string): Draft {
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
    const item = field === 'aliases' ? value : resolve(value, kind);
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
    if (item.status === 'removed') return [`- ${oneLine(item.tag, 200)}`];
    const fields = [...new Set([...item.status === 'changed' ? Object.keys(item.before) : [], ...Object.keys(item.after)])];
    if (item.status === 'added') return [`+ ${oneLine(item.tag, 200)}`, ...fields.map(field => `    ${field}: ${oneLine(text(item.after[field]), 300)}`)];
    return [`~ ${oneLine(item.tag, 200)}`, ...fields.filter(field => JSON.stringify(item.before[field]) !== JSON.stringify(item.after[field]))
      .map(field => `    ${field}: ${oneLine(text(item.before[field]), 300)} → ${oneLine(text(item.after[field]), 300)}`)];
  });
}

export interface Request { command: 'add' | 'edit' | 'rename' | 'merge' | 'remove' | 'show' | 'import'; words: string[]; changes: Change[]; alias: boolean; apply: boolean }

export function dict(target: Target, cwd: string, { command, words, changes, alias, apply }: Request): number {
  const { vault, cfg, project } = target;
  const need = { add: 1, edit: 1, rename: 2, merge: 2, remove: 1, show: 1, import: 1 }[command];
  if (words.length !== need) throw new ConfigError(`dict ${command} needs ${need === 2 ? 'two tags' : command === 'import' ? 'a project folder' : 'one tag'}; tow help dict explains it`);
  if (changes.length && !['add', 'edit'].includes(command)) throw new ConfigError(`dict ${command} does not take --add, --remove or --set`);
  if (!alias && !['rename', 'merge'].includes(command)) throw new ConfigError('--no-alias is only for dict rename and dict merge');
  if (apply && command === 'show') throw new ConfigError('dict show only reads; it does not take --apply');
  // Adding a tag for a note that is sent from a project is all that may reach the vault from outside.
  if (target.name === 'vault' && !['add', 'show'].includes(command) && !isInside(vault!.root, cwd)) {
    throw new ConfigError(`dict ${command} changes the vault; run it inside ${vault!.root}`);
  }
  if (!existsSync(target.file)) throw new ConfigError(`there is no tag dictionary at ${target.file}; tow-setup creates one`);
  const { raw: now, hash } = readTagsWithHash(target.file)!;
  const known = (given: string): string => {
    const found = nameOf(now, given.replace(/^#/, ''));
    if (found === undefined) throw new ConfigError(`${given} is not in the ${target.name}'s tag dictionary`);
    return found;
  };
  const [first, second] = words as [string, string];
  const above = target.name === 'project' && vault && cfg ? vaultTags(vault, cfg) ?? {} : {};

  if (command === 'show') {
    const { name, description, aliases, parents, children, related } = draftOf(now, known(first));
    console.log([
      oneLine(name, 200),
      `  ${oneLine(description, 400)}`,
      `  aliases: ${oneLine(text(aliases), 300)}`,
      `  broader: ${oneLine(text(parents), 300)}`,
      `  narrower: ${oneLine(text(children), 300)}`,
      `  related: ${oneLine(text(related), 300)}`,
    ].join('\n'));
    return 0;
  }

  let base = now;
  const steps: DictionaryChange[] = [];
  let rename: { from: string; to: string } | undefined;
  let topLevel: string | undefined;
  const resolve = (tag: string, kind: Change['kind']): string => {
    if (kind === 'remove') return nameOf(base, tag) ?? tag.replace(/^#/, '');
    const found = nameOf(base, tag) ?? nameOf(above, tag);
    if (found === undefined) throw new ConfigError(`${tag} is not in the tag dictionary`);
    if (!Object.hasOwn(base, found)) base = { ...base, ...fromVault(above, base, [found]) };
    return found;
  };
  if (command === 'add') {
    const name = freeTag(first), taken = nameOf(now, name), vaults = nameOf(above, name);
    if (taken !== undefined) throw new ConfigError(taken === name ? `${name} is already in the dictionary` : `${name} is already there as ${taken}; use that tag`);
    if (vaults !== undefined) throw new ConfigError(`the vault has ${vaults}; tag the document with it, and it is added here with its broader tags`);
    if (!isKebabName(name) && /^[\x20-\x7e]+$/.test(name)) throw new ConfigError(`${name}: write tag names in lowercase letters and digits joined by hyphens`);
    const draft = draftWith({ ...emptyDraft(), name }, changes, resolve);
    if (!draft.description) throw new ConfigError(`say what ${name} means: --set description="…"`);
    steps.push({ kind: 'add', draft });
    if (!draft.parents.length) topLevel = name;
  } else if (command === 'edit') {
    const tag = known(first);
    if (!changes.length) throw new ConfigError('say what to change; tow help dict explains it');
    steps.push({ kind: 'edit', tag, draft: draftWith(draftOf(now, tag), changes, resolve) });
  } else if (command === 'remove') {
    steps.push({ kind: 'delete', tag: known(first) });
  } else if (command === 'import') {
    const targetPath = realPlace(first);
    const found = isFolder(targetPath) ? resolveProject(targetPath, vault?.root ?? null) : null;
    const place = found?.registered ? found.project : { root: targetPath, home: targetPath };
    requireProject(place);
    const own = projectTags(place), more = Object.keys(own).filter(tag => nameOf(now, tag) === undefined);
    base = { ...now, ...fromVault(own, now, more) };
  } else {
    const from = known(first);
    if (command === 'rename') {
      const to = freeTag(second), taken = nameOf(now, to), vaults = nameOf(above, to);
      if (!isKebabName(to) && /^[\x20-\x7e]+$/.test(to)) throw new ConfigError(`${to}: write tag names in lowercase letters and digits joined by hyphens`);
      // A name that differs only in case or Unicode form is the same entry, and is renamed like any other below.
      if (vaults === to && !Object.hasOwn(now, to) && foldTag(from) !== foldTag(to)) {
        if (taken !== undefined && taken !== from) throw new ConfigError(`${to} is another name of ${taken} in this project; tow dict edit ${taken} --remove alias=${to} frees it`);
        // The vault renamed it: the project takes the vault's entry in place of its old copy.
        const freed = { ...now, [from]: { ...now[from]!, aliases: aliasesOf(now[from]).filter(name => foldTag(name) !== foldTag(to)) } };
        base = { ...freed, ...fromVault(above, freed, [to]) };
        // Other names that the project gave the tag stay with it, unless they mean another tag now.
        const { [from]: gone, ...rest } = base;
        const own = aliasesOf(gone).filter(name => nameOf(rest, name) === undefined && [undefined, to].includes(nameOf(above, name)));
        if (own.length) base[to] = { ...base[to]!, aliases: [...aliasesOf(base[to]), ...own] };
        steps.push(...merging(base, from, to, false));
      } else {
        if (taken !== undefined && taken !== from) throw new ConfigError(`${taken} is already in the dictionary; tow dict merge ${from} ${taken} joins them`);
        const draft = draftOf(now, from), old = alias && foldTag(from) !== foldTag(to) ? [from] : [];
        steps.push({ kind: 'edit', tag: from, draft: { ...draft, name: to, aliases: [...draft.aliases.filter(item => foldTag(item) !== foldTag(to)), ...old] } });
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
  console.log(`${target.name} dictionary: ${pathText(target.file)}`);
  for (const line of [...diffLines(added.map(tag => ({ tag, status: 'added', after: plan.dictionary[tag]! }))), ...diffLines(plan.diff)]) console.log(`  ${line}`);
  if (!plan.diff.length && !added.length) { console.log('  no change'); return 0; }
  for (const { message } of plan.issues.filter(item => !old.includes(item.message))) console.log(`  warning: ${oneLine(message, 400)}`);

  const users = rename ?? (command === 'remove' ? { from: known(first), to: '' } : undefined);
  const saves = !users ? [] : target.name === 'vault' ? notesWith(vault!, cfg!, users.from, users.to) : documentsWith(project!, users.from, users.to);
  if (apply) {
    if (readDictionary(target.file).hash !== hash) throw new ConfigError('the dictionary changed while this ran; run the command again');
    const before = readFileSync(target.file);
    all([...saves, {
      file: target.file,
      save: () => {
        // Again: writing the notes took a while, and the Obsidian plugin saves this file too.
        if (readDictionary(target.file).hash !== hash) throw new ConfigError('the dictionary changed while this ran; run the command again');
        writeDictionary(target.file, plan.dictionary, { eol: before.includes('\r\n') ? '\r\n' : '\n' });
      },
      undo: () => { if (!readFileSync(target.file).equals(before)) replaceFile(target.file, before); },
    }]);
  }
  if (topLevel !== undefined) {
    const where = target.name === 'vault' && !isInside(vault!.root, cwd) ? ` inside ${vault!.root}` : '';
    console.log(apply
      ? `${topLevel} is a top-level tag; tow dict edit ${topLevel} --add broader=…${where} puts it below another.`
      : `${topLevel} would be a top-level tag; --add broader=… puts it below another.`);
  }
  console.log(apply ? 'Done.' : 'Nothing was changed. Add --apply to do this.');
  return 0;
}

// All or nothing: a dictionary that has the new name and notes that have the old one would be hard to put right.
function all(writes: Write[]): void {
  try {
    writeAll(writes);
  } catch (error) {
    if (!(error instanceof WriteError)) throw error;
    throw new ConfigError(`${error.message}. ${error.stuck.length ? `These were changed before that and could not be put back: ${error.stuck.join(', ')}` : 'All other files are as they were'}`);
  }
}

function merging(tags: RawDictionary, from: string, to: string, alias: boolean): DictionaryChange[] {
  const source = draftOf(tags, from), target = draftOf(tags, to), not = (...names: string[]) => (tag: string) => !names.includes(tag);
  const union = (...lists: string[][]) => [...new Set(lists.flat())];
  // Ancestors of `to` between `from` and `to` stay on `from` so deleting `from` reparents them upward instead of making a cycle.
  const ancestorsOfTo = new Set<string>(), queue = [...target.parents];
  while (queue.length) {
    const item = queue.pop()!;
    if (item === to || ancestorsOfTo.has(item)) continue;
    ancestorsOfTo.add(item);
    if (Object.hasOwn(tags, item)) queue.push(...tags[item]!.broader ?? []);
  }
  const keepOnFrom = source.children.filter(tag => tag !== to && ancestorsOfTo.has(tag));
  const moveToTarget = source.children.filter(tag => !ancestorsOfTo.has(tag));
  const joined: Draft = {
    ...target,
    parents: union(target.parents.flatMap(tag => tag === from ? source.parents : [tag])).filter(not(to)),
    children: union(target.children, moveToTarget).filter(not(from, to)),
    related: union(target.related, source.related).filter(not(from, to)),
  };
  joined.related = joined.related.filter(tag => !joined.parents.includes(tag) && !joined.children.includes(tag));
  const uniqueAliases = (...lists: string[][]): string[] => {
    const seen = new Set<string>(), out: string[] = [];
    for (const item of lists.flat()) {
      const folded = foldTag(item);
      if (!seen.has(folded)) { seen.add(folded); out.push(item); }
    }
    return out;
  };
  // The old tag gives up its other narrower tags first, or removing it would hand them its broader ones too.
  return [
    { kind: 'edit', tag: from, draft: { ...source, children: keepOnFrom, related: [] } },
    { kind: 'edit', tag: to, draft: joined },
    { kind: 'delete', tag: from },
    ...alias ? [{ kind: 'edit', tag: to, draft: { ...joined, aliases: uniqueAliases(target.aliases, source.aliases, [from]).filter(name => foldTag(name) !== foldTag(to)) } } as const] : [],
  ];
}

// The notes whose frontmatter has the tag: said now, written when the returned functions run.
function notesWith(vault: Vault, cfg: Config, from: string, to: string): Write[] {
  // Every note folder, also the inbox: the search scope says where to look for notes, not which tags are right.
  const paths = vaultFiles(vault.root, { ...cfg, scope: 'vault' });
  if (paths === null) throw new ConfigError("git is missing or refused the vault, so the notes that use the tag can't be found");
  const { files, closed } = plainFiles(vault.root, paths), has = (tag: unknown) => foldTag(String(tag)) === foldTag(from);
  const isTarget = (tag: unknown) => to !== '' && foldTag(String(tag)) === foldTag(to);
  if (closed) console.log(`  no permission to read ${closed} note(s)`);
  const saves: Write[] = [], inText: string[] = [], left: string[] = [];
  const { notes, issues } = readNotes(vault.root, { paths: files });
  const unread = issues.flatMap(item => item.path !== undefined && readFileSync(join(vault.root, item.path), 'utf8').normalize('NFC').toLowerCase().includes(foldTag(from)) ? [item.path] : []);
  if (unread.length) console.log(`  ${unread.length} note(s) with frontmatter that can't be read mention ${oneLine(from, 100)}, and are left as they are: ${shown(unread)}`);
  for (const { path, frontmatter, tags, bodyTags } of notes) {
    if (bodyTags.some(has)) inText.push(path);
    if (!tags.some(has)) continue;
    if (!to) { left.push(path); continue; }
    const items = itemsOf(frontmatter, 'tags'), hasExactTarget = items.some(tag => String(tag).trim().replace(/^#/, '') === to);
    let placed = false;
    const next = items.flatMap((tag, index): (number | string)[] => {
      if (!has(tag) && !isTarget(tag)) return [index];
      if (placed) return [];
      placed = true;
      return hasExactTarget && String(tag).trim().replace(/^#/, '') === to ? [index] : [to];
    });
    const note: NoteFile = readNote(vault.root, path), changed = setProperty(note.text, 'tags', next);
    accessSync(note.file, constants.W_OK);
    saves.push(noteWrite(note.file, note.bytes, changed));
    console.log(`  ${pathText(path)}: tags ${oneLine(from, 100)} → ${oneLine(to, 100)}`);
  }
  if (left.length) console.log(`  ${left.length} note(s) keep the tag, which is then not in the dictionary: ${shown(left)}`);
  if (inText.length) console.log(`  ${inText.length} note(s) have #${oneLine(from, 100)} in their text, which is left as it is: ${shown(inText)}`);
  return saves;
}
const shown = (paths: string[]): string => `${paths.slice(0, 10).map(pathText).join(', ')}${paths.length > 10 ? ` and ${paths.length - 10} more` : ''}`;

function documentsWith(project: Project, from: string, to: string): Write[] {
  // With no new name the tag stays; the same search says where it is.
  const { paths, writes } = planOverlayRename(project.home, from, to || `${from} `);
  if (paths.length) console.log(to ? `  ${paths.length} document(s) with the tag: ${shown(paths)}` : `  ${paths.length} document(s) keep the tag, which is then not in the dictionary: ${shown(paths)}`);
  return to ? writes : [];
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

// `tow dict category`: a new entry in the vault's category dictionary.
export function addCategory(vault: Vault, cwd: string, words: string[], apply: boolean): number {
  const [value, description] = words, file = join(vault.root, readConfig(vault).categoryDictionary!);
  if (value === undefined || !description?.trim() || words.length !== 2) throw new ConfigError('dict category needs a value and what it means: tow dict category ai/rag "Retrieval-augmented generation"');
  requireInside(vault, cwd, 'dict category');
  if (!isInside(vault.root, file)) throw new ConfigError(`${readConfig(vault).categoryDictionary!} leads out of the vault`);
  if (!/^[^\s`/]+(\/[^\s`/]+)*$/u.test(value)) throw new ConfigError(`${value} is not a category: write one path without spaces, such as ai/rag`);
  if (!file.endsWith('.json')) throw new ConfigError('the category dictionary is a Markdown file of an older TOW; tow init makes the new one from it');
  if (!existsSync(file)) throw new ConfigError(`there is no category dictionary at ${file}; tow init --dictionaries creates one`);
  const before = readText(file), entries = readObject(file);
  if (Object.hasOwn(entries, value)) throw new ConfigError(`${value} is already in the category dictionary`);
  if (apply) {
    if (readFileSync(file, 'utf8') !== before) throw new ConfigError('the dictionary changed while this ran; run the command again');
    const serialized = serialize({ ...entries, [value]: { description } } as unknown as RawDictionary);
    replaceFile(file, before.includes('\r\n') ? serialized.replaceAll('\n', '\r\n') : serialized);
  }
  console.log(`${apply ? 'added' : 'would add'} ${oneLine(JSON.stringify(value), 200)}: ${oneLine(description, 400)}`);
  if (!apply) console.log('Nothing was changed. Add --apply to do this.');
  return 0;
}
