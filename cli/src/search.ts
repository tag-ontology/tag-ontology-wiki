// `tow search` and `tow search-tags`: which notes may be read is decided here, the search itself is tag-ontology's.
// It writes nothing, not even a temporary file, and uses no network, so it runs in a read-only sandbox.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DocumentSearch, isWellFormed, Ontology, SearchError, validate, type Conditions, type DocumentCard, type Issue, type NextSearch, type RawDictionary, type TagCard } from 'tag-ontology';
import { findDictionary, OverlayError, overlayIssues, PathError, readDictionary, readNotes, readOverlay } from 'tag-ontology/vault';
import { DOCUMENTS, joinTags, PROJECT_DICTIONARY, readEntries } from './dictionaries.ts';
import { GIT_UNAVAILABLE, plainFiles, projectFiles, vaultFiles, vaultScope } from './files.ts';
import { ConfigError, isFile, messageOf, readConfig, readObject, type Config, type Project, type Vault } from './places.ts';

export interface Request {
  // Absent for a search of tags by `words`.
  conditions?: Conditions;
  words: string[];
  limit: number;
  offset: number;
  source?: 'vault' | 'project';
}
interface Found { total: number; documents?: DocumentCard[]; tags?: TagCard[]; next?: NextSearch[] }
export interface Source extends Found { source: 'vault' | 'project'; root: string; issues?: Issue[] }
export interface Result { scope: string[]; sources: Source[]; unavailable: string[] }


interface Place { root: string; files: string[]; exclude?: string[]; overlays?: string[]; dictionary: { raw: unknown; issues: Issue[] } }

function searchIn(place: Place, { conditions, words, limit, offset }: Request): Found & { issues?: Issue[] } {
  const { raw, issues } = place.dictionary;
  const problems = issues.length ? issues : validate(raw, { names: 'obsidian', errorsOnly: true });
  if (problems.length || !isWellFormed(raw, problems)) throw new Error(problems.map(item => item.message).join('; ') || 'invalid tag dictionary');
  const overlay = readOverlay(place.root, place.overlays ?? []);
  const read = readNotes(place.root, { paths: place.files, exclude: place.exclude ?? [] });
  const notes = read.notes.map(({ path, frontmatter, body, headings, tags, bodyTags }) =>
    ({ path, frontmatter, body, headings, tags: [...new Set([...tags, ...bodyTags, ...overlay.get(path) ?? []])] }));
  const search = new DocumentSearch(new Ontology(raw, []), notes);
  const found = conditions ? search.searchDocs(conditions, { limit, offset }) : search.searchTags(words.join(' '), { limit, offset });
  const noted = [...read.issues, ...overlayIssues(place.root, overlay, new Set(notes.map(note => note.path)))];
  if (noted.some(item => item.severity === 'error')) throw new Error(noted.map(item => item.message).join('; '));
  return { ...found, ...noted.length ? { issues: noted } : {} };
}

// A condition that can't be read or an unknown tag, rather than a place that can't be searched.
const refuses = (error: unknown): boolean =>
  error instanceof SearchError || error instanceof PathError || error instanceof OverlayError || error instanceof Error && 'syscall' in error;

export function searchEverywhere(request: Request, vault: Vault | null, project: { project: Project; registered: boolean } | null): Result {
  const { source } = request;
  const sources: Source[] = [], unavailable: string[] = [], refused: string[] = [];
  let searched = 0;
  const search = (name: 'vault' | 'project', root: string, paths: readonly string[], place: () => Omit<Place, 'root' | 'files'>): void => {
    const { files, closed } = plainFiles(root, paths);
    if (closed) unavailable.push(`${name}: no permission to read ${closed} document(s)`);
    searched++;
    try {
      sources.push({ source: name, root, ...searchIn({ root, files, ...place() }, request) });
    } catch (error) {
      unavailable.push(`${name}: ${messageOf(error)}`);
      if (refuses(error)) refused.push(messageOf(error));
    }
  };

  const cfg: Config | null = vault && readConfig(vault);
  const scope = vault && cfg ? vaultScope(vault.root, cfg) : [];
  if (source !== 'project') {
    if (!vault || !cfg) unavailable.push('vault: no vault is connected, so only this project was searched; tow-setup connects one');
    else if (!scope.length) unavailable.push('vault: search scope is empty (no PARA folders); no vault notes were searched; ' + (vault.layout === 'tow' ? 'tow-setup sets the scope' : 'preview tow init --scope vault to search every folder'));
    else {
      const paths = vaultFiles(vault.root, cfg);
      if (paths === null) unavailable.push(GIT_UNAVAILABLE);
      else search('vault', vault.root, paths, () => {
        const own = join(vault.root, cfg.tagDictionary!), file = isFile(own) ? own : findDictionary(vault.root);
        return {
          dictionary: existsSync(file) ? readDictionary(file) : { raw: {}, issues: [] },
          // The Markdown form of the category dictionary is not a note.
          exclude: cfg.categoryDictionary!.endsWith('.md') ? [cfg.categoryDictionary!] : [],
        };
      });
    }
  }
  if (source !== 'vault') {
    if (!project) {
      if (source === 'project') unavailable.push('project: the current folder is inside the vault, so there is no project to search');
    } else if (!project.registered) {
      unavailable.push(`project: ${project.project.root} has no .tow/config.json, so only the vault was searched; `
        + 'if the request covers this project, list its files with host file search');
    } else searchProject(project.project);
  }

  function searchProject(place: Project): void {
    let paths: string[], left: number, overlays: string[], entries: RawDictionary;
    try {
      const { tracked, other } = projectFiles(place);
      overlays = DOCUMENTS.map(name => join(place.home, name)).filter(isFile);
      const tagged = new Set(DOCUMENTS.flatMap(name => Object.keys(readEntries(place, name))));
      // A document outside Git is read only when the user had it tagged.
      const chosen = other.filter(path => tagged.has(path));
      paths = [...tracked, ...chosen];
      left = other.length - chosen.length;
      const own = readObject(join(place.home, PROJECT_DICTIONARY), true) as RawDictionary;
      const ownIssues = validate(own, { names: 'obsidian', errorsOnly: true });
      const ownFatal = ownIssues.filter(item => item.code !== 'unknown-reference');
      if (!isWellFormed(own, ownIssues) || ownFatal.length) {
        throw new ConfigError(ownFatal.map(item => item.message).join('; ') || ownIssues.map(item => item.message).join('; ') || 'invalid tag dictionary');
      }
      entries = own;
      if (vault && cfg) {
        let vaultRaw: RawDictionary | null = null;
        try {
          const ownFile = join(vault.root, cfg.tagDictionary!), file = isFile(ownFile) ? ownFile : findDictionary(vault.root);
          if (existsSync(file)) {
            const loaded = readObject(file, true) as RawDictionary;
            const vaultIssues = validate(loaded, { names: 'obsidian', errorsOnly: true });
            if (!isWellFormed(loaded, vaultIssues) || vaultIssues.length) {
              throw new Error(vaultIssues.map(item => item.message).join('; ') || 'invalid tag dictionary');
            }
            vaultRaw = loaded;
          }
        } catch (error) {
          unavailable.push(`project: vault dictionary could not be used (${messageOf(error)}); searched with project dictionary only`);
        }
        if (vaultRaw !== null) {
          const merged = joinTags(vaultRaw, own);
          const issues = validate(merged, { names: 'obsidian', errorsOnly: true });
          if (!isWellFormed(merged, issues) || issues.length) {
            throw new ConfigError(issues.map(item => item.message).join('; ') || 'invalid tag dictionary');
          }
          entries = merged;
        }
      }
    } catch (error) {
      unavailable.push(`project: ${messageOf(error)}`);
      return;
    }
    search('project', place.root, paths, () => ({ overlays, dictionary: { raw: entries, issues: [] } }));
    if (left) unavailable.push(`project: ${left} untracked or ignored document(s) not searched; tow project files lists them`);
  }

  if (refused.length && refused.length === searched) throw new ConfigError(refused[0]);
  return { scope, sources, unavailable };
}
