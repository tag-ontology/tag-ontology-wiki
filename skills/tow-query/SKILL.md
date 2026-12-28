---
name: tow-query
description: >-
  Use when finding vault documents from natural-language conditions, including custom
  properties, tags, topics, folders, dates, ordering, or counts, with or without frontmatter.
  Read-only. Triggers: "what do I have on X?", "find my notes about X", "what's in the
  security domain?", "where is X?", "projects tagged rag", "find notes matching these conditions",
  "I wrote this down somewhere", "where did I save this?", "find this in my vault and project".
---

# tow-query

Translate natural language into reproducible searches: **search → read the cards → search again if they don't fit → open only the notes you describe**. Read the [conventions](../../docs/methodology.md) and start with `tow config`; no setup, PARA, frontmatter or dictionary is required for host file search.

From a project, search both the connected vault and the current project, unless the user names only one of them ("in my vault", "in this repo"); then search only that source and skip the other's file listing. Inside the vault, search the vault only; never search project documents from there. Results state their source (`vault` or `project`) and path. This skill is read-only.

`tow` is not a command on your PATH: run the executable `scripts/tow.py` two directories above this file by its absolute path (with `python3` if the host can't execute it), for example `"<plugin-root>/scripts/tow.py" config`.

## Workflow

1. **Establish scope before reading.** Run `tow config` and use the vault root/source it reports; never infer the vault from Obsidian's active vault. From a project, resolve the project scope and its `.tow/` configuration when present. Follow the conventions' private/ignored rules before content reads. Inside the vault, search only its authorized scope. Never search the project from a vault session.
2. **Interpret the recollection.** Identify the topic, likely terms, relevant tags and requested conditions. Don't assume a TOW schema. Ask for the user's memory if the query remains too vague to search usefully. `tow search` resolves tags, aliases and narrower tags against the tag dictionary itself and answers an unknown tag with similar ones, so do not open or grep the tag dictionary; `tow search-tags <words>` finds which tags exist, with their broader, narrower and related tags. Read `tow/categories.md` or the category dictionary only when the request names a category or classification condition.
3. **Search.** Run one `tow search`, and read its cards before you choose the next search; don't send several guesses at once. Use the conditions that fit; a note must meet all of them:
   - `--body "<words>"`: words in the title and text, best matches first. The usual start: give the two to five telling words, in the language of the notes, not the whole question. `'"[[Exact phrase"'` finds text as it is written.
   - `--tags "<condition>"`: tags with `AND`, `OR`, `NOT` and `( )`. A tag brings its aliases and narrower tags; `=tag` is that tag alone.
   - `--about "<words>"`: only the title and description. `--title "<words>"`: every word is in the title or file name.
   - `--where "<name>=<value>"` (or `!=`, repeatable): any frontmatter property. `category=dev` also finds `dev/git`.
   - `--path "<note, folder or glob>"`, `--source vault|project`, `--limit`, `--offset`. Write a value that starts with a dash as `--body=-x`.

   It applies the configured scope, project archives and Git ignore rules itself, so do not run `tow lookup`, `tow find`, `rg` or a dictionary grep before it. `sources` holds what the vault and the project each found: `total`, note cards (`title`, `description` or `excerpt`, `tags`, `properties`, and `match`, the line that fit) and `next`, searches that would find something else. Compare results within a source, not across sources.
4. **Search again when the cards don't fit.** Judge the cards before opening a note. If none fits, change the search: other words or the other language, a tag from a promising card, a search from `next`, or fewer conditions. Stop when a note is confirmed or after five searches, and then say what you tried. When every match is needed, such as a count or a list by property, repeat with a `--limit` above `total` instead. Exit 1 means no match in what ran, not proof of absence when something is under `unavailable`; exit 2 names an unknown tag or a condition it can't read.
5. **Host file search only for gaps.** Use host file search only for what `tow search` listed under `unavailable`, including an unregistered project it reports there when the request covers that project. List file names first, for example `rg -l -i '<terms>' <scope folders>`, in the scope `tow config` reports: with `"scope": "para"`, only the four PARA folders, skipping project archive folders and the inbox; with `"scope": "vault"`, the whole vault. Never search `tow/` or `.tow/`, and apply the private/ignored rules before any content search. In an unregistered project, list file names only within the user-authorized scope and read untracked or ignored files only when the user selects them.
6. **Optional Obsidian CLI.** It is only a read-only vault search accelerator. Always name the confirmed vault and explicit path, for example `obsidian vault="<vault name or id>" search path="<folder>" query="<terms>"`, `obsidian vault="<vault name or id>" search:context path="<folder>" query="<terms>"`, or `obsidian vault="<vault name or id>" read path="<vault-relative path>"`. Use no other CLI commands: never `eval`, `create`, `delete`, `move`, `rename`, `append` or `prepend`. A folder argument is not an OS permission boundary; obey the host's access rules and use scoped host file tools if the CLI cannot enforce the content exclusions before reading.
7. **Fallback and access errors.** If `tow config` reports no vault, do not guess: fall back to scoped host file search only in a folder the user names. If none is named, ask for one. If the host denies vault access, print the applicable setup hint and stop; do not retry through shell, Obsidian CLI or another tool. Claude Code: `Read(//<vault>/**)` or `permissions.additionalDirectories`; Codex: reads outside the workspace are not blocked by the default sandbox; Antigravity: `read_file(<vault>)` permission rule. Writes are not needed for this skill. This is a skill-level rule, not an OS-level access boundary.
8. **List, then open what you describe.** First list the matches that fit by title, path, source and why they fit (tag, title, property, or the matching line) from the cards, without opening bodies; give each source's `total`. For a topic request ("find my notes about X", "what do I have on X"), open at most five notes, the best cards first, and describe each in one line; say how many listed matches you did not open and offer to open more. For a specific recollection ("where did I save X?"), open candidates in that order until one is confirmed, then ask, “Is this the one?” Check requested predicates (dates, properties, counts) on the content of every note you report as meeting them. Keep helper-verified exact/alias/narrower concept matches separate from broader-concept or text-only inferred candidates. Missing properties are unknown, not guessed. Say “no matches within the checked scope” only after both tag and text searches were tried. Mark partial scope, errors and unopened notes; this skill writes nothing.
9. **Describe only what you opened.** A note you did not open is listed by title, path and match reason only, never summarized. Return the output below.

## Output

- Briefly state the interpreted conditions and effective scope; include the executed query/method when useful for reproducing the result.
- List title, path, source, match reason and requested fields, and mark which notes you opened. Separate verified exact matches from inferred candidates and explain unknown fields/evidence.
- Give the number actually listed; distinguish total verified matches from a displayed limit. Mark incomplete scans, tool errors, excluded paths and uncertain fields. Say "no matches within the checked scope" only after the fallback/verification supports it.
- Group a domain survey by subtopic when helpful. A category with no retrieved notes is a confirmed gap only after applicable search coverage is verified.
