# Architecture

**TOW (`tag-ontology-wiki`)** combines host-agnostic agent skills, canonical runtime policy documents, and `tow`, a deterministic command with the `tag-ontology` core inside.

## Layered Execution Flow

```text
Agent Host (Claude Code · Codex · Google Antigravity)
  │  loads plugin manifest (.claude-plugin/ · .agents/plugins/ · plugin.json)
  ▼
skills/<skill>/SKILL.md
  │  reads canonical runtime contracts directly from docs/:
  │  • docs/methodology.md   (what to tag, rules, layout)
  ▼
tow  (~/.local/bin/tow runs the newest installed plugin; or node <plugin>/scripts/tow.js)
  │  scripts/tow.js: search, set, check, dict, install; the tag-ontology core is built in
  │  • vault & project scope resolution (tow/ vs .tow/ vs ~/.tow/config.json)
  │  • unified `tow search` (tags + properties + titles + text, ranked by the core)
  ▼  the other commands, until they are in tow.js too
scripts/tow.py  (Python 3.10+ stdlib only)
  │  • project registration, sending, vault setup and migration
  │  • the command names from before 0.8.0
  ▼  node scripts/tag-ontology.js … --json
tag-ontology command
  │  deterministic note parsing, hierarchy roll-up, dictionary validation & plan/apply
  ▼
Obsidian Vault (tow/)  +  Coding Project (.tow/, source files untouched)
```

## Key Architectural Properties

1. **Deterministic Core + Model Judgment Split:** The LLM interprets user intent, picks candidate concepts, and explains results; deterministic code (`tow` + the `tag-ontology` core) executes hierarchy roll-ups, boolean `AND`/`OR`/`NOT` matching, and byte-level body verification.
2. **One Runtime Document:** skills read `docs/methodology.md` for what to tag and which rules apply. `tests/test_packaging.py` checks that the installed package still has it. Options are in `tow help`, so skills can't fall behind the command.
3. **Search Cards, Open Few:** `tow-query` searches the vault and project with `tow search`, searches again when the note cards don't fit, and opens only the notes needed to answer, avoiding full-vault scanning or embedding pipelines.
4. **The Text Is Out of Reach:** `tow set` and `tow dict` replace the characters of one property, read the result back, and compare the body and every other property before they save. If anything else differs, nothing is written. In Claude Code the skills that change metadata also deny the editing tools for the rest of the request (`disallowed-tools`).
5. **Nothing to Download at Run Time:** the plugin holds everything a command needs. Search writes no file and uses no network, so it runs in a read-only sandbox. `scripts/tow.js` and `scripts/tag-ontology.js` are built from `cli/` and committed; CI fails when they differ from their source.
6. **One Version Everywhere:** the registered `tow` has no features of its own. It runs the newest TOW that an agent installed, so skills and command can't drift apart, and it needs no registration again after an update.

For local testing and contributor rules, see [Development](development.md) and [Evaluation](evaluation.md).
