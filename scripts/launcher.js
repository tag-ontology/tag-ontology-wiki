#!/usr/bin/env node
// tow launcher of tag-ontology-wiki, format 1. `tow install` copied it here; `tow uninstall --apply` removes it.
// It has no features: it runs the newest TOW plugin that an agent installed, so an update of the plugin updates `tow`.
// Set TOW_HOME to a TOW folder to run that one. Only import() is used, so that it runs as CommonJS and as a module.
(async () => {
  const { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } = await import('node:fs');
  const { homedir } = await import('node:os');
  const { isAbsolute, join, relative } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const fail = message => { console.error(`tow: ${message}`); process.exit(2); };
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || major === 22 && minor < 18) fail(`Node.js 22.18 or newer is needed, this is ${process.version}`);

  const env = process.env, home = homedir(), cached = ['plugins', 'cache', 'tag-ontology-wiki', 'tow'];
  const absOr = (value, fallback) => value && isAbsolute(value) ? value : fallback;
  const versionsIn = folder => {
    try { return readdirSync(folder).map(name => join(folder, name)); } catch { return []; }
  };
  if (env.TOW_HOME && !isAbsolute(env.TOW_HOME)) fail(`TOW_HOME must be an absolute path: ${env.TOW_HOME}`);
  const folders = env.TOW_HOME ? [env.TOW_HOME] : [
    ...versionsIn(join(absOr(env.CLAUDE_CONFIG_DIR, join(home, '.claude')), ...cached)),
    ...versionsIn(join(absOr(env.CODEX_HOME, join(home, '.codex')), ...cached)),
    join(home, '.gemini', 'config', 'plugins', 'tow'),
  ];
  const inside = (root, file) => {
    const rel = relative(realpathSync(root), realpathSync(file));
    return rel !== '' && rel !== '..' && !rel.startsWith('..\\') && !rel.startsWith('../') && !isAbsolute(rel);
  };
  const found = [];
  for (const folder of folders) {
    const program = join(folder, 'scripts', 'tow.js');
    // Claude Code marks a version it no longer uses. Refuse symlinked entrypoints or targets escaping the plugin folder.
    try {
      if (!lstatSync(program).isFile() || existsSync(join(folder, '.orphaned_at')) || !inside(folder, program)) continue;
      const manifest = JSON.parse(readFileSync(join(folder, 'plugin.json'), 'utf8'));
      if (manifest.name !== undefined && manifest.name !== 'tow') continue;
      const version = String(manifest.version).split('.').map(part => parseInt(part, 10) || 0);
      found.push({ program, version });
    } catch { /* Missing or half-written installation is skipped. */ }
  }
  const cmp = (a, b) => (b[0] ?? 0) - (a[0] ?? 0) || (b[1] ?? 0) - (a[1] ?? 0) || (b[2] ?? 0) - (a[2] ?? 0);
  const [newest] = found.sort((a, b) => cmp(a.version, b.version));
  if (!newest) {
    fail(env.TOW_HOME ? `TOW_HOME has no scripts/tow.js and plugin.json: ${env.TOW_HOME}`
      : 'no TOW plugin 0.8.0 or newer is installed; install or update the TOW plugin in your agent');
  }
  process.argv[1] = newest.program;
  await import(pathToFileURL(newest.program).href);
})().catch(error => { console.error(`tow: ${error && error.message || error}`); process.exitCode = 70; });
