import json
import re
from pathlib import Path

ROOT = Path(__file__).parents[1]
LANGUAGES = {"ko", "zh-CN", "zh-TW", "ja", "es", "fr"}
COMMAND_PREFIXES = ("/plugin", "codex ", "agy ", "claude ", "python3 ")


def test_readme_translations_keep_the_same_install_and_update_commands() -> None:
    source = (ROOT / "README.md").read_text()
    translations = list((ROOT / "readme").glob("README.*.md"))
    assert {path.name for path in translations} == {f"README.{language}.md" for language in LANGUAGES}
    commands = re.findall(r"```(?:bash|text)\n(.*?)\n```", source, re.DOTALL)
    commands = [block for block in commands if block.startswith(COMMAND_PREFIXES)]
    skills = re.findall(r"^\| `(tow-[a-z-]+)`", source, re.MULTILINE)
    for path in translations:
        text = path.read_text()
        blocks = re.findall(r"```(?:bash|text)\n(.*?)\n```", text, re.DOTALL)
        assert [block for block in blocks if block.startswith(COMMAND_PREFIXES)] == commands, path
        assert re.findall(r"^\| `(tow-[a-z-]+)`", text, re.MULTILINE) == skills, path


def test_public_documentation_links_resolve_inside_the_repository() -> None:
    documents = [
        ROOT / "README.md",
        ROOT / "CONTRIBUTING.md",
        ROOT / "docs/installation.md",
        ROOT / "docs/usage.md",
        ROOT / "docs/reference.md",
        ROOT / "docs/troubleshooting.md",
        ROOT / "docs/faq.md",
        ROOT / "docs/architecture.md",
        ROOT / "docs/development.md",
        ROOT / "docs/ko/installation.md",
        ROOT / "docs/ko/usage.md",
        ROOT / "docs/ko/reference.md",
        ROOT / "docs/ko/troubleshooting.md",
        ROOT / "docs/ko/faq.md",
        ROOT / "docs/ko/architecture.md",
        ROOT / "docs/ko/development.md",
        ROOT / "docs/ko/methodology.md",
        ROOT / "docs/ko/evaluation.md",
        ROOT / "docs/methodology.md",
        *(ROOT / "skills").rglob("*.md"),
        *(ROOT / "readme").glob("*.md"),
    ]
    for document in documents:
        for href in re.findall(r"\[[^\]]+\]\(([^)]+)\)", document.read_text()):
            if href.startswith(("https://", "http://", "#")):
                continue
            target = (document.parent / href.split("#", 1)[0]).resolve()
            assert target.is_relative_to(ROOT), (document, href)
            assert target.exists(), (document, href)


def test_links_to_headings_of_the_guides_exist() -> None:
    def anchors(document: Path) -> set[str]:
        headings = re.findall(r"(?m)^#+ (.+)$", document.read_text(encoding="utf-8"))
        return {re.sub(r"[^\w\- ]", "", heading.lower()).replace(" ", "-") for heading in headings}

    documents = [ROOT / "README.md", *(ROOT / "readme").glob("*.md"), *(ROOT / "skills").rglob("*.md")]
    documents += [*(ROOT / "docs").glob("*.md"), *(ROOT / "docs/ko").glob("*.md")]
    for document in documents:
        for path, anchor in re.findall(r"\]\(([^)#:]*\.md)?#([^)]+)\)", document.read_text(encoding="utf-8")):
            target = (document.parent / path).resolve() if path else document
            assert anchor in anchors(target), (document, path, anchor)


def test_starter_manuals_do_not_create_obsidian_tagged_notes() -> None:
    for name in ("tags.md", "categories.md"):
        content = (ROOT / "scripts/starters" / name).read_text()
        assert not content.startswith("---\n"), name
        assert not re.search(r"(?m)^tags\s*:", content), name


def test_tow_query_searches_again_and_opens_few_notes() -> None:
    text = (ROOT / "skills/tow-query/SKILL.md").read_text()
    for condition in ("--body", "--tags", "--about", "--title", "--where", "--path"):
        assert f"`{condition} " in text, condition
    assert "after five searches" in text and "a search from `next`" in text
    assert "do not run `rg` or a dictionary grep before it" in text
    assert "unless the user names only one of them" in text
    assert "only when the request names a category" in text
    assert "do not open or grep the tag dictionary" in text
    assert "rg -l" in text
    assert "Never search `tow/` or `.tow/`" in text
    assert "open at most five notes" in text
    assert "until one is confirmed" in text
    assert "of every note you report as meeting them" in text


def test_no_skill_or_guide_uses_the_old_query_prefixes() -> None:
    current = [ROOT / "docs/methodology.md", ROOT / "docs/ko/methodology.md", *(ROOT / "skills").rglob("*.md")]
    for path in current:
        assert not re.search(r"`(tag|text|title|heading|category):", path.read_text(encoding="utf-8")), path


def test_every_readme_edition_names_the_released_version() -> None:
    version = json.loads((ROOT / "plugin.json").read_text(encoding="utf-8"))["version"]
    for path in [ROOT / "README.md", *sorted((ROOT / "readme").glob("README.*.md"))]:
        text = path.read_text(encoding="utf-8")
        named = set(re.findall(r"\b0\.\d+\.\d+\b", text.split("\n## ", 1)[0])) | set(
            re.findall(r"TOW (\d+\.\d+\.\d+)", text)
        )
        assert named == {version}, f"{path.name}: {sorted(named)}"
