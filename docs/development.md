# Development Guide

This guide covers local development, testing, and skill authoring for **TOW (`tag-ontology-wiki`)**. For pull request and release guidelines, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Prerequisites

- **Git**
- **Python:** `3.10` or later (`scripts/tow.py` uses the standard library only)
- **[uv](https://docs.astral.sh/uv/getting-started/installation/):** for dev dependencies (`ruff`, `pyright`, `pytest`)
- **Node.js `22.18+`** and npm: for `cli/`, the source of `scripts/tow.js`, and for the integration tests

## Setup & Verification

```bash
git clone https://github.com/tag-ontology/tag-ontology-wiki.git
cd tag-ontology-wiki
uv sync --locked
uv run ruff check
uv run ruff format --check
uv run pyright
uv run pytest
```

### The `tow` Command (`cli/`)

`scripts/tow.js` and `scripts/tag-ontology.js` are built from `cli/` and committed, because an agent installs the repository as it is. Change the TypeScript source, then build and commit both:

```bash
cd cli
npm ci
npm run build   # writes ../scripts/tow.js and ../scripts/tag-ontology.js
npm run check   # types, and that the committed files are what the source builds
npm test
```

To use your checkout from anywhere, run `TOW_HOME=/path/to/tag-ontology-wiki tow …`. To run the Python commands with another build of the core:

```bash
TOW_TAG_ONTOLOGY="node /absolute/path/to/tag-ontology/packages/tag-ontology/dist/cli/main.js" uv run pytest
```

All tests copy `tests/fixtures/vault` into temporary directories—never point tests at a personal Obsidian vault.

## Repository Layout

| Path | Responsibility |
| --- | --- |
| `skills/` | All 12 `SKILL.md` definitions and skill assets |
| `cli/` | TypeScript source and tests of `tow` |
| `scripts/` | What the plugin runs: `tow.js` and `tag-ontology.js` (built), `launcher.js` (what `tow install` registers), `tow.py` and its modules, starter templates |
| `docs/methodology.md`, `recipe.md`, `preservation.md`, `post-curation.md` | **Runtime skill inputs** — keep paths and relative links stable |
| `docs/installation.md`, `usage.md`, `reference.md`, `development.md` | Human-facing standardized documentation |
| `readme/` | Reader translations of `README.md` (`ko`, `zh-CN`, `zh-TW`, `ja`, `es`, `fr`) |
| `tests/` | Unit, packaging, documentation, and CLI integration tests |
| `plugin.json`, `.claude-plugin/`, `.antigravity-plugin/`, `.agents/plugins/` | Host plugin and marketplace manifests |

## Important Contributor Constraints

- **Keep runtime doc paths stable:** Skills read `docs/methodology.md`, `docs/recipe.md`, `docs/preservation.md`, and `docs/post-curation.md` directly at runtime; `methodology.md` resolves the plugin root relative to `docs/`.
- **Keep README editions in sync:** `tests/test_documentation.py` verifies that all `readme/README.<lang>.md` editions keep exact install/update commands, skill tables, and valid relative links.
- **Verify skill behavior on synthetic fixtures:** Automated Python checks do not prove an LLM follows prompt rules; follow [Evaluation](evaluation.md) and [Preservation Evaluation](preservation-evaluation.md) when modifying skill instructions.
