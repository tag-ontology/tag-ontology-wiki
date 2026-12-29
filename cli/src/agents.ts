// `tow install`, `tow update` and `tow uninstall`: one `tow` command, and the TOW plugin in every agent.
// Agents copy a plugin into their own folder, so each one is asked with its own official commands; no settings of
// theirs are edited here.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { accessSync, constants, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, isAbsolute, join } from 'node:path';
import { ConfigError, isFile, messageOf } from './places.ts';

const REPOSITORY = 'tag-ontology/tag-ontology-wiki', MARKETPLACE = 'tag-ontology-wiki', PLUGIN = `tow@${MARKETPLACE}`;
const WINDOWS = process.platform === 'win32';
// How a launcher of ours starts, in any format.
const MARK = '// tow launcher of tag-ontology-wiki';
const CMD = `@rem ${MARK.slice(3)}\r\n@node "%~dp0tow" %*\r\n`;

interface Agent {
  name: string;
  command: string;
  // The folders that hold an installed TOW; the launcher looks in the same ones.
  folders: () => string[];
  install: string[][];
  update: string[][];
  remove: string[];
}

const absOr = (value: string | undefined, fallback: string): string => value && isAbsolute(value) ? value : fallback;
const versionsIn = (root: string): string[] => {
  const folder = join(root, 'plugins', 'cache', MARKETPLACE, 'tow');
  try { return readdirSync(folder).map(name => join(folder, name)); } catch { return []; }
};
export const AGENTS: Record<string, Agent> = {
  claude: {
    name: 'Claude Code',
    command: 'claude',
    folders: () => versionsIn(absOr(process.env.CLAUDE_CONFIG_DIR, join(homedir(), '.claude'))),
    install: [['plugin', 'marketplace', 'add', REPOSITORY], ['plugin', 'install', PLUGIN]],
    update: [['plugin', 'marketplace', 'update', MARKETPLACE], ['plugin', 'update', PLUGIN]],
    remove: ['plugin', 'uninstall', PLUGIN],
  },
  codex: {
    name: 'Codex',
    command: 'codex',
    folders: () => versionsIn(absOr(process.env.CODEX_HOME, join(homedir(), '.codex'))),
    install: [['plugin', 'marketplace', 'add', REPOSITORY, '--ref', 'main'], ['plugin', 'add', PLUGIN]],
    update: [['plugin', 'marketplace', 'upgrade', MARKETPLACE], ['plugin', 'add', PLUGIN]],
    remove: ['plugin', 'remove', PLUGIN],
  },
  antigravity: {
    name: 'Antigravity',
    command: 'agy',
    folders: () => [join(homedir(), '.gemini', 'config', 'plugins', 'tow')],
    install: [['plugin', 'install', `https://github.com/${REPOSITORY}`]],
    // Installing again replaces the installed one.
    update: [['plugin', 'install', `https://github.com/${REPOSITORY}`]],
    remove: ['plugin', 'uninstall', 'tow'],
  },
};

function versionOf(folder: string): string | null {
  try {
    const manifest = JSON.parse(readFileSync(join(folder, 'plugin.json'), 'utf8')) as { name?: unknown; version: unknown };
    if (manifest.name !== undefined && manifest.name !== 'tow') return null;
    return String(manifest.version);
  } catch { return null; }
}
const parts = (version: string): number[] => version.split('.').map(part => parseInt(part, 10) || 0);
export const compareVersions = (a: string, b: string): number => {
  const [x, y] = [parts(a), parts(b)];
  return (x[0] ?? 0) - (y[0] ?? 0) || (x[1] ?? 0) - (y[1] ?? 0) || (x[2] ?? 0) - (y[2] ?? 0);
};
const installed = (agent: Agent): string | null => agent.folders()
  .filter(folder => !existsSync(join(folder, '.orphaned_at')))
  .map(versionOf).filter(version => version !== null).sort(compareVersions).at(-1) ?? null;

const searchPath = (): string[] => (process.env.PATH ?? '').split(delimiter).filter(folder => folder && isAbsolute(folder));
// As a shell looks: it passes over folders it can't enter and files it can't run.
const runs = (file: string): boolean => {
  try { accessSync(file, constants.X_OK); return isFile(file); } catch { return false; }
};
function onPath(command: string, suits: (file: string) => boolean = () => true): string | null {
  const endings = WINDOWS ? ['.exe', '.cmd', '.bat', ''] : [''];
  for (const folder of searchPath()) for (const ending of endings) {
    const file = join(folder, command + ending);
    if (runs(file) && suits(file)) return file;
  }
  return null;
}

// ---- The launcher

const folder = (): string => join(homedir(), '.local', 'bin');
const launchers = (plugin: string): { path: string; text: string }[] => [
  // The same file serves Git Bash on Windows, which reads the first line; cmd and PowerShell need a .cmd file.
  { path: join(folder(), 'tow'), text: readFileSync(join(plugin, 'scripts', 'launcher.js'), 'utf8').replaceAll('\r\n', '\n') },
  ...WINDOWS ? [{ path: join(folder(), 'tow.cmd'), text: CMD }] : [],
];
const current = (path: string): string | null => {
  try { return readFileSync(path, 'utf8'); } catch (error) {
    // A link whose target is missing, for example on a disk that isn't connected, still belongs to someone.
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return lstatSync(path, { throwIfNoEntry: false }) ? '' : null;
    throw new ConfigError(`can't read ${path}: ${messageOf(error)}`);
  }
};
const isOurs = (text: string): boolean => text.split('\n', 2).some(line => line.includes(MARK.slice(3)));
const isOurFile = (path: string): boolean => {
  try { return isOurs(readFileSync(path, 'utf8')); } catch { return false; }
};

// Returns the launcher's path, or null when the place belongs to another program.
function register(plugin: string, apply: boolean): string | null {
  const files = launchers(plugin).map(file => ({ ...file, now: current(file.path) }));
  const foreign = files.find(({ now }) => now !== null && !isOurs(now));
  if (foreign) {
    console.log(`tow command: not registered; ${foreign.path} belongs to another program and was left as it is`);
    return null;
  }
  // Registering would hide the other program, or be hidden by it.
  const other = files.every(({ now }) => now === null) ? onPath('tow', file => !isOurFile(file)) : null;
  if (other !== null) {
    console.log(`tow command: not registered; tow already runs ${other}, another program. TOW's skills work without the command`);
    return null;
  }
  const changed = files.filter(({ text, now }) => now !== text);
  if (!changed.length) console.log(`tow command: registered at ${files[0]!.path}`);
  for (const { path, text } of changed) {
    if (apply) {
      mkdirSync(folder(), { recursive: true });
      const temporary = `${path}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
      let created = false;
      try {
        writeFileSync(temporary, text, { flag: 'wx', mode: 0o755 });
        created = true;
        renameSync(temporary, path);
      } finally {
        if (created) rmSync(temporary, { force: true });
      }
    }
    console.log(`tow command: ${apply ? 'registered at' : 'would register'} ${path}`);
  }
  return files[0]!.path;
}

// Whether typing `tow` runs the launcher; says what to do when it doesn't.
function answers(path: string): boolean {
  const run = spawnSync(process.execPath, [path, '--version'], { encoding: 'utf8' });
  if (run.status !== 0) {
    console.log(`tow command: it doesn't run yet: ${run.stderr.trim()}`);
    return false;
  }
  const first = onPath('tow');
  if (first !== null && isOurFile(first)) return true;
  if (first !== null) console.log(`tow command: typing tow runs ${first}, another program; put ${folder()} before it in PATH`);
  else {
    console.log(`tow command: ${folder()} is not in PATH, so typing tow doesn't find it yet; add it yourself, then start a new terminal and agent session:`);
    const escapedFolder = folder().replaceAll("'", "''");
    console.log(WINDOWS
      ? `  PowerShell: [Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path', 'User') + ';${escapedFolder}', 'User')`
      : '  add this line to your shell settings (~/.zshrc, ~/.bashrc): export PATH="$HOME/.local/bin:$PATH"');
  }
  return false;
}

// ---- The plugin in each agent

const cmdArg = (value: string): string => /[ \t&|<>^%()"]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

function run(executable: string, agent: Agent, args: string[]): boolean {
  console.log(`  ${agent.command} ${args.join(' ')}`);
  // On Windows, run only .cmd/.bat shims via cmd.exe using the absolute resolved path and home cwd to avoid CWD hijacking.
  const result = WINDOWS && /\.(?:cmd|bat)$/i.test(executable)
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${cmdArg(executable)} ${args.map(cmdArg).join(' ')}"`], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], cwd: homedir(), shell: false, windowsVerbatimArguments: true, timeout: 300_000,
    })
    : spawnSync(executable, args, {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], cwd: homedir(), shell: false, timeout: 300_000,
    });
  if (result.status === 0) return true;
  const said = (result.error?.message ?? `${result.stderr}\n${result.stdout}`).trim().split('\n').slice(-5).join('\n    ');
  console.log(`  failed: ${said || `exit code ${result.status}`}`);
  return false;
}

function chosen(names: string | undefined): [string, Agent][] {
  if (names === undefined) return Object.entries(AGENTS);
  if (names === 'none') return [];
  return names.split(',').map(name => {
    const agent = Object.hasOwn(AGENTS, name.trim()) ? AGENTS[name.trim()] : undefined;
    if (!agent) throw new ConfigError(`--agents: ${name.trim() || 'empty name'} is not one of ${Object.keys(AGENTS).join(', ')}, or none`);
    return [name.trim(), agent];
  });
}

export function manage(action: 'install' | 'update', plugin: string, apply: boolean, names: string | undefined): number {
  const launcher = register(plugin, apply);
  let ok = launcher !== null;
  const versions = new Set<string>();
  for (const [name, agent] of chosen(names)) {
    const before = installed(agent);
    const executable = onPath(agent.command);
    if (executable === null) {
      if (names !== undefined || before !== null) console.log(`${agent.name}: skipped, there is no ${agent.command} command`);
      ok &&= names === undefined;
      continue;
    }
    if (action === 'install' && before !== null) {
      console.log(`${agent.name}: TOW ${before} is installed; tow update brings the newest`);
      versions.add(before);
      continue;
    }
    if (action === 'update' && before === null) {
      console.log(`${agent.name}: TOW is not installed; tow install --agents ${name} adds it`);
      continue;
    }
    const steps = agent[action];
    if (!apply) {
      console.log(`${agent.name}: would ${action} TOW${before ? ` ${before}` : ''} with`);
      for (const step of steps) console.log(`  ${agent.command} ${step.join(' ')}`);
      continue;
    }
    console.log(`${agent.name}:`);
    const done = steps.every(step => run(executable, agent, step)), after = installed(agent);
    if (after !== null) versions.add(after);
    ok &&= done && after !== null;
    console.log(!done || after === null ? '  TOW was not changed or is incomplete' : before && before !== after ? `  TOW ${before} is now ${after}` : `  TOW ${after} is installed`);
  }
  if (!apply) console.log('Nothing was changed. Add --apply to do this.');
  else {
    // Asked last: before the first installation there is nothing for it to run.
    if (launcher !== null && !answers(launcher)) ok = false;
    if (versions.size > 1) console.log(`The agents have different versions (${[...versions].join(', ')}); tow runs the newest.`);
    console.log('Start a new session in each agent to use it.');
  }
  return ok ? 0 : 1;
}

export function unregister(plugin: string, apply: boolean): number {
  for (const { path } of launchers(plugin)) {
    const text = current(path);
    if (text === null) console.log(`tow command: nothing at ${path}`);
    else if (!isOurs(text)) console.log(`tow command: ${path} belongs to another program and was left as it is`);
    else {
      if (apply) rmSync(path);
      console.log(`tow command: ${apply ? 'removed' : 'would remove'} ${path}`);
    }
  }
  const left = Object.values(AGENTS).filter(agent => installed(agent) !== null);
  if (left.length) console.log('The TOW plugin stays in each agent. To remove it there:');
  for (const agent of left) console.log(`  ${agent.name}: ${agent.command} ${agent.remove.join(' ')}`);
  if (!apply) console.log('Nothing was changed. Add --apply to do this.');
  return 0;
}
