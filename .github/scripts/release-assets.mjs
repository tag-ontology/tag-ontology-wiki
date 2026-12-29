// Builds and checks the archives of a release from one commit: tow-<version>.zip for Claude Code and Codex,
// tow-antigravity-<version>.zip with Antigravity's own manifest at the root, and SHA256SUMS. Needs only Git.
// Usage: node release-assets.mjs <version> <folder> [commit]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const MANIFESTS = ['plugin.json', '.claude-plugin/plugin.json', '.antigravity-plugin/plugin.json'];
const NEEDED = ['scripts/tow.js', 'scripts/launcher.js', 'scripts/package.json', 'scripts/starters/tags.md', 'skills/tow-setup/SKILL.md'];
const OVERLAY = '.antigravity-plugin/plugin.json';
const [version = '', folder = '', ref = 'HEAD'] = process.argv.slice(2);
const git = (args, env = {}) => execFileSync('git', args, { encoding: 'utf8', env: { ...process.env, ...env } }).trim();
const fail = message => { console.error(`release-assets: ${message}`); process.exit(1); };

if (!/^\d+\.\d+\.\d+$/.test(version) || !folder) fail('give a version such as 0.9.0 and a folder');
const commit = git(['rev-parse', `${ref}^{commit}`]);
const declared = MANIFESTS.map(path => [path, JSON.parse(git(['show', `${commit}:${path}`])).version]).filter(([, value]) => value !== version);
if (declared.length) fail(`${ref} does not declare ${version}: ${declared.map(item => item.join(' ')).join(', ')}`);
// mode, type, object and path of every file.
const files = git(['ls-tree', '-r', '-z', commit]).split('\0').filter(Boolean).map(line => /^(\d+) \w+ (\w+)\t(.*)$/s.exec(line).slice(1));
const missing = NEEDED.filter(path => !files.some(([, , found]) => found === path));
if (missing.length) fail(`missing: ${missing.join(', ')}`);
const links = files.filter(([mode]) => mode !== '100644' && mode !== '100755').map(([, , path]) => path);
if (links.length) fail(`not plain files: ${links.join(', ')}`);

// The commit's files with the overlay in the place of the root manifest, made in an index of its own.
const temporary = mkdtempSync(join(tmpdir(), 'tow-release-')), index = { GIT_INDEX_FILE: join(temporary, 'index') };
let native;
try {
  git(['read-tree', commit], index);
  const [mode, object] = files.find(([, , path]) => path === OVERLAY);
  git(['update-index', '--cacheinfo', `${mode},${object},plugin.json`], index);
  git(['update-index', '--force-remove', OVERLAY], index);
  native = git(['write-tree'], index);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

mkdirSync(folder, { recursive: true });
const sums = [[`tow-${version}.zip`, commit], [`tow-antigravity-${version}.zip`, native]].map(([name, tree]) => {
  const file = resolve(folder, name);
  git(['archive', '--format=zip', '--prefix=tow/', `--output=${file}`, tree]);
  return `${createHash('sha256').update(readFileSync(file)).digest('hex')}  ${name}\n`;
}).join('');
writeFileSync(join(folder, 'SHA256SUMS'), sums);
console.log(`Archived ${commit} as ${version}\n${sums}`);
