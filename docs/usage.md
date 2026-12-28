# Usage & Workflows Guide

Everyday work with **TOW (Tag Ontology for Wiki)** in Claude Code, Codex, and Google Antigravity. See [Installation](installation.md) to set it up, [Reference](reference.md) for every skill and command, and [Keeping notes in order](methodology.md) for what to tag.

## 1. Calling a Skill

Ask in your own words, or name the skill:

| Host | Example |
| --- | --- |
| **Claude Code** | `/tow:tow-query` |
| **Codex** | Select `tow-query` via `$` or `/skills` |
| **Google Antigravity** | `/tow-query` |

## 2. Setting Up (`tow-setup`)

- **In your vault:** open it as the workspace and run `tow-setup`. It keeps your folders, or sets up PARA folders if you want them, and stores its files in visible `tow/`, which Obsidian Sync can sync.
- **In a project:** open the project and run `tow-setup`. It connects your vault for you alone, and can register the project so that its documents get tags in `.tow/`.
- **In your other agents:** `tow-setup` can install TOW there too.

## 3. Finding Notes (`tow-query`)

> Find my notes about judging RAG answers. Leave out drafts.

It searches the vault and the current project by words, by tags with their other names and narrower tags, and by any property. It searches again when the first results don't fit, and opens only the notes it describes. It changes nothing.

## 4. Tagging Notes (`tow-frontmatter`)

> Suggest tags for the notes I wrote today.

| Tag | | Why |
| --- | --- | --- |
| `reranking` | in the dictionary | title and `## Reranking` |
| `context-precision` | **new**, below `rag-evaluation` | defined in the note |

Pick what you want. New tags are registered first and then added. The text of the note stays as it is, whether or not your own changes are in Git. The same skill sets categories and other properties, tags project documents without editing them, and checks notes against your dictionaries.

To change the text of a note as well, ask for that separately.

## 5. Keeping the Dictionary (`tow-dictionary`)

> `vector-db` and `vector-database` are the same. Merge them.

It shows the merged entry and the notes that would change, and waits for your answer. Renaming works the same way. A `#tag` inside the text of a note is listed and left to you. When the vault renames a tag that a project uses, `tow check` in the project tells you.

## 6. From a Project to the Vault (`tow-send-vault`)

> Put the design decision in `docs/adr-7.md` into my vault.

It proposes a folder, a name and frontmatter, and creates one new note with the exact text you chose. In the other direction nothing needs to be sent: ask for your notes from the project, and the agent reads them in the vault.
