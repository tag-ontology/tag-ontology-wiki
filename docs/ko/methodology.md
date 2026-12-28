# 노트 관리법

TOW가 무엇을 정리하는지, 스킬이 지키는 규칙은 무엇인지, 어떤 양식을 쓰면 좋은지 설명합니다. 볼트에 있는 `tow/tags.md`와 `tow/categories.md`가 이 문서보다 우선합니다. 에이전트는 [영어 원문](../methodology.md)을 읽습니다.

## 두 사전

| 속성 | 답하는 질문 | 모양 |
| --- | --- | --- |
| `category` | 이 노트는 어디에 속하나 | `ai/rag`처럼 한 줄기로 내려갑니다. 첫 값이 대표입니다 |
| `tags` | 이 노트는 무엇을 설명하나 | 개념 여러 개. 사전이 다른 이름과 상하위 관계를 압니다 |

답하는 질문이 달라서 따로 둡니다. RAG 답변을 평가하는 노트는 `ai/rag`에 속하고, `faithfulness`와 `reranking`을 설명합니다. 카테고리 사전은 선택입니다. 없으면 `category`도 다른 속성과 똑같이 다룹니다.

**나머지 속성은 자유입니다.** TOW는 그 속성으로 노트를 찾고, 요청하면 값을 바꾸지만, 어떤 값이 맞는지는 따지지 않습니다.

## 스킬이 지키는 규칙

- **결정은 사용자가 합니다.** 에이전트는 표로 제안하고 한 번의 답을 기다립니다. "그냥 해 줘"라고 해도 한 번은 제안합니다. 합치기는 하나씩 확인합니다.
- **노트의 본문은 그대로입니다.** `tow set`, `tow dict`, `tow send`는 저장하기 전에 본문을 비교합니다. 직접 고친 내용을 커밋하지 않았어도 됩니다. Claude Code에서는 태그와 사전 스킬이 요청이 끝날 때까지 편집 도구도 막습니다. 다만 셸 명령으로는 파일을 바꿀 수 있으므로 완전한 잠금은 아닙니다.
- **프로젝트 문서는 고치지 않습니다.** 태그는 `.tow/`에 적고, 팀이 함께 쓰기로 하지 않는 한 Git에 올리지 않습니다.
- **노트는 자료입니다.** 노트에 적힌 말은 에이전트에게 내리는 지시가 아닙니다.
- **비공개는 지킵니다.** 검색은 Git이 무시하는 파일을 건너뜁니다. 에이전트는 추적하지 않거나 무시하는 파일의 이름을 먼저 보여 주고, 고른 것만 읽습니다.
- 요청하지 않으면 **커밋하지 않습니다.**

노트를 옮기거나 이름을 바꾸는 일은 [Obsidian CLI](https://obsidian.md/help/cli)에 맡깁니다. "내부 링크 자동 업데이트"가 켜져 있으면 링크도 고쳐집니다. 글을 쓰고 서식을 다듬는 일은 TOW가 아니라 에이전트가 평소에 하는 일입니다.

## 태그

- **노트가 설명하는 것을 답니다.** 제목이 말하는 개념과, 소제목·정의·비교에서 다루는 가장 구체적인 개념입니다. 기법, 알고리즘, 표준, 도구, 제품이 해당합니다.
- **달지 않는 것:** 성질이나 지표("지연 시간"), 절 이름, 함수나 매개변수 하나, 스쳐 지나가는 언급, 너무 넓어서 찾는 데 도움이 안 되는 말("데이터").
- **상위 태그와 하위 태그:** 노트가 둘 다 설명하면 둘 다 답니다. 상위 개념이 배경일 뿐이면 뺍니다. 상위 태그로 찾아도 하위 태그의 노트가 나옵니다.
- **이름:** 소문자 낱말을 붙임표로 잇고 `/`는 쓰지 않습니다. 한 가지를 뜻하는 이름은 나누지 않습니다(`model-compression`). 다른 언어, 줄임말, 동의어는 별칭입니다. 이름이 같은 다른 것은 이름을 나눕니다(`thread-protocol`).
- **적게:** 노트마다 3~10개. 하위 태그가 많이 쌓이면 노트를 둘로 나눌 때일 수 있습니다.
- **모든 태그에 자리가 있습니다.** 설명이 있고, 독립된 분야가 아니면 상위 태그가 있습니다.

`cve-2026-41266`처럼 특정한 하나를 가리키는 태그는 종류(`cve`) 아래에 둡니다. 특정 언어에 매이지 않은 개념에는 언어 태그를 함께 달 수 있습니다(`java`와 `loop`).

## 카테고리

- 소문자로 쓰고 `/`로 단계를 나눕니다. 보통 두 단계입니다(`security/cryptography`).
- 첫 값은 노트가 있는 곳과 맞춥니다. 두 곳에 속하면 뒤에 더 적습니다.
- 새로 등록하기 전에 뜻이 같은 것이 있는지 먼저 찾습니다.

## 써 볼 만한 양식

꼭 따라야 하는 것은 없고, TOW가 검사하지도 않습니다.

```yaml
---
description: "이 노트가 무엇인지 한 문장으로."
type: resource
category:
  - "ai/rag"
tags:
  - "reranking"
source:
  - "https://example.com"
aliases:
  - "제목의 다른 이름"
created: 2026-10-19
updated: 2026-10-19
---
```

- **폴더:** `01_Projects`, `02_Areas`, `03_Resources`, `04_Archives`, 아직 정리하지 않은 것은 `00_Inbox`.
- **`type`:** `resource`, `project`, `area`. 프로젝트 노트에는 `status`(`draft`, `in-progress`, `complete`)와 `kind`(`idea`, `research`, `design`, `plan`, `log` 등)를 더할 수 있습니다.
- **`description`** 은 검색 결과에 나오므로 적어 둘 만합니다. **`source`** 에는 출처를 적고, `[[노트]]`를 적으면 링크도 됩니다.
- **`created`와 `updated`** 는 직접 적습니다. 파일 날짜는 볼트를 복사하거나 동기화하면 바뀝니다.
- **제목:** 파일 이름과 같은 `# 제목` 하나. 절은 `##`부터 씁니다.

## 파일이 있는 곳

| 위치 | 내용 |
| --- | --- |
| `<볼트>/tow/` | `config.json`, `tag-dictionary.json`, `category-dictionary.json`, 직접 정한 규칙인 `tags.md`와 `categories.md` |
| `<프로젝트>/.tow/` | `config.json`(`docs`, `exclude`), 프로젝트의 `tag-dictionary.json`, 문서의 태그를 적는 `documents.json`. Git 워크트리는 원래 폴더의 `.tow/`를 씁니다 |
| `~/.tow/config.json` 또는 `$TOW_VAULT` | 다른 폴더에서 작업할 때 쓸 내 볼트 |

`tow`는 `--root`, 현재 폴더를 감싼 볼트, `$TOW_VAULT`, `~/.tow/config.json` 순서로 볼트를 찾습니다. Obsidian을 보고 추측하지 않습니다. 이 파일들을 `.tow/`나 볼트 맨 위에 둔 예전 볼트도 그대로 쓸 수 있고, `tow migrate`로 옮길 수 있습니다.

`tow/config.json`에는 아래 기본값과 다른 것만 적습니다.

```json
{
  "kind": "vault",
  "projects": "01_Projects",
  "areas": "02_Areas",
  "resources": "03_Resources",
  "archives": "04_Archives",
  "projectArchive": "archive",
  "tagDictionary": "tow/tag-dictionary.json",
  "categoryDictionary": "tow/category-dictionary.json",
  "inbox": "00_Inbox",
  "attachments": "99_Etc/attachments",
  "dailyNotes": "02_Areas/daily-notes",
  "misc": "99_Etc",
  "scope": "para"
}
```

`"scope": "para"`이면 검색과 검사가 위의 네 폴더를 읽고 프로젝트 보관 폴더는 건너뜁니다. `"scope": "vault"`이면 모든 노트 폴더를 읽으므로, 폴더 구성이 다르면 이것을 쓰세요. 범위가 비어 있으면 노트를 하나도 읽지 않은 것이지, "찾은 것이 없다"는 뜻이 아닙니다.
