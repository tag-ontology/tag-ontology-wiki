// Changes one frontmatter property of a note and nothing else. The text around the property is copied as it is, and the
// result is read back and compared before anything is saved: the body, the other properties and the new value.
import { closeSync, ftruncateSync, lstatSync, openSync, readFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { readFrontmatter } from 'tag-ontology/vault';
import { isAlias, isMap, isScalar, isSeq, parse, parseDocument, stringify, visit, type Node, type Scalar } from 'yaml';
import { ConfigError } from './places.ts';

// The new items of a list: an old item by its place, which keeps its characters, or new text.
export type Items = (number | string)[];
export type Value = Items | { scalar: string } | null;

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

// Where the YAML between the --- lines starts and ends, as Obsidian and tag-ontology read it; null without frontmatter.
function block(note: string): { start: number; end: number } | null {
  let end = note.startsWith('---\n') ? note.indexOf('---', 3) : -1;
  while (end !== -1 && note[end - 1] !== '\n') end = note.indexOf('---', end + 3);
  return end === -1 ? null : { start: 4, end };
}

function quoted(value: string, type: Scalar['type']): string {
  const quotes = type === 'QUOTE_DOUBLE' || type === 'QUOTE_SINGLE' ? type : 'PLAIN';
  return stringify([value], { collectionStyle: 'flow', flowCollectionPadding: false, lineWidth: 0, defaultStringType: quotes }).trim().slice(1, -1);
}

// `4`, `true` and `2026-12-29` are written as they are; text is quoted where YAML would read something else.
function scalarText(value: string, old: Scalar | undefined): { text: string; value: unknown } {
  const type = old?.type;
  if (type !== 'QUOTE_DOUBLE' && type !== 'QUOTE_SINGLE') {
    try {
      const read: unknown = parse(value);
      if (typeof read === 'number' || typeof read === 'boolean') return { text: value, value: read };
    } catch { /* Not YAML on its own: text to quote. */ }
  }
  return { text: quoted(value, type), value };
}

export const propertyOf = (frontmatter: Record<string, unknown> | null, name: string): string | undefined =>
  Object.keys(frontmatter ?? {}).find(key => key === name || name === 'tags' && /^tags$/i.test(key));

// A property's items as a list: a single value is a list of one, and an empty property has none.
export function itemsOf(frontmatter: Record<string, unknown> | null, name: string): unknown[] {
  const key = propertyOf(frontmatter, name), value = key === undefined ? undefined : frontmatter![key];
  return value === undefined || value === null ? [] : Array.isArray(value) ? value : [value];
}

export function setProperty(text: string, name: string, value: Value): string {
  const refuse = (why: string): never => { throw new ConfigError(`${why}; change ${name} by hand`); };
  const bom = text.startsWith('\uFEFF') ? '\uFEFF' : '', original = text.slice(bom.length);
  const note = original.replaceAll('\r\n', '\n');
  if (note.includes('\r')) refuse('the note has line endings of an old kind');
  const before = readFrontmatter(text), old = itemsOf(before.frontmatter, name);
  if (before.error) refuse(`the frontmatter can't be read (${before.error.split('\n')[0]})`);

  const place = block(note), yaml = place ? note.slice(place.start, place.end) : '';
  const document = parseDocument(yaml), contents = document.contents as unknown;
  if (contents !== null && !(isMap(contents) && !contents.flow)) refuse('the frontmatter is not a list of properties');
  const pairs = isMap(contents) ? contents.items : [];
  const written = propertyOf(before.frontmatter, name) ?? name;
  const pair = pairs.find(item => isScalar(item.key) && item.key.value === written);
  const key = pair?.key as Scalar | undefined, node = (pair?.value ?? undefined) as Node | undefined;
  if (isMap(node) && value !== null) refuse('the property holds properties of its own');
  const nodes = isSeq(node) ? node.items : isScalar(node) && node.value !== null ? [node] : [];
  if (node) visit(node, (_, part) => {
    const { anchor, comment, commentBefore, tag } = part as { anchor?: string; comment?: string; commentBefore?: string; tag?: string };
    // The comment after a single value stays behind it; one inside a list would have no place to go.
    if (isAlias(part) || anchor || comment && part !== node || comment && !isScalar(node) || commentBefore || tag?.startsWith('!')) refuse('the property has a comment, an anchor or a type, which would be lost');
  });

  const keyText = key?.range ? yaml.slice(key.range[0], key.range[1]) : quoted(name, 'PLAIN');
  const source = (part: unknown): string => {
    const range = (part as Node).range!;
    const found = yaml.slice(range[0], range[1]).trimEnd();
    return isScalar(part) && !found.includes('\n') ? found : refuse('the list has items of more than one line');
  };
  let entry = '', expected: unknown;
  if (Array.isArray(value)) {
    const styles = new Set(nodes.map(item => isScalar(item) ? item.type : undefined));
    const style = styles.size === 1 ? [...styles][0] : 'PLAIN';
    // A tag that takes the place of another keeps its quotes.
    const typeAt = (place: number) => value.length === nodes.length && isScalar(nodes[place]) ? nodes[place].type : style;
    const items = value.map((item, place) => typeof item === 'number' ? source(nodes[item]) : quoted(item, typeAt(place)));
    expected = value.map(item => typeof item === 'number' ? old[item] : item);
    if (!items.length) entry = `${keyText}: []`;
    else if (isSeq(node) && node.flow && nodes.length) entry = `${keyText}: [${items.join(', ')}]`;
    else {
      const first = isSeq(node) && !node.flow ? (nodes[0] as Node | undefined)?.range?.[0] : undefined;
      const indent = first === undefined ? '  ' : /^ */.exec(yaml.slice(yaml.lastIndexOf('\n', first - 1) + 1))![0];
      entry = [`${keyText}:`, ...items.map(item => `${indent}- ${item}`)].join('\n');
    }
  } else if (value) {
    if (/[\p{Cc}\u2028\u2029]/u.test(value.scalar)) refuse('the value has a line break or a control character');
    const scalar = scalarText(value.scalar, isScalar(node) ? node : undefined);
    entry = `${keyText}: ${scalar.text}`;
    expected = scalar.value;
  }

  let changed: string;
  if (pair) {
    const start = key!.range![0];
    if (start > 0 && yaml[start - 1] !== '\n') refuse('the property does not start its own line');
    let end = Math.max(yaml.indexOf(':', key!.range![1]) + 1, node?.range?.[1] ?? 0);
    while (yaml[end - 1] === '\n') end--;
    if (value === null) {
      const next = yaml.indexOf('\n', end);
      end = next === -1 ? yaml.length : next + 1;
    }
    changed = yaml.slice(0, start) + entry + yaml.slice(end);
  } else {
    if (value === null) return text;
    changed = `${yaml}${yaml && !yaml.endsWith('\n') ? '\n' : ''}${entry}\n`;
  }
  const eol = original.includes('\r\n') ? '\r\n' : '\n', lines = (part: string) => part.replaceAll('\n', eol);
  // The rest of the note is taken from the original, whose line endings can be mixed.
  const rest = place ? original.slice(originalAt(original, place.end)) : original;
  const result = bom + (place ? original.slice(0, originalAt(original, place.start)) + merge(original, place.start, yaml, changed, lines)
    : `---${eol}${lines(changed)}---${eol}`) + rest;

  const after = readFrontmatter(result);
  const others = (frontmatter: Record<string, unknown> | null) => Object.entries(frontmatter ?? {}).filter(([other]) => other !== written);
  const now = after.frontmatter && Object.hasOwn(after.frontmatter, written) ? after.frontmatter[written] : undefined;
  if (after.error || after.body !== before.body || !result.endsWith(rest) || !same(others(before.frontmatter), others(after.frontmatter)) || !same(now, value === null ? undefined : expected)) {
    refuse('the frontmatter is written in a way that TOW can\'t change safely');
  }
  return result;
}

// The place in a note with \r\n line endings of a place in the same note with \n.
function originalAt(original: string, at: number): number {
  let place = 0;
  for (let passed = 0; passed < at; passed++) place += original.startsWith('\r\n', place) ? 2 : 1;
  return place;
}

// The new YAML with the old line endings of every line that stays, and `lines`' ending in what is new.
function merge(original: string, start: number, yaml: string, changed: string, lines: (part: string) => string): string {
  let head = 0, tail = 0;
  while (head < yaml.length && head < changed.length && yaml[head] === changed[head]) head++;
  while (tail < yaml.length - head && tail < changed.length - head && yaml[yaml.length - 1 - tail] === changed[changed.length - 1 - tail]) tail++;
  const from = (at: number) => originalAt(original, start + at);
  return original.slice(from(0), from(head)) + lines(changed.slice(head, changed.length - tail)) + original.slice(from(yaml.length - tail), from(yaml.length));
}

// ---- Files

export interface NoteFile { path: string; file: string; bytes: Buffer; text: string }

export function readNote(root: string, path: string): NoteFile {
  const file = join(root, path), stats = lstatSync(file, { throwIfNoEntry: false });
  if (!stats?.isFile()) throw new ConfigError(stats ? `${path} is not a plain file` : `${path} doesn't exist`);
  const bytes = readFileSync(file);
  try {
    return { path, file, bytes, text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) };
  } catch {
    throw new ConfigError(`${path} is not UTF-8 text`);
  }
}

// Written in place, not through a new file: Obsidian shows and sorts by the date that a file was made.
export function writeNote({ path, file, bytes }: NoteFile, text: string): void {
  const next = Buffer.from(text), handle = openSync(file, 'r+');
  const put = (content: Buffer) => {
    for (let at = 0; at < content.length;) at += writeSync(handle, content, at, content.length - at, at);
    ftruncateSync(handle, content.length);
  };
  const now = () => readFileSync(file);
  try {
    if (!now().equals(bytes)) throw new ConfigError(`${path} changed while this ran; nothing was written to it, run the command again`);
    try {
      put(next);
    } catch (error) {
      put(bytes);
      throw error;
    }
    // Something else saved the note in the same moment. What it wrote is the user's, so it stays.
    if (!now().equals(next)) throw new ConfigError(`${path} was saved by another program while this wrote to it; look at the note, then run the command again`);
  } finally {
    closeSync(handle);
  }
}
