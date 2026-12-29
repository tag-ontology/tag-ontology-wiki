# Frequently Asked Questions (FAQ)

## Do I have to use PARA folders or certain frontmatter?

No. TOW works with the folders and properties you have, also with notes that have no frontmatter. The [layout](methodology.md#a-layout-you-can-use) is a suggestion, and nothing checks it.

## Does TOW change my notes?

Only the frontmatter values you picked. `tow set` and `tow dict` compare the rest of the note before they save, whether or not your changes are in Git, and never write its text. See [Keeping notes in order](methodology.md#rules-the-skills-follow) for what this can't prevent.

## Can I still ask the agent to edit a note?

Yes, as always. TOW isn't involved in it. Only the request that starts the tag or dictionary skill blocks the editing tools, and only in Claude Code; ask for the text change in another request.

## Where did `tow-edit`, `tow-ingest`, `tow-link`, `tow-merge`, `tow-review` and the format checks go?

Since 0.8.0, TOW keeps to tags, categories and frontmatter. Agents write and merge text without a special skill, the [Obsidian CLI](https://obsidian.md/help/cli) moves notes and lists broken links, and linters format. The old skills are in [0.7.0](https://github.com/tag-ontology/tag-ontology-wiki/tree/v0.7.0/skills) if you want to keep a copy as your own.

## Does TOW send my vault to a hosted server?

No. TOW has no hosted backend. Everything runs locally through your chosen agent host (Claude Code, Codex, or Antigravity), which controls file permissions and processes only the notes opened under your scoped request.

## Why does TOW store vault files in `tow/` but project files in `.tow/`?

Obsidian Sync does not sync hidden dot-folders other than `.obsidian`, so vault-side TOW files live in visible `tow/`. Code repositories use `.tow/` to stay out of the way of project files and keep project documents unedited.

## Does TOW find notes better than `grep`?

It finds a note by the other names of its tags and by narrower tags, which words alone can miss. In our [comparisons](evaluation.md) on one well-described vault, agents with TOW did not reliably find more notes than agents with `grep`. For an exact word, `grep` is enough.

## Can I use TOW alongside the Obsidian plugin and VS Code extension?

Yes—that is the core design of the Tag Ontology ecosystem. All three tools read and govern the exact same `tow/tag-dictionary.json` / `.tow/tag-dictionary.json` file.
