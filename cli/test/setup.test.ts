import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { git, namesIn, place, WINDOWS, write } from './helpers.ts';

const TAGS = { rag: { description: 'RAG', broader: [] } }, NOTE = '---\ntags: [rag]\n---\nx\n';

function setUp(context: TestContext, files: Record<string, unknown>) {
  const { at, home, tow } = place(context), vault = write(join(at, 'vault'), files);
  mkdirSync(vault, { recursive: true });
  const run = (...args: string[]) => tow(vault, ['--root', vault, ...args]);
  const ok = (...args: string[]) => { const { code, out, err } = run(...args); assert.equal(code, 0, out + err); return out + err; };
  const no = (message: RegExp, ...args: string[]) => { const { code, out, err } = run(...args); assert.equal(code, 2, out + err); assert.match(err, message); };
  const file = (path: string) => readFileSync(join(vault, path), 'utf8');
  return { at, home, tow, vault, ok, no, file, has: (path: string) => existsSync(join(vault, path)) };
}

test('init shows and then creates the files and PARA folders of a new vault', context => {
  const { vault, ok, file } = setUp(context, {});
  assert.match(ok('init'), /would create 01_Projects\/[^]*would create tow\/config\.json\nNothing was changed/);
  assert.deepEqual(namesIn(vault), []);
  ok('init', '--apply');
  assert.deepEqual(namesIn(vault), ['00_Inbox', '01_Projects', '02_Areas', '03_Resources', '04_Archives', 'tow']);
  assert.deepEqual(namesIn(join(vault, 'tow')), ['categories.md', 'category-dictionary.json', 'config.json', 'tag-dictionary.json', 'tags.md']);
  assert.equal(file('tow/config.json'), '{"kind": "vault"}\n');
  writeFileSync(join(vault, 'tow/tags.md'), 'mine');
  assert.equal(ok('init', '--apply'), 'nothing to create\n');
  assert.equal(file('tow/tags.md'), 'mine');
});

test('init --scope vault keeps the folders, and dictionaries come only when asked for', context => {
  const { vault, ok, no, has } = setUp(context, { 'Notes/a.md': NOTE });
  assert.match(ok('init'), /notes outside the PARA folders/);
  ok('init', '--scope', 'vault', '--apply');
  assert.deepEqual(namesIn(vault), ['Notes', 'tow']);
  assert.equal(has('tow/tag-dictionary.json'), false);
  ok('init', '--dictionaries', '--apply');
  assert.equal(has('tow/tag-dictionary.json') && has('tow/category-dictionary.json'), true);
  no(/set "scope": "para" in tow\/config\.json/, 'init', '--scope', 'para');
  no(/--scope must be/, 'init', '--scope', 'all');
});

test('init writes only from inside the vault, and to places of the settings', context => {
  const { at, vault, tow, no, ok, has } = setUp(context, { 'tow/config.json': { kind: 'vault', scope: 'vault', tagDictionary: 'meta/t.json', categoryDictionary: 'meta/c.json' } });
  assert.match(tow(at, ['--root', vault, 'init', '--apply']).err, /run it inside/);
  const outsidePreview = tow(at, ['--root', vault, 'init', '--dictionaries']);
  assert.equal(outsidePreview.code, 0, outsidePreview.err);
  assert.ok(outsidePreview.out.includes(`Nothing was changed. Run this inside ${vault} with --apply to do this.`));
  ok('init', '--dictionaries', '--apply');
  assert.equal(has('meta/t.json') && has('meta/c.json') && !has('tow/tag-dictionary.json'), true);
  write(vault, { 'tow/config.json': { kind: 'vault', tagDictionary: 'x/one', categoryDictionary: 'x/one' } });
  no(/for two things/, 'init', '--apply');
  write(vault, { 'tow/config.json': { kind: 'vault' }, '02_Areas': 'a file' });
  no(/02_Areas should be a folder/, 'init', '--apply');
  assert.equal(has('01_Projects'), false, 'nothing is made before everything was looked at');
});

test('init does not follow links out of the vault', { skip: WINDOWS }, context => {
  const { at, vault, no } = setUp(context, {}), out = join(at, 'out');
  mkdirSync(out);
  symlinkSync(out, join(vault, 'tow'));
  no(/leads out/, 'init', '--apply');
  assert.deepEqual(namesIn(out), []);
});

test("a vault that only the Obsidian plugin used before 0.10 can be searched after init, and its files stay", context => {
  const old = JSON.stringify(TAGS), { ok, no, file, has } = setUp(context, { 'Tag-Dictionary.json': old, 'Notes/a.md': NOTE });
  assert.match(ok('config'), /tow init copies them/);
  no(/add --scope vault to search every folder/, 'init');
  assert.match(ok('init', '--scope', 'vault', '--apply'), /created tow\/tag-dictionary\.json from Tag-Dictionary\.json[^]*They can be deleted once/);
  assert.equal(file('tow/tag-dictionary.json'), old);
  assert.equal(file('Tag-Dictionary.json'), old);
  assert.equal(has('01_Projects'), false);
  assert.match(ok('search', '--tags', 'rag'), /Notes\/a\.md/);
  assert.match(ok('init', '--apply'), /these files[^]*: Tag-Dictionary\.json\.[^]*\nnothing to create\n$/);
});

test('the Markdown dictionaries and settings of TOW 0.4 become the new files', context => {
  const { ok, file, has } = setUp(context, {
    'tow.json': { projects: 'P', scope: 'vault' }, 'Tag-Dictionary.json': TAGS, 'Tag-Dictionary.md': '---\nupdated: 1\n---\r\n\r\n# Rules\r\n\r\nkeep me\r\n', 'tow/categories.md': 'my own\n',
    'Category-Dictionary.md': '# Categories\n\n### `ai` — artificial intelligence\n- `ai/rag` : retrieval (RAG)\n- no value\n', 'P/a.md': NOTE,
  });
  const out = ok('init', '--apply');
  assert.match(out, /added the text of Category-Dictionary\.md to tow\/categories\.md/);
  assert.deepEqual(JSON.parse(file('tow/config.json')), { kind: 'vault', projects: 'P', scope: 'vault' });
  assert.deepEqual(JSON.parse(file('tow/category-dictionary.json')), { ai: { description: 'artificial intelligence' }, 'ai/rag': { description: 'retrieval (RAG)' } });
  assert.match(file('tow/tags.md'), /^# Concept tags[^]*\n\n## Moved from Tag-Dictionary\.md\n\n# Rules\n\nkeep me\n$/);
  assert.match(file('tow/categories.md'), /^my own\n\n## Moved from Category-Dictionary\.md\n\n# Categories/);
  assert.equal(has('Category-Dictionary.md') && has('tow.json'), true);
  assert.match(ok('config'), /"projects": "P"/);
});

test('a vault with its files in .tow/ gets them in tow/', context => {
  const { vault, ok, file, has } = setUp(context, {
    '.tow/config.json': { kind: 'vault', tagDictionary: '.tow/mine.json', inbox: 'In' }, '.tow/mine.json': TAGS, '.tow/tags.md': 'rules\n', '.tow/sub/x.txt': 'x', '01_Projects/a.md': NOTE,
  });
  // What macOS keeps beside a file on a USB disk, as another system sees it.
  writeFileSync(join(vault, '.tow/._mine.json'), Buffer.from([0, 5, 22, 7, 255]));
  ok('init', '--apply');
  assert.deepEqual(JSON.parse(file('tow/config.json')), { kind: 'vault', tagDictionary: 'tow/mine.json', inbox: 'In' });
  assert.deepEqual([file('tow/mine.json'), file('tow/tags.md'), file('tow/sub/x.txt')], [file('.tow/mine.json'), 'rules\n', 'x']);
  assert.equal(has('In'), false, 'no folder is made in a vault that has its own');
});

test('two dictionaries that differ are for the user to settle', context => {
  const { no, has } = setUp(context, { 'Tag-Dictionary.json': TAGS, 'tow/tag-dictionary.json': { ai: { description: 'AI', broader: [] } }, '01_Projects/a.md': NOTE });
  no(/tow\/tag-dictionary\.json is already there and differs from Tag-Dictionary\.json/, 'init', '--apply');
  assert.equal(has('tow/config.json'), false);
});

test('rules in .tow/ are not left out when tow/ has others', context => {
  for (const [name, old] of [['tags.md', 'Tag-Dictionary.md'], ['categories.md', 'Category-Dictionary.md']]) {
    const { no, file, has } = setUp(context, { '.tow/config.json': { kind: 'vault' }, [`.tow/${name}`]: 'mine\n', [`tow/${name}`]: 'other\n', [old!]: 'old\n', '01_Projects/a.md': NOTE });
    no(/is already there and differs from \.tow\//, 'init', '--apply');
    assert.equal(file(`tow/${name}`), 'other\n');
    assert.equal(has('tow/config.json'), false);
  }
});

test('settings that can not be read are not passed over', context => {
  for (const files of [{}, { 'Tag-Dictionary.json': TAGS, '01_Projects/a.md': NOTE }]) {
    const { no, file, has } = setUp(context, { ...files, 'tow/config.json': '{broken' });
    no(/tow\/config\.json is there but can't be read/, 'init', '--apply');
    assert.equal(file('tow/config.json'), '{broken');
    assert.equal(has('tow/tags.md'), false);
  }
});

test('an empty dictionary never hides one with entries', context => {
  const tags = JSON.stringify(TAGS), typo = { kind: 'vault', tagDictionary: 'typo.json' }, note = { '01_Projects/a.md': NOTE };
  const vaults: Record<string, unknown>[] = [
    { '.tow/tag-dictionary.json': tags }, { '.tow/config.json': '{broken', '.tow/tag-dictionary.json': tags }, { 'tow/config.json': { kind: 'vault' }, '.tow/tag-dictionary.json': tags },
    { 'tow.json': { tagDictionary: 'typo.json' }, 'Tag-Dictionary.json': tags, ...note }, { 'tow/config.json': typo, 'tow/tag-dictionary.json': tags },
    { '.tow/config.json': typo, '.tow/tag-dictionary.json': tags, ...note },
    { 'Category-Dictionary.md': 'only words\n', '.tow/category-dictionary.json': '{"ai": {"description": "AI"}}', ...note },
  ];
  for (const files of vaults) for (const more of [[], ['--dictionaries']]) {
    const { no, has } = setUp(context, files);
    no(/which has no entries, and \S+ has some; /, 'init', ...more, '--apply');
    assert.equal(has('tow/tags.md') || has('typo.json'), false);
  }
});

test('what a stop says to do leads to a vault that works', context => {
  const categories = { 'Category-Dictionary.md': '- `ai` : AI\n' }, note = { '01_Projects/a.md': NOTE };
  const wrong = setUp(context, { '.tow/config.json': { kind: 'vault', tagDictionary: 'typo.json' }, '.tow/tag-dictionary.json': TAGS, ...note });
  wrong.no(/\.tow\/tag-dictionary\.json has some; correct "tagDictionary" in \.tow\/config\.json, or copy \.tow\/tag-dictionary\.json to typo\.json/, 'init');
  const list = setUp(context, { 'tow/config.json': { kind: 'vault', categoryDictionary: 'typo.json' }, ...categories, ...note });
  list.no(/remove "categoryDictionary" from tow\/config\.json, and TOW makes its dictionary from Category-Dictionary\.md/, 'init');
  write(list.vault, { 'tow/config.json': { kind: 'vault' } });
  list.ok('init', '--apply');
  assert.deepEqual(JSON.parse(list.file('tow/category-dictionary.json')), { ai: { description: 'AI' } });
  const words = setUp(context, { 'tow/config.json': { kind: 'vault', categoryDictionary: 'Category-Dictionary.md' }, 'tow/category-dictionary.json': '{"ai": {"description": "AI"}}', 'Category-Dictionary.md': 'words\n', ...note });
  words.no(/write "categoryDictionary": "tow\/category-dictionary\.json" in tow\/config\.json/, 'init');
});

test('an older vault without entries in .tow/ takes those of its root', context => {
  const { ok, file } = setUp(context, { '.tow/config.json': { kind: 'vault' }, '.tow/tag-dictionary.json': '{}', 'Tag-Dictionary.json': TAGS, 'Category-Dictionary.md': '- `ai` : AI\n', '01_Projects/a.md': NOTE });
  ok('init', '--apply');
  assert.deepEqual([JSON.parse(file('tow/tag-dictionary.json')), JSON.parse(file('tow/category-dictionary.json'))], [TAGS, { ai: { description: 'AI' } }]);
});

test("a new vault goes on with the dictionary chosen in the plugin", context => {
  const plugin = { '.obsidian/plugins/tag-ontology/data.json': { dictionaryPath: 'Meta/My-Tags.json', dictionaryPathExplicit: true }, 'Meta/My-Tags.json': TAGS, 'Notes/a.md': NOTE };
  const { ok, file, has } = setUp(context, plugin);
  ok('init', '--scope', 'vault', '--dictionaries', '--apply');
  assert.deepEqual(JSON.parse(file('tow/config.json')), { kind: 'vault', scope: 'vault', tagDictionary: 'Meta/My-Tags.json' });
  assert.equal(has('tow/tag-dictionary.json'), false);
  assert.match(ok('search', '--tags', 'rag'), /Notes\/a\.md/);
  setUp(context, { ...plugin, 'tow/config.json': { kind: 'vault' } }).no(/Meta\/My-Tags\.json has some; copy/, 'init');
  assert.match(setUp(context, { ...plugin, 'tow/config.json': { kind: 'vault' }, 'tow/tag-dictionary.json': { ai: { description: 'AI', broader: [] } } }).ok('init'), /plugin uses another dictionary, Meta\/My-Tags\.json/);
});

test('the dictionary that the plugin still uses is not called free to delete', context => {
  const { ok } = setUp(context, { '.obsidian/plugins/tag-ontology/data.json': { dictionaryPath: 'Tag-Dictionary.json', dictionaryPathExplicit: true }, 'Tag-Dictionary.json': TAGS, '01_Projects/a.md': NOTE });
  assert.match(ok('init', '--apply'), /plugin uses another dictionary, Tag-Dictionary\.json[^]*0\.10\.1 or later, with its setting changed\./);
});

test('older files that are not taken over are named, but not those in use or of a project', context => {
  const { ok, file } = setUp(context, { 'tow/config.json': { kind: 'vault', scope: 'vault' }, 'tow/tags.md': 'new\n', 'Tag-Dictionary.md': 'old\n', 'Category-Dictionary.md': '- `ai` : AI\n', '.tow/categories.md': 'x' });
  assert.match(ok('init', '--apply'), /does not read these files: Tag-Dictionary\.md, \.tow\/categories\.md\./);
  assert.equal(file('tow/tags.md'), 'new\n');
  assert.deepEqual(JSON.parse(file('tow/category-dictionary.json')), { ai: { description: 'AI' } });
  const used = setUp(context, { 'tow/config.json': { kind: 'vault', scope: 'vault', tagDictionary: './Tag-Dictionary.json' }, 'Tag-Dictionary.json': TAGS });
  assert.doesNotMatch(used.ok('init', '--apply'), /does not read/);
  write(used.vault, { 'tow/tag-dictionary.json': { ai: { description: 'AI', broader: [] } } });
  assert.match(used.ok('init'), /does not read these files: tow\/tag-dictionary\.json\./);
  for (const more of [[], ['--scope', 'vault', '--dictionaries']]) {
    const both = setUp(context, { '.tow/config.json': { kind: 'project' }, '.tow/tag-dictionary.json': TAGS });
    assert.doesNotMatch(both.ok('init', ...more, '--apply'), /does not read/);
    assert.equal(both.file('tow/tag-dictionary.json'), '{\n}\n');
    assert.deepEqual(JSON.parse(both.file('.tow/tag-dictionary.json')), TAGS);
  }
});

test('init can run again in a vault that was moved, and adds no PARA folders that it does without', context => {
  const { ok, has } = setUp(context, { 'Tag-Dictionary.json': TAGS, 'Category-Dictionary.md': 'only words\n', '01_Projects/a.md': NOTE });
  ok('init', '--apply');
  assert.match(ok('init', '--apply'), /these files: Tag-Dictionary\.json, Category-Dictionary\.md\.[^]*\nnothing to create\n$/);
  assert.equal(has('02_Areas'), false);
  ok('init', '--scope', 'para', '--apply');
  assert.equal(has('02_Areas'), true);
});

test('a dictionary without entries is filled from the older one, and a linked rule file stays a link', { skip: WINDOWS }, context => {
  const { vault, ok, file } = setUp(context, { 'Tag-Dictionary.json': TAGS, 'tow/tag-dictionary.json': '{\n}\n', 'Tag-Dictionary.md': 'old rule\n', 'rules.md': 'mine\n', '01_Projects/a.md': NOTE });
  symlinkSync('../rules.md', join(vault, 'tow/tags.md'));
  assert.match(ok('init', '--apply'), /filled tow\/tag-dictionary\.json, which had no entries, from Tag-Dictionary\.json/);
  assert.deepEqual(JSON.parse(file('tow/tag-dictionary.json')), TAGS);
  assert.ok(lstatSync(join(vault, 'tow/tags.md')).isSymbolicLink());
  assert.match(file('rules.md'), /^mine\n\n## Moved from Tag-Dictionary\.md\n\nold rule\n$/);
});

test('files that are not UTF-8 are neither rewritten nor copied', context => {
  const korean = Buffer.from('b3bb20b1d4c4a20a', 'hex'), files = { 'Tag-Dictionary.json': TAGS, '01_Projects/a.md': NOTE };
  for (const [path, more] of Object.entries({ 'tow/tags.md': { 'Tag-Dictionary.md': 'rule\n' }, 'Tag-Dictionary.md': {}, 'Category-Dictionary.md': {}, 'Tag-Dictionary.json': {}, 'tow.json': {} })) {
    const { vault, no, has } = setUp(context, { ...files, ...more });
    mkdirSync(join(vault, 'tow'), { recursive: true });
    writeFileSync(join(vault, path), korean);
    no(/is not UTF-8 text/, 'init', '--apply');
    assert.ok(readFileSync(join(vault, path)).equals(korean), path);
    assert.equal(has('tow/config.json'), false);
  }
  const dot = setUp(context, { '.tow/config.json': { kind: 'vault' }, 'Tag-Dictionary.md': 'rule\n', '01_Projects/a.md': NOTE });
  writeFileSync(join(dot.vault, '.tow/tags.md'), korean);
  dot.no(/is not UTF-8 text/, 'init', '--apply');
  const { vault, no } = setUp(context, { 'tow/config.json': { kind: 'vault' } }), broken = Buffer.concat([Buffer.from('{"a": {"description": "'), korean.subarray(0, 7), Buffer.from('", "broader": []}}')]);
  for (const [name, args] of [['category-dictionary.json', ['dict', 'category', 'b', 'x', '--apply']], ['tag-dictionary.json', ['dict', 'add', 'b', '--set', 'description=x', '--apply']]] as const) {
    writeFileSync(join(vault, 'tow', name), broken);
    no(/is not UTF-8 text/, ...args);
    assert.ok(readFileSync(join(vault, 'tow', name)).equals(broken), name);
  }
});

test("the plugin's empty first dictionary is not taken for an older vault", context => {
  const { ok, file } = setUp(context, { 'Tag-Dictionary.json': '{\n}\n' });
  assert.match(ok('init', '--scope', 'vault', '--dictionaries', '--apply'), /you can delete the old one/);
  assert.equal(file('tow/tag-dictionary.json'), '{\n}\n');
});

test('connect shows, previews and saves the vault of the user', context => {
  const { at, home, vault, tow } = setUp(context, { 'tow/config.json': { kind: 'vault' } }), saved = join(home, '.tow/config.json');
  assert.equal(tow(at, ['connect']).out, 'not connected\n');
  assert.match(tow(at, ['connect', 'vault']).out, /would connect not connected → /);
  assert.equal(existsSync(saved), false);
  assert.equal(tow(at, ['connect', 'vault', '--apply']).code, 0);
  assert.deepEqual(JSON.parse(readFileSync(saved, 'utf8')), { kind: 'user', vault });
  assert.equal(tow(at, ['connect']).out, `connected: ${vault} (from ~/.tow/config.json)\n`);
  assert.match(tow(at, ['connect', 'home', '--apply']).err, /not a TOW vault yet/);
  const other = write(join(at, 'other'), { 'tow/config.json': { kind: 'vault' } });
  assert.match(tow(at, ['connect'], { TOW_VAULT: other }).out, /other \(from TOW_VAULT/);
  assert.match(tow(at, ['connect', 'vault'], { TOW_VAULT: other }).err, /still overrides/);
  assert.match(tow(at, ['config']).err, /\(from user, tow\)/);
});

test('config prints the settings and says when the plugin uses another dictionary', context => {
  const { vault, tow, ok } = setUp(context, { 'tow/config.json': { kind: 'vault', inbox: 'In' } });
  const settings = JSON.parse(tow(vault, ['config']).out) as Record<string, string>;
  assert.equal(settings.inbox, 'In');
  assert.equal(settings.tagDictionary, 'tow/tag-dictionary.json');
  assert.match(ok('config'), /plugin settings not checked/);
  const plugin = (settings: object) => { write(vault, { '.obsidian/plugins/tag-ontology/data.json': settings }); return ok('config'); };
  assert.match(plugin({ dictionaryPath: 'x.json', dictionaryPathExplicit: true }), /plugin uses x\.json/);
  assert.doesNotMatch(plugin({ dictionaryPath: 'x.json', dictionaryPathExplicit: false }), /warning/);
});

test('names from before 0.8.0 are gone and say what to use', context => {
  const { vault, tow } = setUp(context, { 'tow/config.json': { kind: 'vault' } });
  for (const [old, now] of [['lint', 'tow check'], ['find ai', 'tow search --where'], ['lookup rag', 'tow search --tags'], ['category add a b', 'tow dict category'], ['verify-body a b', 'tow set'], ['ontology check', 'tow dict'], ['migrate', 'tow init'], ['project tag -', 'tow set'], ['project status', 'tow check'], ['project concepts x', 'tow dict import'], ['help lint', 'tow check'], ['help project status', 'tow check']] as const) {
    const { code, out, err } = tow(vault, old.split(' '));
    assert.equal(code, 2, old);
    assert.equal(out, '');
    assert.ok(err.includes('is gone since 0.9.0') && err.includes(now), err);
  }
  assert.match(tow(vault, ['nothing']).err, /unknown command: nothing/);
  assert.match(tow(vault, ['project', 'x']).err, /needs init or files/);
  for (const name of ['connect', 'config', 'init', 'project', 'send', 'set', 'check', 'dict', 'search', 'search-tags', 'install', 'update', 'uninstall']) {
    assert.match(tow(vault, ['help', name]).out, /^Usage: tow/, name);
    assert.equal(tow(vault, [name, '--help']).out, tow(vault, ['help', name]).out);
  }
});

test('folders in the settings are found by either form of their name', context => {
  const loose = (text: string) => text.normalize('NFD');
  const { vault, ok } = setUp(context, { 'tow/config.json': { kind: 'vault', projects: loose('프로젝트'), projectArchive: loose('보관') }, 'tow/tag-dictionary.json': TAGS, '프로젝트/a.md': NOTE, '프로젝트/x/보관/b.md': NOTE });
  if (!existsSync(join(vault, loose('프로젝트')))) { context.skip('two names are two folders on this disk'); return; }
  const found = () => assert.match(ok('search', '--tags', 'rag'), /1 found[^]*프로젝트\/a\.md/);
  found();
  write(vault, { 'd.md': NOTE });
  for (const [at, folder] of [loose('프로젝트'), '프로젝트'].entries()) ok('send', join(vault, 'd.md'), `${folder}/새${at}.md`, '--source', join(vault, 'd.md'));
  // Git can hold the other form too.
  git(vault, 'init', '-q');
  git(vault, 'config', 'core.precomposeunicode', 'false');
  git(vault, 'update-index', '--add', '--cacheinfo', `100644,${git(vault, 'hash-object', '-w', '프로젝트/a.md').trim()},${loose('프로젝트/a.md')}`);
  found();
});

test('a note folder that is not there yet is made by its name in the settings', context => {
  const { vault, ok, has } = setUp(context, { 'tow/config.json': { kind: 'vault', projects: '프로젝트' }, 'd.md': NOTE, 'tow/tag-dictionary.json': TAGS });
  ok('send', join(vault, 'd.md'), '프로젝트/a.md'.normalize('NFD'), '--source', join(vault, 'd.md'), '--apply');
  assert.equal(has('프로젝트/a.md'), true);
});

test('an older vault keeps its dictionary, named in the settings in another form', context => {
  const loose = (text: string) => text.normalize('NFD');
  for (const [set, disk] of [['사전', loose('사전')], [loose('사전'), '사전']]) {
    const { vault, ok, file } = setUp(context, { '.tow/config.json': { kind: 'vault', tagDictionary: `.tow/${set}.json` }, [`.tow/${disk}.json`]: TAGS, '01_Projects/a.md': NOTE });
    if (!existsSync(join(vault, `.tow/${set}.json`))) { context.skip('two names are two files on this disk'); return; }
    assert.doesNotMatch(ok('init', '--apply'), /does not read/);
    assert.equal(JSON.parse(file('tow/config.json')).tagDictionary, 'tow/사전.json');
    assert.match(ok('search', '--tags', 'rag'), /1 found/);
  }
});

test('a vault with broken settings never gives way to the connected one', context => {
  const { at, home, tow, vault, no } = setUp(context, { 'tow/tag-dictionary.json': TAGS, 'n.md': NOTE });
  const other = write(join(at, 'other'), { 'tow/config.json': { kind: 'vault' }, 'tow/tag-dictionary.json': TAGS, '01_Projects/a.md': NOTE });
  write(home, { '.tow/config.json': { kind: 'user', vault: other } });
  const before = readFileSync(join(other, 'tow/tag-dictionary.json'), 'utf8');
  for (const [settings, message] of [[Buffer.from('{"kind": "vault", "inbox": "\xb0\xa1"}', 'latin1'), /not UTF-8 text/], [Buffer.from('{"kind": "vault",'), /tow.config\.json is there but can't be read/]] as const) {
    writeFileSync(join(vault, 'tow/config.json'), settings);
    for (const args of [['send', 'n.md', '01_Projects/new.md', '--source', 'n.md', '--apply'], ['dict', 'add', 'neu', '--set', 'description=x', '--source', 'vault', '--apply'], ['search', '--tags', 'rag']]) {
      const { code, err } = tow(vault, args);
      assert.equal(code, 2, args.join(' '));
      assert.match(err, message);
      no(message, ...args);
    }
  }
  assert.deepEqual([namesIn(join(other, '01_Projects')), readFileSync(join(other, 'tow/tag-dictionary.json'), 'utf8')], [['a.md'], before]);
});

test('connect and missing-kind vault settings stop at tow/config.json', context => {
  const { at, home, tow, vault, no } = setUp(context, { 'tow/config.json': { scope: 'vault' }, 'tow/tag-dictionary.json': TAGS, 'n.md': NOTE });
  const other = write(join(at, 'other'), { 'tow/config.json': { kind: 'vault' }, 'tow/tag-dictionary.json': TAGS, '01_Projects/a.md': NOTE });
  write(home, { '.tow/config.json': { kind: 'user', vault: other } });
  const before = readFileSync(join(other, 'tow/tag-dictionary.json'), 'utf8');
  for (const args of [['send', 'n.md', '01_Projects/new.md', '--source', 'n.md', '--apply'], ['dict', 'add', 'neu', '--set', 'description=x', '--source', 'vault', '--apply']]) {
    const { code, err } = tow(vault, args);
    assert.equal(code, 2, args.join(' '));
    assert.match(err, /kind: must be "vault"/);
    no(/kind: must be "vault"/, ...args);
  }
  assert.deepEqual([namesIn(join(other, '01_Projects')), readFileSync(join(other, 'tow/tag-dictionary.json'), 'utf8')], [['a.md'], before]);
  const broken = write(join(at, 'broken'), { 'tow/config.json': '{"kind": "vault",', 'tow/tag-dictionary.json': TAGS });
  const conn = tow(at, ['connect', broken]);
  assert.equal(conn.code, 2);
  assert.match(conn.err, /tow[\\/]config\.json is there but can't be read/);
});
