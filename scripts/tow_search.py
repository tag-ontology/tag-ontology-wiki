"""`tow search` and `tow search-tags`: which notes may be read is decided here, the search itself is tag-ontology's."""

from __future__ import annotations

import json
import os
import shlex
import stat
import subprocess
import tempfile
import unicodedata
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Any, Literal, cast

from tow_core import CliError, ConfigError, run_cli, serialize_entries

PARA = ("projects", "areas", "resources", "archives")
GIT_UNAVAILABLE = (
    "vault: git is missing or refused this folder, so .gitignore can't be applied; the vault was not searched"
)


BIDI = ("LRE", "RLE", "LRO", "RLO", "PDF", "LRI", "RLI", "FSI", "PDI")


@dataclass
class Candidates:
    paths: list[str]
    contents_ok: bool
    unavailable: list[str]


def vault_candidates(root: Path, cfg: Mapping[str, str]) -> Candidates:
    """List visible Markdown paths in the configured vault scope."""
    root = root.resolve()
    folders = [cfg[key] for key in PARA if (root / cfg[key]).is_dir()] if cfg["scope"] == "para" else ["."]

    def visible(path: str) -> bool:
        parts = PurePosixPath(path).parts
        return (
            bool(parts)
            and not any(part.startswith(".") for part in parts)
            and parts[0] != "tow"
            and (cfg["scope"] != "para" or parts[0] in folders)
            and not (cfg["scope"] == "para" and cfg["projectArchive"] in parts[1:-1])
            and path.endswith(".md")
        )

    def walk() -> list[str]:
        paths: list[str] = []
        for directory, names, files in os.walk(root):
            current = Path(directory)
            names[:] = [name for name in names if not name.startswith(".") and (current != root or name != "tow")]
            if cfg["scope"] == "para" and current == root:
                names[:] = [name for name in names if name in folders]
            for name in files:
                relative = (current / name).relative_to(root).as_posix()
                if visible(relative):
                    paths.append(relative)
        return sorted(set(paths))

    git_present = any((directory / ".git").exists() for directory in (root, *root.parents))
    try:
        check = subprocess.run(
            ["git", "-C", str(root), "rev-parse", "--is-inside-work-tree"],
            capture_output=True,
            text=True,
            check=False,
        )
    except FileNotFoundError:
        paths = walk()
        return Candidates(paths, not git_present, [] if not git_present else [GIT_UNAVAILABLE])

    if check.returncode == 0 and check.stdout.strip() == "true":
        result = subprocess.run(
            ["git", "-C", str(root), "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", *folders],
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode == 0:
            return Candidates(sorted({path for path in result.stdout.split("\0") if path and visible(path)}), True, [])

    # Git refused, for example a vault of another owner or a broken index: its ignore rules can't be known.
    return Candidates(walk(), not git_present, [] if not git_present else [GIT_UNAVAILABLE])


def _plain_files(root: Path, paths: list[str]) -> tuple[list[str], int]:
    """Paths that are still files and not reached through a symbolic link, and how many can't be read.

    The CLI refuses links, and stops at a document it can't read.
    """
    real = Path(os.path.realpath(root))
    files: list[str] = []
    closed = 0
    for path in paths:
        try:
            if not stat.S_ISREG(os.stat(real / path).st_mode) or os.path.realpath(real / path) != str(real / path):
                continue
        except PermissionError:
            closed += 1
            continue
        except OSError:
            continue
        if os.access(real / path, os.R_OK):
            files.append(path)
        else:
            closed += 1
    return files, closed


def _run(
    args: list[str], files: list[str], dictionary: Mapping[str, object] | None, words: list[str]
) -> dict[str, Any]:
    """Run one search over exactly these files; a refused condition or unknown tag is a ConfigError."""
    args = [*args, "--files", "-", "--json"]
    listed = json.dumps(files)
    if dictionary is None:  # no temporary file, so a read-only sandbox can search the vault
        result = run_cli([*args, *words], capture=True, stdin=listed)
    else:
        with tempfile.TemporaryDirectory() as folder:
            merged = Path(folder) / "tag-dictionary.json"
            merged.write_text(serialize_entries(dictionary), encoding="utf-8")
            result = run_cli([*args, "--dictionary", str(merged), *words], capture=True, stdin=listed)
    message = result.stderr.strip().removeprefix("tag-ontology: ")
    if result.returncode == 2:
        raise ConfigError(message or "tag-ontology refused the search")
    try:
        data: object = json.loads(result.stdout)
    except ValueError:
        raise CliError(message or f"tag-ontology exited with code {result.returncode} without JSON output") from None
    if not isinstance(data, dict):
        raise CliError("invalid tag-ontology search result")
    found = cast(dict[str, Any], data)
    if found.get("ok") is not True:
        issues = cast(list[dict[str, Any]], found.get("issues") or [])
        raise CliError("; ".join(str(issue.get("message")) for issue in issues) or "tag-ontology search failed")
    return found


def _one_line(text: object, most: int = 160) -> str:
    """Note content on one line, without the control characters a terminal would act on."""
    line = " ".join("".join(c if c.isprintable() else " " for c in str(text or "")).split())
    return line if len(line) <= most else line[: most - 1] + "…"


def _path(path: str) -> str:
    """The path as it is, so that it can be opened; as a JSON string when it holds a control or direction character."""
    odd = any(unicodedata.category(c) in ("Cc", "Zl", "Zp") or unicodedata.bidirectional(c) in BIDI for c in path)
    return json.dumps(path) if odd else path


def _lines(sources: list[dict[str, Any]], unavailable: list[str]) -> list[str]:
    """What was found, about as short as grep prints it: path, title or description, the line that fit."""
    lines: list[str] = []
    for source in sources:
        items = cast(list[dict[str, Any]], source.get("documents") or source.get("tags") or [])
        lines.append(f"{source['source']}: {source['total']} found, {len(items)} shown, under {_path(source['root'])}")
        for item in items:
            if "tag" in item:
                near = [
                    f"{name}: {', '.join(tag['tag'] for tag in item[name])}"
                    for name in ("broader", "narrower", "related")
                    if item.get(name)
                ]
                aliases = [f"({', '.join(item['aliases'])})"] if item.get("aliases") else []
                lines.append(_one_line(" ".join([item["tag"], str(item["documents"]), *aliases, "; ".join(near)]), 300))
                continue
            title, stem = _one_line(item.get("title")), PurePosixPath(item["path"]).stem
            lines.append(_path(item["path"]))
            # What the note is about, then where it fit: a note can mention the words and be about something else.
            about = _one_line(item.get("description") or item.get("excerpt"), 120)
            if shown := " | ".join(part for part in (title if title != stem else "", about) if part):
                lines.append("  " + shown)
            fit = _one_line(item.get("match"), 120)
            if fit.lstrip("# ") not in ("", title, stem, about):
                lines.append("  > " + fit)
        for step in cast(list[dict[str, Any]], source.get("next") or [])[: 2 if source["total"] else 3]:
            given = cast(dict[str, Any], step["conditions"])
            asked = " ".join(
                shlex.quote(f"--{key}={one}")
                for key, value in given.items()
                for one in (cast(list[Any], value) if isinstance(value, list) else [value])
            )
            if asked.isprintable() and len(asked) <= 500:  # it is run as printed, so it is never cut
                lines.append(f"  try: {asked} ({step['total']}: {_one_line(step.get('because'))})")
        issues = cast(list[dict[str, Any]], source.get("issues") or [])
        lines += ["  " + _one_line(f"issue: {issue.get('message')}", 300) for issue in issues[:3]]
        if len(issues) > 3:
            lines.append(f"  and {len(issues) - 3} more issues; --json lists them")
    return [*lines, *(f"not searched: {_one_line(reason, 400)}" for reason in unavailable)]


def cmd_search(
    command: Literal["search-docs", "search-tags"],
    conditions: list[str],
    vault: Path,
    cfg: Mapping[str, str],
    vault_args: list[str],
    project: Path | None,
    unregistered: Path | None = None,
    source: Literal["vault", "project"] | None = None,
    words: list[str] | None = None,
    full: bool = False,
) -> int:
    """Search the vault and the current TOW project, and print what each found, best first.

    `words` are the last arguments, after a `--`. `vault_args` are the vault's root and exclusions. `unregistered` is
    the current project when it has no TOW config; it is reported as not searched. `full` prints everything as JSON.
    """
    from tow_project import (
        DOCUMENTS,
        LOCAL_DOCUMENTS,
        PROJECT_DICTIONARY,
        project_files,
        read_object,
        unregistered_message,
    )

    vault = vault.resolve()
    scope = [cfg[key] for key in PARA if (vault / cfg[key]).is_dir()] if cfg["scope"] == "para" else ["."]
    sources: list[dict[str, Any]] = []
    unavailable: list[str] = []
    refused: list[str] = []
    searched = 0

    def search(
        name: str, root: Path, args: list[str], files: list[str], dictionary: Mapping[str, object] | None = None
    ) -> None:
        nonlocal searched
        searched += 1
        try:
            found = _run([command, *conditions, *args], files, dictionary, words or [])
        except (CliError, ConfigError, OSError) as error:
            unavailable.append(f"{name}: {error}")
            if isinstance(error, ConfigError):
                refused.append(str(error))
            return
        kept = {key: value for key, value in found.items() if key not in ("schemaVersion", "command", "ok", "issues")}
        sources.append(
            {"source": name, "root": str(root), **kept, **({"issues": found["issues"]} if found.get("issues") else {})}
        )

    def readable_files(name: str, root: Path, paths: list[str]) -> list[str]:
        files, closed = _plain_files(root, paths)
        if closed:
            unavailable.append(f"{name}: no permission to read {closed} document(s)")
        return files

    if source != "project":
        candidates = vault_candidates(vault, cfg)
        if not scope:
            unavailable.append("vault: search scope is empty (no PARA folders); no vault notes were searched")
        elif not candidates.contents_ok:
            unavailable.append(GIT_UNAVAILABLE)
        else:
            dictionary = vault / cfg["tagDictionary"]
            known = ["--dictionary", str(dictionary)] if dictionary.is_file() else []
            files = readable_files("vault", vault, candidates.paths)
            search("vault", vault, [*vault_args, *known], files)

    if source != "vault" and unregistered is not None:
        unavailable.append(unregistered_message(unregistered))
    if source != "vault" and project is not None:
        try:
            root = project.resolve()
            overlays = [root / name for name in (DOCUMENTS, LOCAL_DOCUMENTS) if (root / name).is_file()]
            approved = {key for overlay in overlays for key in read_object(overlay)}
            listed = project_files(root)
            vault_entries = read_object(vault / cfg["tagDictionary"], missing_ok=True)
            entries = {**vault_entries, **read_object(root / PROJECT_DICTIONARY, missing_ok=True)}
        except (CliError, ConfigError, OSError, ValueError) as error:
            unavailable.append(f"project: {error}")
        else:
            # A document outside Git is read only when the user had it tagged.
            readable = [path for status, path in listed if status == "tracked" or path in approved]
            tags = [arg for overlay in overlays for arg in ("--tags-file", str(overlay))]
            files = readable_files("project", root, readable)
            search("project", root, ["--root", str(root), *tags], files, entries)
            if left := len(listed) - len(readable):
                unavailable.append(
                    f"project: {left} untracked or ignored document(s) not searched; tow project files lists them"
                )
    elif source == "project" and unregistered is None:
        unavailable.append("project: the current folder is inside the vault, so there is no project to search")

    if refused and len(refused) == searched:
        raise ConfigError(refused[0])
    if full:
        print(json.dumps({"scope": scope, "sources": sources, "unavailable": unavailable}, ensure_ascii=False))
    else:
        print("\n".join(_lines(sources, unavailable)))
    return 0 if any(item["total"] for item in sources) else 1
