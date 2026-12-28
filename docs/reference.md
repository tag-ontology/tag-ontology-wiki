# Reference: Skills & Commands

The skills an agent chooses from, the commands they run, and where files are. What to tag and which rules the skills follow is in [Keeping notes in order](methodology.md).

## The Skills

| Skill | When to use | What it changes |
| --- | --- | --- |
| `tow-setup` | Set up a vault, connect it to projects, register a project, install TOW in other agents | Settings the user agreed to |
| `tow-frontmatter` | Suggest, add, change or check tags, categories and other properties; tag project documents | Chosen values. Not the text of a note, not project documents |
| `tow-dictionary` | Register, rename, merge or look up tags; register a category; import a project's tags | The dictionary, and the frontmatter of notes that use a renamed or merged tag |
| `tow-query` | Find notes and project documents by topic, tag, property, folder or words | Nothing |
| `tow-send-vault` | Send project content to the vault as a new note | One new note with the exact text chosen |

## The `tow` Commands

| Command | What it does |
| --- | --- |
| `tow search`, `tow search-tags` | Find notes and documents, or tags. `--json` gives every detail |
| `tow set <note>… --add/--remove/--set name=value` | Change frontmatter values; in a project, the tags of its documents in `.tow/` |
| `tow check [notes or folders]` | Report tags and categories that aren't in the dictionaries, aliases, repeated tags and unreadable frontmatter; in a project, changed or moved documents and tags that the vault renamed |
| `tow dict show/add/edit/rename/merge/remove/import/category` | Look at and change the dictionaries |
| `tow project init/files` | Register a project; list its documents by Git status |
| `tow send <draft> <place> --source <text>` | Create a vault note |
| `tow connect`, `tow config`, `tow init`, `tow migrate` | The vault's connection, settings and files |
| `tow install`, `tow update`, `tow uninstall` | The `tow` command and TOW in every agent |

Commands that write show their plan until you add `--apply`. `tow help <command>` explains one. Exit codes: 0 found or done, 1 nothing found or a problem reported, 2 wrong usage or settings.

`lint`, `find`, `lookup`, `verify-body`, `category add`, `project tag` and `ontology` are the names from before 0.8.0. They still work and will go in 0.9.0: use `check`, `search`, `set` and `dict`.

## Architecture & the `tow` Command

```text
tag-ontology core         dictionary checks, queries, edits, note parsing
      ▲  built into the plugin
tow                       search, vault convention checks, projects, installation
      ▲  Claude Code / Codex / Antigravity
your Obsidian vault & coding projects
```

- **`tow`:** `scripts/tow.js`, one file for Node.js 22.18+. `tow help` lists the commands and `tow help <command>` its options. Search, installation and updates run there; the other commands still run in `scripts/tow.py` with the Python 3.10+ standard library.
- **Registration:** `tow install --apply` puts a small launcher in `~/.local/bin` (`tow`, on Windows also `tow.cmd`). It runs the newest TOW plugin of Claude Code, Codex or Antigravity. `TOW_HOME=<folder>` makes it run another copy of TOW. `tow uninstall --apply` removes it.
- **Agents:** `tow install` and `tow update` run each agent's official plugin commands and show them first; `--agents claude,codex,antigravity` or `none` chooses.
- **Core:** `tag-ontology` 0.8.0 is inside the plugin. `TOW_TAG_ONTOLOGY` makes the Python commands run another build of it.

## Key Files & Storage Locations

| Path / Variable | Scope | Purpose |
| --- | --- | --- |
| `tow/config.json` | Vault | Vault TOW configuration (visible folder compatible with Obsidian Sync) |
| `tow/tag-dictionary.json` | Vault | Shared SKOS-style concept tag dictionary |
| `.tow/config.json` | Project | Optional project scope (`docs`, `exclude`). `.tow/` stays out of Git by default; a Git worktree uses the `.tow/` of the folder it was made from |
| `.tow/tag-dictionary.json` | Project | Project-local concept dictionary |
| `.tow/documents.json` | Project | Overlay tags for project documents without editing source files |
| `~/.tow/config.json` / `$TOW_VAULT` | Personal | Local pointer from coding projects to your personal Obsidian vault |
