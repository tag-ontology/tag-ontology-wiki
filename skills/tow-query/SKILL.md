---
name: tow-query
description: >-
  Use when the user wants to find, list or count their own notes or documents by topic, a
  half-remembered idea, tags, properties, folders or dates, or when a text search returns too much
  or misses. For one exact word, name or phrase, the host's own search is enough.
  Read-only. Triggers: "what do I have on X?", "find my notes about X", "what's in the
  security domain?", "where is X?", "projects tagged rag", "find notes matching these conditions",
  "I wrote this down somewhere", "where did I save this?", "find this in my vault and project".
---

# tow-query

**Search → read the cards → search again if they don't fit → open only the notes you describe.** Read-only: this skill writes nothing.

Run `tow` by its name, for example `tow config`; `tow help <command>` lists a command's options. If the shell finds no such command, or another program answers, run the same thing as `node "<plugin-root>/scripts/tow.js" config` for the rest of the session, and offer once to register `tow` with `tow-setup`. Get that path from this file's own: replace `skills/<name>/SKILL.md` at its end with `scripts/tow.js`. Don't search for it. The rules shared by all skills are in the [conventions](../../docs/methodology.md); open them only when this page doesn't settle something.

## grep or tow

- **The host's own search (Grep, `rg`):** an exact word, name, error text or link you already know, under the host file search rules below. If the note is there, stop; if not, go on with `tow search`.
- **`tow search`:** a topic, a property, a word only this user uses, too many hits or none. It ranks the notes and knows the user's tags with their aliases and narrower tags.

## Workflow

1. **Search once, then read.** Run one `tow search` with the conditions that fit and read its cards before you choose the next search. A note must meet every condition:
   - `--body "<words>"`: words in the title and text, best matches first. The usual start: two to five telling words, in the language of the notes, not the whole question. `'"exact phrase"'` finds text as written.
   - `--tags "<condition>"`: `AND`, `OR`, `NOT`, `( )`. A tag brings its aliases and narrower tags; `=tag` is that tag alone. Start here when the user names a tag, even one they aren't sure how to spell: an unknown tag is answered with similar ones to try.
   - `--where "<name>=<value>"` (or `!=`, repeatable): any frontmatter property. `category=dev` also finds `dev/git`.
   - `--title "<words>"`, `--about "<words>"` (title and description), `--path "<note, folder or glob>"`, `--source vault|project`, `--limit`, `--offset`.

   It finds the vault, applies its scope and the Git ignore rules, and resolves tags itself, so do not run `tow lookup`, `tow find`, `rg` or a dictionary grep before it, and do not open or grep the tag dictionary. Read `tow/categories.md` only when the request names a category you can't match. From a project it searches the vault and that project, unless the user names only one of them (`--source`); inside the vault, the vault only.
2. **Judge the cards.** The first line of a source gives the number found and shown and the folder the paths start from; join the two to open a note. A card is the note's path, what the note is about (its title when the file name differs, and its description), and after `>` the line that fit. A fitting line alone can be a passing mention. `try:` lines are searches that would find something else. Add `--json` only when you need properties or tags.
3. **Search again, another way.** One search sees one kind of evidence: `--body` misses a note that only carries the tag, `--tags` misses one that nobody tagged, and Grep misses other wordings. So one search never settles a topic, even when it found something: use words and tags both. Pick the next step by what you got:

   | You got | Do next |
   | --- | --- |
   | a `try:` line | run it as printed (in `--json`, a search from `next`) |
   | nothing, or notes on something else | the concept's other names and the other language, several in one `--body` |
   | only a few notes for a topic | `tow search-tags <words>`, then `--tags` with the tag that covers it |
   | too many | add `--tags`, `--where` or `--path` to the same search, or use more telling words |
   | nothing by words and by tags | the host's own search for part of the word, under the rules below |
   | nothing with Grep | `tow search --body` with other names, then `--tags` |

   Stop when the note is confirmed, when words and tags bring nothing new, or after five searches, and say what you tried.
4. **When every match is needed** (a list, a count), repeat with a `--limit` above the number found.
5. **Open what you describe.** For "where did I save X?", open the best candidates in order until one is confirmed, then ask whether it is the one. For a topic, go through the cards of all your searches and list every note that is about it: its name, description, tag or a heading says so. Give only the number of notes that just mention it, and offer to list them. Of the listed notes, open at most five notes, the best first, and describe each in one line; offer to open more. Never summarize a note you didn't open. Check requested dates, properties and counts on the cards or content of every note you report as meeting them.

## When something is missing

- **`tow` can't run:** don't give up. Say why in one line, then use host file search under the rules below.
- **`not searched:` lines (`unavailable` in `--json`):** use host file search only for what is listed there.
- **Host file search:** follow the conventions' private/ignored rules before any content read. Stay inside the folders `tow config` names, or ask which folder when it names none. List file names first with a tool that skips Git-ignored files (`rg -l`, not `grep -r`). Never search `tow/` or `.tow/`, or ignored and private files. With `"scope": "para"`, also skip the inbox and project archives; with `"scope": "vault"`, search the whole vault. In an unregistered project, read untracked or ignored files only when the user selects them.
- **Exit 1** means no match in what was searched; **exit 2** names an unknown tag, with similar ones, or a condition it can't read.
- **No vault connected:** ask for a folder; don't guess one.
- **The host denies access:** say which permission is missing and stop; don't try another tool. Claude Code: `Read(//<vault>/**)` or `permissions.additionalDirectories`; Antigravity: `read_file(<vault>)`.
- **Obsidian CLI:** optional, never required. Use only `search`, `search:context` and `read`, always with `vault=` and `path=`.

## Answer

Give each note's title, path, source and why it fits, and mark which ones you opened. State the search you ran and the number found, and keep exact matches apart from guesses. A missing property is unknown, not a value. Say "no matches within the checked scope" only after both words and tags were tried and nothing is listed as not searched.
