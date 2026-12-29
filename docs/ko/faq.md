# 자주 묻는 질문 (FAQ)

## PARA 폴더나 정해진 frontmatter를 꼭 써야 하나요?

아니요. 지금 쓰는 폴더와 속성 그대로 쓸 수 있고, frontmatter가 없는 노트도 됩니다. [써 볼 만한 양식](methodology.md#써-볼-만한-양식)은 추천일 뿐이고 검사하지 않습니다.

## TOW가 내 노트를 바꾸나요?

고른 frontmatter 값만 바꿉니다. `tow set`과 `tow dict`는 저장하기 전에 노트의 나머지를 비교하고 본문은 쓰지 않습니다. 커밋하지 않은 수정이 있어도 됩니다. 막지 못하는 경우는 [노트 관리법](methodology.md#스킬이-지키는-규칙)에 있습니다.

## 에이전트에게 노트의 본문을 고쳐 달라고 해도 되나요?

네, 평소처럼 하면 됩니다. TOW는 끼어들지 않습니다. 태그나 사전 스킬을 시작한 요청에서만, 그리고 Claude Code에서만 편집 도구를 막으므로 본문 수정은 따로 요청하세요.

## `tow-edit`, `tow-ingest`, `tow-link`, `tow-merge`, `tow-review`와 서식 검사는 어디로 갔나요?

TOW는 0.8.0부터 태그, 카테고리, frontmatter에 집중합니다. 글을 쓰고 합치는 일은 에이전트가 따로 스킬 없이 하고, 노트 이동과 깨진 링크 찾기는 [Obsidian CLI](https://obsidian.md/help/cli)가, 서식은 린터가 합니다. 예전 스킬은 [0.7.0](https://github.com/tag-ontology/tag-ontology-wiki/tree/v0.7.0/skills)에 있으니 필요하면 개인 스킬로 복사해 쓰세요.

## TOW가 내 볼트를 외부 호스팅 서버로 전송하나요?

아니요. TOW에는 호스팅 백엔드가 없습니다. 모든 작업은 선택한 에이전트 호스트(Claude Code, Codex, Antigravity)를 통해 로컬에서 실행되며, 호스트가 파일 권한을 제어하고 요청 범위 안에서 열린 노트만 처리합니다.

## 왜 볼트 파일은 `tow/`에, 프로젝트 파일은 `.tow/`에 저장하나요?

Obsidian Sync는 `.obsidian` 이외의 숨김 점(`.`) 폴더를 동기화하지 않으므로 볼트 쪽 TOW 파일은 보이는 `tow/` 폴더에 둡니다. 반면 코드 저장소에서는 프로젝트 파일을 방해하지 않고 원본 문서를 수정하지 않은 채 유지하기 위해 `.tow/`를 사용합니다.

## TOW가 `grep`보다 노트를 잘 찾나요?

태그의 다른 이름과 하위 태그로도 찾기 때문에, 낱말만으로 놓치는 노트를 찾을 수 있습니다. 다만 설명이 잘 적힌 볼트 하나에서 한 [비교](evaluation.md)에서는 TOW를 쓴 에이전트가 `grep`을 쓴 에이전트보다 노트를 확실히 더 많이 찾지는 못했습니다. 정확한 낱말은 `grep`으로 충분합니다.

## Obsidian 플러그인 및 VS Code 확장과 함께 사용할 수 있나요?

네. 그것이 바로 Tag Ontology 생태계의 핵심 설계입니다. 세 도구 모두 정확히 같은 `tow/tag-dictionary.json`과 `.tow/tag-dictionary.json` 파일을 읽고 관리합니다.
