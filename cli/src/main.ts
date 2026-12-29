// The tow command: scripts/tow.js in the plugin.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, type ParseArgsConfig } from 'node:util';
import { SearchError, type Conditions } from 'tag-ontology';
import { VaultError } from 'tag-ontology/vault';
import { manage, unregister } from './agents.ts';
import { COMMAND_HELP, HELP } from './help.ts';
import { checkProject, checkVault } from './check.ts';
import { addCategory, dict, targetOf, type Request as DictRequest } from './dict.ts';
import { vaultTags } from './dictionaries.ts';
import { listProject } from './files.ts';
import { ConfigError, isFile, isInside, messageOf, NoVaultError, readConfig, resolveProject, resolveVault, type Vault } from './places.ts';
import { initProject } from './projects.ts';
import { searchEverywhere, type Request } from './search.ts';
import { send } from './send.ts';
import { changeOf, setInProject, setInVault, type Change } from './set.ts';
import { connect, init, showConfig } from './setup.ts';
import { lines, oneLine } from './text.ts';

const VALUE_OPTIONS = new Set([
  '--body', '--tags', '--about', '--title', '--where', '--path',
  '--source', '--limit', '--offset',
  '--add', '--remove', '--set',
  '--scope', '--mode', '--exclude', '--agents',
]);

function wantsHelp(args: string[]): boolean {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === '--') return false;
    if (arg === '--help' || arg === '-h') return true;
    if (VALUE_OPTIONS.has(arg)) i++;
  }
  return false;
}

const plugin = ((): string => {
  for (let folder = dirname(fileURLToPath(import.meta.url)); folder !== dirname(folder); folder = dirname(folder)) {
    if (isFile(join(folder, 'plugin.json'))) return folder;
  }
  throw new Error('plugin.json is missing; reinstall the TOW plugin');
})();
// Names from before 0.8.0, and what does their work now.
const FORMER: Record<string, string> = {
  lint: 'tow check', find: 'tow search --where category=… (or type=…, status=…)', lookup: 'tow search --tags …', category: 'tow dict category …',
  'verify-body': 'tow set, which compares the text of the note itself', ontology: 'tow dict and tow check', migrate: 'tow init',
  'project tag': 'tow set <document> --add tags=…', 'project status': 'tow check', 'project concepts': 'tow dict import <project>',
};

const OPTIONS = {
  tags: { type: 'string' }, about: { type: 'string' }, title: { type: 'string' }, path: { type: 'string' }, body: { type: 'string' },
  where: { type: 'string', multiple: true },
} as const;
const PAGING = { limit: { type: 'string' }, offset: { type: 'string' }, source: { type: 'string' }, json: { type: 'boolean' } } as const;

function parse<T extends NonNullable<ParseArgsConfig['options']>>(command: string, args: string[], options: T, allowPositionals = false) {
  try {
    return parseArgs({ args, options, allowPositionals });
  } catch (error) {
    throw new ConfigError(`${messageOf(error)}\ntow help ${command} lists the options`);
  }
}

function whole(name: string, text: string | undefined, least: number, fallback: number): number {
  if (text === undefined) return fallback;
  const value = Number(text);
  if (/^\d+$/.test(text) && Number.isSafeInteger(value) && value >= least) return value;
  throw new ConfigError(`--${name} must be a ${least ? 'positive integer' : 'whole number'}.`);
}

function search(command: 'search' | 'search-tags', args: string[], root: string | undefined): number {
  const byTags = command === 'search-tags';
  const { values, positionals } = parse(command, args, { ...byTags ? {} : OPTIONS, ...PAGING } as typeof OPTIONS & typeof PAGING, byTags);
  const { limit, offset, source, json, ...conditions } = values;
  if (!byTags && !Object.keys(conditions).length) {
    throw new ConfigError('search needs at least one of --tags, --about, --title, --where, --path, --body\ntow help search explains them');
  }
  if (source !== undefined && source !== 'vault' && source !== 'project') throw new ConfigError('--source must be vault or project');
  const request: Request = {
    ...byTags ? {} : { conditions: { ...conditions } as Conditions }, words: positionals,
    limit: whole('limit', limit, 1, 10), offset: whole('offset', offset, 0, 0), ...source ? { source } : {},
  };
  const { vault, project } = places(root);
  // A project has a dictionary of its own, so it can be searched without a vault.
  if (!vault && (source === 'vault' || !project?.registered)) throw new NoVaultError('no vault found; run tow-setup');
  const result = searchEverywhere(request, vault, project);
  process.stdout.write(json ? `${JSON.stringify(result)}\n` : `${lines(result).join('\n')}\n`);
  return result.sources.some(item => item.total) ? 0 : 1;
}

const CHANGES = { add: { type: 'string', multiple: true }, remove: { type: 'string', multiple: true }, set: { type: 'string', multiple: true }, apply: { type: 'boolean' } } as const;
const DICT_ACTIONS = ['show', 'add', 'edit', 'rename', 'merge', 'remove', 'import'];

// --add, --remove and --set in the order they were given.
function changesIn(command: string, args: string[]): Change[] {
  const { tokens } = parseArgs({ args, options: { ...CHANGES, source: { type: 'string' }, 'no-alias': { type: 'boolean' } }, allowPositionals: true, tokens: true });
  return tokens.flatMap(token => {
    if (token.kind !== 'option') return [];
    const { name, value } = token as { name: string; value?: string };
    if (name !== 'add' && name !== 'remove' && name !== 'set') return [];
    if (value === undefined) throw new ConfigError(`--${name} needs name=value\ntow help ${command} explains it`);
    return [changeOf(name, value)];
  });
}

// The vault, when there is one, and the project around the current folder.
function places(root: string | undefined): { vault: Vault | null; project: ReturnType<typeof resolveProject> } {
  const cwd = process.cwd();
  let vault: Vault | null = null;
  try {
    vault = resolveVault(cwd, root);
  } catch (error) {
    if (!(error instanceof NoVaultError)) throw error;
  }
  return { vault, project: resolveProject(cwd, vault?.root ?? null) };
}

function here(vault: Vault | null): NonNullable<ReturnType<typeof resolveProject>> {
  const found = resolveProject(process.cwd(), vault?.root ?? null);
  if (!found) throw new ConfigError('this command is for a project; run it outside the vault');
  return found;
}

function unknown([command = '', action = '']: string[]): never {
  const name = command === 'project' ? `project ${action}`.trim() : command, now = Object.hasOwn(FORMER, name) ? FORMER[name] : undefined;
  if (now !== undefined) throw new ConfigError(`tow ${name} is gone since 0.9.0; use ${now}`);
  throw new ConfigError(command === 'project' ? 'project needs init or files\ntow help project explains them' : `unknown command: ${name}; tow help lists them`);
}

function main(argv: string[]): number {
  let root: string | undefined, at = 0;
  if (argv[0] === '--root') { root = argv[1]; at = 2; }
  else if (argv[0]?.startsWith('--root=')) { root = argv[0].slice('--root='.length); at = 1; }
  if (at && !root) throw new ConfigError('--root needs a vault folder');
  const command = argv[at], args = argv.slice(at + 1);

  if (command === undefined || command === '--help' || command === '-h' || command === 'help' && !args.length) {
    process.stdout.write(HELP);
    return command === undefined ? 2 : 0;
  }
  if (command === '--version') {
    console.log((JSON.parse(readFileSync(join(plugin, 'plugin.json'), 'utf8')) as { version: string }).version);
    return 0;
  }
  if (command === 'help' && Object.hasOwn(FORMER, args.join(' '))) return unknown(args);
  const asked = command === 'help' ? args[0]! : wantsHelp(args) ? command : undefined;
  if (asked !== undefined && Object.hasOwn(COMMAND_HELP, asked)) {
    process.stdout.write(COMMAND_HELP[asked]!);
    return 0;
  }
  if (command === 'help') return unknown([asked!, ...args.slice(1)]);
  if (command === 'search' || command === 'search-tags') return search(command, args, root);
  if (command === 'install' || command === 'update') {
    const { values } = parse(command, args, { apply: { type: 'boolean' }, agents: { type: 'string' } });
    return manage(command, plugin, values.apply ?? false, values.agents);
  }
  if (command === 'set') {
    const { positionals, values: { apply = false } } = parse(command, args, CHANGES, true);
    const { vault, project } = places(root), cwd = process.cwd(), changes = changesIn(command, args);
    if (!positionals.length || !changes.length) throw new ConfigError('set needs notes and at least one of --add, --remove, --set\ntow help set explains it');
    if (vault && (root !== undefined || isInside(vault.root, cwd) || !project?.registered)) return setInVault(vault, cwd, positionals, changes, apply);
    if (!project?.registered) throw new NoVaultError('no vault found; run tow-setup');
    return setInProject(project.project, vault && vaultTags(vault, readConfig(vault)), cwd, positionals, changes, apply);
  }
  if (command === 'dict') {
    const [action, ...rest] = args;
    if (action === 'category') {
      const { values, positionals } = parse(command, rest, { apply: { type: 'boolean' }, source: { type: 'string' } }, true);
      if (values.source !== undefined && values.source !== 'vault') {
        throw new ConfigError('categories belong to the vault only; omit --source or use --source vault');
      }
      return addCategory(resolveVault(process.cwd(), root), process.cwd(), positionals, values.apply ?? false);
    }
    if (action === undefined || !DICT_ACTIONS.includes(action)) throw new ConfigError(`dict needs one of ${DICT_ACTIONS.join(', ')}, category\ntow help dict explains them`);
    const { values, positionals } = parse(command, rest, { ...CHANGES, source: { type: 'string' }, 'no-alias': { type: 'boolean' } }, true);
    const { vault, project } = places(root), cwd = process.cwd();
    return dict(targetOf(values.source, cwd, vault, project?.registered ? project.project : null), cwd, {
      command: action as DictRequest['command'], words: positionals, changes: changesIn(command, rest), alias: !values['no-alias'], apply: values.apply ?? false,
    });
  }
  if (command === 'check') {
    const { values, positionals } = parse(command, args, { json: { type: 'boolean' } }, true), { vault, project } = places(root), cwd = process.cwd();
    if (vault && (root !== undefined || isInside(vault.root, cwd) || !project?.registered)) return checkVault(vault, cwd, positionals, values.json ?? false);
    if (!project?.registered) throw new NoVaultError('no vault found; run tow-setup');
    if (positionals.length || values.json) throw new ConfigError('in a project, check takes no notes and no --json: it checks every tagged document');
    return checkProject(project.project, vault && vaultTags(vault, readConfig(vault)));
  }
  if (command === 'send') {
    const { values: { source, transformed = false, apply = false }, positionals: [draft, dest, ...more] } = parse(command, args, { source: { type: 'string' }, transformed: { type: 'boolean' }, apply: { type: 'boolean' } }, true);
    if (dest === undefined || more.length || source === undefined) throw new ConfigError('send needs a draft, a new path in the vault and --source\ntow help send explains it');
    return send(resolveVault(process.cwd(), root), draft!, dest, source, transformed, apply);
  }
  if (command === 'project') {
    const [action, ...rest] = args;
    if (action === 'files') {
      if (rest.length) throw new ConfigError('project files takes nothing else');
      return listProject(here(null).project);
    }
    if (action !== 'init') return unknown([command, ...args]);
    const { values: { mode, exclude = [], apply = false } } = parse(command, rest, { mode: { type: 'string' }, exclude: { type: 'string', multiple: true }, apply: { type: 'boolean' } });
    if (mode !== 'local' && mode !== 'shared') throw new ConfigError('--mode must be local or shared\ntow help project explains them');
    const vault = resolveVault(process.cwd(), root);
    return initProject(here(vault).project, vault, mode, exclude, apply);
  }
  if (command === 'connect') {
    const { values, positionals } = parse(command, args, { apply: { type: 'boolean' } }, true);
    if (positionals.length > 1) throw new ConfigError('connect takes one vault folder');
    return connect(positionals[0], process.cwd(), values.apply ?? false);
  }
  if (command === 'config') { parse(command, args, {}); return showConfig(resolveVault(process.cwd(), root)); }
  if (command === 'init') {
    const { values: { scope, dictionaries = false, apply = false } } = parse(command, args, { scope: { type: 'string' }, dictionaries: { type: 'boolean' }, apply: { type: 'boolean' } });
    return init(resolveVault(process.cwd(), root), process.cwd(), plugin, { ...scope === undefined ? {} : { scope }, dictionaries, apply });
  }
  if (command === 'uninstall') return unregister(plugin, parse(command, args, { apply: { type: 'boolean' } }).values.apply ?? false);
  return unknown([command, ...args]);
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  const wrong = error instanceof VaultError || error instanceof SearchError || error instanceof Error && 'syscall' in error;
  console.error(`tow: ${messageOf(error).split('\n').map(line => oneLine(line, 500)).join('\n')}`);
  process.exitCode = wrong ? 2 : 70;
}
