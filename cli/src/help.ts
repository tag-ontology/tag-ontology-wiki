export const HELP = `Usage: tow [--root <vault>] <command> [arguments]

Find documents:
  search        Find notes in the vault and current project, best matches first
  search-tags   Find tags by name, alias or description, or list the most used
  lookup        Find notes matching one concept
  find          Find notes by category prefix, frontmatter fields and tag

Tags, categories and projects:
  ontology      Read, check and change the vault's tag dictionary
  category      Add a registered category
  project       Register a project, tag its documents, report their state
  lint          Check classification fields and tag counts
  verify-body   Compare the body of two copies of a note
  send          Create a new vault note from a project draft

Setup:
  connect       Show or set the personal vault connection
  config        Print the settings in effect
  init          Create missing vault setup files and folders
  migrate       Move the files of an older vault into tow/
  install       Register the tow command and install TOW in the other agents
  update        Update TOW in every agent
  uninstall     Remove the tow command

tow help <command> explains one command. Commands that write show what they would do until you add --apply.
Exit codes: 0 found or done, 1 nothing found or a problem reported, 2 wrong usage or settings.
`;

export const COMMAND_HELP: Record<string, string> = {
  search: `Usage: tow [--root <vault>] search <conditions> [options]

Finds notes in the vault and the current project that meet every condition. Reads files only.

Conditions, at least one:
  --body <words>        Words in the title and text, best matches first; '"a phrase"' as written
  --tags <condition>    Tags with AND, OR, NOT and ( ). A tag brings its aliases and narrower tags; =tag is that tag alone
  --about <words>       Words in the title and description
  --title <words>       Words the title or file name must have
  --where <name=value>  Any frontmatter property, or name!=value; also finds values below it (dev finds dev/git); repeatable
  --path <path>         A note, a folder or a glob

Options:
  --source vault|project  Search only this place
  --limit <n>             Results from each place (default: 10)
  --offset <n>            Results to skip
  --json                  Every detail: properties, tags, scope, other searches to try

Write a value that starts with a dash as --body=-value.
Example: tow search --body "token expiry" --where status!=draft
`,
  'search-tags': `Usage: tow [--root <vault>] search-tags [words] [options]

Finds tags by name, alias or description; without words, lists the most used. Reads files only.

Options:
  --source vault|project  Search only this place
  --limit <n>             Results from each place (default: 10)
  --offset <n>            Results to skip
  --json                  Every detail
`,
  install: `Usage: tow install [--agents <names>] [--apply]

Registers the tow command in ~/.local/bin and installs TOW in the agents that don't have it, with their own commands.
Shows what it would do until you add --apply, which needs network access and permission to write in the home folder.

Options:
  --agents <names>  claude, codex, antigravity, separated by commas, or none (default: every agent found)
  --apply           Do it
`,
  update: `Usage: tow update [--agents <names>] [--apply]

Updates TOW in every agent that has it, with the agent's own commands, and the tow command when it changed.
Shows what it would do until you add --apply, which needs network access and permission to write in the home folder.

Options:
  --agents <names>  claude, codex, antigravity, separated by commas, or none (default: every agent that has TOW)
  --apply           Do it
`,
  uninstall: `Usage: tow uninstall [--apply]

Removes the tow command that tow install registered, and says how to remove the plugin from each agent.
`,
};
