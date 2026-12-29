# Changelog

All notable changes to **Tag Ontology Wiki (TOW)** are documented in this file.

## Unreleased

## 0.9.4 — 2026-12-30

Built on `tag-ontology` `0.10.0`.

### Security

- **Prompt-injection & terminal output hardening:** `pathText()` now escapes invisible Unicode format characters (`\p{Cf}` including Unicode Tag characters), leading whitespace, and `not searched:` prefixes; note card lines starting with `try:`, `issue:`, or `not searched:` are prefixed with `| `; `%` is quoted in search suggestions; unsafe `try:` lines are omitted on Windows; `tow-query` treats `try:` lines as search flags rather than raw shell commands; `tow-frontmatter` notes that `disallowed-tools` enforcement depends on the host. Untrusted strings in `tow project files`, `tow check`, `tow dict`, `tow set`, and error output are sanitized with `pathText`/`oneLine`.
- **Launcher & installer hardening:** `scripts/launcher.js` rejects symlinked `scripts/tow.js` and mismatched `plugin.json` names, and both `scripts/launcher.js` and `cli/src/agents.ts` ignore relative `CLAUDE_CONFIG_DIR`/`CODEX_HOME`, reject relative `TOW_HOME`, and fix 1–2 segment version comparisons. `cli/src/agents.ts` also ignores relative `PATH` entries and mismatched `plugin.json` names, runs the resolved absolute agent executable with `cwd: homedir()` (avoiding Windows shell execution for `.exe`), writes launcher temp files with random suffixes and `mode: 0o755` guarded by a `created` flag, and escapes single quotes in PowerShell `PATH` hints.
- **Filesystem, frontmatter, symlink, ReDoS & Git safety:** `tow send` rejects trailing text after closing `---`, strictly decodes drafts as UTF-8, blocks case-insensitive `tow/` paths, and rejects internal symlinks targeting `tow/`, `.obsidian/`, or hidden folders. `tow set` blocks case-insensitive `tow/`. `tow dict` verifies `isInside` on both tag and category dictionary writes. `git check-ignore` passes `--`, `vaultFiles` passes `--literal-pathspecs`, `globs()` collapses repeated `**` wildcards, `tow project init` rejects symlinked `.tow`, and `tow init` checks `isInside` on `.tow/`.
- **Supply chain & CI:** Pinned GitHub Actions to 40-char commit SHAs, added `npm run check` to Windows CI, lowered `release.yml` top-level permissions to `contents: read` (`contents: write` on `draft` only), and extracted `CHANGELOG.md` from `$REF` via `git show`.

### Fixed

- **`tow set` options, duplicates, booleans & comments:** Refuses mixing `--set` with `--add`/`--remove` on the same property, refuses empty `--remove name=`, deduplicates repeated `--set` values for `tags`/`category`, collapses dual duplicates like `["RAG", "rag"]`, fixes mixed-case YAML boolean parsing (`tRuE`), and refuses converting a scalar with an inline comment into a multi-line list or removing it.
- **`tow dict` kebab check & merge dedup:** `dict rename` enforces ASCII kebab-case like `dict add`; merging into a tag already present in another case/NFC form (e.g. `[rag, RETRIEVAL]`) collapses to a single canonical tag.
- **Unicode NFC/NFD parity & shared helpers:** Unified `foldTag` and single-read `readTagsWithHash` in `dictionaries.ts`, reused `OVERLAY_FILES`, replaced `setup.ts` `isSame` with `isSamePlace`, skipped hidden `.tow/` subdirs in `olderNames`, handled horizontal-rule legacy files in `addRules`, fixed `..notes.md` path checks in path resolution and `tow check`, and preserved spaces in repository directory names.
- **Project search & CLI flags:** `tow search` validates the project dictionary before attempting to merge the vault dictionary so project errors are reported accurately; `-h`/`--help` as an option value or after `--` no longer hijacks command execution.

### Performance

- **Batched Git checks in projects:** `tow set` and `tow check` now list tracked files once via `trackedSet()` instead of spawning Git per document, and `tow project init` checks ignore rules in a single `isAnyIgnored()` call.
- **Concurrent-edit protection:** `tow set` in a project verifies `.tow/` files were not modified concurrently before writing.

[Full changelog](https://github.com/tag-ontology/tag-ontology-wiki/compare/v0.9.3...v0.9.4)

## 0.9.3 — 2026-12-29

Built on `tag-ontology` 0.9.2.

### Fixed

- **Alias-tagged notes in search (from `tag-ontology` 0.9.2):** `tow search` and `tow search-tags` now index alias-tagged notes under their canonical dictionary tag(s), so `--tags`, broader tags, `=tag` (matching the tag and its aliases without narrower tags), `search-tags`, and `about` agree without ghost alias tags. `tow check`, `usage`, and `Ontology` continue to flag aliases as non-canonical to match Obsidian.
- **Unicode NFC/NFD tag matching (from `tag-ontology` 0.9.2):** Core tag/text comparisons and `tow set` tag matching now normalize to NFC alongside lowercase.
- **`tow send` in `scope: "vault"` vaults and UTF-8 BOM sources:** In a `"scope": "vault"` vault, `tow send` now allows any non-hidden `.md` path outside `tow/`. Leading UTF-8 BOM bytes on frontmatter-less source files no longer break byte comparison.
- **`tow check` on named folders and overlay entries without `sha256`:** Naming a folder in a PARA vault now scans non-ignored notes under that folder even outside the default search scope, fails with `GIT_UNAVAILABLE` if Git cannot be read, and prints the original path on outside-vault errors. In projects, `tow check` ignores `.gitignore`d, `exclude`d, and unreadable files when looking for moved documents, and still checks `missing`, `local-entry-in-shared`, and `unknown-tag` for entries lacking `sha256`.
- **`tow set` value quoting, tag casing, and symlinks:** `tow set` now keeps ambiguous scalars (`1 # hi`, `true # ok`, `.nan`, `.inf`, `0x10`) quoted as strings, canonicalizes tag casing (and stray `#`) on `--add`/`--set` in vaults and projects, writes scalar `undefined`/`null` values properly, and refuses symlinked project documents.
- **`tow dict` merging, editing, importing, options, and CRLF:** `tow dict merge` handles merging an ancestor 2+ hops above a descendant without creating a cycle; `tow dict edit --add broader`/`related` resolves vault tags in a project (without copying on `--remove`); `tow dict import` supports Git worktrees and subdirectories; unused options (`--add`/`--remove`/`--set`, `--no-alias`, `show --apply`) are rejected; `tow dict category` preserves CRLF.
- **`--root <vault>` targeting and project search isolation:** `tow --root <vault> set` and `dict` target the vault from inside a registered project, `tow --root <vault> check <rel>` resolves relative paths against the vault, and `tow search --source project` falls back to the project dictionary when the vault dictionary is broken or conflicts.
- **Help and skill guidance:** Clarified `=tag`, `scope: "vault"` `tow send`, named-folder `tow check`, vault-only `tow check --json`/paths, `tow init --apply` inside the vault, status/file-list triggers in `tow-setup`, and exact post-`---` bytes in `tow-send-vault`.

[Full changelog](https://github.com/tag-ontology/tag-ontology-wiki/compare/v0.9.2...v0.9.3)

## 0.9.2 — 2026-12-29

### Fixed

- **Broken project settings:** A `.tow/config.json` without `"kind": "project"` no longer tells you to run `tow project init`; it now reports `expected kind "project"`. Broken symlinks report `broken link`, and UTF-8 byte order marks report the BOM error directly.
- **`tow project init` with a non-vault `--root`:** Refuses a plain folder that is not yet a TOW vault (`not a TOW vault yet`) instead of initializing a project against it.
- **`tow check` for inline `#tag` text:** Marks unregistered tags and aliases that appear only in note text with `(in text)` (and `inText` in `--json`) and explains that `tow set` changes frontmatter only, so agents do not try to remove body `#tags` with `tow set`.
- **Preview and `--apply` consistency:** Outside a vault, `tow init` preview now tells you to run `--apply` inside the vault; `tow dict category` requires running inside the vault on preview too (accepts `--source vault` and rejects `--source project`); `tow dict add` prints `would be` on preview and `is` on `--apply` for top-level tags.
- **`tow send` error hints from a project:** Suggests `tow dict add … --source vault` for unknown tags and `tow dict category inside <vault>` for unknown categories when sending from outside the vault.
- **Help and skill guidance:** Clarified project limits in `tow help check`, vault-only scope in `tow help dict`, the no-extra-blank-line rule after `---` in `tow-send-vault`, and `(in text)` findings in `tow-frontmatter`.

[Full changelog](https://github.com/tag-ontology/tag-ontology-wiki/compare/v0.9.1...v0.9.2)

## 0.9.1 — 2026-12-29

Works in vaults and projects on USB disks and network drives. Contains `tag-ontology` 0.9.1.

### Fixed

- **Korean and accented names on USB disks:** On exFAT and FAT32 disks macOS lists such names in another form, so `tow search`, `tow set`, `tow check` and `tow send` could miss a document or refuse a folder. Names now match in either form: in the settings, in `.tow/`, in Git and on the command line.
- **`tow init` on a USB disk:** It stopped at the `._` files that macOS adds there, and when the dictionary of an older vault had a Korean name.
- **Links and drives:** Whether a file lies inside the vault is decided by the folder itself, also through a link that contains `..`, a network drive or its server's name.
- **Settings that can't be read:** When `tow/config.json` was broken, commands in that vault went on with your other, connected vault, and `tow send` and `tow dict` wrote there. They now stop and name the file. A project with broken settings no longer gets the advice to run `tow project init`.

[Full changelog](https://github.com/tag-ontology/tag-ontology-wiki/compare/v0.9.0...v0.9.1)

## 0.9.0 — 2026-12-29

TOW needs only Node.js now: Python is gone, and every `tow` command runs in one program. Contains `tag-ontology` 0.8.0.

### Breaking Changes

- **Old command names are gone:** `lint`, `find`, `lookup`, `verify-body`, `category add`, `project tag`, `project status`, `project concepts` and `ontology`, as 0.8.0 announced. Each says what to use instead.
- **`tow migrate` is part of `tow init`:** In a vault with files of an older TOW or plugin, `tow init` makes the files in `tow/` from them. It never deletes the old ones, so `--remove-legacy` is gone; it names those that you can delete.
- **`tow check` in a project exits with 1 when it finds something,** as it does in a vault. Before, changed documents and unknown tags still gave 0.

### Changed & Performance

- **No Python:** Setting up a vault, registering and tagging projects, sending notes and registering categories run in Node.js 22.18 or later.
- **Older vaults without PARA folders:** `tow init` asks for `--scope vault` or `--scope para` instead of leaving a vault that searches can't read. This is the usual case for a vault that so far only the Obsidian plugin used. `--scope vault` now also works for a vault with its files in `.tow/`, where `tow init` also adds the starter files that were missing, and creates no empty category dictionary.
- **The plugin's dictionary:** In a new vault, `tow init` goes on with the dictionary that you chose in the settings of the Tag Ontology plugin, instead of starting an empty one.
- **PARA folders:** A vault that already has some of them gets the others from `tow init` only with `--scope para`.

### Fixed

- **Files in another encoding:** A dictionary or rule file that is not UTF-8 lost those characters when `tow dict` wrote it again. Every command now leaves such a file as it is and names it.
- **Older files that are left over:** `tow init` fills an empty dictionary in `tow/` from the older one, and stops when `tow/` has a file with other contents than the old one, or when TOW would go on with an empty dictionary while another one has entries. The message says what to do, and `tow init` names every dictionary and older file that TOW doesn't read; `tow migrate` added the rules of a leftover `Tag-Dictionary.md` to a vault that was already moved.

[Full changelog](https://github.com/tag-ontology/tag-ontology-wiki/compare/v0.8.0...v0.9.0)

## 0.8.0 — 2026-12-29

TOW now does one thing: your agents use your tags, categories and frontmatter, and leave the text of your notes alone. Five skills replace twelve, and one `tow` command works in every agent. Contains `tag-ontology` 0.8.0.

### Breaking Changes

- **Five skills:** `tow-frontmatter` replaces `tow-tag-suggest`, `tow-classify` and the frontmatter part of `tow-check`; `tow-dictionary` replaces `tow-tag-sync`. `tow-setup`, `tow-query` and `tow-send-vault` stay.
- **Skills that wrote text are gone:** `tow-edit`, `tow-ingest`, `tow-link`, `tow-merge`, `tow-review` and the format checks. To keep one, copy it from [0.7.0](https://github.com/tag-ontology/tag-ontology-wiki/tree/v0.7.0/skills).
- **No fixed values:** `type`, `status` and `kind` can hold anything. `tow check` compares only tags and categories with your dictionaries.
- **Old command names go in 0.9.0:** `lint`, `find`, `lookup`, `verify-body`, `category add`, `project tag` and `ontology` still work. Use `check`, `search`, `set` and `dict`.
- **Sending checks the dictionaries:** `tow send` refuses tags and categories that the vault doesn't have.
- **Node.js is required:** `tow` runs in Node.js 22.18 or later. Python 3.10 or later is still needed for the other commands. npm and npx are not needed any more.

### Added

- **`tow set`:** Changes frontmatter values and nothing else. It compares the text and every other property before it saves, whether or not your own changes are in Git, and takes only tags and categories of your dictionaries. In a project it writes tags to `.tow/`.
- **Protected text:** In Claude Code, the tag and dictionary skills block the editing tools until your request is done.
- **`tow dict`:** Adds, edits, renames, merges and removes tags, and registers categories. Renaming and merging also update the frontmatter of the notes.
- **`tow check`:** Lists tags and categories that the dictionaries don't have, aliases, and repeated tags. In a project it also says which tags the vault renamed.
- **`tow` by name:** `tow-setup` registers the command once. It always runs the newest TOW that an agent installed, so an update of the plugin updates the command. Skills also work without registering.
- **Install once, for every agent:** `tow install` installs TOW in the other agents, and `tow update` updates it in all of them, with each agent's own commands. Both only show their plan until you add `--apply`.
- **Search a project without a vault:** A project with a tag dictionary of its own, for example one made in VS Code, is searched when no vault is connected.
- **Git worktrees:** A worktree uses the `.tow/` of the folder it was made from. `.tow/` still stays out of Git.
- **One short guide:** [Keeping notes in order](docs/methodology.md) replaces four documents.
- **`tow help`:** Lists the commands, and `tow help <command>` explains one. The skills point to it.
- **Windows:** Search, registration and the other commands are tested on Windows. The registered command works in Git Bash, PowerShell and cmd.

### Fixed

- **Aliases in projects:** A project that had its own copy of a tag didn't find documents by an alias that the vault added later.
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
