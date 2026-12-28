# Changelog

All notable changes to **Tag Ontology Wiki (TOW)** are documented in this file.

## Unreleased

## 0.8.0 — 2026-12-29

One `tow` command for every agent. Contains `tag-ontology` 0.8.0; Node.js 22.18 or later is now required.

### Breaking Changes

- **Node.js is required for search:** `tow` runs in Node.js 22.18 or later. Python 3.10 or later is still needed for the other commands. npm and npx are not needed any more.

### Added

- **`tow` by name:** `tow-setup` registers the command once. It always runs the newest TOW that an agent installed, so an update of the plugin updates the command. Skills also work without registering.
- **Install once, for every agent:** `tow install` installs TOW in the other agents, and `tow update` updates it in all of them, with each agent's own commands. Both only show their plan until you add `--apply`.
- **Search a project without a vault:** A project with a tag dictionary of its own, for example one made in VS Code, is searched when no vault is connected.
- **Git worktrees:** A worktree uses the `.tow/` of the folder it was made from. `.tow/` still stays out of Git.
- **`tow help`:** Lists the commands, and `tow help <command>` explains one. The skills point to it.
- **Windows:** Search, registration and the other commands are tested on Windows. The registered command works in Git Bash, PowerShell and cmd.

### Fixed

- **Search in a read-only sandbox:** Search failed in Codex's read-only mode, because npx writes a cache and a project search wrote a temporary file. It now writes nothing and uses no network.

[Full changelog](https://github.com/tag-ontology/tag-ontology-wiki/compare/v0.7.0...v0.8.0)

## 0.7.0 — 2026-12-28

Vault search now ranks notes, best matches first, with no index to build. Runs `tag-ontology` 0.8.0.

### Breaking Changes

- **`tow search` takes conditions instead of a query string:** `--tags`, `--about`, `--title`, `--where NAME=VALUE`, `--path` and `--body` replace `tag:`, `title:`, `text:`, `category:` and the other prefixes. It prints short text; `--json` gives the note cards of each source. The skills use it for you; only scripts that call `tow search` need a change.

### Added

- **Best matches first:** Searches rank notes by the words in their title and text, and show the line that matched. Before, results were listed by path.
- **Any property as a condition:** `--where` works with every frontmatter property, not only category, type, status and kind.
- **`tow search-tags`:** Finds tags by name, alias or description, with their broader, narrower and related tags.

### Changed & Performance

- **One search for the ecosystem:** `tow search` uses tag-ontology's `search-docs` instead of its own rules, and `tow-query` searches again when the first results don't fit.
- **Shorter results:** `tow search` prints the path, description and matching line of each note, less than a third of the text of the JSON. `--json` adds properties, tags and other searches to try. Each source names the folder its paths start from.
- **What to try next:** Results end with other searches worth running, such as the tag that a word names. `tow-query` says which one to use for each kind of result, and no longer settles a topic with one search.
- **grep and TOW side by side:** `tow-query` leaves exact words to the host's own search, and uses `tow search` for topics, properties, too many hits or none.
- **Shorter `tow-query`:** The skill is almost half as long, so the agent reads less before it searches.
- **Clearer path to the helper:** Every skill says how to get the path of `tow.py` from its own. Smaller models looked in the wrong folder.
- **Search without the helper:** When `tow.py` can't run, `tow-query` says why and searches with the host's own search instead of stopping.
- **Finding similar tags:** `tow-tag-sync` looks for close concepts with `tow search-tags`, which also matches aliases and descriptions, instead of `grep` on the dictionary.
- **Project documents outside Git:** An untracked or ignored document is searched only when it was tagged. The number left out is reported.

### Fixed

- **Ignored notes stay out when Git fails:** If Git is missing or refuses the vault folder, `tow search` no longer searches and says so. Before, notes that `.gitignore` excludes could be searched.

[Full changelog](https://github.com/tag-ontology/tag-ontology-wiki/compare/v0.6.1...v0.7.0)

## 0.6.1 — 2026-12-22

### Changed & Performance

- **Same core as the editors:** The helper now runs `tag-ontology` 0.7.0 instead of 0.3.2, the version the Obsidian plugin and the VS Code extension use. Commands, settings and vault files are unchanged; `tow ontology scan --json` additionally lists each note's `links`. The first run downloads the new version from npm.

[Full changelog](https://github.com/tag-ontology/tag-ontology-wiki/compare/v0.6.0...v0.6.1)

## 0.6.0 — 2026-12-08

Makes the project tag dictionary (`.tow/tag-dictionary.json`) the canonical source for project concepts. Existing project dictionaries require no migration.

### Changed & Performance

- **Canonical project tag dictionary:** Project tagging preserves existing `.tow/tag-dictionary.json` entries and adds only missing concepts; shared mode requires newly added concepts to be used by tracked documents.
- **Direct concept editing & lookup precedence:** Edit the dictionary directly to redefine an existing concept; project lookup prefers the project entry when the connected vault defines a concept with the same name.

[Full changelog](https://github.com/tag-ontology/tag-ontology-wiki/compare/v0.5.0...v0.6.0)
