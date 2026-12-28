# Troubleshooting Guide

Common setup, runtime, and search issues in **TOW (`tag-ontology-wiki`)**. For host-specific install steps see [Installation](installation.md).

## Skills Do Not Appear After Installing or Updating

- **Cause:** Agent hosts cache plugin manifests per session.
- **Fix:** Start a brand-new Claude Code, Codex, or Antigravity session after installing or updating TOW, then check your host's plugin list to confirm the installed version.

## `tow` Is Not Found

- **Cause:** The command isn't registered, another program is already called `tow` (TOW then leaves the name to it), or `~/.local/bin` isn't on the `PATH` of your terminal or agent.
- **Fix:** Every skill also works without it, through `node <plugin>/scripts/tow.js`. To register it, select `tow-setup`, or run `node <plugin>/scripts/tow.js install --apply` and follow what it says about `PATH`. Then start a new terminal and agent session.

## `tow` Says That No TOW Plugin 0.8.0 Is Installed

- **Cause:** The registered command runs the plugin that an agent installed, and none is new enough or it was removed.
- **Fix:** Update or install the TOW plugin in one agent, then run `tow install --apply` for the others.

## `tow` Says That Node.js or Python Is Missing

- **Cause:** `tow` needs Node.js 22.18 or later. Commands other than search, installation and updates also need Python 3.10 or later.
- **Fix:** Check `node --version` and `python3 --version` (`py -3 --version` on Windows) in the shell that the agent uses.

## Vault vs. Project Scope Mismatch

- **Cause:** A vault containing your current working directory takes precedence over `$TOW_VAULT` and `~/.tow/config.json`; inside a vault, queries stay vault-only.
- **Fix:**
  1. For cross-project + vault search, open your **coding project** as the workspace rather than the vault.
  2. Use `tow --root <vault> <command>` to target a specific vault.

## Project Reported as `not searched` During `tow-query`

- **Cause:** The Git repository has not been initialized with `.tow/config.json`, or project metadata is missing.
- **Fix:** This is intentional transparency rather than a crash—run `tow-setup` to register `.tow/` project metadata if you want concept tagging in that repository. Plain search still works without dictionaries.

## `tow verify-body` Fails After a Metadata Edit

- **Cause:** A metadata-only workflow accidentally altered body bytes (for example, trailing whitespace, line endings, or body formatting).
- **Fix:** Restore from the snapshot, restrict the change strictly to frontmatter/metadata, and re-verify with `tow verify-body`. Formatting fixes belong in `tow-check` with explicit user selection.

## Obsidian CLI Native Search Unavailable

- **Cause:** Obsidian is not running, the Obsidian CLI is not enabled, or the target vault is closed.
- **Fix:** Nothing is needed. `tow-query` searches with `tow search`, which does not use the Obsidian CLI. Enable the CLI and open the vault only if you want it as an optional way to speed up a vault search.
