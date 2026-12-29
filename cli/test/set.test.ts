import assert from 'node:assert/strict';
import fs, { mkdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { readFrontmatter } from 'tag-ontology/vault';
import { readNote, setProperty, writeNote, type Value } from '../src/note.ts';
import { pathFrom } from '../src/places.ts';
import { git, place, WINDOWS, write } from './helpers.ts';

const TAGS = {
  rag: { aliases: ['retrieval-augmented-generation'], description: 'r', broader: ['ai'] }, ai: { description: 'a', broader: [] },
  chunking: { description: 'c', broader: ['rag'] }, llm: { description: 'l', broader: ['ai'] },
};
function setUp(context: TestContext) {
  const all = place(context), vault = write(join(all.at, 'vault'), {
    'tow/config.json': { kind: 'vault', scope: 'vault' }, 'tow/tag-dictionary.json': TAGS, 'tow/category-dictionary.json': { 'ai/rag': { description: '' } },
  });
  const note = (text: string, path = 'a.md') => { write(vault, { [path]: text }); return path; };
  const read = (path = 'a.md') => readFileSync(join(vault, path), 'utf8');
  const set = (args: string[], cwd = vault) => all.tow(cwd, ['set', ...args]);
  return { ...all, vault, note, read, set };
}

const LIST = '---\n# mine\ntitle: "A: b"\ntags:\n  - "rag"\n  - "llm"\nzip: 01234\naliases: [x, \'y z\']\nempty:\n---\n';
const BODY = '# T\n\n---\ntags: [no]\n---\n| a | b |\n$x_1$  \n#rag\n';

test('one property changes and every other character stays', () => {
  const change = (text: string, name: string, value: Value) => setProperty(text, name, value);
  for (const [name, value, before, after] of [
    ['tags', [0, 1, 'chunking'], '  - "llm"\n', '  - "llm"\n  - "chunking"\n'],
    ['tags', [1], '  - "rag"\n  - "llm"\n', '  - "llm"\n'],
    ['tags', [], 'tags:\n  - "rag"\n  - "llm"\n', 'tags: []\n'],
    ['aliases', [1, 0, 'a: b'], "[x, 'y z']", "['y z', x, \"a: b\"]"],
    ['empty', ['x'], 'empty:\n', 'empty:\n  - x\n'],
    ['title', { scalar: 'C' }, '"A: b"', '"C"'],
    ['zip', { scalar: '7' }, '01234', '7'],
    ['empty', { scalar: 'yes: no' }, 'empty:\n', 'empty: "yes: no"\n'],
    ['zip', null, 'zip: 01234\n', ''],
    ['new', ['1', 'b'], 'empty:\n', 'empty:\nnew:\n  - "1"\n  - b\n'],
    ['new', { scalar: '2026-12-29' }, 'empty:\n', 'empty:\nnew: 2026-12-29\n'],
  ] as const) {
    for (const eol of ['\n', '\r\n']) for (const bom of ['', '\uFEFF']) {
      const lines = (text: string) => bom + text.replaceAll('\n', eol);
      assert.equal(change(lines(LIST + BODY), name, value as Value), lines(LIST.replace(before, () => after) + BODY), `${name} ${JSON.stringify(value)}`);
    }
  }
  assert.equal(change('text\n', 'tags', ['rag']), '---\ntags:\n  - rag\n---\ntext\n');
  assert.equal(change('---\n---\ntext', 'tags', ['rag']), '---\ntags:\n  - rag\n---\ntext');
  assert.equal(change('---\ntags: rag # why\n---\n', 'tags', []), '---\ntags: [] # why\n---\n');
  assert.equal(change('---\ntags: rag\n---\n', 'tags', [0, 'llm']), '---\ntags:\n  - rag\n  - llm\n---\n');
  assert.equal(change('---\nTags: [rag]\n---\n', 'tags', [0, 'llm']), '---\nTags: [rag, llm]\n---\n');
  // Mixed line endings stay where they are.
  assert.equal(change('---\na: 1\r\ntags: [rag]\n---\r\nx\ny\r\n', 'tags', [0, 'llm']), '---\na: 1\r\ntags: [rag, llm]\n---\r\nx\ny\r\n');
});

test('frontmatter that can not be changed safely is refused', () => {
  for (const text of [
    '---\ntags: [rag\n---\n', '---\n- a\n---\n', '---\n{tags: [rag]}\n---\n', '---\ntags:\n  - rag # why\n---\n', '---\ntags: &t [rag]\nb: *t\n---\n',
    '---\na: &t [rag]\ntags: *t\n---\n', '---\ntags:\n  a: b\n---\n', '---\ntags:\n  - |\n    rag\n---\n', '---\ntags: [rag]\ntags: [llm]\n---\n', '---\ra: 1\r---\r',
  ]) assert.throws(() => setProperty(text, 'tags', [0, 'llm']), /by hand/, text);
  assert.throws(() => setProperty('---\na: 1\n---\n', 'a', { scalar: 'b\nc' }), /line break/);
});

test('a preview writes nothing, and --apply changes only the frontmatter, also of a note that is not committed', context => {
  const { vault, note, read, set } = setUp(context);
  git(vault, 'init', '-q');
  note(LIST + BODY);
  git(vault, 'add', '.');
  git(vault, 'commit', '-qm', 'x');
  note(`${LIST}${BODY}my own change that is not in Git\n`);
  const args = ['a.md', '--add', 'tags=#Retrieval-Augmented-Generation', '--add', 'tags=chunking', '--remove', 'tags=llm', '--set', 'status=done', '--add', 'category=ai/rag'];
  const shown = set(args);
  assert.equal(shown.out, 'a.md: would change tags + chunking, tags - llm, status = done, category + ai/rag\nNothing was changed. Add --apply to do this.\n', shown.err);
  assert.equal(read(), `${LIST}${BODY}my own change that is not in Git\n`);
  const born = statSync(join(vault, 'a.md'));
  assert.equal(set([...args, '--apply']).code, 0);
  const now = read();
  assert.ok(now.endsWith(`---\n${BODY}my own change that is not in Git\n`));
  assert.deepEqual(readFrontmatter(now).frontmatter, { title: 'A: b', tags: ['rag', 'chunking'], zip: 1234, aliases: ['x', 'y z'], empty: null, status: 'done', category: ['ai/rag'] });
  assert.ok(now.includes('zip: 01234\n') && now.includes('# mine\n'));
  const file = statSync(join(vault, 'a.md'));
  assert.deepEqual([file.ino, file.birthtimeMs, file.mode], [born.ino, born.birthtimeMs, born.mode]);
  assert.match(set([...args, '--apply']).out, /^a\.md: no change\n/);
});

test('only names of the dictionaries are written, and one refused note leaves all of them alone', context => {
  const { vault, note, read, set, tow } = setUp(context);
  note('---\ntags: [mine]\n---\n');
  note('---\ntags: [rag\n---\n', 'broken.md');
  for (const [args, message] of [
    [['a.md', '--add', 'tags=chunkin'], /chunkin is not in the tag dictionary\. Similar: chunking\./],
    [['a.md', '--add', 'category=ai'], /ai is not in the category dictionary/], [['a.md', '--set', 'category=rag'], /Similar: ai\/rag/],
    [['a.md', 'broken.md', '--add', 'tags=rag', '--apply'], /broken|can't be read/], [['a.md', '--add', 'tags'], /needs name=value/], [['a.md', '--set', 'tags='], /empty/],
    [['tow/tags.md', '--add', 'tags=rag'], /not a note/], [['../x.md', '--add', 'tags=rag'], /not a note/], [['no.md', '--add', 'tags=rag'], /doesn't exist/], [['a.md'], /at least one of/],
  ] as const) {
    const { code, err } = set([...args]);
    assert.equal(code, 2, args.join(' '));
    assert.match(err, message);
  }
  assert.equal(read(), '---\ntags: [mine]\n---\n');
  // A tag that was already there is no reason to refuse another.
  assert.equal(set(['a.md', './a.md', '--add', 'tags=rag', '--apply']).code, 0);
  assert.equal(read(), '---\ntags: [mine, rag]\n---\n');
  if (!WINDOWS) {
    symlinkSync(join(vault, 'a.md'), join(vault, 'link.md'));
    assert.match(set(['link.md', '--add', 'tags=llm']).err, /link/);
  }
  assert.match(tow(join(vault, '..'), ['--root', vault, 'set', join(vault, 'a.md'), '--add', 'tags=llm', '--apply']).err, /run it inside/);
});

test('--set writes one value, or a whole list in order', context => {
  const { note, read, set, vault } = setUp(context);
  write(vault, { 'tow/category-dictionary.json': { a: { description: '' }, b: { description: '' }, c: { description: '' } } });
  note('---\ncategory: [a, "b"]\nstatus: "open"\n---\n');
  set(['a.md', '--set', 'category=b', '--set', 'category=c', '--set', 'status=done', '--apply']);
  assert.equal(read(), '---\ncategory: ["b", "c"]\nstatus: "done"\n---\n');
  set(['a.md', '--set', 'category=c', '--remove', 'status', '--apply']);
  assert.equal(read(), '---\ncategory: ["c"]\n---\n');
});

test('without dictionaries values are free, and it says that they were not checked', context => {
  const { at, tow } = setUp(context), vault = write(join(at, 'free'), { 'tow/config.json': { kind: 'vault', scope: 'vault' }, 'a.md': 'text\n' });
  const { out, code } = tow(vault, ['set', 'a.md', '--add', 'tags=Anything', '--add', 'category=x', '--apply']);
  assert.equal(code, 0);
  assert.match(out, /no tag dictionary, so the tags were not checked/);
  assert.equal(readFileSync(join(vault, 'a.md'), 'utf8'), '---\ntags:\n  - Anything\ncategory:\n  - x\n---\ntext\n');
  assert.equal(tow(vault, ['set', 'a.md', '--add', 'tags=two words']).code, 2);
});

test('a note that changed meanwhile is not written', context => {
  const { vault, note, read } = setUp(context);
  note('---\ntags: [rag]\n---\nold\n');
  const seen = readNote(vault, 'a.md');
  note('---\ntags: [rag]\n---\nsomeone typed\n');
  assert.throws(() => writeNote(seen, setProperty(seen.text, 'tags', [])), /was changed by another program/);
  assert.equal(read(), '---\ntags: [rag]\n---\nsomeone typed\n');
});

test('what another program saves in the same moment stays', context => {
  const { vault, note, read } = setUp(context);
  note('---\ntags: [rag]\n---\nold\n');
  const seen = readNote(vault, 'a.md'), real = fs.ftruncateSync;
  fs.ftruncateSync = (...args) => { real(...args); fs.writeFileSync(join(vault, 'a.md'), 'the user typed this\n'); };
  syncBuiltinESMExports();
  try {
    assert.throws(() => writeNote(seen, setProperty(seen.text, 'tags', [])), /was changed by another program/);
  } finally {
    fs.ftruncateSync = real;
    syncBuiltinESMExports();
  }
  assert.equal(read(), 'the user typed this\n');
});

test('project documents are not edited: their tags go to .tow/', context => {
  const { at, vault, tow } = setUp(context), text = '---\ntags: [x]\n---\nword\n';
  const project = write(join(at, 'project'), { '.tow/config.json': { kind: 'project' }, 'docs/a.md': text });
  git(project, 'init', '-q');
  git(project, 'add', 'docs');
  mkdirSync(join(project, 'docs/deep'));
  const env = { TOW_VAULT: vault }, tags = () => (JSON.parse(readFileSync(join(project, '.tow/documents.json'), 'utf8')) as Record<string, { tags: string[] }>)['docs/a.md']?.tags;
  write(project, { '.tow/tag-dictionary.json': {}, '.tow/documents.json': {} });
  const first = tow(join(project, 'docs'), ['set', 'a.md', '--add', 'tags=chunking', '--add', 'tags=retrieval-augmented-generation', '--apply'], env);
  assert.equal(first.code, 0, first.err);
  assert.deepEqual(tags(), ['chunking', 'rag']);
  assert.equal(readFileSync(join(project, 'docs/a.md'), 'utf8'), text);
  // The dictionary got the tags with what is above them.
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(project, '.tow/tag-dictionary.json'), 'utf8')) as object), ['ai', 'chunking', 'rag']);
  assert.equal(tow(project, ['set', 'docs/a.md', '--remove', 'tags=rag', '--apply']).code, 0, 'also without a vault');
  assert.deepEqual(tags(), ['chunking']);
  assert.match(tow(project, ['set', 'docs/a.md', '--set', 'status=done'], env).err, /are not edited/);
  assert.match(tow(project, ['set', 'docs/a.md', '--add', 'tags=nothing'], env).err, /not in the tag dictionary/);
});

test('sending to the vault checks tags and categories by its dictionaries', context => {
  const { at, vault, tow } = setUp(context), project = write(join(at, 'project'), { 's.md': 'text\n' });
  mkdirSync(join(vault, '00_Inbox'));
  const send = (frontmatter: string, name = 'n') => {
    write(project, { 'd.md': `---\n${frontmatter}\n---\ntext\n` });
    return tow(project, ['--root', vault, 'send', 'd.md', `00_Inbox/${name}.md`, '--source', 's.md', '--apply']);
  };
  const nope = send('tags: [nope]');
  assert.match(nope.err, /nope is not in the tag dictionary/);
  assert.match(nope.err, /--source vault/);
  assert.match(send('tags: [Retrieval-Augmented-Generation]').err, /write rag instead/);
  assert.match(tow(project, ['--root', vault, 'send', '--sour', 's.md', 'd.md', '00_Inbox/n.md', '--apply']).err, /Unknown option '--sour'/);
  const badCategory = send('category: [zzz]');
  assert.match(badCategory.err, /zzz is not in the category dictionary/);
  assert.ok(badCategory.err.includes(`inside ${vault}`), badCategory.err);
  assert.equal(send('tags: [rag]\ncategory: [ai/rag]').code, 0);
  assert.match(tow(project, ['--root', vault, 'dict', 'add', 'evals', '--source', 'vault', '--set', 'description=e', '--add', 'broader=ai', '--apply']).out, /\+ evals/);
  assert.equal(send('tags: [evals]', 'm').code, 0);
  writeFileSync(join(vault, 'tow/tag-dictionary.json'), '{');
  assert.match(send('tags: [rag]', 'o').err, /has errors/);
});

test('scalarText keeps ambiguous scalars quoted while keeping real numbers and booleans plain', () => {
  for (const value of ['1 # hi', 'true # ok', '.nan', '.inf', '0x10']) {
    const out = setProperty('---\ntitle: t\n---\n', 'note', { scalar: value });
    assert.equal(readFrontmatter(out).frontmatter?.note, value, value);
    assert.equal(typeof readFrontmatter(out).frontmatter?.note, 'string', value);
  }
  for (const [value, expected] of [['7', 7], ['-3.5', -3.5], ['true', true], ['false', false]] as const) {
    const out = setProperty('---\ntitle: t\n---\n', 'note', { scalar: value });
    assert.equal(readFrontmatter(out).frontmatter?.note, expected, value);
  }
});

test('set canonicalizes tag casing and stray #, writes scalar undefined/null, and honors --root', context => {
  const { at, vault, note, read, set, tow } = setUp(context);
  note('---\ntags:\n  - "RAG"\n  - "#rag"\n---\nbody\n');
  assert.equal(set(['a.md', '--add', 'tags=rag', '--apply']).code, 0);
  assert.equal(read(), '---\ntags:\n  - "rag"\n---\nbody\n');

  note('---\ntags: ["RAG"]\nempty:\n---\nbody\n');
  assert.equal(set(['a.md', '--set', 'tags=rag', '--set', 'status=undefined', '--set', 'empty=null', '--apply']).code, 0);
  assert.equal(read(), '---\ntags: ["rag"]\nempty: "null"\nstatus: undefined\n---\nbody\n');

  const project = write(join(at, 'project'), { '.tow/config.json': { kind: 'project' }, '.tow/tag-dictionary.json': TAGS, '.tow/documents.json': {}, 'a.md': 'text\n' });
  git(project, 'init', '-q');
  git(project, 'add', 'a.md');
  write(project, { '.tow/documents.json': { 'a.md': { tags: ['RAG'] } } });
  assert.equal(tow(project, ['set', 'a.md', '--add', 'tags=rag', '--apply']).code, 0);
  assert.deepEqual((JSON.parse(readFileSync(join(project, '.tow/documents.json'), 'utf8')) as Record<string, { tags: string[] }>)['a.md']?.tags, ['rag']);

  const routed = tow(project, ['--root', vault, 'set', 'a.md', '--add', 'tags=llm', '--apply']);
  assert.equal(routed.code, 2);
  assert.match(routed.err, /run it inside/);
});

test('set rejects mixed/empty flags, deduplicates repeated --set and dual duplicates, preserves mixed-case scalars, and guards TOW/', context => {
  const { vault, note, read, set } = setUp(context);
  // Commented scalar cannot become a multi-line list or be removed without losing the comment.
  assert.throws(() => setProperty('---\ntags: rag # why\n---\n', 'tags', [0, 'llm']), /comment/);
  assert.throws(() => setProperty('---\ntags: rag # why\n---\n', 'tags', null), /comment/);
  // Mixed-case boolean stays a string, not a YAML boolean.
  const mixed = setProperty('---\ntitle: t\n---\n', 'note', { scalar: 'tRuE' });
  assert.equal(readFrontmatter(mixed).frontmatter?.note, 'tRuE');
  assert.equal(typeof readFrontmatter(mixed).frontmatter?.note, 'string');

  note('---\ntags: ["RAG", "rag"]\n---\nbody\n');
  assert.equal(set(['a.md', '--set', 'tags=rag', '--set', 'tags=RAG', '--apply']).code, 0);
  assert.equal(read(), '---\ntags: ["rag"]\n---\nbody\n');

  note('---\ntags: ["RAG", "rag"]\n---\nbody\n');
  assert.equal(set(['a.md', '--add', 'tags=rag', '--apply']).code, 0);
  assert.equal(read(), '---\ntags: ["rag"]\n---\nbody\n');

  assert.equal(set(['a.md', '--set', 'tags=rag', '--add', 'tags=llm']).code, 2);
  assert.match(set(['a.md', '--set', 'tags=rag', '--remove', 'tags=llm']).err, /cannot combine --set/);
  assert.match(set(['a.md', '--remove', 'tags=']).err, /empty/);
  assert.match(set(['TOW/x.md', '--add', 'tags=rag']).err, /not a note/);

  assert.equal(pathFrom(vault, vault, '..notes.md'), '..notes.md');
  assert.equal(pathFrom(vault, vault, '../outside.md'), '..');
});
