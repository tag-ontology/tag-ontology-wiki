// `tow send`: a new vault note from a draft, never over an existing one.
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { plainPath } from 'tag-ontology/vault';
import { checkDraft } from './set.ts';
import { ConfigError, isInside, messageOf, readConfig, type Vault } from './places.ts';

const NOTE_FOLDERS = ['projects', 'areas', 'resources', 'inbox'] as const;

// The bytes after a leading frontmatter block, without reading the YAML or the Markdown.
export function bodyOf(content: Buffer): Buffer {
  const stripped = content.length >= 3 && content[0] === 0xef && content[1] === 0xbb && content[2] === 0xbf ? content.subarray(3) : content;
  // latin1 gives one character for each byte, so places in the text are places in the file.
  const text = stripped.toString('latin1'), lines = text.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g)!;
  const isOpen = (line: string) => /^---(?:\r\n|\r|\n)$/.test(line);
  const isClose = (line: string) => line.replace(/[\r\n]+$/, '') === '---';
  if (!isOpen(lines[0]!)) return stripped;
  let at = lines[0]!.length;
  for (const line of lines.slice(1)) {
    at += line.length;
    if (isClose(line)) return stripped.subarray(at);
  }
  throw new ConfigError("can't compare the text: the frontmatter has no closing --- line");
}

export function send(vault: Vault, draft: string, dest: string, source: string, transformed: boolean, apply: boolean): number {
  const cfg = readConfig(vault), folders = NOTE_FOLDERS.map(key => cfg[key]!);
  const parts = plainPath(vault.root, dest.split(process.platform === 'win32' ? /[\\/]/ : '/').filter(part => part && part !== '.').join('/')).split('/').filter(Boolean);
  let target: string, contained: () => boolean;
  if (cfg.scope === 'vault') {
    if (isAbsolute(dest) || !parts.length || !dest.endsWith('.md') || parts[0] === 'tow' || parts.some(part => part === '..' || part.startsWith('.'))) {
      throw new ConfigError('send needs a new .md path inside the vault, outside tow/ and hidden folders');
    }
    target = join(vault.root, ...parts);
    contained = () => parts.length >= 2
      ? isInside(vault.root, join(vault.root, parts[0]!)) && isInside(join(vault.root, parts[0]!), target)
      : isInside(vault.root, target);
  } else {
    // A folder that isn't there yet gets its name from the settings.
    if (parts.length && !existsSync(join(vault.root, parts[0]!))) parts[0] = folders.find(name => name.normalize('NFC') === parts[0]!.normalize('NFC')) ?? parts[0]!;
    if (isAbsolute(dest) || parts.length < 2 || !folders.includes(parts[0]!) || !dest.endsWith('.md') || parts.some(part => part.startsWith('.'))) {
      throw new ConfigError(`send needs a new .md path under a note folder of the vault (${folders.join(', ')}); to send elsewhere, set projects, areas, resources or inbox to that folder in the vault's config`);
    }
    target = join(vault.root, ...parts);
    const folder = join(vault.root, parts[0]!);
    contained = () => isInside(vault.root, folder) && isInside(folder, target);
  }
  if (!contained()) throw new ConfigError(`${dest} leads out of its note folder`);

  const read = (path: string): Buffer => {
    try { return readFileSync(path); } catch (error) { throw new ConfigError(`can't read ${path}: ${messageOf(error)}`); }
  };
  const content = read(draft), original = read(source);
  if (!transformed && !bodyOf(content).equals(bodyOf(original))) throw new ConfigError("the draft's text is not the text of the source; --transformed allows it when the user asked for a change");
  checkDraft(vault, content.toString('utf8'));
  if (lstatSync(target, { throwIfNoEntry: false })) throw new ConfigError(`${dest} already exists; choose another name`);
  if (!apply) {
    console.log(`would create ${dest}\nNothing was changed. Add --apply to do this.`);
    return 0;
  }

  const first = mkdirSync(dirname(target), { recursive: true });
  let made = false;
  try {
    if (!contained()) throw new ConfigError(`${dest} leads out of its note folder`);
    const handle = openSync(target, 'wx');
    made = true;
    try { writeFileSync(handle, content); } finally { closeSync(handle); }
    if (!readFileSync(target).equals(content)) throw new ConfigError(`${dest} was not written as it should be`);
  } catch (error) {
    if (made) rmSync(target, { force: true });
    // Only the folders made here, and only while they are empty.
    if (first !== undefined) {
      try { for (let at = dirname(target); isInside(first, at); at = dirname(at)) rmdirSync(at); } catch { /* It holds something. */ }
    }
    throw error;
  }
  console.log(`created ${dest}`);
  return 0;
}
