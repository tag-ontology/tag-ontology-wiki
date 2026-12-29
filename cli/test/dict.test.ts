import assert from 'node:assert/strict';
import fs, { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { RawDictionary } from 'tag-ontology';
import { git, place, WINDOWS, write } from './helpers.ts';

const TAGS = {
  ai: { description: 'a', broader: [] }, rag: { aliases: ['retrieval-augmented-generation'], description: 'r', broader: ['ai'] },
  chunking: { description: 'c', broader: ['rag'] }, retrieval: { description: 'v', broader: ['search'], related: ['rag'] }, search: { description: 's', broader: [] },
};
function setUp(context: TestContext) {
  const all = place(context), vault = write(join(all.at, 'vault'), { 'tow/config.json': { kind: 'vault', scope: 'vault' }, 'tow/tag-dictionary.json': TAGS });
  const project = write(join(all.at, 'project'), { '.tow/config.json': { kind: 'project' }, '.tow/tag-dictionary.json': {}, 'docs/a.md': 'word\n' });
  git(project, 'init', '-q');
  const file = (path: string, root = vault) => readFileSync(join(root, path), 'utf8');
  const tags = (root = vault) => JSON.parse(file(root === vault ? 'tow/tag-dictionary.json' : '.tow/tag-dictionary.json', root)) as RawDictionary;
  const env = { TOW_VAULT: vault };
  const ok = (args: string[], cwd = vault) => { const { code, out, err } = all.tow(cwd, args, env); assert.equal(code, 0, err + out); return out; };
  const no = (args: string[], cwd = vault) => { const { code, err } = all.tow(cwd, args, env); assert.equal(code, 2, args.join(' ')); return err; };
  return { ...all, vault, project, file, tags, ok, no };
}

test('add shows the entry, and writes it with --apply', context => {
  const { tags, ok, no, file } = setUp(context), before = file('tow/tag-dictionary.json');
  const args = ['dict', 'add', 'hyde', '--set', 'description=Searches with an imagined answer', '--add', 'broader=Retrieval-Augmented-Generation', '--add', 'alias=가상 문서', '--add', 'related=retrieval'];
  assert.match(ok(args), /\+ hyde\n[^]*aliases: 가상 문서[^]*broader: rag[^]*Nothing was changed/);
  assert.equal(file('tow/tag-dictionary.json'), before);
  ok([...args, '--apply']);
  assert.deepEqual(tags().hyde, { aliases: ['가상 문서'], description: 'Searches with an imagined answer', broader: ['rag'], related: ['retrieval'] });
  assert.match(no(['dict', 'add', 'HyDE', '--set', 'description=x']), /already there as hyde/);
  assert.match(no(['dict', 'add', 'New Tag', '--set', 'description=x']), /spaces/);
  assert.match(no(['dict', 'add', 'NewTag', '--set', 'description=x']), /lowercase/);
  assert.match(no(['dict', 'add', 'x']), /say what x means/);
  assert.match(no(['dict', 'add', 'x', '--set', 'description=x', '--add', 'broader=nope']), /nope is not in the tag dictionary/);
  assert.match(ok(['dict', 'show', '가상 문서']), /^hyde\n[^]*broader: rag/);
  assert.match(ok(['dict', 'add', 'top-preview', '--set', 'description=Top']), /top-preview would be a top-level tag; --add broader=/);
  assert.match(ok(['dict', 'add', 'top-applied', '--set', 'description=Top', '--apply']), /top-applied is a top-level tag; tow dict edit top-applied --add broader=/);
});

test('edit changes the named fields, and refuses a cycle', context => {
  const { tags, ok, no } = setUp(context);
  ok(['dict', 'edit', 'rag', '--set', 'description=new', '--add', 'alias=rag-pipeline', '--remove', 'alias=retrieval-augmented-generation', '--add', 'broader=search', '--apply']);
  assert.deepEqual(tags().rag, { aliases: ['rag-pipeline'], description: 'new', broader: ['ai', 'search'] });
  assert.match(no(['dict', 'edit', 'ai', '--add', 'broader=chunking']), /cycle|loop/i);
  assert.match(no(['dict', 'edit', 'rag', '--remove', 'alias=zzz']), /has no alias zzz/);
  assert.match(no(['dict', 'edit', 'rag', '--set', 'color=red']), /a tag has/);
});

test('rename follows the notes in their frontmatter and leaves their text', context => {
  const { vault, tags, ok, no, file } = setUp(context), body = 'See #rag and `rag`.\n';
  write(vault, { 'a.md': `---\ntags:\n  - "RAG"\n  - ai\n---\n${body}`, 'b.md': '---\ntags: [chunking]\n---\n', 'c.md': body });
  assert.match(ok(['dict', 'rename', 'rag', 'grounded-generation']), /a\.md: tags rag → grounded-generation\n[^]*2 note\(s\) have #rag in their text/);
  assert.ok(file('a.md').includes('"RAG"'));
  ok(['dict', 'rename', 'rag', 'grounded-generation', '--apply']);
  assert.equal(file('a.md'), `---\ntags:\n  - "grounded-generation"\n  - ai\n---\n${body}`);
  assert.deepEqual([file('b.md'), file('c.md')], ['---\ntags: [chunking]\n---\n', body]);
  assert.deepEqual([tags().rag, tags()['grounded-generation']?.aliases, tags().chunking?.broader, tags().retrieval?.related], [undefined, ['retrieval-augmented-generation', 'rag'], ['grounded-generation'], ['grounded-generation']]);
  assert.match(no(['dict', 'rename', 'ai', 'search']), /tow dict merge ai search/);
  ok(['dict', 'rename', 'ai', 'artificial-intelligence', '--no-alias', '--apply']);
  assert.equal(tags()['artificial-intelligence']?.aliases, undefined);
});

test('merge joins two tags and gives a note with both one of them', context => {
  const { vault, tags, ok, file } = setUp(context);
  write(vault, { 'a.md': '---\ntags: [rag, retrieval, ai]\n---\nx\n', 'b.md': '---\ntags:\n  - rag\n---\n' });
  ok(['dict', 'merge', 'rag', 'retrieval', '--apply']);
  assert.deepEqual([file('a.md'), file('b.md')], ['---\ntags: [retrieval, ai]\n---\nx\n', '---\ntags:\n  - retrieval\n---\n']);
  assert.deepEqual(tags(), {
    ai: { description: 'a', broader: [] }, chunking: { description: 'c', broader: ['retrieval'] },
    retrieval: { description: 'v', broader: ['search'], aliases: ['retrieval-augmented-generation', 'rag'] }, search: { description: 's', broader: [] },
  });
  // Into a tag below it: that one takes its place.
  ok(['dict', 'merge', 'search', 'retrieval', '--apply']);
  assert.deepEqual([tags().retrieval?.broader, tags().search], [[], undefined]);
});

test('remove moves narrower tags up and says which notes keep the tag', context => {
  const { vault, tags, ok, file } = setUp(context);
  write(vault, { 'a.md': '---\ntags: [rag]\n---\n' });
  assert.match(ok(['dict', 'remove', 'rag', '--apply']), /1 note\(s\) keep the tag, which is then not in the dictionary: a\.md/);
  assert.deepEqual([tags().rag, tags().chunking?.broader, file('a.md')], [undefined, ['ai'], '---\ntags: [rag]\n---\n']);
});

test('a refused note stops a rename before anything is written', context => {
  const { vault, no, file } = setUp(context), before = file('tow/tag-dictionary.json');
  write(vault, { 'a.md': '---\ntags: [rag]\n---\n', 'b.md': '---\ntags:\n  - rag # mine\n---\n' });
  assert.match(no(['dict', 'rename', 'rag', 'x-rag', '--apply']), /by hand/);
  assert.deepEqual([file('tow/tag-dictionary.json'), file('a.md')], [before, '---\ntags: [rag]\n---\n']);
});

test('a project has its own dictionary, and only adding reaches the vault from it', context => {
  const { project, tags, ok, no, tow } = setUp(context);
  ok(['dict', 'add', 'lab-ranking', '--set', 'description=ours', '--add', 'broader=chunking', '--apply'], project);
  assert.deepEqual(Object.keys(tags(project)), ['ai', 'chunking', 'lab-ranking', 'rag']);
  assert.equal(tags()['lab-ranking'], undefined);
  assert.match(no(['dict', 'add', 'Search', '--set', 'description=x'], project), /the vault has search/);
  assert.match(no(['dict', 'rename', 'rag', 'x', '--source', 'vault'], project), /run it inside/);
  ok(['dict', 'import', project, '--apply']);
  assert.deepEqual(tags()['lab-ranking'], { description: 'ours', broader: ['chunking'] });
  assert.match(tow(project, ['dict', 'show', 'rag']).out, /^rag\n/, 'also without a vault');
  assert.match(no(['dict', 'add', 'x', '--source', 'project', '--set', 'description=x']), /there is no TOW project/);
});

test('check finds what the vault renamed, and a project follows it', context => {
  const { vault, project, tags, ok, tow, file } = setUp(context);
  git(project, 'add', 'docs');
  write(project, { '.tow/documents.json': {} });
  ok(['set', 'docs/a.md', '--add', 'tags=rag', '--add', 'tags=search', '--apply'], project);
  const check = () => tow(project, ['check'], { TOW_VAULT: vault });
  assert.deepEqual([check().code, check().out.trim()], [0, 'OK']);
  ok(['dict', 'rename', 'rag', 'grounded-generation', '--apply']);
  ok(['dict', 'rename', 'search', 'finding', '--no-alias', '--apply']);
  ok(['dict', 'edit', 'ai', '--set', 'description=changed', '--apply']);
  const { code, out } = check();
  assert.equal(code, 1);
  assert.match(out, /rag: the vault calls it grounded-generation; tow dict rename rag grounded-generation follows it\nsearch: the vault calls it finding/);
  assert.match(out, /describe these differently, which can be intended: ai/);
  ok(['dict', 'rename', 'rag', 'grounded-generation', '--apply'], project);
  ok(['dict', 'rename', 'search', 'finding', '--apply'], project);
  assert.deepEqual((JSON.parse(file('.tow/documents.json', project)) as Record<string, { tags: string[] }>)['docs/a.md']?.tags, ['grounded-generation', 'finding']);
  assert.deepEqual(Object.keys(tags(project)), ['ai', 'finding', 'grounded-generation']);
  assert.equal(check().code, 0, check().out);
  assert.match(ok(['search', '--tags', 'rag', '--source', 'project'], project), /docs\/a\.md/);
});

test('a project search knows the aliases that the vault added since', context => {
  const { project, ok } = setUp(context);
  git(project, 'add', 'docs');
  write(project, { '.tow/documents.json': {} });
  ok(['set', 'docs/a.md', '--add', 'tags=rag', '--apply'], project);
  ok(['dict', 'edit', 'rag', '--add', 'alias=검색 증강', '--apply']);
  assert.match(ok(['search', '--tags', '"검색 증강"', '--source', 'project'], project), /docs\/a\.md/);
});

test('check reports what does not fit the dictionaries, and no fixed values', context => {
  const { vault, tow } = setUp(context);
  write(vault, {
    'tow/category-dictionary.json': { ai: { description: '' } }, 'ok.md': '---\ntype: Metric\nstatus: whatever\nkind: 3\ncategory: [ai]\ntags: [rag, ai]\n---\n',
    'sub/bad.md': '---\ncategory: [ai, zzz]\ntags: [chunkin, Retrieval-Augmented-Generation, ai, AI]\n---\n', 'broken.md': '---\ntags: [\n---\n',
  });
  const { code, out } = tow(vault, ['check']);
  assert.equal(code, 1);
  for (const line of [/^frontmatter: broken\.md/m, /^not in the dictionary: chunkin \(similar: chunking\), in sub\/bad\.md$/m, /^alias: Retrieval-Augmented-Generation is rag/m, /^not in the category dictionary: zzz, in sub\/bad\.md$/m, /^twice: AI, in sub\/bad\.md$/m]) assert.match(out, line);
  assert.doesNotMatch(out, /ok\.md|type|status|kind/);
  assert.match(tow(vault, ['check', 'ok.md']).out, /No problems in 1 note/);
  assert.match(tow(vault, ['check', 'sub']).out, /in 1 note\(s\)/);
  assert.deepEqual((JSON.parse(tow(vault, ['check', '--json', 'ok.md']).out) as { broaderWithNarrower: unknown[] }).broaderWithNarrower, [{ path: 'ok.md', tag: 'ai', narrower: ['rag'] }]);
  assert.equal(tow(vault, ['check', 'no.md']).code, 2);
  write(vault, { 'inline.md': '---\ntags: [rag]\n---\nBody has #Retrieval-Augmented-Generation and #draft.\n', 'both.md': '---\ntags: [Retrieval-Augmented-Generation, draft]\n---\nBody also has #Retrieval-Augmented-Generation and #draft.\n' });
  const inline = tow(vault, ['check', 'inline.md']);
  assert.equal(inline.code, 1);
  assert.match(inline.out, /^not in the dictionary: draft, in inline\.md \(in text\)$/m);
  assert.match(inline.out, /^alias: Retrieval-Augmented-Generation is rag in the dictionary, in inline\.md \(in text\)$/m);
  assert.match(inline.out, /^Tags marked \(in text\) are #tags in note text, not frontmatter; tow set changes frontmatter only\.$/m);
  const inlineJson = JSON.parse(tow(vault, ['check', '--json', 'inline.md']).out) as { unregistered: { tag: string; inText?: string[] }[]; aliases: { tag: string; inText?: boolean }[] };
  assert.deepEqual(inlineJson.unregistered.find(item => item.tag === 'draft')?.inText, ['inline.md']);
  assert.equal(inlineJson.aliases[0]?.inText, true);
  const both = tow(vault, ['check', 'both.md']);
  assert.equal(both.code, 1);
  assert.doesNotMatch(both.out, /\(in text\)|Tags marked/);
  const bothJson = JSON.parse(tow(vault, ['check', '--json', 'both.md']).out) as { unregistered: { tag: string; inText?: string[] }[]; aliases: { tag: string; inText?: boolean }[] };
  assert.equal(bothJson.unregistered.find(item => item.tag === 'draft')?.inText, undefined);
  assert.equal(bothJson.aliases[0]?.inText, undefined);
  rmSync(join(vault, 'tow/category-dictionary.json'));
  assert.doesNotMatch(tow(vault, ['check']).out, /category/);
});

test('a category is registered through dict too', context => {
  const { vault, project, ok, no, file } = setUp(context);
  assert.match(no(['dict', 'category', 'ai/rag', 'x']), /there is no category dictionary/);
  write(vault, { 'tow/category-dictionary.json': {} });
  assert.match(ok(['dict', 'category', 'ai/rag', 'x']), /would add/);
  assert.equal(file('tow/category-dictionary.json'), '{}');
  ok(['dict', 'category', 'ai/rag', 'Generation from sources', '--apply']);
  ok(['dict', 'category', '한글', '설명', '--apply']);
  assert.equal(file('tow/category-dictionary.json'), '{\n"ai/rag": {"description": "Generation from sources"},\n"한글": {"description": "설명"}\n}\n');
  assert.match(no(['dict', 'category', '한글', 'x', '--apply']), /already in/);
  for (const wrong of ['a b', '/a', 'a/', 'a//b', '`a`']) assert.match(no(['dict', 'category', wrong, 'x', '--apply']), /is not a category/);
  assert.match(no(['dict', 'category', 'a']), /needs a value/);
  assert.match(no(['dict', 'category', 'dev', 'Dev'], project), /run it inside/);
  assert.match(no(['dict', 'category', 'dev', 'Dev', '--source', 'project']), /vault only/);
  assert.match(ok(['dict', 'category', 'dev', 'Dev', '--source', 'vault']), /would add "dev": Dev/);
});

test('a rename that fails halfway puts everything back', { skip: WINDOWS || process.getuid?.() === 0 }, context => {
  const { vault, project, no, ok, file } = setUp(context), note = '---\ntags: [rag]\n---\nx\n', before = file('tow/tag-dictionary.json');
  write(vault, { 'a.md': note, 'b.md': note, 'c.md': note });
  chmodSync(join(vault, 'b.md'), 0o444);
  assert.match(no(['dict', 'rename', 'rag', 'gg', '--apply']), /EACCES/);
  assert.deepEqual([file('a.md'), file('c.md'), file('tow/tag-dictionary.json')], [note, note, before]);
  chmodSync(join(vault, 'b.md'), 0o644);
  // The dictionary is written last: when its folder is closed, the notes go back.
  chmodSync(join(vault, 'tow'), 0o555);
  assert.match(no(['dict', 'rename', 'rag', 'gg', '--apply']), /All other files are as they were/);
  chmodSync(join(vault, 'tow'), 0o755);
  assert.deepEqual([file('a.md'), file('b.md'), file('tow/tag-dictionary.json')], [note, note, before]);
  ok(['dict', 'rename', 'rag', 'gg', '--apply']);
  assert.deepEqual([file('a.md'), file('b.md')], [note.replace('rag', 'gg'), note.replace('rag', 'gg')]);
  assert.equal(existsSync(join(project, '.tow/documents.json')), false);
});

test('a rename reaches notes outside the search scope, spaced tags, and names what it can not read', context => {
  const { vault, ok, file } = setUp(context);
  write(vault, { 'tow/config.json': { kind: 'vault' }, '00_Inbox/a.md': '---\ntags: [rag]\n---\n', '03_Resources/b.md': '---\ntags: [" rag "]\n---\n', '03_Resources/bad.md': '---\ntags: [rag\n---\n' });
  const out = ok(['dict', 'rename', 'rag', 'gg', '--apply']);
  assert.deepEqual([file('00_Inbox/a.md'), file('03_Resources/b.md')], ['---\ntags: [gg]\n---\n', '---\ntags: ["gg"]\n---\n']);
  assert.match(out, /1 note\(s\) with frontmatter that can't be read mention rag, and are left as they are: 03_Resources\/bad\.md/);
});

test('a project follows a rename to a former alias, and its own tags still reach the vault', context => {
  const { project, tags, ok, tow, file, vault, no } = setUp(context);
  git(project, 'add', 'docs');
  write(project, { '.tow/documents.json': {} });
  ok(['set', 'docs/a.md', '--add', 'tags=rag', '--apply'], project);
  ok(['dict', 'add', 'lab', '--set', 'description=ours', '--add', 'broader=rag', '--apply'], project);
  ok(['dict', 'rename', 'rag', 'retrieval-augmented-generation', '--apply']);
  // Before the project follows: its tag goes below the tag's new name.
  ok(['dict', 'import', project, '--apply']);
  assert.deepEqual(tags().lab?.broader, ['retrieval-augmented-generation']);
  const command = /tow (dict rename rag retrieval-augmented-generation) follows it/.exec(tow(project, ['check'], { TOW_VAULT: vault }).out);
  ok([...command![1]!.split(' '), '--apply'], project);
  assert.deepEqual((JSON.parse(file('.tow/documents.json', project)) as Record<string, { tags: string[] }>)['docs/a.md']?.tags, ['retrieval-augmented-generation']);
  assert.deepEqual([tags(project).rag, tags(project).lab?.broader], [undefined, ['retrieval-augmented-generation']]);
  assert.match(no(['dict', 'import', join(project, 'nowhere')]), /not a TOW project/);
  assert.match(no(['check', 'nowhere']), /not a note or a folder/);
});

test('a dictionary that is saved while the notes are written is not overwritten', async context => {
  const { vault, file, tags } = setUp(context), note = '---\ntags: [rag]\n---\n', { dict, targetOf } = await import('../src/dict.ts');
  write(vault, { 'a.md': note, 'b.md': note });
  const mine = { ...TAGS, mine: { description: 'added meanwhile', broader: [] } }, real = fs.ftruncateSync;
  let saved = false;
  fs.ftruncateSync = (...args) => { real(...args); if (!saved) { saved = true; write(vault, { 'tow/tag-dictionary.json': mine }); } };
  syncBuiltinESMExports();
  try {
    assert.throws(() => dict(targetOf('vault', vault, { root: vault, layout: 'tow', source: 'root' }, null), vault, { command: 'rename', words: ['rag', 'gg'], changes: [], alias: true, apply: true }), /the dictionary changed while this ran/);
  } finally {
    fs.ftruncateSync = real;
    syncBuiltinESMExports();
  }
  assert.deepEqual([tags(), file('a.md'), file('b.md')], [mine, note, note]);
});

test('a project keeps its own names for a tag that the vault renamed', context => {
  const { project, tags, ok, no } = setUp(context);
  git(project, 'add', 'docs');
  write(project, { '.tow/documents.json': {} });
  ok(['set', 'docs/a.md', '--add', 'tags=rag', '--apply'], project);
  ok(['dict', 'edit', 'rag', '--add', 'alias=our-name', '--apply'], project);
  ok(['dict', 'add', 'foo', '--set', 'description=f', '--add', 'alias=gg', '--apply'], project);
  ok(['dict', 'rename', 'rag', 'gg', '--apply']);
  assert.match(no(['dict', 'rename', 'rag', 'gg'], project), /gg is another name of foo in this project/);
  ok(['dict', 'edit', 'foo', '--remove', 'alias=gg', '--apply'], project);
  ok(['dict', 'rename', 'rag', 'gg', '--apply'], project);
  assert.deepEqual(tags(project).gg?.aliases, ['retrieval-augmented-generation', 'rag', 'our-name']);
  assert.match(ok(['search', '--tags', 'our-name', '--source', 'project'], project), /docs\/a\.md/);
});

test('a project follows a vault rename that only changes the case', context => {
  const { vault, project, tags, ok, tow, file } = setUp(context);
  write(vault, { 'tow/tag-dictionary.json': { RAG: { description: 'r', broader: [] } } });
  git(project, 'add', 'docs');
  write(project, { '.tow/documents.json': {} });
  ok(['set', 'docs/a.md', '--add', 'tags=RAG', '--apply'], project);
  ok(['dict', 'edit', 'RAG', '--add', 'alias=our-name', '--apply'], project);
  ok(['dict', 'rename', 'RAG', 'rag', '--apply']);
  assert.match(tow(project, ['check'], { TOW_VAULT: vault }).out, /tow dict rename RAG rag follows it/);
  ok(['dict', 'rename', 'RAG', 'rag', '--apply'], project);
  assert.deepEqual(tags(project), { rag: { description: 'r', broader: [], aliases: ['our-name'] } });
  assert.deepEqual((JSON.parse(file('.tow/documents.json', project)) as Record<string, { tags: string[] }>)['docs/a.md']?.tags, ['rag']);
  assert.equal(tow(project, ['check'], { TOW_VAULT: vault }).code, 0);
});

test('dict edit resolves vault tags in a project without copying on remove, and dict import accepts worktrees and subdirectories', context => {
  const { at, vault, project, tags, ok, no } = setUp(context);
  ok(['dict', 'add', 'ours', '--set', 'description=ours', '--apply'], project);
  assert.match(no(['dict', 'edit', 'ours', '--remove', 'broader=retrieval'], project), /ours has no broader retrieval/);
  assert.equal(tags(project).retrieval, undefined);
  ok(['dict', 'edit', 'ours', '--add', 'broader=search', '--apply'], project);
  assert.deepEqual([tags(project).ours?.broader, Boolean(tags(project).search)], [['search'], true]);

  git(project, 'add', 'docs');
  git(project, 'commit', '-qm', 'init');
  const tree = join(at, 'tree');
  git(project, 'worktree', 'add', '-q', '--detach', tree);
  ok(['dict', 'add', 'from-tree', '--set', 'description=t', '--apply'], tree);
  ok(['dict', 'import', tree, '--apply'], vault);
  assert.equal(tags()['from-tree']?.description, 't');
  ok(['dict', 'add', 'from-sub', '--set', 'description=s', '--apply'], project);
  ok(['dict', 'import', join(project, 'docs'), '--apply'], vault);
  assert.equal(tags()['from-sub']?.description, 's');
});

test('dict merge handles an ancestor two or three hops above a descendant without a cycle', context => {
  const { vault, tags, ok } = setUp(context);
  ok(['dict', 'merge', 'ai', 'chunking', '--apply']);
  assert.deepEqual([tags().ai, tags().rag?.broader, tags().chunking?.broader], [undefined, [], ['rag']]);
  write(vault, {
    'tow/tag-dictionary.json': {
      r0: { description: '0', broader: [] },
      r1: { description: '1', broader: ['r0'] },
      r2: { description: '2', broader: ['r1'] },
      r3: { description: '3', broader: ['r2'] },
    },
  });
  ok(['dict', 'merge', 'r0', 'r3', '--apply']);
  assert.deepEqual([tags().r0, tags().r1?.broader, tags().r2?.broader, tags().r3?.broader], [undefined, [], ['r1'], ['r2']]);
});

test('dict honors --root from a project, rejects unused options, and category preserves CRLF', context => {
  const { vault, project, ok, no, file } = setUp(context);
  assert.match(ok(['--root', vault, 'dict', 'show', 'rag'], project), /^rag\n/);
  for (const args of [
    ['dict', 'show', 'rag', '--add', 'alias=x'],
    ['dict', 'remove', 'rag', '--no-alias'],
    ['dict', 'show', 'rag', '--apply'],
    ['dict', 'rename', 'rag', 'gg', '--set', 'description=x'],
  ]) assert.match(no(args), /does not take|--no-alias is only/);

  write(vault, { 'tow/category-dictionary.json': '{\r\n"a": {"description": "A"}\r\n}\r\n' });
  ok(['dict', 'category', 'b', 'B', '--apply']);
  assert.equal(file('tow/category-dictionary.json'), '{\r\n"a": {"description": "A"},\r\n"b": {"description": "B"}\r\n}\r\n');
});

test('check scans named folders outside PARA scope, resolves --root relative paths, and fails when Git is broken', context => {
  const { at, vault, tow } = setUp(context);
  write(vault, {
    'tow/config.json': { kind: 'vault' },
    '00_Inbox/in.md': '---\ntags: [unknown-tag]\n---\n',
    '03_Resources/a.md': '---\ntags: [rag]\n---\n',
    '..notes.md': '---\ntags: [rag]\n---\n',
  });
  const inbox = tow(vault, ['check', '00_Inbox']);
  assert.equal(inbox.code, 1);
  assert.match(inbox.out, /not in the dictionary: unknown-tag.*00_Inbox\/in\.md/);
  assert.equal(tow(vault, ['check', '..notes.md']).code, 0);

  const outside = join(at, 'elsewhere');
  mkdirSync(outside);
  const rel = tow(outside, ['--root', vault, 'check', '03_Resources/a.md']);
  assert.equal(rel.code, 0, rel.err);
  assert.match(rel.out, /No problems in 1 note\(s\)/);
  const escape = tow(outside, ['--root', vault, 'check', '../outside.md']);
  assert.equal(escape.code, 2);
  assert.match(escape.err, /\.\.\/outside\.md is outside the vault/);

  git(vault, 'init', '-q');
  write(vault, { '.git/config': '[broken' });
  const broken = tow(vault, ['check', '03_Resources']);
  assert.equal(broken.code, 2);
  assert.match(broken.err, /git is missing or refused/);
});

test('dict enforces ASCII kebab rename, deduplicates merge aliases, and blocks escaping symlinks', context => {
  const { at, vault, tags, ok, no } = setUp(context);
  assert.match(no(['dict', 'rename', 'rag', 'BadTag']), /lowercase letters and digits joined by hyphens/);
  write(vault, {
    'tow/tag-dictionary.json': {
      rag: { description: 'r', broader: [], aliases: ['RETRIEVAL'] },
      search: { description: 's', broader: [], aliases: ['retrieval'] },
    },
  });
  ok(['dict', 'merge', 'rag', 'search', '--apply']);
  assert.deepEqual(tags().search?.aliases?.map(item => item.toLowerCase()).sort(), ['rag', 'retrieval']);

  if (!WINDOWS) {
    const outside = join(at, 'outside-dict.json');
    writeFileSync(outside, '{}');
    symlinkSync(outside, join(vault, 'tow/escape-tags.json'));
    symlinkSync(outside, join(vault, 'tow/escape-cats.json'));
    write(vault, { 'tow/config.json': { kind: 'vault', tagDictionary: 'tow/escape-tags.json', categoryDictionary: 'tow/escape-cats.json' } });
    assert.match(no(['dict', 'show', 'rag']), /leads out/);
    assert.match(no(['dict', 'category', 'new-cat', 'desc']), /leads out/);
  }
});
