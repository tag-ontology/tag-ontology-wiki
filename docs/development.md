# Development Guide

This guide covers local development, testing, and skill authoring for **TOW (`tag-ontology-wiki`)**. For pull request and release guidelines, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Prerequisites

- **Git**
- **Node.js `22.18+`** and npm

## Setup & Verification

```bash
git clone https://github.com/tag-ontology/tag-ontology-wiki.git
cd tag-ontology-wiki/cli
npm ci
npm run build   # writes ../scripts/tow.js
npm run check   # types, and that the committed file is what the source builds
npm test        # the commands, the skills, the guides and the release archives
```

`scripts/tow.js` is built from `cli/` and committed, because an agent installs the repository as it is. Change the TypeScript source, then build and commit both.

To use your checkout from anywhere, run `TOW_HOME=/path/to/tag-ontology-wiki tow …`.

Tests run in temporary directories with a home folder of their own. Never point them at a personal Obsidian vault.

## Repository Layout

| Path | Responsibility |
| --- | --- |
| `skills/` | The five `SKILL.md` files |
| `cli/` | TypeScript source of `tow`, and the tests of the whole plugin |
| `scripts/` | What the plugin runs: `tow.js` (built), `launcher.js` (what `tow install` registers), starter templates |
| `docs/methodology.md` | **Read by skills at run time**: keep its path and headings stable |
| `docs/installation.md`, `usage.md`, `reference.md`, `development.md` | Human-facing standardized documentation |
| `readme/` | Reader translations of `README.md` (`ko`, `zh-CN`, `zh-TW`, `ja`, `es`, `fr`) |
| `tests/fixtures/` | Synthetic vaults for the evaluations with agents |
| `plugin.json`, `.claude-plugin/`, `.antigravity-plugin/`, `.agents/plugins/` | Host plugin and marketplace manifests |

## Important Contributor Constraints

- **Keep README editions in sync:** `cli/test/package.test.ts` verifies that all `readme/README.<lang>.md` editions keep exact install/update commands, skill tables, and valid relative links.
- **Verify skill behavior on synthetic fixtures:** Automated checks do not prove an LLM follows prompt rules; follow [Evaluation](evaluation.md) and [Preservation Evaluation](preservation-evaluation.md) when modifying skill instructions.
