<p align="center">
  <img src="assets/icon.png" alt="TOW — Tag Ontology for Wiki" width="128" height="128">
</p>

<h1 align="center">TOW — Tag Ontology for Wiki</h1>

<p align="center">
  <a href="https://github.com/tag-ontology/tag-ontology-wiki/releases/latest"><img alt="TOW" src="https://img.shields.io/github/v/release/tag-ontology/tag-ontology-wiki?label=TOW&amp;color=D97757"></a>
  <a href="https://github.com/tag-ontology/tag-ontology-wiki"><img alt="Stars" src="https://img.shields.io/github/stars/tag-ontology/tag-ontology-wiki?style=flat&amp;label=Stars&amp;color=E3B341"></a>
  <a href="https://github.com/tag-ontology/tag-ontology-wiki/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/tag-ontology/tag-ontology-wiki/ci.yml?branch=main&amp;label=CI"></a>
  <a href="https://tag-ontology.github.io/docs/tow/installation/"><img alt="docs" src="https://img.shields.io/badge/docs-tag--ontology-8B5CF6"></a>
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/badge/license-Apache--2.0-blue"></a>
</p>

<p align="center"><a href="README.md">English</a> · <a href="readme/README.ko.md">한국어</a> · <a href="readme/README.zh-CN.md">简体中文</a> · <a href="readme/README.zh-TW.md">繁體中文</a> · <a href="readme/README.ja.md">日本語</a> · <a href="readme/README.es.md">Español</a> · <a href="readme/README.fr.md">Français</a></p>

A plugin that makes your agent use **your** tags and categories. It keeps one dictionary of tags with their other names and hierarchy, suggests tags from it, finds notes through it, and changes frontmatter without touching a word of the note. It works in your Obsidian vault and from any coding project, in Claude Code, Codex, and Google Antigravity.

> **Version:** 0.8.0.

## Why TOW?

**One index for people and AI to find the right book, not a snippet.** Instead of chunking or rewriting documents for AI retrieval, the Tag Ontology ecosystem indexes only the **map**—concept tags, aliases, descriptions, and their hierarchy—so humans and AI agents share the exact same navigation index while keeping original notes intact. Read the full [Philosophy](https://github.com/tag-ontology/tag-ontology/blob/main/docs/philosophy.md).

TOW began as a way to automate Inbox organization in a PARA-based Obsidian vault without letting an LLM alter the author's intent or rewrite prose. From Inbox organization, it grew into a set of agent skills for ranked search, dictionary maintenance, and cross-project integration.

## Role in the Ecosystem

TOW is the **AI agent client** of the Tag Ontology ecosystem—giving Claude Code, Codex, and Google Antigravity deterministic search and safe metadata/dictionary workflows over the same tag dictionary you visualize in Obsidian and VS Code.

| Repository | Role |
| --- | --- |
| [`tag-ontology`](https://github.com/tag-ontology/tag-ontology) | Shared core library, CLI, and `@tag-ontology/ui` browser graph engine |
| [`obsidian-tag-ontology`](https://github.com/tag-ontology/obsidian-tag-ontology) | Obsidian plugin (desktop & mobile) for vault tag management and interactive graphs |
| [`vscode-tag-ontology`](https://github.com/tag-ontology/vscode-tag-ontology) | VS Code / Open VSX extension for project docs and connected Obsidian vaults |
| **[`tag-ontology-wiki`](https://github.com/tag-ontology/tag-ontology-wiki)** *(this repo)* | **TOW agent skills for Claude Code, Codex, and Google Antigravity** |

## Overview

Notes about the same thing end up as `ML`, `machine-learning` and `기계학습`, and every agent invents another tag. TOW gives you and your agents one standard to share:

- **A tag dictionary**: each tag with a description, its other names, and what is broader or narrower. An agent looks a tag up before it suggests a new one, and registers a new one only when you agree.
- **A category dictionary**, if you want one: where a note belongs, such as `ai/rag`.
- **Everything else in your frontmatter stays yours.** TOW finds notes by any property and changes the ones you ask for. It works with the folders and properties you already have.

TOW leaves alone what other tools do well: moving notes and checking links (Obsidian CLI), searching for an exact word (`grep`), writing and formatting text (your agent). The rules and a layout you can use are in [Keeping notes in order](docs/methodology.md).

The package contains skills, shared conventions, and `tow`, a command for agents ([`scripts/tow.js`](scripts/tow.js)). `tow` searches your notes and project documents, checks classification rules, and reads and changes the tag dictionary with [`tag-ontology`](https://github.com/tag-ontology/tag-ontology), which is inside the package. Your agent host supplies the model and file tools.

Pair TOW with the [Obsidian plugin](https://github.com/tag-ontology/obsidian-tag-ontology) or [VS Code extension](https://github.com/tag-ontology/vscode-tag-ontology) to visually explore and edit the same tag hierarchy in interactive graphs.

```text
tag-ontology              dictionary checks, queries, edits, note parsing
      ▲  inside scripts/tow.js
tow (this plugin)         vault convention checks, agent skills
      ▲  Claude Code / Codex / Antigravity
your Obsidian vault & coding projects
```

## Skills

| Skill | Use it to | What it changes |
| --- | --- | --- |
| `tow-setup` | Set up a vault, connect it to your projects, install TOW in your other agents | Settings you agreed to |
| `tow-frontmatter` | Suggest, add, change or check tags, categories and other properties; tag project documents | The chosen values. Never the text of a note, and never a project document |
| `tow-dictionary` | Register, rename, merge or look up tags; register a category | The dictionary, and the frontmatter of the notes that use a renamed tag |
| `tow-query` | Find notes by topic, tag, property or words, in the vault and the current project | Nothing |
| `tow-send-vault` | Send a project document to the vault as a new note | Creates one note with the exact text you chose |

In Claude Code, invoke `/tow:tow-query`; in Codex, select `tow-query` with `$` or `/skills`; in Antigravity, invoke `/tow-query`.

## Your text stays as it is

`tow set` changes only the values you named, then compares the rest of the note byte for byte before it saves. That also holds for notes with changes you haven't committed. In Claude Code, the tag and dictionary skills block the editing tools until your request is done; ask for a change to the text in another request and it works as always.

This is a strong habit, not a lock: an agent that ignores its instructions can still change a file with a shell command. Git or a backup remains a good idea.

## Requirements

- Claude Code, Codex, or Google Antigravity with plugin support
- Git, for installation from GitHub
- Node.js 22.18 or later
- Obsidian CLI is optional; native search requires it enabled and the target vault accessible in the running app. File search remains available without it
- Python 3.10 or later, for the commands other than search, installation and updates (standard library only)

The skills read the vault files you scope and apply only the changes you approve. Your agent host processes opened note content under its own model and privacy settings. TOW has no hosted backend; nothing is downloaded when a command runs, and the host controls file access.

## Install from GitHub

Install directly from this public repository. Official-directory registration is optional. The commands below use `main`; after installation, start a new host session. See the [installation and troubleshooting guide](docs/installation.md) for verification, vault settings, and updates.

### Claude Code

```text
/plugin install tow --marketplace tag-ontology/tag-ontology-wiki
```

On Claude Code older than 2.1.275:

```text
/plugin marketplace add tag-ontology/tag-ontology-wiki
/plugin install tow@tag-ontology-wiki
```

### Codex

Run in your shell:

```bash
codex plugin marketplace add tag-ontology/tag-ontology-wiki --ref main
codex plugin add tow@tag-ontology-wiki
```

### Antigravity

Run in your shell, then start a new Antigravity session:

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

## Update

Run the commands for your host in your terminal, then start a new session.

**Claude Code:**

```bash
claude plugin update tow@tag-ontology-wiki
```

**Codex:**

```bash
codex plugin marketplace upgrade tag-ontology-wiki
codex plugin add tow@tag-ontology-wiki
```

**Antigravity:** reinstall from the same source.

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

Confirm the installed version with your host's plugin list/details command. See [updates and troubleshooting](docs/installation.md#update) for host-specific behavior and checks.

## First use

For vault-only maintenance, open the vault as your host's workspace. Vault-side TOW files live in visible `tow/`; external project metadata remains in project `.tow/`. For project use, open the project workspace instead and select `tow-setup` to connect the vault and register project metadata. In a new project session, select `tow-query` and send:

```text
My vault is /absolute/path/to/vault. Find project notes about RAG by category
or concept, excluding superseded documents. Search both this project and the
connected vault, read matching notes before summarizing them, and return their
source, paths, match reasons, and count. Do not modify files.
```

Search works without project registration or dictionaries; project tagging requires project `.tow/` metadata. The personal connection lives in `$TOW_VAULT` or `~/.tow/config.json`, never in project files. A vault containing the current directory takes precedence over either personal connection; use `--root` to select explicitly. Inside a vault, queries remain vault-only. For optional vault organization, `tow-setup` asks whether you want PARA and preserves your existing layout/schema. New vault settings live in `tow/config.json`; older `.tow/` and legacy 0.4.x vaults remain readable until migrated to `tow/`; migration carries legacy Markdown rule documents into `tow/tags.md` / `tow/categories.md`, so update links to the old files if they are removed. See the [setup guide](docs/installation.md#configure-the-vault) and [project connection instructions](docs/installation.md#connect-a-vault-to-a-project).

## CLI and setup checks

Agents run `tow`. `tow-setup` registers it once, and it then always runs the installed plugin, so updating the plugin updates the command. `tow install` also installs TOW in your other agents, and `tow update` updates it in all of them; both show their plan until you add `--apply`. Without registering, `node <plugin>/scripts/tow.js` does the same. `tow help` lists the commands. For project commands, run it from the project; vault-targeted commands may use `--root <vault>`.

Neither TOW 0.8.0 nor `tag-ontology` 0.8.0 has a `doctor` command. Start with:

```bash
python3 --version
node --version
tow --version
```

Then follow the [setup checks](docs/installation.md#check-the-setup). `tow check` lists tags and categories that your dictionaries don't have; a vault without dictionaries is not an error.

## Documentation

| Guide | Contents |
| --- | --- |
| [Installation & Troubleshooting](docs/installation.md) | Host install commands, vault settings, project connection, and updates |
| [Usage & Workflows](docs/usage.md) | Everyday search, tagging, sync, and vault/project workflows |
| [Reference](docs/reference.md) | The five skills, the `tow` commands, and where files are |
| [Troubleshooting](docs/troubleshooting.md) | Session refresh, a `tow` command that is not found, and which vault or project is searched |
| [FAQ](docs/faq.md) | PARA/frontmatter requirements, privacy, `tow/` vs `.tow/`, and what TOW doesn't do |
| [Architecture](docs/architecture.md) | Host → skill → `tow` → `tag-ontology` execution model |
| [Development Guide](docs/development.md) | Local `uv`/pytest checks, CLI integration tests, and repository map |
| [Keeping notes in order](docs/methodology.md) | What to tag, the rules the skills follow, and a layout you can use |
| [Evaluation & Verification Limits](docs/evaluation.md) | Recorded host evaluation scenarios and verification scope |

Detailed guides are maintained in English, with a Korean edition in [`docs/ko/`](docs/ko).

## Contributing

Bug reports, focused fixes, documentation improvements, and translation corrections are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for development setup, checks, and the distinction between skill references and reader translations. Use the [issue forms](https://github.com/tag-ontology/tag-ontology-wiki/issues/new/choose) to report a bug or suggest a feature.

## Support

TOW is free and open source. If it saves you time, you can [buy me a coffee](https://buymeacoffee.com/namhyunko).

## License

[Apache-2.0](LICENSE)
