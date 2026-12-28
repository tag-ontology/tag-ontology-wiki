# GitHub에서 TOW 설치 및 사용하기

[개요](../../README.md) · [기여하기](../../CONTRIBUTING.md)

TOW는 Claude Code, Codex, Google Antigravity에 다섯 개의 스킬을 추가합니다. Obsidian 볼트 안에서도, 볼트에 연결된 프로젝트에서도 쓸 수 있습니다. 이 공개 저장소에서 설치하며 공식 디렉터리에 제출할 필요는 없습니다.

## 호스트에 설치하기

호스트에서 Git, Node.js 22.18 이상, Python 3.10 이상을 사용할 수 있어야 합니다. 검색, 설치, 업데이트에는 Node.js만 필요하고, 나머지 `tow` 명령에는 Python도 필요합니다. 그 밖에 필요한 것은 플러그인에 모두 들어 있어서 `tow install`과 `tow update`를 뺀 명령은 아무것도 내려받지 않습니다. TOW는 호스트의 모델, 계정, 파일 권한 및 개인정보 설정을 그대로 사용하며 별도의 서비스나 API 키가 필요하지 않습니다.

**Claude Code — Claude Code 세션 안에서 실행하세요:**

```text
/plugin install tow --marketplace tag-ontology/tag-ontology-wiki
```

Claude Code 2.1.275 미만 버전에서는 아래 두 명령을 대신 사용하세요:

```text
/plugin marketplace add tag-ontology/tag-ontology-wiki
/plugin install tow@tag-ontology-wiki
```

**Codex — 터미널에서 실행하세요:**

```bash
codex plugin marketplace add tag-ontology/tag-ontology-wiki --ref main
codex plugin add tow@tag-ontology-wiki --json
```

**Antigravity — 터미널에서 실행하세요:**

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

에이전트 하나에만 설치해도 시작할 수 있습니다. 새 세션에서 `tow-setup`을 선택하면 `tow` 명령을 등록하고 다른 에이전트에도 TOW를 설치할 수 있습니다. 직접 하려면 아래 명령을 쓰세요. `--apply`를 붙이기 전에는 할 일만 보여 줍니다.

```bash
node "<설치된 플러그인>/scripts/tow.js" install
node "<설치된 플러그인>/scripts/tow.js" install --apply
```

Windows에서는 Git Bash, PowerShell, cmd에서 `tow`를 쓸 수 있습니다. PowerShell은 정확한 문구를 감싼 안쪽 따옴표(`'"두 낱말"'`)를 없애므로, 그런 검색은 Git Bash에서 하세요.

설치 후 새 호스트 세션을 시작하세요. 볼트 유지 관리를 하려면 Obsidian 볼트를 워크스페이스로 엽니다. 크로스 프로젝트 작업을 하려면 프로젝트를 워크스페이스로 열고 아래 안내에 따라 볼트를 연결하세요. TOW는 개인 볼트 경로를 프로젝트 메타데이터에 저장하지 않습니다. TOW의 보장 범위는 자체 워크플로와 명령에 한정되며 임의의 셸 명령에는 적용되지 않습니다. 셸은 파일 도구 규칙을 우회할 수 있으므로, 프로세스 수준의 강제 경계는 호스트 샌드박싱이나 OS 권한이 담당합니다.

## 플러그인 로드 확인

터미널에서 해당 호스트의 명령을 실행하세요:

| 호스트 | 설치 상태 확인 | 새 세션에서 스킬 선택 |
| --- | --- | --- |
| Claude Code | `claude plugin details tow@tag-ontology-wiki` | `/tow:tow-query` |
| Codex | `codex plugin list --json` | `$` 또는 `/skills`에서 `tow-query` 선택 |
| Antigravity | `agy plugin list --json` | `/tow-query` |

표시되는 항목에서 `tow`, 버전 `0.8.0`, 활성화 상태를 확인하세요. 새 세션의 스킬 선택기에서 `tow-setup`, `tow-frontmatter`, `tow-dictionary`, `tow-query`, `tow-send-vault`가 있는지 확인합니다. Claude의 `plugin details`는 구성 요소를 보여 주고, `claude plugin list --json`은 설치 경로와 활성화 상태도 알려 줍니다. Codex의 설치 결과에는 `installedPath`가 있고, 플러그인 목록이 스킬 목록은 아닙니다. Antigravity의 목록에는 `path`와 찾은 스킬이 있습니다.

## 볼트 설정하기

TOW는 `"kind": "vault"`가 포함된 `<vault>/tow/config.json`을 읽습니다. 기존 `<vault>/.tow/config.json` 및 레거시 볼트도 마이그레이션하기 전까지 계속 읽을 수 있습니다. 설정 파일이 없을 때 적용되는 레거시 호환 기본값은 다음과 같습니다:

```json
{
  "projects": "01_Projects",
  "areas": "02_Areas",
  "resources": "03_Resources",
  "archives": "04_Archives",
  "projectArchive": "archive",
  "tagDictionary": "Tag-Dictionary.json",
  "categoryDictionary": "Category-Dictionary.md",
  "inbox": "00_Inbox",
  "attachments": "99_Etc/attachments",
  "dailyNotes": "02_Areas/daily-notes",
  "misc": "99_Etc",
  "scope": "para"
}
```

레거시 `tow.json`은 위와 동일한 기본값 위에 병합됩니다. `tow config`는 `kind` 필드를 제외한 유효 설정을 출력합니다. `tow/config.json` 볼트는 기본적으로 `tow/tag-dictionary.json`과 `tow/category-dictionary.json`을 사용하며, 이전 `.tow/config.json` 볼트는 `.tow/tag-dictionary.json`과 `.tow/category-dictionary.json`을 사용합니다. 레거시 0.4.x 볼트는 마이그레이션하기 전까지 루트의 `tow.json`과 루트 사전 파일에서 계속 읽을 수 있습니다. 내 볼트에서 다른 값만 덮어쓰면 됩니다. 예를 들어 `Projects`, `Areas`, `Resources`, `Archives` 폴더와 `superseded` 프로젝트 이력 폴더, `meta/` 아래 사전 파일을 사용하는 볼트는 다음과 같이 설정할 수 있습니다:

```json
{
  "kind": "vault",
  "projects": "Projects",
  "areas": "Areas",
  "resources": "Resources",
  "archives": "Archives",
  "projectArchive": "superseded",
  "tagDictionary": "meta/Tag-Dictionary.json",
  "categoryDictionary": "meta/category-dictionary.json",
  "inbox": "Capture",
  "attachments": "Support/media",
  "dailyNotes": "Areas/journal",
  "misc": "Support"
}
```

네 개의 PARA 폴더 이름은 볼트 루트의 직계 하위 폴더를 가리킵니다. `projectArchive`는 `Projects/Search/superseded/`처럼 프로젝트 안의 이력 폴더 이름을 지정하며, 검색 범위 안의 어떤 깊이에 있든 이름이 일치하는 폴더가 해당됩니다. 사전 경로는 볼트 루트 기준의 파일 경로를 지정하며 끝에 `/`가 붙으면 거부됩니다. 두 사전 모두 JSON 형식이며, 태그 사전은 개념을 저장하고 카테고리 사전은 등록된 분류 값을 저장합니다. 각 형식은 [규약](methodology.md)을 참고하세요.

`inbox`와 `misc` 역시 직계 하위 폴더 이름을 지정합니다. `attachments`와 `dailyNotes`는 볼트 내부의 비어 있지 않은 경로여야 하며, 절대 경로, `..`, 볼트 루트 자체는 거부됩니다. 다른 키를 변경해도 자동으로 바뀌지 않으므로 명시적으로 설정하세요. 이 값들은 기본 PARA 검색 범위를 넓히지 않으면서 수신함 정리, 첨부 파일 이동, 링크 제외 대상을 제어합니다.

`scope`는 경로를 지정하지 않은 검색과 검사가 읽는 범위를 정합니다. 기본값인 `para`는 네 개의 PARA 폴더만 읽습니다. `vault`는 인박스·보조 폴더·이력 폴더를 포함한 모든 노트 폴더를 읽습니다. 자신만의 폴더 구조를 유지할 때 사용하며, 이를 설정한다고 해서 TOW 스키마가 강제로 적용되지는 않습니다. 비공개·무시 대상 범위는 스캔 전에 여전히 필터링되어야 합니다.

보이는 `tow/` 폴더의 볼트 파일은 Obsidian Sync로 동기화되며 Obsidian 파일 탐색기에도 표시됩니다. 검색과 그래프에서 TOW 매뉴얼과 사전을 숨기고 싶다면 Obsidian의 "Excluded files" 설정에 `tow/`를 선택적으로 추가할 수 있습니다. 기존 `.tow/` 및 레거시 볼트도 계속 사용할 수 있으며, `tow migrate`로 `tow/`로 옮기기 전에 모든 기기에서 Tag Ontology 플러그인을 0.10.1 이상으로 업데이트하세요. 플러그인에는 별도의 "Dictionary path" 설정이 있으므로 TOW에 설정한 `tagDictionary`와 일치시켜야 합니다. 플러그인 0.10.1 이상은 `tow/tag-dictionary.json`과 기존 기본 경로를 자동으로 감지하지만, 사용자 지정 경로는 양쪽 모두에 설정해야 합니다. 플러그인 사이드바에서 태그를 추가하거나 이름을 바꾼다면 "Kebab-case tag names" 설정(0.11.0 이상)을 켜서 새 이름이 TOW가 검사하는 `--names kebab` 규칙을 따르도록 하세요.

### 새 볼트 또는 기존 볼트 시작하기

설치만으로는 어떤 볼트 파일도 생성되지 않습니다. frontmatter나 사전 없이도 검색과 본문 작업을 바로 시작할 수 있습니다. 설정을 원할 때 `tow-setup`을 선택하면 에이전트가 폴더·파일 이름만 확인한 뒤, 빈 볼트를 포함해 **PARA 사용 여부를 먼저 묻습니다**.

| 선택 | 설정 방식 |
| --- | --- |
| PARA | 기존 폴더를 재사용·매핑하거나 없는 폴더를 제안합니다. 선택 사항인 인박스와 사전은 별도로 선택합니다. |
| 자체 레이아웃(빈 볼트 포함) | 기존 폴더와 노트를 유지합니다. 헬퍼 검색을 위한 `{"scope": "vault"}`만 제안합니다(`init --scope vault`가 이를 기록). |

승인하기 전에는 아무것도 기록하지 않습니다. PARA 폴더와 두 사전은 각각 따로 고를 수 있습니다. 설정 단계에서는 노트를 옮기거나 속성을 추가하지 않습니다.

헬퍼는 호환성을 위해 PARA 기본 번들을 유지하므로, 설정이 없는 볼트에서 옵션 없이 `init`을 실행하면 PARA 폴더 생성을 미리 보기 합니다. 자체 레이아웃을 쓰려면 `init --scope vault`를 실행해 새 `tow/config.json`에 `"scope": "vault"`만 기록하고 인박스나 PARA 폴더를 만들지 않습니다. `--dictionaries`를 명시하면 두 개의 시작용 사전이 추가됩니다. `--scope`는 볼트에 TOW 설정이 아직 없을 때만 적용되며, 이후에는 설정 파일의 `scope`를 직접 수정하세요.

```bash
tow --root "$VAULT" init                                # PARA 미리 보기(쓰기 없음)
tow --root "$VAULT" init --scope vault                  # 자체 레이아웃 미리 보기(쓰기 없음)
tow --root "$VAULT" init --scope vault --dictionaries   # 선택적 사전 미리 보기
tow --root "$VAULT" init --scope vault --dictionaries --apply
```

미리 보기의 모든 항목을 승인한 뒤에만 `--apply`를 실행하세요. 더 작은 일부만 만들고 싶다면 추가 자산을 초기화하는 대신 스킬이 제시한 정확한 승인 파일 계획을 사용하세요.

## 프로젝트에 볼트 연결하기

프로젝트 메타데이터를 공유하면서도 개인 볼트 경로를 노출하지 않으려면 개인 연결을 사용하세요. 볼트 바깥의 프로젝트 세션에서는 먼저 `TOW_VAULT` 환경 변수를, 그다음 `~/.tow/config.json`을 확인해 볼트를 찾습니다(환경 변수가 우선합니다). 볼트 안에서 실행하면 가장 가까운 상위 볼트가 개인 연결보다 우선하며, 명시적으로 지정하려면 `--root`를 사용하세요. 개인 설정 파일의 형식은 `{"kind":"user","vault":"<absolute path>"}`입니다. 이 파일은 프로젝트 바깥에 위치하며 커밋해서는 안 됩니다.

프로젝트에서 `tow-setup`을 선택해 이름과 설정만 먼저 확인하도록 하세요. 연결된 볼트가 없다면 먼저 사용할 볼트를 지정하고 해당 볼트를 설정합니다. 그런 다음 연결을 미리 보고 승인 후에만 적용하세요:

```bash
tow connect /absolute/path/to/vault
tow connect /absolute/path/to/vault --apply
tow connect
```

프로젝트 메타데이터는 사용자가 선택한 로컬 모드 또는 공유 모드에 따라 별도로 등록됩니다. 프로젝트 초기화 시 `.tow/.gitignore`가 생성되는데, 로컬 모드에서는 `*`를 기록해 `.tow/` 전체가 Git에 올라가지 않게 하고, 공유 모드에서는 `documents.local.json`만 기록해 추적되지 않는 문서의 태그만 제외합니다. 나중에 로컬 프로젝트를 공유로 전환하려면 `*`를 `documents.local.json`으로 바꾸세요. 파일 자체를 삭제하면 해당 로컬 태그가 커밋될 수 있습니다. 설정은 프로젝트에서 발견된 의존성·빌드 폴더에 대한 제외 규칙만 제안하며, 프로젝트 자체의 `.gitignore`, 프로젝트 문서, 호스트 설정은 수정하지 않습니다. 프로젝트에서는 `tow-query`가 연결된 볼트와 현재 프로젝트를 함께 검색하고, `tow-send-vault`가 승인 후 선택한 내용으로 새 볼트 노트를 만들 수 있습니다. 볼트 안에서는 검색이 해당 볼트로만 제한됩니다.

### 호스트 접근 권한 권장 설정

아래 내용은 사용자가 직접 적용할 수 있는 권한 힌트이며, TOW는 호스트 설정을 수정하지 않습니다. 읽기 권한은 의도한 볼트 범위에만 부여하고, 쓰기 권한은 노트 전송이 필요할 때만 설정된 노트 폴더에 부여하세요. 실제 볼트 루트와 노트 폴더 경로로 바꿔 적용합니다:

- **Claude Code:** 읽기: `Read(//<vault>/**)` 또는 `permissions.additionalDirectories`; 전송: `Edit(//<vault>/<note folder>/**)` 또는 호출별 승인.
- **Codex:** 기본 샌드박스는 워크스페이스 바깥의 읽기를 차단하지 않습니다. 쓰기에는 `sandbox_workspace_write.writable_roots`에 설정된 볼트 노트 폴더를 추가하거나 승인이 필요합니다. Permission profiles는 베타 기능이며 MCP에는 적용되지 않습니다.
- **Antigravity:** `read_file(<vault>)`; 전송이 필요한 경우에만 `write_file(<vault>/<note folder>)` 권한 규칙을 추가합니다.

스킬과 TOW 자체는 OS 수준의 접근 경계를 제공하지 않습니다. 보장 범위는 TOW의 워크플로와 명령에 한정되며 임의의 셸 명령은 파일 도구 규칙을 우회할 수 있습니다. 프로세스를 제약할 수 있는 것은 호스트 샌드박싱이나 OS 권한뿐입니다. 접근 거부를 우회하지 말고, 해당하는 호스트 권한 안내를 보고한 뒤 중단하세요.

## 볼트 파일을 `tow/`로 옮기기

`.tow/` 또는 레거시 0.4.x 루트 파일을 사용하는 볼트는 옮기지 않아도 계속 읽을 수 있습니다. 마이그레이션하기 전에 `tow/tag-dictionary.json`을 인식할 수 있도록 **모든 기기에서 Tag Ontology Obsidian 플러그인을 0.10.1 이상으로 업데이트하세요**. `tow --root <vault> migrate`로 계획을 미리 보고, 전체 계획을 검토한 뒤 `tow --root <vault> migrate --apply`로 적용합니다. 마이그레이션은 파일을 보이는 `tow/`로 복사·변환하고, 루트의 `Tag-Dictionary.md`와 Markdown 카테고리 규칙 문서 본문을 `tow/tags.md`와 `tow/categories.md`에 덧붙이며, 기존 파일은 그대로 유지합니다. 그 시점부터 TOW는 `tow/`만 읽고 쓰므로 남아 있는 원본(루트 `Tag-Dictionary.json`, `.tow/`)은 더 이상 갱신되지 않습니다. 따라서 이후에는 `tow/tag-dictionary.json`을 편집하고 플러그인도 이 경로를 가리키도록 설정하세요. 볼트에 PARA 폴더가 없다면(예: Tag Ontology 플러그인만 사용하던 볼트) 마이그레이션 후 검색 범위가 비어 있다고 미리 보기에서 경고합니다. 이 경우 `migrate --scope vault`를 선택해 새 `tow/config.json`에 `"scope": "vault"`를 기록하거나, 이후 `init`으로 PARA 폴더를 생성하세요. `--scope`는 `tow.json`에 아직 `scope`가 없는 루트 파일 볼트에 적용되며, `.tow/` 또는 `tow/` 볼트에서는 해당 설정 파일의 `scope`를 직접 편집합니다. 기존 파일을 제거한 뒤에는 원래 Markdown 파일을 가리키던 노트 링크를 업데이트하세요. 모든 기기에서 플러그인이 0.10.1 이상임을 사용자가 확인한 뒤에만 별도의 승인 작업으로 기존 파일 제거를 진행합니다. `migrate --remove-legacy`로 미리 보고 복사본을 검증한 뒤에만 적용하세요. 여기에는 `.tow/` 원본과 모든 레거시 루트 파일이 포함됩니다.

## 설정 점검하기

모두 읽기만 하는 명령입니다. 선택 기능인 사전이 없는 것은 설치 실패가 아닙니다.

```bash
node --version
python3 --version
tow --version
tow --root "/absolute/path/to/vault" config
tow --root "/absolute/path/to/vault" check
```

`tow --version`은 `0.8.0`을 출력합니다. `tow`를 찾을 수 없으면 대신 `node "<설치된 플러그인>/scripts/tow.js"`를 쓰거나 `tow-setup`으로 등록하세요.

| 점검 | 의미 |
| --- | --- |
| `config` | 적용된 설정과 볼트를 찾은 방법을 보여 줍니다. 실제 폴더와 비교해 보세요. 폴더가 있는지까지 확인하지는 않습니다 |
| `check` | 노트의 태그와 카테고리를 사전과 비교하고, 사전의 오류와 읽을 수 없는 frontmatter를 알려 줍니다. 노트에 관한 결과이며 설치 문제가 아닙니다 |

`check`는 설정된 범위에서 Git이 무시하지 않는 노트를 읽습니다. `"scope": "para"`인데 PARA 폴더가 없으면 범위가 비어 있다고 알리고 아무것도 읽지 않습니다. 노트나 폴더 이름을 적으면 그것만 검사합니다.

## 업데이트

터미널에서 아래 명령을 실행하세요. 설치된 플러그인만 업데이트하며, 볼트 마이그레이션이나 TOW 편집 워크플로를 실행하지는 않습니다.

### 모든 에이전트를 한 번에

```bash
tow update           # 실행할 명령을 보여 줌
tow update --apply
```

`tow`가 TOW가 설치된 에이전트마다 아래 명령을 대신 실행하고, 이전 버전과 새 버전을 알려 줍니다. 등록된 `tow` 자체는 업데이트할 필요가 없습니다.

### Claude Code

```bash
claude plugin update tow@tag-ontology-wiki
claude plugin details tow@tag-ontology-wiki
```

서드파티 마켓플레이스는 기본적으로 자동 업데이트가 꺼져 있습니다. 자동 업데이트를 켜려면 Claude Code 세션에서 `/plugin`을 열고 Marketplaces 탭에서 해당 마켓플레이스를 선택한 뒤 자동 업데이트를 활성화하세요. 셸의 `claude plugin marketplace update`는 카탈로그 목록만 새로 고치므로 TOW를 업데이트하려면 위의 `plugin update` 명령을 사용해야 합니다. Claude는 플러그인 버전별로 캐시하므로, 배포된 패키지 변경 사항이 일반 업데이트로 기존 설치에 반영되려면 버전 번호가 올라가야 합니다. 자세한 내용은 [Claude Code 업데이트 안내](https://code.claude.com/docs/en/discover-plugins#keep-plugins-updated)를 참고하세요.

### Codex

```bash
codex plugin marketplace upgrade tag-ontology-wiki
codex plugin add tow@tag-ontology-wiki
codex plugin list --json
```

설정된 Git 마켓플레이스를 먼저 갱신한 뒤 해당 스냅샷에서 TOW를 추가하세요. 마켓플레이스 갱신과 플러그인 설치는 별도의 작업이므로 `add`만 반복하는 것은 명시적인 마켓플레이스 갱신이 아닙니다. 기존 세션이 자동으로 바뀌었다고 가정하지 말고 반환된 설치 정보를 확인하세요. 마켓플레이스 관리는 [OpenAI 공식 문서](https://developers.openai.com/plugins/build/plugins)를 참고하세요.

### Antigravity

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
agy plugin list --json
```

확인된 Antigravity CLI에는 별도의 플러그인 업데이트 하위 명령이 없습니다. 같은 GitHub 소스에서 다시 설치한 뒤 결과 버전을 확인하세요. 동일한 호스트 네이티브 재설치 방식은 [Superpowers Antigravity 안내](https://github.com/obra/superpowers#antigravity)에서도 확인할 수 있습니다.

업데이트 후에는 새 호스트 세션을 시작하고 [플러그인 로드 확인](#플러그인-로드-확인)을 진행하세요. 이전 버전이 계속 남아 있다면 문제를 제보하기 전에 호스트 버전, 명령 출력, 설치된 플러그인 버전을 기록해 두세요. 카탈로그 새로 고침이 성공했다는 것만으로는 설치된 플러그인이 새 버전으로 올라갔음을 보장하지 않습니다.

## 문제 해결

| 증상 | 확인 사항 |
| --- | --- |
| 호스트에 플러그인 명령이 없음 | 호스트의 도움말과 버전을 확인하고 플러그인을 지원하는 클라이언트를 사용하세요. |
| 스킬이 표시되지 않음 | TOW가 활성화되어 있는지 확인하고, 새 세션을 시작한 뒤 명시적으로 스킬을 선택하세요. |
| 사전 누락 / 예상과 다른 검색 결과 | 볼트 지정 경로와 검색 범위를 확인하세요. 선택적 사전이 없어도 검색은 막히지 않습니다. 선택한 사전 초기화는 `tow init --dictionaries`로 미리 볼 수 있습니다. |
| `search scope is empty` 경고 또는 오류 | 기본 `para` 범위에서 PARA 폴더를 찾지 못했습니다. 기존 레이아웃을 유지하려면 `"scope": "vault"`(`init --scope vault`, `migrate --scope vault` 또는 설정 파일)를 사용하고, PARA 폴더를 만들려면 `tow init`으로 미리 보세요. |
| `tow`를 찾을 수 없거나 없는 프로그램을 알려 줌 | [문제 해결](troubleshooting.md#tow-명령을-찾을-수-없음)을 참고하세요. |
| `send destination must be … under a configured note folder` | `tow send`는 `"scope": "vault"`일 때도 `projects`, `areas`, `resources`, `inbox`로 지정된 폴더 아래에만 쓸 수 있습니다. 원하는 폴더로 보내려면 볼트 설정에서 이 키 중 하나를 해당 폴더 이름으로 지정하세요. |
| 호스트 할당량 초과 또는 권한 거부 | 호스트에서 해결하되, 승인은 의도한 볼트와 명령 범위로만 제한해 유지하세요. |

위 예시는 macOS의 Claude Code 2.1.310, Codex CLI 0.159.2, Antigravity CLI 1.4.12에서 확인되었습니다. 합성 볼트 검증 결과와 한계는 [평가](evaluation.md)를 참고하세요. 설치 명령 공식 참고 자료: [Claude Code](https://code.claude.com/docs/en/plugins/publish), [Codex](https://developers.openai.com/plugins/build/plugins), [Antigravity](https://antigravity.google/docs/plugins).
