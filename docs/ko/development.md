# 개발 가이드

이 가이드는 **TOW(`tag-ontology-wiki`)**의 로컬 개발, 테스트, 스킬 작성 방법을 다룹니다. Pull Request 및 릴리스 지침은 [CONTRIBUTING.md](../../CONTRIBUTING.md)를 참고하세요.

## 사전 요구 사항

- **Git**
- **Python:** `3.10` 이상(`scripts/tow.py`는 표준 라이브러리만 사용)
- **[uv](https://docs.astral.sh/uv/getting-started/installation/):** 개발 의존성(`ruff`, `pyright`, `pytest`) 관리용
- **Node.js `22.18+`** 및 npm: `scripts/tow.js`의 소스인 `cli/`와 통합 테스트에 필요

## 환경 구성 및 검증

```bash
git clone https://github.com/tag-ontology/tag-ontology-wiki.git
cd tag-ontology-wiki
uv sync --locked
uv run ruff check
uv run ruff format --check
uv run pyright
uv run pytest
```

### `tow` 명령 (`cli/`)

에이전트는 저장소를 그대로 설치하므로, `cli/`에서 빌드한 `scripts/tow.js`와 `scripts/tag-ontology.js`도 커밋합니다. TypeScript 소스를 고친 뒤 빌드해서 함께 커밋하세요.

```bash
cd cli
npm ci
npm run build   # ../scripts/tow.js와 ../scripts/tag-ontology.js를 만듦
npm run check   # 타입, 그리고 커밋된 파일이 소스에서 빌드한 것과 같은지
npm test
```

작업 중인 저장소를 어디서나 쓰려면 `TOW_HOME=/path/to/tag-ontology-wiki tow …`로 실행합니다. Python 명령에서 코어의 다른 빌드를 쓰려면 이렇게 합니다.

```bash
TOW_TAG_ONTOLOGY="node /absolute/path/to/tag-ontology/packages/tag-ontology/dist/cli/main.js" uv run pytest
```

모든 테스트는 `tests/fixtures/vault`를 임시 디렉터리로 복사해 실행합니다. 개인 Obsidian 볼트를 테스트 대상으로 지정하지 마세요.

## 저장소 구조

| 경로 | 역할 |
| --- | --- |
| `skills/` | 12개 스킬의 `SKILL.md` 정의 및 스킬 자산 |
| `cli/` | `tow`의 TypeScript 소스와 테스트 |
| `scripts/` | 플러그인이 실행하는 파일: 빌드된 `tow.js`와 `tag-ontology.js`, `tow install`이 등록하는 `launcher.js`, `tow.py`와 모듈, 시작용 템플릿 |
| `docs/methodology.md`, `recipe.md`, `preservation.md`, `post-curation.md` | **런타임 스킬 입력 문서** — 경로와 상대 링크를 안정적으로 유지해야 합니다. |
| `docs/installation.md`, `usage.md`, `reference.md`, `development.md` | 사람이 읽는 표준화된 문서 |
| `readme/` | `README.md`의 다국어 번역본(`ko`, `zh-CN`, `zh-TW`, `ja`, `es`, `fr`) |
| `tests/` | 단위, 패키징, 문서, CLI 통합 테스트 |
| `plugin.json`, `.claude-plugin/`, `.antigravity-plugin/`, `.agents/plugins/` | 호스트 플러그인 및 마켓플레이스 매니페스트 |

## 주요 기여자 제약 사항

- **런타임 문서 경로 안정성 유지:** 스킬은 실행 시 `docs/methodology.md`, `docs/recipe.md`, `docs/preservation.md`, `docs/post-curation.md`를 직접 읽으며, `methodology.md`는 `docs/` 위치를 기준으로 플러그인 루트를 계산합니다.
- **README 번역본 동기화 유지:** `tests/test_documentation.py`는 모든 `readme/README.<lang>.md` 번역본이 동일한 설치·업데이트 명령, 스킬 표, 유효한 상대 링크를 유지하는지 검증합니다.
- **합성 픽스처로 스킬 동작 검증:** 자동화된 Python 검사만으로는 LLM이 프롬프트 규칙을 따르는지 증명할 수 없습니다. 스킬 지침을 수정할 때는 [평가](evaluation.md)와 [보존 평가](../preservation-evaluation.md) 절차를 따르세요.
