export const HELP = `Usage: tow [--root <vault>] <command> [arguments]

Find documents:
  search        Find notes in the vault and current project, best matches first
  search-tags   Find tags by name, alias or description, or list the most used

Tags, categories and frontmatter:
  set           Change frontmatter values of notes, or the tags of project documents
  check         Report what doesn't fit the tag and category dictionaries
  dict          Show and change the tag dictionary; register a category

Projects:
  project       Register a project; list its documents
  send          Create a new vault note from project content

Setup:
  connect       Show or set the personal vault connection
  config        Print the settings in effect
  init          Create the files TOW uses in a vault, also from those of an older one
  install       Register the tow command and install TOW in the other agents
  update        Update TOW in every agent
  uninstall     Remove the tow command

tow help <command> explains one command. Commands that write show what they would do until you add --apply.
Exit codes: 0 found or done, 1 nothing found or a problem reported, 2 wrong usage or settings.
`;

export const COMMAND_HELP: Record<string, string> = {
  set: `Usage: tow set <note>... <changes> [--apply]

Changes frontmatter values and nothing else: the text of a note stays as it is, byte for byte, also when the note has
changes that are not in Git. Shows what it would do until you add --apply. Run it inside the vault.

Changes, in any number and order:
  --add <name=value>     Add to a list, such as tags=rag or category=ai/rag
  --remove <name=value>  Take out of a list
  --remove <name>        Remove the property
  --set <name=value>     Replace the value; repeat it to write a list in that order

Tags and categories must be in the vault's dictionaries; an alias becomes the dictionary's name. Register a new one
first with tow dict add or tow dict category.

In a project, only tags change, and they are written to .tow/: tow set docs/a.md --add tags=rag
Example: tow set "03_Resources/RAG.md" --add tags=rag --remove tags=llm --set status=done --apply
`,
  check: `Usage: tow [--root <vault>] check [notes or folders] [--json]

Reports, and changes nothing: tags and categories that are not in the dictionaries, aliases used as tags, a tag given
twice, frontmatter that can't be read, and errors of the tag dictionary. Without names it reads the search scope.
--json also lists broader tags beside narrower ones and tags on no note, to look at.

In a project it takes no note paths and no --json: it checks every tagged document and reports documents that changed or
moved since they were tagged, unknown tags, and tags that the vault renamed since. In a vault, naming a folder checks
non-ignored notes below it even outside the PARA search scope. Exit code 1 means that something was found.
`,
  dict: `Usage: tow dict <action> [--source vault|project] [--apply]

The tag dictionary of the vault, or of the project you are in. Shows what it would do until you add --apply.

  show <tag>            Its description, aliases, broader, narrower and related tags
  add <tag> --set description="..." [--add broader=<tag>] [--add alias=<name>] [--add related=<tag>]
  edit <tag> [--set description="..."] [--add|--remove alias=..., broader=..., related=...]
  rename <tag> <new>    Also in the frontmatter of the notes that use it. The old name becomes an alias (--no-alias: not)
  merge <tag> <into>    Joins two tags, also in the notes. The old name and its aliases become aliases (--no-alias: not)
  remove <tag>          Its narrower tags move up; notes keep the tag
  import <project>      Inside the vault: add the tags that only that project has
  category <value> "<description>"   Register a category in the vault's category dictionary (run inside the vault; no project categories)

Renaming and merging reach every note folder of the vault, also the inbox, but not what Git ignores. They change all
of it or nothing. The text of notes is never changed: a #tag in it is reported and left. From a project, add --source vault registers a
tag in the vault, for a note you send there.
`,
  search: `Usage: tow [--root <vault>] search <conditions> [options]

Finds notes in the vault and the current project that meet every condition. Reads files only.

Conditions, at least one:
  --body <words>        Words in the title and text, best matches first; '"a phrase"' as written
  --tags <condition>    Tags with AND, OR, NOT and ( ). A tag brings its aliases and narrower tags; =tag is that tag and its aliases without narrower tags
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
  project: `Usage: tow project init --mode local|shared [--exclude <glob>]... [--apply]
       tow project files

init registers the project around the current folder: it creates .tow/ with an empty tag dictionary, and needs a vault.
Shows what it would do until you add --apply. Documents are never edited.
  --mode local      Git ignores .tow/
  --mode shared     .tow/ can be committed; the tags of documents that are not in Git stay out of it
  --exclude <glob>  Leave out folders or documents, such as node_modules; repeatable

files lists the Markdown documents by name with their Git status: tracked, untracked or ignored. It opens none of them.
Tag documents with tow set, and look for changed ones with tow check.
`,
  send: `Usage: tow send <draft> <path in the vault> --source <file> [--transformed] [--apply]

Creates a new note in the vault from a draft with frontmatter. Shows what it would do until you add --apply, and never
writes over a note. In a PARA vault, the path starts with a note folder such as 03_Resources/RAG.md; in a scope: "vault"
vault, any non-hidden .md path outside tow/ is allowed.

  --source <file>  The original. The draft's text must be the same, byte for byte
  --transformed    Allow another text, when the user asked for a change

Tags and categories must be in the vault's dictionaries, by their own names.
`,
  connect: `Usage: tow connect [<vault>] [--apply]

Shows which vault commands in other folders use, or sets it in ~/.tow/config.json with --apply. TOW_VAULT comes first
when it is set, and a vault around the current folder before both.
`,
  config: `Usage: tow [--root <vault>] config

Prints the settings in effect, where the vault was found, and whether the Tag Ontology plugin uses the same dictionary.
`,
  init: `Usage: tow [--root <vault>] init [--scope para|vault] [--dictionaries] [--apply]

Creates the files that TOW uses in a vault, in tow/, and never writes over one. Shows them until you add --apply. Run it
in the vault. In a vault that has files of an older TOW or plugin, at the root or in .tow/, it makes the new ones from
them and leaves the old ones as they are.

  --scope vault    Keep the vault's own folders, and search all of them
  --scope para     Use the PARA folders 01_Projects, 02_Areas, 03_Resources and 04_Archives, and create them (default;
                   a vault that has some of them gets the others only with this option)
  --dictionaries   With --scope vault: also create empty dictionaries that are missing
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
