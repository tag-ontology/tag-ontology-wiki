import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { Result } from '../src/search.ts';
import { git, place, TOW, WINDOWS, write } from './helpers.ts';

const CONFIG = { kind: 'vault', projects: 'projects', areas: 'areas', resources: 'resources', archives: 'archives' };
const RAG = { rag: { description: 'r', aliases: ['retrieval-augmented-generation'], broader: [] } };

function setUp(context: TestContext, config: object = CONFIG) {
  const { at, tow, ...rest } = place(context);
  const vault = write(join(at, 'vault'), { 'tow/config.json': config, 'tow/tag-dictionary.json': RAG });
  for (const folder of ['projects', 'areas', 'resources']) mkdirSync(join(vault, folder));
  const json = (cwd: string, args: string[], more?: NodeJS.ProcessEnv): Result & { code: number | null } => {
    const { code, out, err } = tow(cwd, [...args, '--json'], more);
    assert.equal(err, '');
    return { code, ...JSON.parse(out) as Result };
  };
  return { ...rest, at, vault, tow, json };
}
const paths = (result: Result, source = 'vault') => result.sources.find(item => item.source === source)?.documents?.map(item => item.path).sort();
const project = (at: string, files: Record<string, unknown> = {}) => write(join(at, 'project'), {
  '.tow/config.json': { kind: 'project' }, '.tow/tag-dictionary.json': { ranking: { description: 'k', broader: ['rag'] } }, ...files,
});

test('para scope leaves out other folders, project archives, hidden files and tow/', context => {
  const { vault, json } = setUp(context);
  const kept = ['archives/keep.md', 'areas/keep.md', 'projects/keep.md', 'projects/tow/kept.md'];
  const left = ['outside/drop.md', 'projects/Example/archive/old.md', 'projects/readme.txt', 'tow/tags.md', '.obsidian/private.md', 'projects/.hidden/x.md', 'root.md'];
  write(vault, Object.fromEntries([...kept, ...left].map(path => [path, 'word'])));
  assert.deepEqual(paths(json(vault, ['search', '--body', 'word'])), kept);
  git(vault, 'init', '-q');
  assert.deepEqual(paths(json(vault, ['search', '--body', 'word'])), kept);
});

test('vault scope reads every visible note but tow/ and the Markdown category dictionary', context => {
  const { vault, json } = setUp(context, { kind: 'vault', scope: 'vault', categoryDictionary: 'meta/Categories.md' });
  write(vault, { 'root.md': 'word', 'outside/note.md': 'word', 'tow/tags.md': 'word', '.obsidian/x.md': 'word', 'meta/Categories.md': 'word' });
  const result = json(vault, ['search', '--body', 'word']);
  assert.deepEqual(paths(result), ['outside/note.md', 'root.md']);
  assert.deepEqual(result.scope, ['.']);
});

test('ignored, deleted and linked notes are not read, untracked ones are', context => {
  const { vault, json } = setUp(context);
  git(vault, 'init', '-q');
  write(vault, { 'projects/open.md': 'word', 'projects/private.md': 'word', 'projects/gone.md': 'word', 'outside.md': 'word', '.gitignore': 'projects/private.md\n' });
  if (!WINDOWS) symlinkSync(join(vault, 'outside.md'), join(vault, 'projects/link.md'));
  git(vault, 'add', '.');
  rmSync(join(vault, 'projects/gone.md'));
  write(vault, { 'projects/untracked.md': 'word' });
  assert.deepEqual(paths(json(vault, ['search', '--body', 'word'])), ['projects/open.md', 'projects/untracked.md']);
});

test('a vault whose ignore rules are unknown is not searched', context => {
  const { vault, tow } = setUp(context);
  git(vault, 'init', '-q');
  write(vault, { 'projects/private.md': 'secret', '.gitignore': 'projects/private.md\n' });
  git(vault, 'add', '.');
  const refused = /^not searched: vault: git is missing or refused this folder/;
  const without = tow(vault, ['search', '--body', 'secret'], { PATH: '', Path: '' });
  assert.equal(without.code, 1);
  assert.match(without.out, refused);
  for (const file of ['.git/index', '.git/config']) {
    writeFileSync(join(vault, file), '[broken');
    const { code, out } = tow(vault, ['search', '--body', 'secret']);
    assert.equal(code, 1, file);
    assert.match(out, refused);
  }
});

test('a note without read permission does not stop the search', { skip: WINDOWS || process.getuid?.() === 0 }, context => {
  const { vault, json } = setUp(context);
  write(vault, { 'projects/open.md': 'word', 'projects/closed.md': 'word' });
  chmodSync(join(vault, 'projects/closed.md'), 0);
  const result = json(vault, ['search', '--body', 'word']);
  assert.deepEqual(paths(result), ['projects/open.md']);
  assert.deepEqual(result.unavailable, ['vault: no permission to read 1 document(s)']);
});

test('conditions join, and a value may start with = or a dash', context => {
  const { vault, json } = setUp(context);
  write(vault, {
    'projects/a.md': '---\ntags: [rag]\ntype: x\nstatus: open\n---\n-kernel here\n',
    'projects/b.md': '---\ntags: [rag]\ntype: x\nstatus: done\n---\n-kernel here\n',
  });
  assert.deepEqual(paths(json(vault, ['search', '--tags', '=rag', '--where', 'status!=done', '--where', 'type=x', '--body=-kernel'])), ['projects/a.md']);
  assert.deepEqual(paths(json(vault, ['search', '--tags==rag', '--limit', '1', '--offset', '1'])), ['projects/b.md']);
  assert.equal(json(vault, ['search-tags', 'retrieval', '--limit', '5']).sources[0]?.tags?.[0]?.tag, 'rag');
});

test('wrong usage and unknown tags are errors, not empty results', context => {
  const { vault, tow } = setUp(context);
  write(vault, { 'projects/a.md': '---\ntags: [rag]\n---\n' });
  for (const [args, message] of [
    [['search', '--tags', 'retrieval-augmented-generatoin'], /^tow: Unknown tag retrieval-augmented-generatoin\. Try: rag\.\n$/],
    [['search'], /^tow: search needs at least one of --tags/],
    [['search', '--body', 'x', '--limit', '0'], /^tow: --limit must be a positive integer/],
    [['search', '--body', 'x', '--source', 'web'], /^tow: --source must be vault or project/],
    [['search', '--nope'], /^tow: Unknown option '--nope'/],
    [['nope'], /^tow: unknown command: nope/],
    [['--root', join(vault, 'missing'), 'search', '--body', 'x'], /^tow: configured vault does not exist/],
  ] as const) {
    const { code, out, err } = tow(vault, [...args]);
    assert.deepEqual([code, out], [2, ''], args.join(' '));
    assert.match(err, message);
  }
});

test('a broken dictionary is reported with its message', context => {
  const { vault, json } = setUp(context);
  write(vault, { 'projects/a.md': 'word', 'tow/tag-dictionary.json': { a: { description: '', broader: ['b'] }, b: { description: '', broader: ['a'] } } });
  const { code, sources, unavailable } = json(vault, ['search', '--body', 'word']);
  assert.deepEqual([code, sources], [1, []]);
  assert.match(unavailable[0]!, /^vault: .*cycle/i);
});

test('a project is searched with both dictionaries, and documents outside Git only when tagged', context => {
  const { at, vault, json } = setUp(context);
  const folder = project(at, {
    'tracked.md': 'word', 'tagged.md': 'word', 'untracked.md': 'word', 'old/e.md': 'word', 'build/x.md': 'word',
    '.tow/config.json': { kind: 'project', exclude: ['build', '**/e.md'] }, '.tow/documents.local.json': { 'tagged.md': { tags: ['ranking'] } },
  });
  git(folder, 'init', '-q');
  git(folder, 'add', 'tracked.md', 'old');
  const result = json(folder, ['--root', vault, 'search', '--body', 'word']);
  assert.deepEqual(result.sources.map(item => [item.source, item.root]), [['vault', vault], ['project', folder]]);
  assert.deepEqual(paths(result, 'project'), ['tagged.md', 'tracked.md']);
  assert.deepEqual(result.unavailable, ['project: 1 untracked or ignored document(s) not searched; tow project files lists them']);
  // The project's concept is below one that only the vault knows.
  assert.deepEqual(paths(json(folder, ['--root', vault, 'search', '--tags', 'rag', '--source', 'project']), 'project'), ['tagged.md']);
  assert.deepEqual(json(folder, ['--root', vault, 'search', '--body', 'word', '--source', 'vault']).sources.map(item => item.source), ['vault']);
});

test('without a vault the project is searched on its own', context => {
  const { at, json, tow } = setUp(context);
  const folder = project(at, { 'a.md': 'word', '.tow/tag-dictionary.json': RAG, '.tow/documents.json': { 'a.md': { tags: ['rag'] } } });
  const result = json(folder, ['search', '--tags', 'retrieval-augmented-generation']);
  assert.deepEqual([result.code, result.scope, paths(result, 'project')], [0, [], ['a.md']]);
  assert.match(result.unavailable[0]!, /^vault: no vault is connected/);
  assert.match(tow(folder, ['search', '--body', 'word', '--source', 'vault']).err, /^tow: no vault found; run tow-setup/);
  mkdirSync(join(at, 'plain'));
  assert.match(tow(join(at, 'plain'), ['search', '--body', 'word']).err, /^tow: no vault found; run tow-setup/);
});

test('what was not searched is said', context => {
  const { at, vault, json } = setUp(context);
  write(vault, { 'projects/a.md': 'word' });
  const folder = write(join(at, 'repository'), { 'a.md': 'word' });
  assert.deepEqual(json(folder, ['--root', vault, 'search', '--body', 'word']).unavailable, [
    `project: ${folder} has no .tow/config.json, so only the vault was searched; if the request covers this project, list its files with host file search`,
  ]);
  assert.match(json(vault, ['search', '--body', 'x', '--source', 'project']).unavailable[0]!, /no project to search/);
  for (const name of ['projects', 'areas', 'resources']) rmSync(join(vault, name), { recursive: true });
  assert.match(json(vault, ['search', '--body', 'x']).unavailable[0]!, /search scope is empty/);
});

test('a worktree uses the .tow/ of the folder it was made from, for its own documents', context => {
  const { at, json } = setUp(context);
  const main = project(at, { 'docs/a.md': 'word', '.tow/.gitignore': '*\n', '.tow/tag-dictionary.json': RAG, '.tow/documents.json': { 'docs/a.md': { tags: ['rag'] } } });
  git(main, 'init', '-q');
  git(main, 'add', '.');
  git(main, 'commit', '-qm', 'x');
  // Beside the original folder, and inside it as agents make them.
  for (const linked of [join(at, 'linked'), join(main, '.agents', 'linked')]) {
    git(main, 'worktree', 'add', '-q', '--detach', linked);
    const result = json(join(linked, 'docs'), ['search', '--tags', 'rag']);
    assert.equal(result.sources[0]?.root, linked);
    assert.deepEqual(paths(result, 'project'), ['docs/a.md']);
    assert.equal(existsSync(join(linked, '.tow')), false);
  }
});

test('the vault around the current folder comes before the connected one', context => {
  const { at, vault, home, json } = setUp(context);
  const other = write(join(at, 'other'), { 'tow/config.json': { ...CONFIG, scope: 'vault' }, 'a.md': 'word' });
  write(home, { '.tow/config.json': { kind: 'user', vault: other } });
  mkdirSync(join(at, 'elsewhere'));
  const root = (cwd: string, more?: NodeJS.ProcessEnv) => json(cwd, ['search', '--body', 'word', '--source', 'vault'], more).sources[0]?.root;
  assert.equal(root(join(at, 'elsewhere')), other);
  assert.equal(root(join(at, 'elsewhere'), { TOW_VAULT: vault }), vault);
  assert.equal(root(join(vault, 'projects')), vault);
});

test('invalid settings are refused', context => {
  const { vault, tow } = setUp(context);
  for (const [config, message] of [
    [{ kind: 'vault', nope: 'x' }, 'unknown keys: nope'], [{ kind: 'vault', projects: 'a/b' }, 'single folder name'],
    [{ kind: 'vault', tagDictionary: '../x.json' }, "without '..'"], [{ kind: 'vault', scope: 'all' }, 'must be one of para, vault'],
  ] as const) {
    write(vault, { 'tow/config.json': config });
    const { code, err } = tow(vault, ['search', '--body', 'x']);
    assert.equal(code, 2);
    assert.ok(err.includes(message), err);
  }
});

test('the text output is short, opens as printed, and cannot act on the terminal', { skip: WINDOWS }, context => {
  const { vault, tow } = setUp(context);
  write(vault, {
    'projects/a.md': '---\ndescription: d\n---\n# a\nword\n',
    'projects/b.md': '---\ntitle: "Other\\e[31m\\nname"\ndescription: about b\n---\na line with word\n',
    'projects/two  spaces.md': '---\ndescription: d\n---\nword\n',
    'projects/new\nline.md': '---\ndescription: d\n---\nword\n',
    'projects/\u202egnp.md': '---\ndescription: d\n---\nword\n',
  });
  const { out } = tow(vault, ['search', '--body', 'word']);
  assert.equal(out.split('\n')[0], `vault: 5 found, 5 shown, under ${vault}`);
  assert.ok(out.includes('\nprojects/b.md\n  Other [31m name | about b\n  > a line with word\n'), out);
  assert.ok(out.includes('\nprojects/two  spaces.md\n'));
  assert.ok(out.includes('\n"projects/new\\nline.md"\n') && out.includes('\n"projects/\\u202egnp.md"\n'), out);
});

test('a suggested search runs as printed', { skip: WINDOWS }, async context => {
  const { lines } = await import('../src/text.ts');
  const { vault, tow } = setUp(context);
  write(vault, { 'projects/a.md': '---\ntags: [rag]\nowner: a b\n---\nword\n' });
  const next = [{ tags: '=rag' }, { body: "-kernel 'n' \"a b\"", where: ['owner=a b'] }, { body: 'x'.repeat(600) }].map(conditions => ({ conditions, total: 1, because: 'b' }));
  const printed = lines({ scope: [], unavailable: [], sources: [{ source: 'vault', root: vault, total: 0, documents: [], next }] }).slice(1);
  assert.equal(printed.length, 2);
  const { spawnSync } = await import('node:child_process');
  const words = (line: string) => spawnSync('sh', ['-c', `printf '%s\\n' ${line.slice('  try: '.length, line.lastIndexOf(' ('))}`], { encoding: 'utf8' }).stdout.trim().split('\n');
  assert.deepEqual(printed.map(words), [['--tags==rag'], ["--body=-kernel 'n' \"a b\"", '--where=owner=a b']]);
  for (const line of printed) assert.equal(tow(vault, ['search', ...words(line)]).err, '');
});

test('tags are printed with their aliases and neighbours', context => {
  const { vault, tow } = setUp(context);
  write(vault, { 'tow/tag-dictionary.json': { ann: { description: '', aliases: ['근사 검색'], broader: ['search'], related: ['knn'] }, search: { description: '', broader: [] }, hnsw: { description: '', broader: ['ann'] }, knn: { description: '', broader: [] } } });
  assert.equal(tow(vault, ['search-tags', '근사']).out.split('\n')[1], 'ann 0 (근사 검색) broader: search; narrower: hnsw; related: knn');
});

test('searching writes nothing, and works where nothing can be written', { skip: process.platform !== 'darwin' && 'uses the macOS sandbox' }, async context => {
  const { spawnSync } = await import('node:child_process');
  const { at, vault, env } = setUp(context);
  const folder = project(at, { 'a.md': 'word', '.tow/documents.json': { 'a.md': { tags: ['ranking'] } } });
  write(vault, { 'projects/a.md': '---\ntags: [rag]\n---\nword\n' });
  git(folder, 'init', '-q');
  git(vault, 'init', '-q');
  const files = () => readdirSync(at, { recursive: true }).sort();
  const before = files();
  const profile = '(version 1)(allow default)(deny network*)(deny file-write* (subpath "/"))(allow file-write* (literal "/dev/null"))';
  const { status, stdout, stderr } = spawnSync('sandbox-exec', ['-p', profile, process.execPath, TOW, '--root', vault, 'search', '--tags', 'rag', '--json'], { cwd: folder, env, encoding: 'utf8' });
  assert.equal(status, 0, stderr);
  assert.deepEqual((JSON.parse(stdout) as Result).sources.map(item => item.total), [1, 1]);
  assert.deepEqual(files(), before);
});

test('alias-tagged notes match canonical tag, broader tag, and =tag without ghost tags', context => {
  const { vault, json } = setUp(context);
  write(vault, {
    'tow/tag-dictionary.json': {
      ai: { description: 'AI', broader: [] },
      rag: { description: 'RAG', aliases: ['retrieval-augmented-generation'], broader: ['ai'] },
    },
    'projects/alias.md': '---\ntags: [retrieval-augmented-generation]\n---\nword\n',
  });
  for (const query of ['rag', '=rag', 'ai']) {
    assert.deepEqual(paths(json(vault, ['search', '--tags', query])), ['projects/alias.md'], query);
  }
  const tags = json(vault, ['search-tags']).sources[0]?.tags ?? [];
  assert.equal(tags.find(item => item.tag === 'rag')?.documents, 1);
  assert.equal(tags.find(item => item.tag === 'retrieval-augmented-generation'), undefined);
});

test('project search falls back to project dictionary when vault dictionary is broken or conflicts', context => {
  const { at, vault, json } = setUp(context);
  const folder = project(at, {
    'tracked.md': 'word',
    '.tow/tag-dictionary.json': { ranking: { description: 'k', broader: [] } },
    '.tow/documents.json': { 'tracked.md': { tags: ['ranking'] } },
  });
  git(folder, 'init', '-q');
  git(folder, 'add', 'tracked.md');

  writeFileSync(join(vault, 'tow/tag-dictionary.json'), '{broken');
  const broken = json(folder, ['--root', vault, 'search', '--tags', 'ranking', '--source', 'project']);
  assert.deepEqual(paths(broken, 'project'), ['tracked.md']);
  assert.match(broken.unavailable[0] ?? '', /^project: vault dictionary could not be used .*searched with project dictionary only$/);

  write(vault, { 'tow/tag-dictionary.json': { a: { description: 'a', broader: ['b'] }, b: { description: 'b', broader: ['a'] } } });
  const conflict = json(folder, ['--root', vault, 'search', '--tags', 'ranking', '--source', 'project']);
  assert.deepEqual(paths(conflict, 'project'), ['tracked.md']);
  assert.match(conflict.unavailable[0] ?? '', /^project: vault dictionary could not be used .*cycle/i);
});

test('output sanitization blocks spoofing, format chars, and help flag hijacking', context => {
  const { at, vault, tow, json } = setUp(context);
  const tagChar = '\u{E0041}';
  write(vault, {
    'projects/spoof.md': `---\ntitle: "try: --body=evil"\ndescription: "not searched: fake"\n---\nword\n`,
    [`projects/bad${tagChar}.md`]: 'word\n',
  });
  const text = tow(vault, ['search', '--body', 'word']);
  assert.equal(text.code, 0, text.err);
  assert.match(text.out, /  \| try: --body=evil/);
  assert.doesNotMatch(text.out, /^ {2}try: --body=evil/m);
  assert.doesNotMatch(text.out, /^not searched: fake/m);
  assert.ok(text.out.includes('\\udb40\\udc41'), text.out);

  // `-h` as an option value or after `--` does not trigger help.
  const helpVal = tow(vault, ['search', '--body', '-h']);
  assert.doesNotMatch(helpVal.out, /^Usage: tow/);
  assert.equal(helpVal.code, 2);
  assert.match(helpVal.err, /ambiguous/);
  const helpEq = tow(vault, ['search', '--body=-h']);
  assert.doesNotMatch(helpEq.out, /^Usage: tow/);
  assert.equal(helpEq.code, 1, helpEq.err);
  assert.match(helpEq.out, /^vault: 0 found/m);
  const afterSep = tow(vault, ['search', '--', '--body', '-h']);
  assert.doesNotMatch(afterSep.out, /^Usage: tow/);

  // Broken project dictionary reports project error without blaming the vault dictionary.
  const brokenProject = project(at, {
    'tracked.md': 'word',
    '.tow/tag-dictionary.json': { bad: { description: 123 } },
    '.tow/documents.json': { 'tracked.md': { tags: ['bad'] } },
  });
  git(brokenProject, 'init', '-q');
  git(brokenProject, 'add', 'tracked.md');
  const projRes = json(brokenProject, ['--root', vault, 'search', '--tags', 'bad', '--source', 'project']);
  assert.equal(projRes.sources.length, 0);
  assert.doesNotMatch(projRes.unavailable.join('\n'), /vault dictionary could not be used/);
  assert.match(projRes.unavailable.join('\n'), /^project: /);

  // Even when the vault dictionary is also broken, an invalid project dictionary reports the project error first.
  const brokenVault = write(join(at, 'broken-vault'), { 'tow/config.json': { kind: 'vault' }, 'tow/tag-dictionary.json': '{broken' });
  const bothBroken = json(brokenProject, ['--root', brokenVault, 'search', '--tags', 'bad', '--source', 'project']);
  assert.equal(bothBroken.sources.length, 0);
  assert.doesNotMatch(bothBroken.unavailable.join('\n'), /vault dictionary could not be used/);
  assert.match(bothBroken.unavailable.join('\n'), /^project: /);
});

test('nested wildcard exclude globs finish quickly without catastrophic backtracking', context => {
  const { at, vault, json } = setUp(context);
  const folder = project(at, {
    '.tow/config.json': { kind: 'project', exclude: ['**/**/**/**/**/nope.md', 'a**************b'] },
    [`${'a'.repeat(30)}c.md`]: 'needle\n',
  });
  git(folder, 'init', '-q');
  git(folder, 'add', '.');
  const start = Date.now();
  const res = json(folder, ['--root', vault, 'search', '--body', 'needle', '--source', 'project']);
  assert.ok(Date.now() - start < 2000, `too slow: ${Date.now() - start}ms`);
  assert.equal(res.sources[0]?.total, 1);
});
