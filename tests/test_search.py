from __future__ import annotations

import json
import os
import shlex
import subprocess
from pathlib import Path
from typing import Any, cast

import pytest
from conftest import fake_cli

import tow

CFG = {
    "projects": "projects",
    "areas": "areas",
    "resources": "resources",
    "archives": "archives",
    "projectArchive": "archive",
    "tagDictionary": ".tow/tag-dictionary.json",
    "categoryDictionary": ".tow/category-dictionary.json",
    "inbox": "inbox",
    "attachments": "attachments",
    "dailyNotes": "daily-notes",
    "misc": "misc",
    "scope": "para",
}


def make_vault(tmp_path: Path) -> Path:
    root = tmp_path / "vault"
    (root / ".tow").mkdir(parents=True)
    (root / ".tow/config.json").write_text(json.dumps({"kind": "vault", **CFG}), encoding="utf-8")
    (root / ".tow/tag-dictionary.json").write_text(
        json.dumps({"rag": {"aliases": ["retrieval-augmented-generation"]}}), encoding="utf-8"
    )
    for folder in ("projects", "areas", "resources"):
        (root / folder).mkdir()
    return root


def write_note(root: Path, relative: str, text: str) -> None:
    (root / relative).write_text(text, encoding="utf-8")


def git(root: Path, *args: str) -> None:
    subprocess.run(["git", "-C", str(root), *args], capture_output=True, check=True)


def make_project(tmp_path: Path) -> Path:
    project = tmp_path / "project"
    (project / ".tow").mkdir(parents=True)
    (project / ".tow/config.json").write_text('{"kind": "project"}', encoding="utf-8")
    (project / ".tow/tag-dictionary.json").write_text('{"ranking": {}}', encoding="utf-8")
    return project


def recorder(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, code: int = 0, stderr: str = "") -> Path:
    """A CLI that also keeps the file list and the dictionary, which are gone after the call."""
    script = tmp_path / "search_cli.py"
    script.write_text(
        "import json, pathlib, sys\n"
        f"log = pathlib.Path({str(tmp_path / 'calls.jsonl')!r})\n"
        "a = sys.argv[1:]\n"
        "at = lambda name: a[a.index(name) + 1] if name in a else None\n"
        "text = lambda f: sys.stdin.read() if f == '-' else pathlib.Path(f).read_text()\n"
        "read = lambda name: json.loads(text(at(name))) if at(name) else None\n"
        "row = {'args': a, 'files': read('--files'), 'dictionary': read('--dictionary')}\n"
        "log.open('a').write(json.dumps(row) + chr(10))\n"
        f"sys.stderr.write({stderr!r})\n"
        "docs = [{'path': p} for p in row['files']]\n"
        "out = {'schemaVersion': 1, 'command': a[0], 'ok': True, 'issues': [], 'total': len(docs), 'documents': docs}\n"
        f"print(json.dumps(out)) if {code} == 0 else None\n"
        f"sys.exit({code})\n"
    )
    monkeypatch.setenv("TOW_TAG_ONTOLOGY", f"{__import__('sys').executable} {script}")
    return tmp_path / "calls.jsonl"


def calls(log: Path) -> list[dict[str, Any]]:
    return [cast(dict[str, Any], json.loads(line)) for line in log.read_text().splitlines()]


def test_search_passes_the_conditions_and_only_the_eligible_files(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    git(root, "init")
    for name in ("projects/open.md", "projects/private.md", "projects/gone.md", "outside.md"):
        write_note(root, name, "text\n")
    (root / "projects/link.md").symlink_to(root / "outside.md")
    (root / ".gitignore").write_text("projects/private.md\n")
    git(root, "add", ".")
    (root / "projects/gone.md").unlink()
    log = recorder(tmp_path, monkeypatch)
    monkeypatch.chdir(root)

    assert (
        tow.main(
            [
                "search",
                "--json",
                "--tags",
                "=rag NOT old",
                "--where",
                "status!=done",
                "--where",
                "type=x",
                "--limit",
                "3",
            ]
        )
        == 0
    )

    [call] = calls(log)
    assert call["files"] == ["projects/open.md"]
    assert call["args"][:5] == [
        "search-docs",
        "--tags==rag NOT old",
        "--where=status!=done",
        "--where=type=x",
        "--limit=3",
    ]
    assert "rag" in call["dictionary"]
    output = json.loads(capsys.readouterr().out)
    assert output == {
        "scope": ["projects", "areas", "resources"],
        "sources": [
            {"source": "vault", "root": str(root.resolve()), "total": 1, "documents": [{"path": "projects/open.md"}]}
        ],
        "unavailable": [],
    }


def test_search_reads_tracked_and_tagged_project_documents_with_both_dictionaries(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root, project = make_vault(tmp_path), make_project(tmp_path)
    git(project, "init")
    for name in ("tracked.md", "tagged.md", "untracked.md"):
        write_note(project, name, "text\n")
    (project / ".tow/documents.local.json").write_text('{"tagged.md": {"tags": ["ranking"]}}')
    git(project, "add", "tracked.md")
    log = recorder(tmp_path, monkeypatch)
    monkeypatch.chdir(project)

    assert tow.main(["--root", str(root), "search", "--json", "--body", "text"]) == 0

    vault_call, project_call = calls(log)
    assert vault_call["files"] == []
    assert sorted(project_call["files"]) == ["tagged.md", "tracked.md"]
    assert set(project_call["dictionary"]) == {"rag", "ranking"}
    assert "--tags-file" in project_call["args"]
    output = json.loads(capsys.readouterr().out)
    assert [source["source"] for source in output["sources"]] == ["vault", "project"]
    assert output["unavailable"] == [
        "project: 1 untracked or ignored document(s) not searched; tow project files lists them"
    ]


def test_source_limits_the_search_to_one_place(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    root, project = make_vault(tmp_path), make_project(tmp_path)
    log = recorder(tmp_path, monkeypatch)
    monkeypatch.chdir(project)
    for source in ("vault", "project"):
        tow.main(["--root", str(root), "search", "--json", "--body", "x", "--source", source])
    assert [call["args"][call["args"].index("--root") + 1] for call in calls(log)] == [str(root), str(project)]


def test_search_tags_passes_words_last(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    root = make_vault(tmp_path)
    log = recorder(tmp_path, monkeypatch)
    monkeypatch.chdir(root)
    tow.main(["search-tags", "--json", "vector", "db", "--limit", "5"])
    [call] = calls(log)
    assert call["args"][0] == "search-tags" and call["args"][-3:] == ["--", "vector", "db"]


def test_a_refused_condition_is_an_error_and_not_an_empty_result(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    recorder(tmp_path, monkeypatch, 2, "tag-ontology: Unknown tag rga. Try: rag.\n")
    monkeypatch.chdir(root)
    assert tow.main(["search", "--json", "--tags", "rga"]) == 2
    captured = capsys.readouterr()
    assert captured.out == "" and captured.err == "tow: Unknown tag rga. Try: rag.\n"


def test_a_cli_that_does_not_run_is_reported_as_unavailable(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    recorder(tmp_path, monkeypatch, 1, "npm error code ENOTFOUND")
    monkeypatch.chdir(root)
    assert tow.main(["search", "--json", "--body", "x"]) == 1
    output = json.loads(capsys.readouterr().out)
    assert output["sources"] == [] and output["unavailable"][0].startswith("vault: the tag-ontology CLI could not be")


def test_a_broken_dictionary_is_reported_with_its_message(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    fake_cli(tmp_path, monkeypatch, {"ok": False, "issues": [{"message": "cycle"}]})
    monkeypatch.chdir(root)
    assert tow.main(["search", "--json", "--body", "x"]) == 1
    assert json.loads(capsys.readouterr().out)["unavailable"] == ["vault: cycle"]


def test_search_reports_what_was_not_searched(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    recorder(tmp_path, monkeypatch)
    project = tmp_path / "repo"
    project.mkdir()
    monkeypatch.chdir(project)
    assert tow.main(["--root", str(root), "search", "--json", "--body", "x"]) == 1
    assert json.loads(capsys.readouterr().out)["unavailable"] == [
        f"project: {project.resolve()} has no .tow/config.json, so only the vault was searched; "
        "if the request covers this project, list its files with host file search"
    ]
    for folder in ("projects", "areas", "resources"):
        (root / folder).rmdir()
    monkeypatch.chdir(root)
    assert tow.main(["search", "--json", "--body", "x"]) == 1
    assert "search scope is empty" in json.loads(capsys.readouterr().out)["unavailable"][0]
    assert tow.main(["search", "--json", "--body", "x", "--source", "project"]) == 1
    assert "no project to search" in json.loads(capsys.readouterr().out)["unavailable"][0]


def test_search_without_a_condition_is_wrong_usage() -> None:
    with pytest.raises(SystemExit) as error:
        tow.main(["search"])
    assert error.value.code == 2


def test_a_vault_that_git_refuses_is_not_searched(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    git(root, "init")
    write_note(root, "projects/private.md", "secret")
    (root / ".gitignore").write_text("projects/private.md\n")
    log = recorder(tmp_path, monkeypatch)
    monkeypatch.chdir(root)
    config = (root / ".git/config").read_bytes()
    (root / ".git/config").write_bytes(b"[broken")
    assert tow.main(["search", "--json", "--body", "secret"]) == 1
    assert "vault was not searched" in capsys.readouterr().out
    (root / ".git/config").write_bytes(config)
    (root / ".git/index").write_bytes(b"broken")
    assert tow.main(["search", "--json", "--body", "secret"]) == 1
    assert "vault was not searched" in capsys.readouterr().out
    assert not log.exists()


def test_a_note_without_read_permission_does_not_stop_the_search(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    write_note(root, "projects/open.md", "text")
    write_note(root, "projects/closed.md", "text")
    git(root, "init")
    (root / "projects/folder").mkdir()
    write_note(root, "projects/folder/inside.md", "text")
    git(root, "add", ".")
    log = recorder(tmp_path, monkeypatch)
    monkeypatch.chdir(root)

    def access(path: Path, mode: int) -> bool:
        return path.name != "closed.md"

    see = os.stat

    def closed_folder(path: Any, *args: Any, **kwargs: Any) -> os.stat_result:
        if str(path).endswith("inside.md"):
            raise PermissionError(path)
        return see(path, *args, **kwargs)

    monkeypatch.setattr(os, "access", access)
    monkeypatch.setattr(os, "stat", closed_folder)
    assert tow.main(["search", "--json", "--body", "text"]) == 0
    assert calls(log)[0]["files"] == ["projects/open.md"]
    assert json.loads(capsys.readouterr().out)["unavailable"] == ["vault: no permission to read 2 document(s)"]


def test_a_vault_search_needs_no_temporary_folder(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def refuse(*_: object, **__: object) -> None:
        raise FileNotFoundError("No usable temporary directory found")

    root = make_vault(tmp_path)
    git(root, "init")
    write_note(root, "projects/open.md", "text\n")
    log = recorder(tmp_path, monkeypatch)
    monkeypatch.setattr("tempfile.TemporaryDirectory", refuse)
    monkeypatch.chdir(root)
    assert tow.main(["search", "--json", "--body", "x"]) == 0
    assert calls(log)[0]["files"] == ["projects/open.md"]


def test_the_plain_output_is_as_short_as_a_grep_and_json_has_the_rest(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    git(root, "init")
    documents: list[dict[str, Any]] = [
        {
            "path": "projects/a.md",
            "title": "a",
            "description": "d",
            "tags": ["rag"],
            "properties": {"x": 1},
            "match": "# a",
        },
        {
            "path": "projects/b.md",
            "title": "Other\u001b[31m\nname",
            "description": "about b",
            "tags": [],
            "properties": {},
            "match": "a line",
        },
    ]
    reply: dict[str, Any] = {"ok": True, "total": 12, "documents": documents, "next": [], "issues": []}
    fake_cli(tmp_path, monkeypatch, {}, {"search-docs": json.dumps(reply)})
    monkeypatch.chdir(root)

    assert tow.main(["search", "--body", "x"]) == 0
    assert capsys.readouterr().out.splitlines() == [
        f"vault: 12 found, 2 shown, under {root.resolve()}",
        "projects/a.md",
        "  d",
        "projects/b.md",
        "  Other [31m name | about b",
        "  > a line",
    ]
    assert tow.main(["search", "--body", "x", "--json"]) == 0
    assert json.loads(capsys.readouterr().out)["sources"][0]["documents"] == documents


def test_the_plain_output_offers_other_searches_as_options_to_run(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    git(root, "init")
    step = {"conditions": {"tags": "rag", "where": ["a=b c"]}, "total": 3, "because": "b"}
    reply: dict[str, Any] = {"ok": True, "total": 0, "documents": [], "next": [step], "issues": []}
    fake_cli(tmp_path, monkeypatch, {}, {"search-docs": json.dumps(reply)})
    monkeypatch.chdir(root)

    assert tow.main(["search", "--body", "x"]) == 1
    assert capsys.readouterr().out.splitlines() == [
        f"vault: 0 found, 0 shown, under {root.resolve()}",
        "  try: --tags=rag '--where=a=b c' (3: b)",
    ]


def test_the_plain_output_of_tags_names_their_neighbours(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    git(root, "init")
    tag = {
        "tag": "ann",
        "documents": 4,
        "aliases": ["근사 검색"],
        "broader": [{"tag": "search"}],
        "narrower": [{"tag": "hnsw"}],
        "related": [{"tag": "knn"}],
    }
    fake_cli(tmp_path, monkeypatch, {}, {"search-tags": json.dumps({"ok": True, "total": 1, "tags": [tag]})})
    monkeypatch.chdir(root)

    assert tow.main(["search-tags", "ann"]) == 0
    assert capsys.readouterr().out.splitlines()[1] == "ann 4 (근사 검색) broader: search; narrower: hnsw; related: knn"


def test_a_printed_path_can_be_opened_and_cannot_act_on_the_terminal(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    git(root, "init")
    kept = ["projects/two  spaces.md", "projects/no\u00a0break.md", "projects/\U0001f468\u200d\U0001f4bb.md"]
    paths = [*kept, "projects/a\nnot searched: x.md", "projects/\u202egnp.md"]
    documents = [{"path": path} for path in paths]
    reply: dict[str, Any] = {"ok": True, "total": 5, "documents": documents, "next": [], "issues": []}
    fake_cli(tmp_path, monkeypatch, {}, {"search-docs": json.dumps(reply)})
    monkeypatch.chdir(root)

    assert tow.main(["search", "--body", "x"]) == 0
    printed = capsys.readouterr().out.split("\n")[1:-1]
    assert printed[:3] == kept
    assert [json.loads(line) for line in printed[3:]] == paths[3:]


def test_a_suggested_search_runs_as_printed(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_vault(tmp_path)
    git(root, "init")
    given = [{"tags": "=rag"}, {"body": "-kernel 'n' \"a b\""}, {"body": "x" * 600}]
    steps = [{"conditions": one, "total": 1, "because": "b"} for one in given]
    reply: dict[str, Any] = {"ok": True, "total": 0, "documents": [], "next": steps, "issues": []}
    fake_cli(tmp_path, monkeypatch, {}, {"search-docs": json.dumps(reply)})
    monkeypatch.chdir(root)

    assert tow.main(["search", "--body", "x"]) == 1
    tries = [line.removeprefix("  try: ").rsplit(" (", 1)[0] for line in capsys.readouterr().out.splitlines()[1:]]
    assert [shlex.split(line) for line in tries] == [["--tags==rag"], ["--body=-kernel 'n' \"a b\""]]
    for line in tries:
        assert tow.main(["search", *shlex.split(line)]) == 1
