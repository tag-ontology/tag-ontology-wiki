# 레퍼런스: 스킬과 명령

에이전트가 고르는 스킬, 스킬이 실행하는 명령, 파일의 위치입니다. 무엇을 태그로 달고 스킬이 어떤 규칙을 지키는지는 [노트 관리법](methodology.md)에 있습니다.

## 스킬

| 스킬 | 이런 때 사용 | 바뀌는 것 |
| --- | --- | --- |
| `tow-setup` | 볼트 설정, 프로젝트와 연결, 프로젝트 등록, 다른 에이전트에 TOW 설치 | 동의한 설정 |
| `tow-frontmatter` | 태그·카테고리·다른 속성의 추천, 추가, 변경, 검사. 프로젝트 문서에 태그 달기 | 고른 값만. 노트 본문과 프로젝트 문서는 바꾸지 않음 |
| `tow-dictionary` | 태그 등록, 이름 변경, 합치기, 조회. 카테고리 등록. 프로젝트의 태그 가져오기 | 사전, 그리고 이름이 바뀌거나 합쳐진 태그를 쓰는 노트의 frontmatter |
| `tow-query` | 주제·태그·속성·폴더·낱말로 노트와 프로젝트 문서 찾기 | 없음 |
| `tow-send-vault` | 프로젝트 내용을 볼트의 새 노트로 보내기 | 고른 내용 그대로 새 노트 하나 |

## `tow` 명령

| 명령 | 하는 일 |
| --- | --- |
| `tow search`, `tow search-tags` | 노트와 문서, 또는 태그를 찾습니다. `--json`은 자세한 내용을 모두 보여 줍니다 |
| `tow set <노트>… --add/--remove/--set 이름=값` | frontmatter 값을 바꿉니다. 프로젝트에서는 문서의 태그를 `.tow/`에 적습니다 |
| `tow check [노트나 폴더]` | 사전에 없는 태그와 카테고리, 별칭, 두 번 적힌 태그, 읽을 수 없는 frontmatter를 알려 줍니다. 프로젝트에서는 바뀌거나 옮겨진 문서와, 볼트에서 이름이 바뀐 태그를 알려 줍니다 |
| `tow dict show/add/edit/rename/merge/remove/import/category` | 사전을 보고 바꿉니다 |
| `tow project init/files` | 프로젝트를 등록하고, 문서를 Git 상태별로 보여 줍니다 |
| `tow send <초안> <위치> --source <원문>` | 볼트에 노트를 만듭니다 |
| `tow connect`, `tow config`, `tow init`, `tow migrate` | 볼트의 연결, 설정, 파일 |
| `tow install`, `tow update`, `tow uninstall` | `tow` 명령과 모든 에이전트의 TOW |

파일을 바꾸는 명령은 `--apply`를 붙이기 전까지 할 일만 보여 줍니다. `tow help <명령>`에 자세한 설명이 있습니다. 종료 코드: 0은 찾았거나 끝냄, 1은 찾지 못했거나 문제를 알림, 2는 잘못된 사용이나 설정입니다.

`lint`, `find`, `lookup`, `verify-body`, `category add`, `project tag`, `ontology`는 0.8.0 전의 이름입니다. 아직 동작하지만 0.9.0에서 없어지므로 `check`, `search`, `set`, `dict`를 쓰세요.

## 아키텍처와 `tow` 명령

```text
tag-ontology core         dictionary checks, queries, edits, note parsing
      ▲  built into the plugin
tow                       search, vault convention checks, projects, installation
      ▲  Claude Code / Codex / Antigravity
your Obsidian vault & coding projects
```

- **`tow`:** `scripts/tow.js` 파일 하나이며 Node.js 22.18 이상에서 실행됩니다. `tow help`는 명령 목록을, `tow help <명령>`은 옵션을 보여 줍니다. 검색, 설치, 업데이트는 여기서 처리하고, 나머지 명령은 아직 Python 3.10 이상 표준 라이브러리만 쓰는 `scripts/tow.py`에서 실행됩니다.
- **등록:** `tow install --apply`는 `~/.local/bin`에 작은 실행 파일을 둡니다(`tow`, Windows에서는 `tow.cmd`도). 이 파일은 Claude Code, Codex, Antigravity에 설치된 TOW 가운데 가장 새로운 것을 실행합니다. `TOW_HOME=<폴더>`로 다른 사본을 실행할 수 있습니다. `tow uninstall --apply`로 지웁니다.
- **에이전트:** `tow install`과 `tow update`는 각 에이전트의 공식 플러그인 명령을 실행하며, 먼저 보여 줍니다. `--agents claude,codex,antigravity` 또는 `none`으로 고릅니다.
- **코어:** `tag-ontology` 0.8.0이 플러그인에 들어 있습니다. `TOW_TAG_ONTOLOGY`를 지정하면 Python 명령이 다른 빌드를 씁니다.

## 주요 파일 및 저장 위치

| 경로 / 변수 | 범위 | 용도 |
| --- | --- | --- |
| `tow/config.json` | 볼트 | 볼트 TOW 설정(Obsidian Sync와 호환되는 보이는 폴더) |
| `tow/tag-dictionary.json` | 볼트 | 공유 SKOS 스타일 개념 태그 사전 |
| `.tow/config.json` | 프로젝트 | 선택적 프로젝트 범위 설정(`docs`, `exclude`) |
| `.tow/tag-dictionary.json` | 프로젝트 | 프로젝트 로컬 개념 사전 |
| `.tow/documents.json` | 프로젝트 | 원본 파일을 수정하지 않고 프로젝트 문서에 태그를 연결하는 오버레이 |
| `~/.tow/config.json` / `$TOW_VAULT` | 개인 | 코딩 프로젝트에서 개인 Obsidian 볼트를 가리키는 로컬 포인터 |
