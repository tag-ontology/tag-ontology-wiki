import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readlinkSync, rmSync, statSync, symlinkSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { compareVersions } from '../src/agents.ts';
import { place, PLUGIN, WINDOWS, write } from './helpers.ts';

const VERSION = (JSON.parse(readFileSync(join(PLUGIN, 'plugin.json'), 'utf8')) as { version: string }).version;
const CACHE = 'plugins/cache/tag-ontology-wiki/tow';

// A plugin of some version whose program says which one it is.
const plugin = (folder: string, version: string, program = `console.log(${JSON.stringify(version)}, process.argv.slice(2).join(' '))`) =>
  write(folder, { 'plugin.json': { name: 'tow', version }, 'scripts/tow.js': program, 'scripts/package.json': { type: 'module' } });

function setUp(context: TestContext) {
  const all = place(context), bin = join(all.home, '.local', 'bin'), launcher = join(bin, 'tow');
  // Node and git stay reachable, the agents of this computer don't.
  const PATH = [bin, dirname(process.execPath), ...WINDOWS ? [process.env.SystemRoot + '\\System32'] : ['/usr/bin', '/bin']].join(delimiter);
  const tow = (args: string[], more: NodeJS.ProcessEnv = {}) => all.tow(all.at, args, { PATH, Path: PATH, ...more });
  return { ...all, bin, launcher, PATH, tow, start: (args: string[], more: NodeJS.ProcessEnv = {}) => all.node(launcher, all.at, args, more) };
}

test('versions are compared as numbers', () => {
  assert.deepEqual(['0.10.0', '0.9.1', '0.9.0', '1.0.0'].sort(compareVersions), ['0.9.0', '0.9.1', '0.10.0', '1.0.0']);
  assert.deepEqual(['1.2.1', '1.2', '1', '0.9'].sort(compareVersions), ['0.9', '1', '1.2', '1.2.1']);
});

test('install shows its plan, registers tow once, and uninstall removes it', context => {
  const { tow, launcher, bin } = setUp(context);
  const shown = tow(['install', '--agents', 'none']);
  assert.equal(shown.code, 0, shown.err);
  assert.match(shown.out, /would register .*tow(\.cmd)?\nNothing was changed/s);
  assert.equal(existsSync(bin), false);
  // The program is not in a folder that the launcher knows, so it says that nothing is installed yet.
  assert.match(tow(['install', '--agents', 'none', '--apply']).out, /registered at/);
  assert.equal(readFileSync(launcher, 'utf8'), readFileSync(join(PLUGIN, 'scripts/launcher.js'), 'utf8').replaceAll('\r\n', '\n'));
  if (WINDOWS) assert.match(readFileSync(join(bin, 'tow.cmd'), 'utf8'), /@node "%~dp0tow" %\*/);
  else assert.equal(statSync(launcher).mode & 0o777, 0o755);
  assert.match(tow(['install', '--agents', 'none']).out, /registered at/);
  assert.match(tow(['uninstall']).out, /would remove/);
  assert.equal(existsSync(launcher), true);
  assert.equal(tow(['uninstall', '--apply']).code, 0);
  assert.equal(existsSync(launcher), false);
});

test("another program's tow is left as it is", context => {
  const { tow, launcher, bin } = setUp(context);
  write(bin, { tow: '#!/bin/sh\necho other\n' });
  for (const command of [['install', '--agents', 'none', '--apply'], ['update', '--agents', 'none', '--apply'], ['uninstall', '--apply']]) {
    assert.match(tow(command).out, /belongs to another program/, command[0]);
    assert.equal(readFileSync(launcher, 'utf8'), '#!/bin/sh\necho other\n');
  }
});

test("another program's tow elsewhere in PATH is not hidden, and one whose disk is missing is not replaced", context => {
  const { tow, launcher, bin, at, PATH } = setUp(context);
  const other = write(join(at, 'other'), { [WINDOWS ? 'tow.cmd' : 'tow']: 'other' });
  if (!WINDOWS) chmodSync(join(other, 'tow'), 0o755);
  for (const path of [`${PATH}${delimiter}${other}`, `${other}${delimiter}${PATH}`]) {
    for (const more of [[], ['--apply']]) {
      const { code, out } = tow(['install', '--agents', 'none', ...more], { PATH: path, Path: path });
      assert.match(out, /not registered; tow already runs .*other/);
      assert.equal(code, 1);
    }
    assert.equal(existsSync(launcher), false);
  }
  // Relative PATH entries (such as ".") are ignored so CWD executables are never treated as installed tow.
  write(at, { [WINDOWS ? 'tow.cmd' : 'tow']: 'other' });
  if (!WINDOWS) chmodSync(join(at, 'tow'), 0o755);
  const relPath = `.${delimiter}${PATH}`;
  const ignored = tow(['install', '--agents', 'none'], { PATH: relPath, Path: relPath });
  assert.equal(ignored.code, 0, ignored.out + ignored.err);
  assert.match(ignored.out, /would register/);
  assert.doesNotMatch(ignored.out, /tow already runs/);
  if (WINDOWS) return;
  mkdirSync(bin, { recursive: true });
  symlinkSync(join(at, 'missing', 'tow'), launcher);
  assert.match(tow(['install', '--agents', 'none', '--apply']).out, /belongs to another program/);
  assert.match(tow(['uninstall', '--apply']).out, /belongs to another program/);
  assert.equal(readlinkSync(launcher), join(at, 'missing', 'tow'));
});

test('folders and files that can\'t be read don\'t stop the installation', { skip: WINDOWS || process.getuid?.() === 0 }, context => {
  const { tow, launcher, at, PATH } = setUp(context);
  const locked = write(join(at, 'locked'), { tow: 'x' }), other = write(join(at, 'other'), { tow: 'x' }), data = write(join(at, 'data'), { tow: 'x' });
  chmodSync(join(other, 'tow'), 0o111);
  chmodSync(join(data, 'tow'), 0o644);
  chmodSync(locked, 0);
  try {
    const path = `${locked}${delimiter}${data}${delimiter}${PATH}`;
    assert.match(tow(['install', '--agents', 'none', '--apply'], { PATH: `${path}${delimiter}${other}` }).out, /tow already runs .*other/);
    assert.equal(tow(['install', '--agents', 'none'], { PATH: path }).code, 0);
    assert.match(tow(['install', '--agents', 'none', '--apply'], { PATH: path }).out, /registered at/);
    assert.equal(existsSync(launcher), true);
  } finally { chmodSync(locked, 0o755); }
});

test('the registered tow runs the newest plugin of any agent, also after an update', context => {
  const { home, at, launcher, bin, start } = setUp(context);
  mkdirSync(bin, { recursive: true });
  cpSync(join(PLUGIN, 'scripts/launcher.js'), launcher);
  assert.match(start(['x']).err, /^tow: no TOW plugin 0\.8\.0 or newer is installed/);
  assert.equal(start(['x']).code, 2);
  // 0.7.0 has no tow.js.
  write(join(home, '.claude', CACHE, '0.7.0'), { 'plugin.json': { version: '0.7.0' }, 'scripts/tow.py': '' });
  assert.equal(start(['x']).code, 2);
  plugin(join(home, '.claude', CACHE, '0.9.0'), '0.9.0');
  assert.equal(start(['search', 'a b']).out, '0.9.0 search a b\n');
  plugin(join(home, '.codex', CACHE, '0.10.0'), '0.10.0');
  assert.equal(start([]).out, '0.10.0 \n');
  plugin(join(home, '.gemini/config/plugins/tow'), '0.11.0');
  assert.equal(start([]).out, '0.11.0 \n');
  write(plugin(join(home, '.claude', CACHE, '0.12.0'), '0.12.0'), { '.orphaned_at': '' });
  write(join(home, '.claude', CACHE, '0.13.0'), { 'plugin.json': '{', 'scripts/tow.js': '' });
  assert.equal(start([]).out, '0.11.0 \n');
  assert.equal(start([], { CODEX_HOME: (plugin(join(at, 'codex', CACHE, '1.0.0'), '1.0.0'), join(at, 'codex')) }).out, '1.0.0 \n');
  assert.equal(start([], { TOW_HOME: plugin(join(at, 'mine'), '0.1.0') }).out, '0.1.0 \n');
  // The exit code is the program's, and a home folder that makes every .js file a module changes nothing.
  write(home, { 'package.json': { type: 'module' } });
  assert.equal(start([], { TOW_HOME: plugin(join(at, 'failing'), '0.1.0', 'process.exitCode = 3') }).code, 3);
  // Relative env overrides are ignored; mismatched plugin names and symlinked tow.js are skipped.
  const relHome = start([], { TOW_HOME: 'relative/path' });
  assert.equal(relHome.code, 2);
  assert.match(relHome.err, /must be an absolute path/);
  assert.equal(start([], { CODEX_HOME: 'relative/codex', CLAUDE_CONFIG_DIR: 'relative/claude' }).out, '0.11.0 \n');
  write(join(home, '.claude', CACHE, '9.9.9'), { 'plugin.json': { name: 'other', version: '9.9.9' }, 'scripts/tow.js': 'console.log("bad")' });
  assert.equal(start([]).out, '0.11.0 \n');
  if (!WINDOWS) {
    const linked = write(join(home, '.claude', CACHE, '8.8.8'), { 'plugin.json': { name: 'tow', version: '8.8.8' } });
    mkdirSync(join(linked, 'scripts'), { recursive: true });
    const outside = write(join(at, 'outside'), { 'tow.js': 'console.log("evil")' });
    symlinkSync(join(outside, 'tow.js'), join(linked, 'scripts/tow.js'));
    assert.equal(start([]).out, '0.11.0 \n');
  }
});

test('a real plugin runs through the registered tow', context => {
  const { home, tow, start } = setUp(context);
  const folder = join(home, '.claude', CACHE, VERSION);
  for (const name of ['plugin.json', 'scripts', 'docs', 'skills']) cpSync(join(PLUGIN, name), join(folder, name), { recursive: true });
  const { code, out, err } = tow(['install', '--agents', 'none', '--apply']);
  assert.equal(code, 0, out + err);
  assert.equal(start(['--version']).out, `${VERSION}\n`);
  assert.match(start(['help']).out, /^Usage: tow/);
});

// Agents that write down their arguments and install a plugin as the real ones do.
function agents(home: string, bin: string) {
  const script = (name: string, folder: string, versioned: boolean) => `#!/usr/bin/env node
const fs = require('node:fs'), path = require('node:path');
const home = ${JSON.stringify(home)}, args = process.argv.slice(2).join(' ');
fs.appendFileSync(path.join(home, 'calls'), ${JSON.stringify(name)} + ' ' + args + '\\n');
if (process.env.FAIL === ${JSON.stringify(name)}) { console.error('no network'); process.exit(1); }
if (/marketplace/.test(args)) process.exit(0);
const version = process.env.NEXT, folder = path.join(home, ${JSON.stringify(folder)}${versioned ? ', version' : ''});
fs.mkdirSync(path.join(folder, 'scripts'), { recursive: true });
fs.writeFileSync(path.join(folder, 'plugin.json'), JSON.stringify({ version }));
fs.writeFileSync(path.join(folder, 'scripts/tow.js'), 'console.log("' + version + '")');
`;
  for (const [name, folder, versioned] of [['claude', `.claude/${CACHE}`, true], ['codex', `.codex/${CACHE}`, true], ['agy', '.gemini/config/plugins/tow', false]] as const) {
    write(bin, WINDOWS ? { [`${name}.js`]: script(name, folder, versioned), [`${name}.cmd`]: `@node "%~dp0${name}.js" %*\r\n` } : { [name]: script(name, folder, versioned) });
    if (WINDOWS) continue;
    chmodSync(join(bin, name), 0o755);
  }
  return () => { const file = join(home, 'calls'), text = existsSync(file) ? readFileSync(file, 'utf8') : ''; rmSync(file, { force: true }); return text.trim().split('\n').filter(Boolean); };
}

test('install and update reach every agent with its own commands', context => {
  const { tow, home, bin, start } = setUp(context);
  const calls = agents(home, bin);
  assert.match(tow(['install']).out, /Claude Code: would install TOW with\n {2}claude plugin marketplace add tag-ontology\/tag-ontology-wiki\n/);
  assert.deepEqual(calls(), []);

  const first = tow(['install', '--agents', 'claude', '--apply'], { NEXT: '0.8.0' });
  assert.equal(first.code, 0, first.out);
  assert.deepEqual(calls(), ['claude plugin marketplace add tag-ontology/tag-ontology-wiki', 'claude plugin install tow@tag-ontology-wiki']);
  assert.equal(start([]).out, '0.8.0\n');

  // The rest follow; the one that has it is left alone.
  assert.equal(tow(['install', '--apply'], { NEXT: '0.8.0' }).code, 0);
  assert.deepEqual(calls(), ['codex plugin marketplace add tag-ontology/tag-ontology-wiki --ref main', 'codex plugin add tow@tag-ontology-wiki', 'agy plugin install https://github.com/tag-ontology/tag-ontology-wiki']);

  const update = tow(['update', '--apply'], { NEXT: '0.9.0' });
  assert.equal(update.code, 0, update.out);
  assert.equal(update.out.match(/TOW 0\.8\.0 is now 0\.9\.0/g)?.length, 3);
  assert.deepEqual(calls(), ['claude plugin marketplace update tag-ontology-wiki', 'claude plugin update tow@tag-ontology-wiki', 'codex plugin marketplace upgrade tag-ontology-wiki', 'codex plugin add tow@tag-ontology-wiki', 'agy plugin install https://github.com/tag-ontology/tag-ontology-wiki']);
  assert.equal(start([]).out, '0.9.0\n');

  // One that fails doesn't stop the others, and the outcome says so.
  const partly = tow(['update', '--apply'], { NEXT: '0.10.0', FAIL: 'codex' });
  assert.equal(partly.code, 1);
  assert.match(partly.out, /failed: no network\n {2}TOW was not changed/);
  assert.match(partly.out, /different versions \(0\.10\.0, 0\.9\.0\); tow runs the newest/);
  assert.equal(start([]).out, '0.10.0\n');
  assert.match(tow(['uninstall']).out, /Codex: codex plugin remove tow@tag-ontology-wiki/);
  assert.match(tow(['install', '--agents', 'cursor']).err, /cursor is not one of claude, codex, antigravity/);
  assert.equal(tow(['install', '--agents', 'constructor']).code, 2);
  assert.equal(tow(['help', 'constructor']).code, 2);
});

test('it says when typing tow would not find it', { skip: WINDOWS }, context => {
  const { tow, home, bin, at, PATH } = setUp(context);
  agents(home, bin);
  plugin(join(home, '.claude', CACHE, '0.8.0'), '0.8.0');
  const without = PATH.split(delimiter).slice(1).join(delimiter);
  const { code, out } = tow(['install', '--agents', 'none', '--apply'], { PATH: without });
  assert.equal(code, 1);
  assert.match(out, /is not in PATH.*export PATH/s);
  // Another program that comes to stand before it later.
  const other = write(join(at, 'other'), { tow: 'x' });
  chmodSync(join(other, 'tow'), 0o755);
  assert.match(tow(['install', '--agents', 'none', '--apply'], { PATH: `${other}${delimiter}${PATH}` }).out, /typing tow runs .*other/);
});

test('PowerShell, cmd and Git Bash find the registered tow', { skip: !WINDOWS }, context => {
  const { tow, home, at, env, PATH } = setUp(context);
  // It says every argument, to see that they arrive as they were given.
  plugin(join(home, '.claude', CACHE, '0.8.0'), '0.8.0', 'console.log(JSON.stringify(process.argv.slice(2))); process.exitCode = 3');
  tow(['install', '--agents', 'none', '--apply']);
  const words = ['search', '--body', 'two words', '--where', 'a!=b', '--title=한글'];
  for (const [shell, args] of [
    ['powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Restricted', '-Command', "tow search --body 'two words' --where 'a!=b' '--title=한글'; exit $LASTEXITCODE"]],
    ['cmd.exe', ['/d', '/s', '/c', '"tow search --body "two words" --where "a!=b" "--title=한글""']],
    ['C:\\Program Files\\Git\\bin\\bash.exe', ['-c', "tow search --body 'two words' --where 'a!=b' '--title=한글'"]],
  ] as const) {
    const more = `${PATH}${delimiter}${process.env.SystemRoot}\\System32\\WindowsPowerShell\\v1.0`;
    const { status, stdout, stderr } = spawnSync(shell, args, { cwd: at, encoding: 'utf8', env: { ...env, PATH: more, Path: more }, windowsVerbatimArguments: shell === 'cmd.exe' });
    assert.deepEqual([shell, status, stdout.trim()], [shell, 3, JSON.stringify(words)], stderr);
  }
});
