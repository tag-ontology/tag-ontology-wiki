import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { git, namesIn, place, WINDOWS, write } from './helpers.ts';

const TAGS = {
  ai: { description: 'AI', broader: [] }, llm: { description: 'LLM', broader: ['ai'] },
  rag: { description: 'RAG', aliases: ['Retrieval'], broader: ['ai'], related: ['llm'] },
};

// A connected vault, and a project in Git with a document that is not in Git and one that is ignored.
function setUp(context: TestContext, inGit = true) {
  const { at, home, tow } = place(context);
  const vault = write(join(at, 'vault'), { 'tow/config.json': { kind: 'vault' }, 'tow/tag-dictionary.json': TAGS, 'tow/tags.md': 'my rules\r\n', '01_Projects/x.md': '# x\n' });
  const project = write(join(at, 'my project'), { 'a.md': '# a\n', 'docs/한글.md': '# b\n', 'new.md': '# new\n', 'secret.md': 's\n', '.gitignore': 'secret.md\n' });
  write(home, { '.tow/config.json': { kind: 'user', vault } });
  if (inGit) {
    git(project, 'init', '-q');
    git(project, 'add', 'a.md', 'docs', '.gitignore');
    git(project, 'commit', '-qm', 'x');
  }
  const ok = (args: string[], cwd = project) => { const { code, out, err } = tow(cwd, args); assert.equal(code, 0, out + err); return out; };
  const no = (args: string[], message: RegExp, cwd = project, code = 2) => { const result = tow(cwd, args); assert.equal(result.code, code, result.out + result.err); assert.match(result.out + result.err, message); };
  const json = (name: string, root = project) => JSON.parse(readFileSync(join(root, '.tow', name), 'utf8')) as Record<string, { tags?: string[]; sha256?: string }>;
  return { at, home, tow, vault, project, ok, no, json };
}

test('init previews, then creates .tow/ with the rules of the vault, and keeps it out of Git', context => {
  const { project, ok, no } = setUp(context);
  assert.match(ok(['project', 'init', '--mode', 'local']), /would create \.tow\/config\.json/);
  assert.equal(existsSync(join(project, '.tow')), false);
  ok(['project', 'init', '--mode', 'local', '--exclude', 'node_modules', '--exclude', 'old/**', '--apply'], join(project, 'docs'));
  assert.equal(readFileSync(join(project, '.tow/config.json'), 'utf8'), '{\n  "kind": "project",\n  "exclude": [\n    "node_modules",\n    "old/**"\n  ]\n}\n');
  assert.equal(readFileSync(join(project, '.tow/tags.md'), 'utf8'), 'my rules\r\n');
  assert.deepEqual(namesIn(join(project, '.tow')), ['.gitignore', 'config.json', 'documents.json', 'tag-dictionary.json', 'tags.md']);
  assert.doesNotMatch(git(project, 'status', '--short', '-uall'), /\.tow/);
  no(['project', 'init', '--mode', 'local', '--apply'], /already exists/);
});

test('shared mode leaves only the tags of loose documents out of Git', context => {
  const { project, ok, json } = setUp(context);
  ok(['project', 'init', '--mode', 'shared', '--apply']);
  assert.match(git(project, 'status', '--short', '-uall'), /\.tow\/config\.json/);
  ok(['set', 'a.md', 'new.md', 'secret.md', '--add', 'tags=llm', '--apply']);
  assert.deepEqual(Object.keys(json('documents.json')), ['a.md']);
  assert.deepEqual(Object.keys(json('documents.local.json')), ['new.md', 'secret.md']);
  ok(['set', 'secret.md', '--add', 'tags=rag', '--apply']);
  assert.equal(Object.hasOwn(json('tag-dictionary.json'), 'rag'), false, 'a tag that only a loose document has stays out of the shared dictionary');
  git(project, 'add', 'new.md');
  ok(['set', 'new.md', '--add', 'tags=rag', '--apply']);
  assert.deepEqual(Object.keys(json('documents.json')), ['a.md', 'new.md']);
  assert.equal(existsSync(join(project, '.tow/documents.local.json')) && Object.hasOwn(json('documents.local.json'), 'new.md'), false);
  writeFileSync(join(project, '.tow/.gitignore'), '');
  assert.throws(() => ok(['set', 'secret.md', '--add', 'tags=ai', '--apply']), /doesn't ignore/);
});

test('init refuses what is not a project, and leaves nothing behind when it fails', context => {
  const { at, home, vault, project, no, ok } = setUp(context), args = ['project', 'init', '--mode', 'local', '--apply'];
  no(args, /outside the vault/, vault);
  no(args, /home folder/, home);
  no(['project', 'init'], /--mode must be/);
  write(project, { '.gitignore': '.tow\n' });
  no(['project', 'init', '--mode', 'shared', '--apply'], /can't be shared/);
  write(project, { '.gitignore': '!.tow/\n!.tow/**\n', '.tow/old.txt': 'x' });
  git(project, 'add', '-f', '.tow');
  no(args, /has files in Git/);
  assert.deepEqual(namesIn(join(project, '.tow')), ['old.txt']);
  const other = write(join(at, 'plain'), { 'a.md': 'x' });
  ok(args, other);
  assert.match(ok(['project', 'files'], other), /^untracked a\.md\n$/);
});

test('files lists names with their Git status, without what is excluded', context => {
  const { project, ok, no } = setUp(context);
  no(['project', 'files'], /run tow project init first/);
  write(project, { '.tow/config.json': { kind: 'project', exclude: ['skip'] }, 'skip/a.md': 'x', '.hidden/a.md': 'x' });
  assert.equal(ok(['project', 'files']), 'tracked a.md\ntracked docs/한글.md\nuntracked new.md\nignored secret.md\n');
  write(project, { '.tow/config.json': { kind: 'project', docs: ['docs/'] } });
  assert.equal(ok(['project', 'files']), 'tracked docs/한글.md\n');
  writeFileSync(join(project, '.git/HEAD'), 'broken');
  no(['project', 'files'], /repair Git access/);
});

test('tagging adds what the tags need from the vault, and no document is written', context => {
  const { project, ok, no, json } = setUp(context);
  write(project, { '.tow/config.json': { kind: 'project' }, '.tow/tag-dictionary.json': { llm: { description: 'my own', broader: [] } }, '.tow/documents.json': { 'docs/한글.md': { tags: ['llm'], sha256: 'x', note: 1 } } });
  assert.match(ok(['set', 'a.md', '--add', 'tags=Retrieval']), /would add rag to \.tow\/tag-dictionary\.json/);
  assert.match(ok(['set', 'a.md', '--add', 'tags=Retrieval', '--apply']), /added a\.md to \.tow\/documents\.json/);
  assert.deepEqual(json('documents.json'), {
    'a.md': { tags: ['rag'], sha256: createHash('sha256').update('# a\n').digest('hex') }, 'docs/한글.md': { tags: ['llm'], sha256: 'x', note: 1 },
  });
  assert.deepEqual(json('tag-dictionary.json'), { ai: TAGS.ai, llm: { description: 'my own', broader: [] }, rag: TAGS.rag });
  assert.equal(readFileSync(join(project, 'a.md'), 'utf8'), '# a\n');
  no(['set', 'A.md', '--add', 'tags=ai', '--apply'], /exactly this name/);
  no(['set', 'gone.md', '--add', 'tags=ai', '--apply'], /exactly this name/);
  no(['set', '../vault/01_Projects/x.md', '--add', 'tags=ai', '--apply'], /not a \.md document/);
  assert.match(ok(['set', 'a.md', '--remove', 'tags=rag', '--apply']), /removed a\.md from/);
});

test('a Korean name is one document, in either form', context => {
  const { project, ok, json } = setUp(context), loose = (text: string) => text.normalize('NFD');
  write(project, { '.tow/config.json': { kind: 'project', docs: [loose('docs')], exclude: [loose('개인')] }, '개인/x.md': 'x', 'docs/개인.md': 'x', '.tow/documents.json': { [loose('docs/한글.md')]: { tags: ['ai'], sha256: 'x' } } });
  if (!existsSync(join(project, loose('docs/한글.md')))) { context.skip('two names are two files on this disk'); return; }
  assert.equal(ok(['project', 'files']), 'tracked docs/한글.md\nuntracked docs/개인.md\n');
  // A document outside Git, tagged by the other form of its name, is found by its tag.
  write(project, { '.tow/tag-dictionary.json': TAGS, '.tow/documents.local.json': { [loose('docs/개인.md')]: { tags: ['rag'], sha256: 'x' } } });
  for (const where of [[], ['--path', 'docs'], ['--path', loose('docs/개인.md')]]) assert.match(ok(['search', '--source', 'project', '--tags', 'rag', ...where]), /docs\/개인\.md/);
  write(project, { '.tow/documents.local.json': {}, '.tow/tag-dictionary.json': {} });
  ok(['set', loose('docs/한글.md'), '--add', 'tags=llm', '--apply']);
  assert.deepEqual(Object.entries(json('documents.json')).map(([path, { tags }]) => [path, tags]), [['docs/한글.md', ['ai', 'llm']]]);
  ok(['set', 'docs/한글.md', '--remove', 'tags=ai', '--remove', 'tags=llm', '--apply']);
  assert.deepEqual(json('documents.json'), {});
  // Git can hold the other form, from a system that writes it.
  git(project, 'rm', '-q', '--cached', 'docs/한글.md');
  git(project, '-c', 'core.precomposeunicode=false', 'update-index', '--add', '--cacheinfo', `100644,${git(project, 'hash-object', '-w', 'a.md').trim()},${loose('docs/한글.md')}`);
  git(project, 'config', 'core.precomposeunicode', 'false');
  assert.equal(ok(['project', 'files']), 'tracked docs/한글.md\nuntracked docs/개인.md\n');
});

test('nothing is tagged by a dictionary that has errors', context => {
  const { project, no } = setUp(context);
  write(project, { '.tow/config.json': { kind: 'project' }, '.tow/tag-dictionary.json': { own: { description: 'o', broader: ['nowhere'] } } });
  no(['set', 'a.md', '--add', 'tags=rag', '--apply'], /has errors/);
  assert.equal(existsSync(join(project, '.tow/documents.json')), false);
});

test('a link in .tow/ does not lead a write out of the project', { skip: WINDOWS }, context => {
  const { at, project, ok } = setUp(context), outside = join(at, 'settings.json');
  write(project, { '.tow/config.json': { kind: 'project' } });
  writeFileSync(outside, '{}');
  symlinkSync(outside, join(project, '.tow/documents.json'));
  ok(['set', 'a.md', '--add', 'tags=ai', '--apply']);
  assert.equal(readFileSync(outside, 'utf8'), '{}');
});

test('files that are not UTF-8 stay as they are', context => {
  const { vault, project, no, ok } = setUp(context), other = Buffer.from('7b226e6577223a7b226e6f7465223a22b3bb227d7d', 'hex');
  writeFileSync(join(vault, 'tow/tags.md'), other);
  no(['project', 'init', '--mode', 'local', '--apply'], /is not UTF-8 text/);
  assert.equal(existsSync(join(project, '.tow')), false);
  writeFileSync(join(vault, 'tow/tags.md'), 'rules\n');
  ok(['project', 'init', '--mode', 'local', '--apply']);
  for (const [name, args] of [['documents.json', ['set', 'a.md', '--add', 'tags=ai', '--apply']], ['tag-dictionary.json', ['dict', 'add', 'x', '--set', 'description=x', '--apply']]] as const) {
    const before = readFileSync(join(project, '.tow', name));
    writeFileSync(join(project, '.tow', name), other);
    no([...args], /is not UTF-8 text/);
    assert.ok(readFileSync(join(project, '.tow', name)).equals(other), name);
    writeFileSync(join(project, '.tow', name), before);
  }
});

test('check says what changed, moved or has an unknown tag, and exits 1 for it', context => {
  const { project, ok, no } = setUp(context);
  ok(['project', 'init', '--mode', 'shared', '--apply']);
  ok(['set', 'a.md', 'docs/한글.md', '--add', 'tags=rag', '--apply']);
  assert.match(ok(['check']), /^OK$/m);
  writeFileSync(join(project, 'a.md'), 'changed\n');
  renameSync(join(project, 'docs/한글.md'), join(project, 'docs/moved.md'));
  no(['check'], /stale a\.md\nmissing docs\/한글\.md\n {2}moved\? docs\/moved\.md/, project, 1);
  write(project, { '.tow/documents.json': { 'new.md': { tags: ['zzz'], sha256: createHash('sha256').update('# new\n').digest('hex') } } });
  no(['check'], /local-entry-in-shared new\.md\nunknown-tag new\.md zzz/, project, 1);
});

test('a worktree reads and writes the .tow/ of the folder it was made from', context => {
  const { at, project, ok, no, json } = setUp(context), tree = join(at, 'tree');
  ok(['project', 'init', '--mode', 'local', '--apply']);
  git(project, 'worktree', 'add', '-q', tree);
  ok(['set', 'a.md', '--add', 'tags=llm', '--apply'], tree);
  assert.deepEqual(json('documents.json')['a.md']?.tags, ['llm']);
  assert.equal(existsSync(join(tree, '.tow')), false);
  no(['project', 'init', '--mode', 'local', '--apply'], /already uses/, tree);
});

test('send previews, then makes the note with its folders, and never writes over one', context => {
  const { vault, project, ok, no } = setUp(context), draft = '---\r\ntags: [rag]\r\n---\r\nbody\r\n';
  write(project, { 's.md': '---\nprivate: x\n---\nbody\r\n', 'd.md': draft, 'other.md': '---\ntags: [rag]\n---\nother\r\n', 'open.md': '---\nbody\r\n' });
  const args = ['send', 'd.md', '03_Resources/new/n.md', '--source', 's.md'];
  assert.match(ok(args), /would create 03_Resources\/new\/n\.md/);
  assert.equal(existsSync(join(vault, '03_Resources')), false);
  ok([...args, '--apply']);
  assert.equal(readFileSync(join(vault, '03_Resources/new/n.md'), 'utf8'), draft);
  no([...args, '--apply'], /already exists/);
  no(['send', 'other.md', '03_Resources/o.md', '--source', 's.md', '--apply'], /not the text of the source/);
  ok(['send', 'other.md', '03_Resources/o.md', '--source', 's.md', '--transformed', '--apply']);
  no(['send', 'open.md', '03_Resources/p.md', '--source', 's.md', '--apply'], /no closing ---/);
  no(['send', 'gone.md', '03_Resources/p.md', '--source', 's.md', '--apply'], /can't read gone\.md/);
  no(['send', 'd.md', '03_Resources/p.md'], /--source/);
  for (const dest of ['../x.md', '01_Projects/../../x.md', '/tmp/x.md', 'Other/x.md', '01_Projects/.h/x.md', '01_Projects/x.txt', '01_Projects', 'x.md']) {
    no(['send', 'd.md', dest, '--source', 's.md', '--apply'], /note folder/);
  }
});

test('send does not follow a link out of the vault', { skip: WINDOWS }, context => {
  const { at, vault, project, no } = setUp(context), out = join(at, 'out');
  mkdirSync(out);
  symlinkSync(out, join(vault, '02_Areas'));
  write(project, { 's.md': 'x\n' });
  no(['send', 's.md', '02_Areas/x.md', '--source', 's.md', '--apply'], /leads out/);
  assert.deepEqual(namesIn(out), []);
});

test('a project with broken settings is told so', context => {
  const { project, tow, no } = setUp(context);
  write(project, { '.tow/config.json': '{"kind": "project",' });
  no(['project', 'files'], /can't read .*config\.json/);
  write(project, { '.tow/config.json': { exclude: ['dist'] } });
  no(['project', 'files'], /expected kind "project"/);
  no(['set', 'a.md', '--add', 'tags=ai'], /expected kind "project"/);
  no(['check'], /expected kind "project"/);
  no(['dict', 'add', 'own', '--set', 'description=d'], /expected kind "project"/);
  writeFileSync(join(project, '.tow/config.json'), '\ufeff{"kind": "project"}');
  no(['project', 'files'], /byte order mark \(BOM\)/);
  if (!WINDOWS) {
    renameSync(join(project, '.tow/config.json'), join(project, '.tow/gone.json'));
    symlinkSync(join(project, '.tow/missing.json'), join(project, '.tow/config.json'));
    no(['project', 'files'], /broken link/);
    no(['set', 'a.md', '--add', 'tags=ai'], /broken link/);
    no(['check'], /broken link/);
    no(['dict', 'add', 'own', '--set', 'description=d'], /broken link/);
    assert.match(tow(project, ['search', '--body', 'x']).out, /not searched: project: .*broken link/);
  }
});

test('project init with --root refuses a plain non-vault folder', context => {
  const { at, project, tow } = setUp(context);
  const plain = join(at, 'plain-dir');
  mkdirSync(plain);
  const { code, err } = tow(project, ['--root', plain, 'project', 'init', '--mode', 'local', '--apply']);
  assert.equal(code, 2);
  assert.match(err, /not a TOW vault yet/);
  assert.equal(existsSync(join(project, '.tow/config.json')), false);
});

test('project init with --root refuses a broken vault', context => {
  const { at, vault, tow } = setUp(context);
  const broken = write(join(at, 'broken-vault'), { 'tow/config.json': '{"kind": "vault",', 'tow/tag-dictionary.json': TAGS });
  const { code, err } = tow(broken, ['--root', vault, 'project', 'init', '--mode', 'local', '--apply']);
  assert.equal(code, 2);
  assert.match(err, /tow[\\/]config\.json is there but can't be read/);
  assert.equal(existsSync(join(broken, '.tow/config.json')), false);
});

test('project check skips ignored/excluded/unreadable files for moved? and reports entries without sha256', context => {
  const { project, ok, tow } = setUp(context);
  ok(['project', 'init', '--mode', 'shared', '--exclude', 'skip', '--apply']);
  ok(['set', 'a.md', '--add', 'tags=rag', '--apply']);
  const aHash = createHash('sha256').update('# a\n').digest('hex');
  write(project, {
    '.gitignore': 'secret.md\nignored/\n',
    'ignored/copy.md': '# a\n',
    'skip/copy.md': '# a\n',
    '.tow/documents.json': {
      'a.md': { tags: ['rag'], sha256: aHash },
      'new.md': { tags: ['bad-tag'] },
      'gone.md': { tags: ['bad-gone'] },
    },
  });
  const locked = join(project, 'locked.md');
  const canLock = !WINDOWS && process.getuid?.() !== 0;
  if (canLock) {
    writeFileSync(locked, '# a\n');
    chmodSync(locked, 0);
  }
  try {
    renameSync(join(project, 'a.md'), join(project, 'renamed.md'));
    const res = tow(project, ['check']);
    assert.equal(res.code, 1, res.out + res.err);
    assert.match(res.out, /missing a\.md\n {2}moved\? renamed\.md/);
    assert.doesNotMatch(res.out, /ignored\/copy\.md|skip\/copy\.md|locked\.md/);
    assert.match(res.out, /local-entry-in-shared new\.md/);
    assert.match(res.out, /unknown-tag new\.md bad-tag/);
    assert.match(res.out, /missing gone\.md/);
    assert.match(res.out, /unknown-tag gone\.md bad-gone/);
  } finally {
    if (canLock) chmodSync(locked, 0o644);
  }
});

test('project set rejects symlinks, and send supports UTF-8 BOM sources and scope: vault', context => {
  const { at, vault, project, ok, no, tow } = setUp(context);
  ok(['project', 'init', '--mode', 'local', '--apply']);
  if (!WINDOWS) {
    symlinkSync(join(project, 'a.md'), join(project, 'link.md'));
    no(['set', 'link.md', '--add', 'tags=rag', '--apply'], /is or goes through a link/);
  }

  // UTF-8 BOM on a frontmatter-less source file matches a draft with frontmatter.
  writeFileSync(join(project, 'bom-source.md'), Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('# Title\nbody\n')]));
  write(project, { 'bom-draft.md': '---\ntags: [rag]\n---\n# Title\nbody\n' });
  ok(['send', 'bom-draft.md', '03_Resources/from-bom.md', '--source', 'bom-source.md', '--apply']);
  assert.equal(readFileSync(join(vault, '03_Resources/from-bom.md'), 'utf8'), '---\ntags: [rag]\n---\n# Title\nbody\n');

  // scope: "vault" accepts custom folders and vault root, but still refuses tow/, hidden folders, escapes, and symlinks out.
  write(vault, { 'tow/config.json': { kind: 'vault', scope: 'vault' } });
  ok(['send', 'bom-draft.md', 'Notes/n.md', '--source', 'bom-source.md', '--apply']);
  ok(['send', 'bom-draft.md', 'root.md', '--source', 'bom-source.md', '--apply']);
  assert.equal(existsSync(join(vault, 'Notes/n.md')), true);
  assert.equal(existsSync(join(vault, 'root.md')), true);
  for (const dest of ['tow/x.md', '.hidden/x.md', '../x.md']) {
    const res = tow(project, ['send', 'bom-draft.md', dest, '--source', 'bom-source.md', '--apply']);
    assert.equal(res.code, 2, dest);
    assert.match(res.err, /outside tow\/ and hidden folders/);
  }
  if (!WINDOWS) {
    const outside = join(at, 'outside-vault');
    mkdirSync(outside);
    symlinkSync(outside, join(vault, 'Escape'));
    const res = tow(project, ['send', 'bom-draft.md', 'Escape/x.md', '--source', 'bom-source.md', '--apply']);
    assert.equal(res.code, 2);
    assert.match(res.err, /leads out/);
    assert.deepEqual(namesIn(outside), []);
  }
});

test('send and project init block frontmatter smuggling, invalid UTF-8 drafts, case-insensitive tow/, and internal symlinks', context => {
  const { at, vault, project, tow } = setUp(context);
  write(vault, { 'tow/config.json': { kind: 'vault', scope: 'vault' } });
  write(project, { 'src.md': 'body\n', 'smuggle.md': '---\ntags: [rag]\n--- # comment\nbody\n' });
  const smuggle = tow(project, ['send', 'smuggle.md', 'Notes/s.md', '--source', 'src.md', '--apply']);
  assert.equal(smuggle.code, 2);
  assert.match(smuggle.err, /trailing text/);

  writeFileSync(join(project, 'bad-utf8.md'), Buffer.from([0x2d, 0x2d, 0x2d, 0x0a, 0x2d, 0x2d, 0x2d, 0x0a, 0xff, 0xfe]));
  const badUtf8 = tow(project, ['send', 'bad-utf8.md', 'Notes/u.md', '--source', 'bad-utf8.md', '--apply']);
  assert.equal(badUtf8.code, 2);
  assert.match(badUtf8.err, /not valid UTF-8/);

  const towCase = tow(project, ['send', 'src.md', 'TOW/x.md', '--source', 'src.md', '--apply']);
  assert.equal(towCase.code, 2);
  assert.match(towCase.err, /outside tow\/ and hidden folders/);

  if (!WINDOWS) {
    symlinkSync(join(vault, 'tow'), join(vault, 'Shortcut'));
    const internal = tow(project, ['send', 'src.md', 'Shortcut/x.md', '--source', 'src.md', '--apply']);
    assert.equal(internal.code, 2);
    assert.match(internal.err, /leads out/);

    const linkedProject = join(at, 'linked-proj');
    mkdirSync(linkedProject);
    const dotTarget = join(at, 'real-dot-tow');
    mkdirSync(dotTarget);
    symlinkSync(dotTarget, join(linkedProject, '.tow'));
    const projInit = tow(linkedProject, ['--root', vault, 'project', 'init', '--mode', 'local', '--apply']);
    assert.equal(projInit.code, 2);
    assert.match(projInit.err, /symbolic link/);
  }

  // Project tag preview and apply escape Unicode format characters in document names.
  const tagChar = '\u{E0041}', tricky = `bad${tagChar}.md`;
  const cleanProj = join(at, 'clean-proj');
  write(cleanProj, { [tricky]: 'body\n' });
  assert.equal(tow(cleanProj, ['--root', vault, 'project', 'init', '--mode', 'local', '--apply']).code, 0);
  const preview = tow(cleanProj, ['set', tricky, '--add', 'tags=rag'], { TOW_VAULT: vault });
  assert.equal(preview.code, 0, preview.err);
  assert.ok(preview.out.includes('\\udb40\\udc41'), preview.out);
  assert.ok(!preview.out.includes(tagChar), 'raw format char leaked in preview');
  const applied = tow(cleanProj, ['set', tricky, '--add', 'tags=rag', '--apply'], { TOW_VAULT: vault });
  assert.equal(applied.code, 0, applied.err);
  assert.ok(applied.out.includes('\\udb40\\udc41'), applied.out);
  assert.ok(!applied.out.includes(tagChar), 'raw format char leaked in apply');
});
