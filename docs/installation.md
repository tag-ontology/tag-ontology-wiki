# Install and use TOW from GitHub

[Overview](../README.md) · [Contributing](../CONTRIBUTING.md)

TOW adds five skills to Claude Code, Codex, and Google Antigravity. They work inside an Obsidian vault and from a project that is connected to one. Installation uses this public repository; no official-directory submission is required.

## Install in your host

Have Git, Node.js 22.18+ and Python 3.10+ available to the host. Search, installation and updates need only Node.js; the other `tow` commands also need Python. The plugin holds everything else, so no command downloads anything except `tow install` and `tow update`. TOW uses the host's model, account, file permissions, and privacy settings; it has no separate service or API key.

**Claude Code — run inside a Claude Code session:**

```text
/plugin install tow --marketplace tag-ontology/tag-ontology-wiki
```

For Claude Code before 2.1.275, use these two commands instead:

```text
/plugin marketplace add tag-ontology/tag-ontology-wiki
/plugin install tow@tag-ontology-wiki
```

**Codex — run in your terminal:**

```bash
codex plugin marketplace add tag-ontology/tag-ontology-wiki --ref main
codex plugin add tow@tag-ontology-wiki --json
```

**Antigravity — run in your terminal:**

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

Installing in one agent is enough to start. In a new session, select `tow-setup`: it can register the `tow` command and install TOW in your other agents. You can also do it yourself; without `--apply` it only shows its plan:

```bash
node "<installed plugin>/scripts/tow.js" install
node "<installed plugin>/scripts/tow.js" install --apply
```

On Windows, `tow` works in Git Bash, PowerShell and cmd. PowerShell drops the inner quotes of an exact phrase (`'"two words"'`); use Git Bash for those.

Start a new host session after installation. For vault maintenance, open the Obsidian vault as the workspace. For cross-project use, open the project as the workspace and connect the vault as described below. TOW never stores a personal vault path in project metadata. TOW's guarantees apply to its own workflows and commands, not arbitrary shell commands; shell can bypass file-tool rules. Host sandboxing or OS permissions are the process-level enforcement boundary.

## Confirm the plugin loaded

Run the relevant command in your terminal:

| Host | Inspect the installation | Select a skill in a new session |
| --- | --- | --- |
| Claude Code | `claude plugin details tow@tag-ontology-wiki` | `/tow:tow-query` |
| Codex | `codex plugin list --json` | Use `$` or `/skills` and select `tow-query` |
| Antigravity | `agy plugin list --json` | `/tow-query` |

Confirm `tow`, version `0.8.0`, and its enabled state where shown. In the new session's skill selector, check for `tow-setup`, `tow-frontmatter`, `tow-dictionary`, `tow-query`, and `tow-send-vault`. Claude's `plugin details` lists its components; `claude plugin list --json` also gives the installed path and enabled state. Codex's install result gives `installedPath`; its plugin list is not a skill inventory. Antigravity's list gives `path` and the discovered skills.

## Configure the vault

TOW reads `<vault>/tow/config.json` with `"kind": "vault"`. Existing `<vault>/.tow/config.json` and legacy vaults remain readable until migrated. Without a config file, the effective legacy-compatible defaults are:

```json
{
  "projects": "01_Projects",
  "areas": "02_Areas",
  "resources": "03_Resources",
  "archives": "04_Archives",
  "projectArchive": "archive",
  "tagDictionary": "Tag-Dictionary.json",
  "categoryDictionary": "Category-Dictionary.md",
  "inbox": "00_Inbox",
  "attachments": "99_Etc/attachments",
  "dailyNotes": "02_Areas/daily-notes",
  "misc": "99_Etc",
  "scope": "para"
}
```

A legacy `tow.json` is merged over these same defaults. `tow config` prints effective settings without a `kind` field. A `tow/config.json` vault uses `tow/tag-dictionary.json` and `tow/category-dictionary.json` defaults; older `.tow/config.json` vaults use `.tow/tag-dictionary.json` and `.tow/category-dictionary.json`. Legacy 0.4.x vaults remain readable from root `tow.json` and their root dictionaries until migrated. Only override values that differ in your vault. For example, a vault with `Projects`, `Areas`, `Resources`, `Archives`, project history in `superseded`, and dictionaries in `meta/` can use:

```json
{
  "kind": "vault",
  "projects": "Projects",
  "areas": "Areas",
  "resources": "Resources",
  "archives": "Archives",
  "projectArchive": "superseded",
  "tagDictionary": "meta/Tag-Dictionary.json",
  "categoryDictionary": "meta/category-dictionary.json",
  "inbox": "Capture",
  "attachments": "Support/media",
  "dailyNotes": "Areas/journal",
  "misc": "Support"
}
```

The four PARA folder names identify direct children of the vault root. `projectArchive` names history folders inside projects, such as `Projects/Search/superseded/`; matching folders at any depth in the search scope count. Dictionary paths name files relative to the vault root; a trailing `/` is rejected. Both dictionaries are JSON; the tag dictionary stores concepts and the category dictionary stores registered classifications. Their formats are in the [conventions](methodology.md).

`inbox` and `misc` also name direct-child folders. `attachments` and `dailyNotes` are nonempty paths inside the vault; absolute paths, `..`, and the vault root are rejected. Set them explicitly: changing another key does not rewrite them. They control intake, attachment moves, and link exclusions without widening default PARA searches.

`scope` sets what pathless searches and checks read. `para` (the default) reads only the four PARA folders. `vault` reads every note folder, including inbox/support/history. Use it for your own layout; this does not adopt the TOW schema. Private/ignored scope must still be filtered before scans.

Vault files in visible `tow/` sync with Obsidian Sync and appear in Obsidian's file browser. If you prefer to hide TOW manuals and dictionaries from search and graph, optionally add `tow/` to Obsidian's “Excluded files” setting. Existing `.tow/` and legacy vaults remain usable; update the Tag Ontology plugin to 0.10.1 or later on every device before running `tow migrate` to move them to `tow/`. The plugin has its own “Dictionary path” setting; align it with TOW's configured `tagDictionary`. Plugin 0.10.1 and later automatically detect `tow/tag-dictionary.json` and older defaults, but a custom path must be configured in both places. If you add or rename tags in the plugin's sidebar, turn on its “Kebab-case tag names” setting (0.11.0 or later) so new names follow the `--names kebab` rule TOW checks.

### Start a new or existing vault

Installation creates no vault files. Search/body work can start immediately without frontmatter or dictionaries. Select `tow-setup` when you want configuration; the agent inspects names only and **asks whether you want PARA**, including for an empty vault.

| Your choice | Setup |
| --- | --- |
| PARA | Reuse/map existing folders or propose missing ones; select optional inbox/dictionaries separately |
| Own layout, including an empty vault | Keep folders and notes; propose only `{"scope": "vault"}` for helper searches (`init --scope vault` writes it) |

Nothing is written before approval. PARA folders and the two dictionaries are independent choices. Setup does not move notes or add properties.

The helper retains the PARA starter bundle for compatibility: plain `init` in a vault without settings previews the PARA folders. For your own layout, `init --scope vault` records `"scope": "vault"` in the new `tow/config.json` and creates no inbox or PARA folders; `--dictionaries` explicitly adds the two starter dictionaries. `--scope` only applies while the vault has no TOW settings; afterwards, change `scope` in the config file.

```bash
tow --root "$VAULT" init                                # PARA preview; no writes
tow --root "$VAULT" init --scope vault                  # own-layout preview; no writes
tow --root "$VAULT" init --scope vault --dictionaries   # opt-in dictionary preview
tow --root "$VAULT" init --scope vault --dictionaries --apply
```

Run `--apply` only after approving every previewed item. To create a smaller subset, use the skill's exact approved file plan instead of initializing extra assets.

## Connect a vault to a project

Use a personal connection so project metadata can be shared without exposing your vault path. Outside any vault, a project session can resolve the vault from `TOW_VAULT` and then `~/.tow/config.json` (the environment variable takes precedence). Inside a vault, that nearest ancestor vault takes precedence over either personal connection; use `--root` when you want to choose explicitly. The personal config has the form `{"kind":"user","vault":"<absolute path>"}`. It is outside the project and must not be committed.

From the project, select `tow-setup` and let it inspect names and configuration only. If no vault is connected, first select a vault you identify and set it up there. Then preview the connection and apply it only after approval:

```bash
tow connect /absolute/path/to/vault
tow connect /absolute/path/to/vault --apply
tow connect
```

Project metadata is separately registered with the user's choice of local or shared mode. Project init writes `.tow/.gitignore`: `*` in local mode keeps all of `.tow/` out of Git, and `documents.local.json` in shared mode keeps only the tags of untracked documents out. To share a local project later, replace `*` with `documents.local.json`; deleting the file would let those tags be committed. Setup proposes excludes only for dependency/build folders found in the project and never edits the project's own `.gitignore`, project documents, or host settings. From a project, `tow-query` searches both the connected vault and current project, and `tow-send-vault` can create a new vault note from selected content after approval. Inside a vault, queries remain vault-only.

### Host access suggestions

These are permission hints for users to apply; TOW does not edit host configuration. Grant read access only to the intended vault scope, and grant writes only to the configured note folder if sending is wanted. Substitute the actual vault root and note folder:

- **Claude Code:** reads: `Read(//<vault>/**)` or `permissions.additionalDirectories`; sending: `Edit(//<vault>/<note folder>/**)` or per-call approval.
- **Codex:** reads outside the workspace are not blocked by the default sandbox. Writes require the configured vault note folder in `sandbox_workspace_write.writable_roots` or approval. Permission profiles are beta and do not cover MCP.
- **Antigravity:** `read_file(<vault>)`; only if sending is wanted, `write_file(<vault>/<note folder>)` permission rules.

Skills and TOW do not provide an OS-level access boundary. Their guarantees cover TOW's own workflows and commands, not arbitrary shell commands; shell can bypass file-tool rules. Only host sandboxing or OS permissions can constrain processes. Do not bypass an access denial; report the applicable host hint and stop.

## Move vault files to `tow/`

Vaults using `.tow/` or legacy 0.4.x root files remain readable without moving. Before migrating, update the Tag Ontology Obsidian plugin to **0.10.1 or later on every device** so it finds `tow/tag-dictionary.json`. Preview with `tow --root <vault> migrate`; after reviewing the complete plan, apply with `tow --root <vault> migrate --apply`. Migration copies/converts files into visible `tow/`, appends root `Tag-Dictionary.md` and Markdown category rule-document text into `tow/tags.md` and `tow/categories.md`, and keeps the old files. From then on TOW reads and writes only `tow/`: the kept originals (root `Tag-Dictionary.json`, `.tow/`) no longer change, so edit and point the plugin at `tow/tag-dictionary.json`. If the vault has no PARA folders (for example, one used only with the Tag Ontology plugin), the preview warns that the migrated search scope is empty; choose `migrate --scope vault` to record `"scope": "vault"` in the new `tow/config.json`, or create the PARA folders with `init` afterwards. `--scope` applies to a root-file vault whose `tow.json` does not already set it; in a `.tow/` or `tow/` vault, edit `scope` in its config file. After removal, update notes that link to those original Markdown files. Only after the user confirms the plugin is 0.10.1 or later on every device, removal is a separate approved operation: preview `migrate --remove-legacy`, then apply only after verifying the copies. This includes `.tow/` originals and any legacy root files.

## Check the setup

These commands only read. A missing optional dictionary is not an installation failure.

```bash
node --version
python3 --version
tow --version
tow --root "/absolute/path/to/vault" config
tow --root "/absolute/path/to/vault" check
```

`tow --version` prints `0.8.0`. If `tow` isn't found, use `node "<installed plugin>/scripts/tow.js"` in its place, or register it with `tow-setup`.

| Check | Meaning |
| --- | --- |
| `config` | Prints the settings in effect and where the vault was found; compare them with your folders. It doesn't check that they exist |
| `check` | Compares tags and categories on notes with your dictionaries, and reports errors in the dictionaries and frontmatter that can't be read. Its findings are about your notes, not about the installation |

`check` reads the notes that Git doesn't ignore, in the configured scope. With `"scope": "para"` and no PARA folders the scope is empty: it says so and reads nothing. Name notes or folders to check only those.

## Update

Run these commands in your terminal. They update the installed plugin; they do not migrate your vault or run a TOW editing workflow.

### Every agent at once

```bash
tow update           # shows what it would run
tow update --apply
```

`tow` runs the commands below for each agent that has TOW, and reports the version before and after. The registered `tow` needs no update of its own.

### Claude Code

```bash
claude plugin update tow@tag-ontology-wiki
claude plugin details tow@tag-ontology-wiki
```

Third-party marketplaces have automatic updates disabled by default. To enable them, open `/plugin` in a Claude Code session, select the marketplace on the Marketplaces tab, and enable auto-update. A shell `claude plugin marketplace update` refreshes catalog listings alone; use the plugin update command above to update TOW. Claude caches by plugin version, so published package changes require a version bump to reach existing installations through ordinary updates. See [Claude Code's update guidance](https://code.claude.com/docs/en/discover-plugins#keep-plugins-updated).

### Codex

```bash
codex plugin marketplace upgrade tag-ontology-wiki
codex plugin add tow@tag-ontology-wiki
codex plugin list --json
```

Refresh the configured Git marketplace before adding TOW from that snapshot. The marketplace refresh and plugin installation are distinct operations; repeating `add` alone is not an explicit marketplace refresh. Inspect the returned installation information rather than assuming an older loaded session has changed. See the [official OpenAI documentation](https://developers.openai.com/plugins/build/plugins) for marketplace management.

### Antigravity

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
agy plugin list --json
```

The checked Antigravity CLI has no separate plugin update subcommand. Install again from the same GitHub source and inspect the resulting version. See the [Superpowers Antigravity instructions](https://github.com/obra/superpowers#antigravity) for the same host-native reinstall pattern.

After updating, start a new host session and [confirm the plugin loaded](#confirm-the-plugin-loaded). If the old version remains, record the host version, command output, and installed plugin version before reporting it; a successful catalog refresh alone does not prove the installed plugin advanced.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Host has no plugin command | Check the host's help/version and use a client with plugin support |
| Skill does not appear | Confirm TOW is enabled, start a new session, and explicitly select it |
| Missing dictionary / unexpected search results | Check vault targeting and scope; missing optional dictionaries do not block search. Preview selected dictionary setup with `tow init --dictionaries` |
| `search scope is empty` warning or error | The default `para` scope found no PARA folder. Keep your layout with `"scope": "vault"` (`init --scope vault`, `migrate --scope vault`, or the config file), or preview the PARA folders with `tow init` |
| `tow` not found, or it names a missing program | See [Troubleshooting](troubleshooting.md#tow-is-not-found) |
| `send destination must be … under a configured note folder` | `tow send` writes only under the folders named by `projects`, `areas`, `resources` and `inbox`, also with `"scope": "vault"`. To send into your own folder, set one of those keys to its name in the vault config |
| Host quota or permission denial | Resolve it in the host; keep approval scoped to the intended vault and command |

The examples were checked with Claude Code 2.1.310, Codex CLI 0.159.2, and Antigravity CLI 1.4.12 on macOS. See [evaluation](evaluation.md) for synthetic-vault results and limits. Installation command references: [Claude Code](https://code.claude.com/docs/en/plugins/publish), [Codex](https://developers.openai.com/plugins/build/plugins), [Antigravity](https://antigravity.google/docs/plugins).
