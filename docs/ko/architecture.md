# 아키텍처

**TOW(`tag-ontology-wiki`)**는 호스트 독립적인 에이전트 스킬, 정규 런타임 정책 문서, 그리고 `tag-ontology` 코어가 들어 있는 결정론적 명령 `tow`를 결합한 구조입니다.

## 계층별 실행 흐름

```text
Agent Host (Claude Code · Codex · Google Antigravity)
  │  loads plugin manifest (.claude-plugin/ · .agents/plugins/ · plugin.json)
  ▼
skills/<skill>/SKILL.md
  │  reads canonical runtime contracts directly from docs/:
  │  • docs/methodology.md   (scope, tow search, helper path resolution)
  │  • docs/recipe.md        (optional PARA / classification / ontology recipe)
  │  • docs/preservation.md  (snapshot + verify-body contract)
  │  • docs/post-curation.md (opt-in aftercare boundaries)
  ▼
tow  (~/.local/bin/tow runs the newest installed plugin; or node <plugin>/scripts/tow.js)
  │  scripts/tow.js: search, install, update; the tag-ontology core is built in
  │  • vault & project scope resolution (tow/ vs .tow/ vs ~/.tow/config.json)
  │  • unified `tow search` (tags + properties + titles + text, ranked by the core)
  ▼  the other commands, until they are in tow.js too
scripts/tow.py  (Python 3.10+ stdlib only)
  │  • byte-exact `verify-body` snapshot verification
  │  • classification lint, project metadata & starter templates
  ▼  node scripts/tag-ontology.js … --json
tag-ontology command
  │  deterministic note parsing, hierarchy roll-up, dictionary validation & plan/apply
  ▼
Obsidian Vault (tow/)  +  Coding Project (.tow/, source files untouched)
```

## 핵심 아키텍처 특성

1. **결정론적 코어와 모델 판단의 분리:** LLM은 사용자 의도를 해석하고 후보 개념을 선택하며 결과를 설명합니다. 결정론적 코드(`tow` + `tag-ontology` 코어)는 계층 롤업, 불리언 `AND`/`OR`/`NOT` 매칭, 바이트 단위 본문 검증을 실행합니다.
2. **코드로서의 런타임 문서:** `docs/methodology.md`, `docs/recipe.md`, `docs/preservation.md`, `docs/post-curation.md`는 스킬이 실행 시 직접 읽는 문서입니다. `docs/` 바로 아래에 경로를 안정적으로 유지하는지 `tests/test_packaging.py`가 검증합니다.
3. **카드로 고르고 조금만 열기:** `tow-query`는 `tow search`로 볼트와 프로젝트를 검색하고, 노트 카드가 맞지 않으면 다시 검색하며, 답변에 필요한 노트만 열어 전체 볼트 스캔이나 임베딩 파이프라인을 피합니다.
4. **실행할 때 내려받지 않음:** 명령에 필요한 것이 모두 플러그인에 들어 있습니다. 검색은 파일을 쓰지 않고 네트워크도 쓰지 않아 읽기 전용 샌드박스에서도 됩니다. `scripts/tow.js`와 `scripts/tag-ontology.js`는 `cli/`에서 빌드해 커밋하며, 소스와 다르면 CI가 실패합니다.
5. **어디서나 같은 버전:** 등록된 `tow`에는 기능이 없습니다. 에이전트에 설치된 TOW 가운데 가장 새로운 것을 실행하므로 스킬과 명령이 어긋나지 않고, 업데이트한 뒤 다시 등록할 필요도 없습니다.

로컬 테스트와 기여자 규칙은 [개발 가이드](development.md)와 [평가](evaluation.md)를 참고하세요.
