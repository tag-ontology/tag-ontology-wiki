<p align="center">
  <img src="../assets/icon.png" alt="TOW — Tag Ontology for Wiki" width="128" height="128">
</p>

<h1 align="center">TOW — Tag Ontology for Wiki</h1>

<p align="center">
  <a href="https://github.com/tag-ontology/tag-ontology-wiki/releases/latest"><img alt="TOW" src="https://img.shields.io/github/v/release/tag-ontology/tag-ontology-wiki?label=TOW&amp;color=D97757"></a>
  <a href="https://github.com/tag-ontology/tag-ontology-wiki"><img alt="Stars" src="https://img.shields.io/github/stars/tag-ontology/tag-ontology-wiki?style=flat&amp;label=Stars&amp;color=E3B341"></a>
  <a href="https://github.com/tag-ontology/tag-ontology-wiki/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/tag-ontology/tag-ontology-wiki/ci.yml?branch=main&amp;label=CI"></a>
  <a href="https://tag-ontology.github.io/docs/tow/installation/"><img alt="docs" src="https://img.shields.io/badge/docs-tag--ontology-8B5CF6"></a>
  <a href="../LICENSE"><img alt="license" src="https://img.shields.io/badge/license-Apache--2.0-blue"></a>
</p>

<p align="center"><a href="../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a></p>

에이전트가 **내** 태그와 카테고리를 쓰게 하는 플러그인입니다. 태그마다 다른 이름과 상하위 관계를 담은 사전 하나를 두고, 그 사전에서 태그를 추천하고, 그 사전으로 노트를 찾고, 본문은 한 글자도 건드리지 않고 frontmatter를 고칩니다. Obsidian 볼트와 모든 코딩 프로젝트에서, Claude Code·Codex·Google Antigravity로 쓸 수 있습니다.

> **버전:** 0.8.0.

## 왜 TOW를 만들었나요?

**사람과 AI가 같은 색인으로, 답 조각이 아니라 읽을 책을 찾습니다.** Tag Ontology 생태계는 문서를 청크로 자르거나 원문을 고쳐 쓰지 않고, **지도(개념 태그, 별칭, 설명, 계층 관계)**만 색인해 사람과 AI 에이전트가 같은 지도를 공유하는 것을 목표로 합니다([생태계 철학 보기](https://github.com/tag-ontology/tag-ontology/blob/main/docs/philosophy.md)).

TOW는 PARA 기반 Obsidian 볼트의 Inbox 정리를 자동화하면서 시작했습니다. LLM이 원문을 재작성해 작성자의 의도와 맥락을 훼손하지 않도록 원문과 기존 구조를 보존한 채 지식을 검색·관리하고, 외부 코딩 프로젝트와 연결하는 에이전트 스킬로 확장했습니다.

## 생태계에서의 역할

TOW는 Tag Ontology 생태계의 **AI 에이전트 클라이언트**로, Obsidian·VS Code에서 시각화하는 것과 같은 태그 사전 위에서 Claude Code·Codex·Google Antigravity가 결정론적 검색과 안전한 메타데이터/사전 작업을 수행하게 합니다.

| 저장소 | 역할 |
| --- | --- |
| [`tag-ontology`](https://github.com/tag-ontology/tag-ontology) | 공유 코어 라이브러리, CLI, `@tag-ontology/ui` 브라우저 그래프 엔진 |
| [`obsidian-tag-ontology`](https://github.com/tag-ontology/obsidian-tag-ontology) | Obsidian 플러그인 (데스크톱·모바일) — 볼트 태그 관리 및 인터랙티브 그래프 |
| [`vscode-tag-ontology`](https://github.com/tag-ontology/vscode-tag-ontology) | VS Code / Open VSX 확장 — 프로젝트 문서 및 연결된 Obsidian 볼트 지원 |
| **[`tag-ontology-wiki`](https://github.com/tag-ontology/tag-ontology-wiki)** *(이 저장소)* | **Claude Code · Codex · Google Antigravity용 TOW 에이전트 스킬** |

## 개요

같은 것을 `ML`, `machine-learning`, `기계학습`으로 제각각 적게 되고, 에이전트도 매번 새 태그를 지어냅니다. TOW는 사람과 에이전트가 함께 쓸 기준을 하나로 만듭니다.

- **태그 사전**: 태그마다 설명, 다른 이름, 상하위 관계를 적습니다. 에이전트는 새 태그를 제안하기 전에 먼저 사전을 찾아보고, 동의했을 때만 새로 등록합니다.
- **카테고리 사전**(선택): `ai/rag`처럼 노트가 어디에 속하는지 정합니다.
- **frontmatter의 나머지는 자유입니다.** TOW는 어떤 속성으로든 노트를 찾고, 요청한 것만 바꿉니다. 지금 쓰는 폴더와 속성 그대로 쓸 수 있습니다.

다른 도구가 잘하는 일은 맡깁니다. 노트 이동과 링크 점검은 Obsidian CLI, 정확한 낱말 찾기는 `grep`, 글쓰기와 서식은 에이전트의 몫입니다. 규칙과 써 볼 만한 양식은 [노트 관리법](../docs/ko/methodology.md)에 있습니다.

패키지는 스킬, 공통 규약, 에이전트용 명령 `tow`([`scripts/tow.js`](../scripts/tow.js))로 구성됩니다. `tow`는 노트와 프로젝트 문서를 찾고, 분류 규칙을 검사하고, 패키지에 들어 있는 [`tag-ontology`](https://github.com/tag-ontology/tag-ontology)로 태그 사전을 읽고 바꿉니다. 모델과 파일 도구는 에이전트 호스트가 제공합니다.

[Obsidian 플러그인](https://github.com/tag-ontology/obsidian-tag-ontology)이나 [VS Code 확장](https://github.com/tag-ontology/vscode-tag-ontology)을 함께 사용하면, TOW로 관리하는 같은 태그 계층을 인터랙티브 그래프로 시각화하고 편집할 수 있습니다.

```text
tag-ontology              사전 검증·조회·변경, 노트 파싱
      ▲  scripts/tow.js 안에 포함
tow (이 플러그인)          vault 규약 검사, 에이전트 스킬
      ▲  Claude Code / Codex / Antigravity
사용자의 Obsidian vault & 코딩 프로젝트
```

## 스킬

| 스킬 | 이런 때 사용 | 바뀌는 것 |
| --- | --- | --- |
| `tow-setup` | 볼트 설정, 프로젝트와 연결, 다른 에이전트에도 TOW 설치 | 동의한 설정 |
| `tow-frontmatter` | 태그·카테고리·다른 속성의 추천, 추가, 변경, 검사. 프로젝트 문서에 태그 달기 | 고른 값만. 노트 본문과 프로젝트 문서는 바꾸지 않음 |
| `tow-dictionary` | 태그의 등록, 이름 변경, 합치기, 조회. 카테고리 등록 | 사전, 그리고 이름이 바뀐 태그를 쓰는 노트의 frontmatter |
| `tow-query` | 볼트와 현재 프로젝트에서 주제·태그·속성·낱말로 노트 찾기 | 없음 |
| `tow-send-vault` | 프로젝트 문서를 볼트의 새 노트로 보내기 | 고른 내용 그대로 노트 하나를 만듦 |

Claude Code에서는 `/tow:tow-query`, Codex에서는 `$`나 `/skills`로 `tow-query`, Antigravity에서는 `/tow-query`를 선택합니다.

## 본문은 그대로입니다

`tow set`은 지정한 값만 바꾸고, 저장하기 전에 노트의 나머지를 바이트 단위로 비교합니다. 커밋하지 않은 수정이 있는 노트도 마찬가지입니다. Claude Code에서는 태그와 사전 스킬이 요청이 끝날 때까지 편집 도구를 막습니다. 본문을 고쳐 달라고 따로 요청하면 평소처럼 고칩니다.

완전한 잠금은 아닙니다. 지시를 어긴 에이전트가 셸 명령으로 파일을 바꿀 수는 있으므로 Git이나 백업은 계속 쓰는 것이 좋습니다.

## 요구 사항

- 플러그인을 지원하는 Claude Code, Codex 또는 Google Antigravity
- Git (GitHub에서 설치할 때 사용)
- Node.js 22.18 이상
- Obsidian CLI는 선택 사항입니다. 활성화와 실행 중인 앱의 대상 vault 접근이 필요하며, 사용할 수 없으면 파일 검색으로 보완합니다.
- Python 3.10 이상 (검색, 설치, 업데이트를 뺀 명령에 필요, 표준 라이브러리만 사용)

스킬은 지정한 vault 파일을 읽고 승인한 변경만 적용합니다. 열린 노트 내용은 에이전트 호스트의 모델·개인정보 설정에 따라 처리됩니다. TOW 자체 서버는 없으며, 명령을 실행할 때 아무것도 내려받지 않고 파일 접근은 호스트가 제어합니다.

## GitHub에서 설치

공개 저장소에서 바로 설치합니다. 공식 디렉터리 등록은 선택 사항입니다. 아래 명령은 `main`을 사용하며, 설치 후 호스트에서 새 세션을 시작합니다. 설치 확인·vault 설정·업데이트는 [설치 및 문제 해결 가이드](../docs/installation.md)(영어)를 따르세요.

### Claude Code

```text
/plugin install tow --marketplace tag-ontology/tag-ontology-wiki
```

Claude Code 2.1.275 미만:

```text
/plugin marketplace add tag-ontology/tag-ontology-wiki
/plugin install tow@tag-ontology-wiki
```

### Codex

셸에서 실행합니다.

```bash
codex plugin marketplace add tag-ontology/tag-ontology-wiki --ref main
codex plugin add tow@tag-ontology-wiki
```

### Antigravity

셸에서 실행한 뒤 새 Antigravity 세션을 시작합니다.

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

## 업데이트

터미널에서 호스트에 맞는 명령을 실행한 뒤 새 세션을 시작합니다.

**Claude Code:**

```bash
claude plugin update tow@tag-ontology-wiki
```

**Codex:**

```bash
codex plugin marketplace upgrade tag-ontology-wiki
codex plugin add tow@tag-ontology-wiki
```

**Antigravity:** 같은 소스에서 다시 설치합니다.

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

호스트의 플러그인 목록·상세 정보 명령으로 설치된 버전을 확인합니다. 호스트별 동작과 확인 절차는 [업데이트 및 문제 해결](../docs/installation.md#update)(영어)을 참고하세요.

## 처음 사용하기

vault 유지 관리만 할 때는 vault를 호스트 작업 폴더로 엽니다. vault의 TOW 파일은 보이는 `tow/`에, 외부 프로젝트 메타데이터는 프로젝트 `.tow/`에 둡니다. 프로젝트에서 사용할 때는 프로젝트를 열고 `tow-setup`을 선택해 vault 연결과 프로젝트 메타데이터를 설정합니다. 새 프로젝트 세션에서 `tow-query`를 선택하고 다음처럼 요청합니다.

```text
내 vault는 /절대/경로/vault야. RAG 관련 프로젝트 노트를 category와 개념 태그로
찾아줘. 대체된 문서는 제외하고, 현재 프로젝트와 연결된 vault를 모두 검색해.
요약할 노트를 먼저 읽고 출처·경로·일치 이유·개수를 알려줘. 파일은 수정하지 마.
```

프로젝트 등록이나 사전 없이도 검색할 수 있지만, 프로젝트 태깅에는 `.tow/` 메타데이터가 필요합니다. 개인 연결은 `$TOW_VAULT` 또는 `~/.tow/config.json`에 저장하며 프로젝트 파일에는 기록하지 않습니다. 현재 디렉터리가 vault 안에 있으면 그 vault가 개인 연결보다 우선하며, 명시적으로 선택하려면 `--root`를 사용합니다. vault 안에서 실행한 검색은 해당 vault만 대상으로 합니다. vault 구성을 위해 `tow-setup`을 선택하면 PARA 사용 여부를 묻고 기존 구조·스키마를 보존합니다. 새 vault 설정은 `tow/config.json`에 저장되며, 기존 `.tow/` 및 0.4.x vault도 `tow/`로 이관하기 전까지 계속 읽을 수 있습니다. 이관 시 기존 Markdown 규칙 문서는 `tow/tags.md` / `tow/categories.md`로 옮겨지며, 기존 파일을 삭제한 뒤에는 해당 파일을 가리키는 노트 링크를 업데이트해야 합니다. [설정 가이드](../docs/installation.md#configure-the-vault)와 [프로젝트 연결 안내](../docs/installation.md#connect-a-vault-to-a-project)를 참고하세요.

## CLI와 설치 점검

에이전트는 `tow` 명령을 씁니다. `tow-setup`에서 한 번 등록하면 항상 설치된 플러그인을 실행하므로, 플러그인을 업데이트하면 명령도 함께 바뀝니다. `tow install`은 다른 에이전트에도 TOW를 설치하고 `tow update`는 모든 에이전트의 TOW를 업데이트합니다. 둘 다 `--apply`를 붙이기 전에는 할 일만 보여 줍니다. 등록하지 않아도 `node <plugin>/scripts/tow.js`로 똑같이 쓸 수 있습니다. 명령 목록은 `tow help`에 있습니다. 프로젝트 명령은 프로젝트에서 실행하고, 볼트를 지정할 때는 `--root <vault>`를 씁니다.

TOW 0.8.0과 `tag-ontology` 0.8.0 모두 `doctor` 명령은 없습니다. 먼저 다음을 확인합니다.

```bash
python3 --version
node --version
tow --version
```

이후 [설치 점검 절차](../docs/ko/installation.md#설정-점검하기)를 따라 확인하세요. `tow check`는 사전에 없는 태그와 카테고리를 알려 줍니다. 사전이 없는 볼트가 오류는 아닙니다.

## 문서

- [설치·vault 설정·문제 해결](../docs/ko/installation.md)
- [노트 관리법](../docs/ko/methodology.md)
- [평가와 검증 한계](../docs/evaluation.md)

상세 안내는 영어로 관리하며, 한국어판은 [`docs/ko/`](../docs/ko)에 있습니다.

## 기여하기

버그 제보, 범위를 좁힌 수정, 문서 개선, 번역 교정을 환영합니다. 개발 환경·검사 방법·스킬 참조 문서와 독자용 번역의 구분은 [CONTRIBUTING.md](../CONTRIBUTING.md)를 참고하세요. 버그 제보와 기능 제안에는 [Issue 양식](https://github.com/tag-ontology/tag-ontology-wiki/issues/new/choose)을 사용합니다.

## 후원

TOW는 무료 오픈 소스입니다. 시간을 아껴 줬다면 [커피 한 잔](https://buymeacoffee.com/namhyunko)을 선물해 주셔도 좋습니다.

## 라이선스

[Apache-2.0](../LICENSE)
