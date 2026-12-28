# 레퍼런스: 스킬, 헬퍼 CLI 및 규약

**TOW(Tag Ontology for Wiki)**의 전체 스킬 색인과 파일·헬퍼 레퍼런스입니다. 스킬이 실행 시 직접 읽는 정확한 규칙은 [방법론](methodology.md)과 [레시피](../recipe.md)를 참고하세요.

## 전체 12개 에이전트 스킬

| 스킬 | 분류 | 사용 시점 | 쓰기 동작 |
| --- | --- | --- | --- |
| `tow-setup` | 설정 | 볼트 설정, 프로젝트용 볼트 연결 또는 `.tow/` 프로젝트 메타데이터 등록 | 먼저 구조를 확인하고 승인된 `tow/`·`.tow/` 또는 개인 연결 설정만 기록합니다. |
| `tow-query` | 검색 | 개념, 속성, 태그, 폴더, 텍스트로 볼트 및/또는 프로젝트 문서 검색 | 읽기 전용. `tow search`로 찾고 필요하면 다시 검색하며, 답변에 설명하는 노트만 엽니다. |
| `tow-send-vault` | 크로스 프로젝트 | 선택한 프로젝트 내용을 연결된 Obsidian 볼트에 새 노트로 전송 | 승인 후 새 노트를 생성하며 기본적으로 선택한 본문을 원문 그대로 보존합니다. |
| `tow-tag-suggest` | 태깅 | 볼트 노트 또는 프로젝트 문서에 개념 태그 추천 | 사용자가 선택한 추가·제거만 적용합니다(프로젝트는 `.tow/` 오버레이 사용). |
| `tow-tag-sync` | 온톨로지 | 사전과 태그 정합성 맞추기, 별칭 정리, 프로젝트 개념 가져오기 | 변경 사항을 먼저 제안하고 승인된 사전·태그 업데이트만 적용합니다. |
| `tow-classify` | 메타데이터 | 카테고리 등록, 노트 재분류 또는 레거시 분류 필드 변환 | 등록·변환에 승인이 필요하며 기존 노트 소급 수정은 별도로 선택합니다. |
| `tow-check` | 검증 | frontmatter, Markdown, 수식, 코드, 표, 링크 점검 | 기본적으로 보고만 수행하며 선택한 안전한 구문 수정은 본문 의미를 보존합니다. |
| `tow-link` | 연결 | 기존 제목·별칭 언급 위치에 Obsidian 위키링크 추가 | 승인된 첫 언급만 연결하고 표시된 문구를 그대로 보존합니다. |
| `tow-review` | 리뷰 | 도메인의 소유권, 중복, 누락된 허브, 비대한 노트 점검 | 사용자가 구체적인 후속 워크플로를 선택하기 전까지 읽기 전용입니다. |
| `tow-ingest` | 사후 관리 | 인박스 캡처나 출처 노트를 선택한 목적지로 정리 | 원문 그대로 이동이 기본이며 메타데이터·재작성·파생은 명시적 선택이 필요합니다. |
| `tow-edit` | 사후 관리 | 사용자 템플릿·규칙에 따라 빈 절 채우기 또는 선택한 내용 재구성 | 명시적인 규칙이나 사용자 승인 없이 본문을 재작성하지 않습니다. |
| `tow-merge` | 사후 관리 | 중복 노트 병합, 기준(canonical) 노트 선정 또는 비대한 노트 분할 | 원문 그대로 이전이 기본이며 요약이나 폐기에는 별도 확인이 필요합니다. |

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

## 정규 런타임 규약 문서

- [볼트 규약 및 헬퍼 명령 (`methodology.md`)](methodology.md)
- [선택적 정리 레시피 (`recipe.md`)](../recipe.md)
- [내용 보존 계약 (`preservation.md`)](preservation.md)
- [선택적 사후 관리 규칙 (`post-curation.md`)](post-curation.md)
- [평가 및 검증 한계 (`evaluation.md`)](evaluation.md)
