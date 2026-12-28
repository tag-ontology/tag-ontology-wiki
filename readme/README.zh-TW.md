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

讓代理使用**你自己的**標籤和類別的外掛程式。它維護一部標籤字典，記錄每個標籤的別名和階層；從中建議標籤，藉由它尋找筆記，並在不更動內文一個字的前提下修改 frontmatter。可在 Obsidian vault 中使用，也可在任何程式專案中使用，支援 Claude Code、Codex 和 Google Antigravity。

> **版本：** 0.8.0。

## 為什麼開發 TOW？

Tag Ontology 生態系統的核心理念是「人與 AI 用同一份索引，找到該讀的書，而不是答案的碎片」：不將文件切分或改寫以配合 AI 檢索，而是僅對**地圖**（概念標籤、別名、說明及其階層關係）建立索引，讓人類與 AI 代理共享同一份導覽索引，同時保持原始筆記完整無損。閱讀完整的[生態哲學](https://github.com/tag-ontology/tag-ontology/blob/main/docs/philosophy.md)。

TOW 最初是為了自動整理以 PARA 為基礎的 Obsidian vault 中的 Inbox，並避免 LLM 改寫內文而改變作者的意圖與脈絡。從 Inbox 整理出發，它逐步發展為一套涵蓋相關度排序搜尋、字典維護與跨專案整合的代理技能。

## 在生態系統中的角色

TOW 是 Tag Ontology 生態系統的**AI 代理用戶端**——讓 Claude Code、Codex 與 Google Antigravity 能在你於 Obsidian 和 VS Code 中視覺化的同一份標籤字典上，執行決定性搜尋與安全的中繼資料／字典工作流程。

| 儲存庫 | 角色 |
| --- | --- |
| [`tag-ontology`](https://github.com/tag-ontology/tag-ontology) | 共用核心函式庫、CLI 與 `@tag-ontology/ui` 瀏覽器圖形引擎 |
| [`obsidian-tag-ontology`](https://github.com/tag-ontology/obsidian-tag-ontology) | Obsidian 外掛程式（桌面與行動版），用於 vault 標籤管理與互動式圖形 |
| [`vscode-tag-ontology`](https://github.com/tag-ontology/vscode-tag-ontology) | VS Code / Open VSX 擴充功能，支援專案文件與已連接的 Obsidian vault |
| **[`tag-ontology-wiki`](https://github.com/tag-ontology/tag-ontology-wiki)** *（本儲存庫）* | **適用於 Claude Code、Codex 與 Google Antigravity 的 TOW 代理技能** |

## 概覽

同一件事常被寫成 `ML`、`machine-learning` 和 `機器學習`，代理每次也會造出新標籤。TOW 讓你和代理共用一套標準：

- **標籤字典**：每個標籤都有說明、別名和上下層關係。代理在建議新標籤之前先查字典，只有你同意才會登記。
- **類別字典**（選用）：筆記屬於哪裡，例如 `ai/rag`。
- **frontmatter 的其餘部分由你決定。** TOW 可依任何屬性尋找筆記，只修改你要求的內容，並沿用你現有的資料夾和屬性。

其他工具擅長的事交給它們：移動筆記和檢查連結用 Obsidian CLI，尋找確切的詞用 `grep`，寫作和排版由代理完成。規則和可參考的格式見[筆記整理方法](../docs/methodology.md)（英文）。

套件包含技能、共用慣例，以及供代理使用的指令 `tow`（[`scripts/tow.js`](../scripts/tow.js)）。`tow` 搜尋筆記和專案文件、檢查分類規則，並透過套件內附的 [`tag-ontology`](https://github.com/tag-ontology/tag-ontology) 讀取及變更標籤字典。模型及檔案工具由你的代理宿主提供。

將 TOW 搭配 [Obsidian 外掛程式](https://github.com/tag-ontology/obsidian-tag-ontology)或 [VS Code 擴充功能](https://github.com/tag-ontology/vscode-tag-ontology)使用，即可在互動式圖形中視覺化探索與編輯同一份標籤階層。

```text
tag-ontology              字典檢查、查詢、編輯、筆記解析
      ▲  內建於 scripts/tow.js
tow (this plugin)         vault 慣例檢查、代理技能
      ▲  Claude Code / Codex / Antigravity
你的 Obsidian vault 與程式專案
```

## 技能

| 技能 | 用途 | 會修改什麼 |
| --- | --- | --- |
| `tow-setup` | 設定 vault、連接專案、在其他代理中安裝 TOW | 你同意的設定 |
| `tow-frontmatter` | 建議、新增、修改或檢查標籤、類別及其他屬性；為專案文件加標籤 | 僅限選定的值，絕不修改筆記內文和專案文件 |
| `tow-dictionary` | 登記、重新命名、合併或查詢標籤；登記類別 | 字典，以及使用被重新命名標籤的筆記的 frontmatter |
| `tow-query` | 在 vault 和目前專案中依主題、標籤、屬性或詞語尋找筆記 | 無 |
| `tow-send-vault` | 將專案文件作為新筆記傳送到 vault | 以選定的原文建立一篇筆記 |

在 Claude Code 中呼叫 `/tow:tow-query`；在 Codex 中用 `$` 或 `/skills` 選擇 `tow-query`；在 Antigravity 中呼叫 `/tow-query`。

## 內文保持不變

`tow set` 只修改你指定的值，並在儲存前逐位元組比較筆記的其餘部分。含有未提交變更的筆記也是如此。在 Claude Code 中，標籤和字典技能會在你的請求完成之前停用編輯工具；另行要求修改內文時，一切照常。

這不是絕對的鎖：不遵守指示的代理仍可能用 shell 指令修改檔案，因此仍建議使用 Git 或備份。

## 環境需求

- 支援外掛程式的 Claude Code、Codex 或 Google Antigravity
- Git，用於從 GitHub 安裝
- Node.js 22.18 以上版本
- Obsidian CLI 為選用；原生搜尋需要啟用 CLI，且執行中的應用程式能存取目標 vault。沒有 CLI 時仍可使用檔案搜尋
- Python 3.10 以上版本，用於搜尋、安裝和更新以外的指令（僅使用標準函式庫）

技能會讀取你限定範圍內的 vault 檔案，並且只套用你核准的變更。你的代理宿主會依照自身的模型及隱私設定處理已開啟筆記的內容。TOW 沒有託管後端；執行指令時不會下載任何內容，檔案存取則由宿主控制。

## 從 GitHub 安裝

直接從這個公開儲存庫安裝。是否登錄至官方目錄為選用。以下指令使用 `main`；安裝後請啟動新的宿主工作階段。有關驗證、vault 設定及更新，請見[安裝與疑難排解指南](../docs/installation.md)。

### Claude Code

```text
/plugin install tow --marketplace tag-ontology/tag-ontology-wiki
```

Claude Code 2.1.275 之前的版本：

```text
/plugin marketplace add tag-ontology/tag-ontology-wiki
/plugin install tow@tag-ontology-wiki
```

### Codex

在 shell 中執行：

```bash
codex plugin marketplace add tag-ontology/tag-ontology-wiki --ref main
codex plugin add tow@tag-ontology-wiki
```

### Antigravity

在 shell 中執行，然後啟動新的 Antigravity 工作階段：

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

## 更新

在終端機中執行對應宿主的指令，然後啟動新的工作階段。

**Claude Code：**

```bash
claude plugin update tow@tag-ontology-wiki
```

**Codex：**

```bash
codex plugin marketplace upgrade tag-ontology-wiki
codex plugin add tow@tag-ontology-wiki
```

**Antigravity：** 從相同來源重新安裝。

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

使用宿主的外掛程式清單／詳細資訊指令確認已安裝的版本。有關各宿主的行為及檢查方式，請見[更新與疑難排解](../docs/installation.md#update)。

## 首次使用

只維護 vault 時，將 vault 作為宿主工作區開啟。vault 端 TOW 檔案位於可見的 `tow/`，外部專案中繼資料仍保存在專案 `.tow/`。在專案中使用時，開啟專案工作區並選擇 `tow-setup`，以連接 vault 並註冊專案中繼資料。在新的專案工作階段中選擇 `tow-query`，然後傳送：

```text
我的 vault 位於 /absolute/path/to/vault。請依類別或概念尋找與 RAG 相關的
專案筆記，排除已被取代的文件。請同時搜尋目前專案和已連接的 vault，
閱讀符合的筆記後再摘要，並傳回來源、路徑、符合原因及數量。不要修改檔案。
```

不必註冊專案或字典即可搜尋；專案標籤功能需要 `.tow/` 中繼資料。個人連接儲存於 `$TOW_VAULT` 或 `~/.tow/config.json`，不會寫入專案檔案。若目前目錄位於某個 vault 內，該 vault 優先於個人連接；若要明確選擇，請使用 `--root`。在 vault 內查詢時只搜尋該 vault。設定 vault 時，`tow-setup` 會詢問是否採用 PARA，並保留現有結構／結構描述。新 vault 設定位於 `tow/config.json`；舊版 `.tow/` 和 0.4.x vault 在遷移至 `tow/` 前仍可讀取。遷移會將舊版 Markdown 規則文件帶入 `tow/tags.md` / `tow/categories.md`；若刪除舊文件，請更新指向它們的筆記連結。詳見[設定指南](../docs/installation.md#configure-the-vault)與[專案連接說明](../docs/installation.md#connect-a-vault-to-a-project)。

## CLI 與設定檢查

代理使用 `tow` 指令。透過 `tow-setup` 註冊一次後，它一律執行已安裝的外掛程式，因此更新外掛程式就會更新指令。`tow install` 也會將 TOW 安裝到你的其他代理，`tow update` 則更新所有代理中的 TOW；加上 `--apply` 之前，兩者都只顯示計畫。不註冊也可以用 `node <plugin>/scripts/tow.js` 完成相同操作。`tow help` 會列出所有指令。專案指令在專案中執行；指定 vault 時使用 `--root <vault>`。

TOW 0.8.0 和 `tag-ontology` 0.8.0 都沒有 `doctor` 指令。請先執行：

```bash
python3 --version
node --version
tow --version
```

接著依照[設定檢查](../docs/installation.md#check-the-setup)操作。`tow check` 會列出字典中沒有的標籤和類別；沒有字典的 vault 並不是錯誤。

## 文件

- [安裝、vault 設定及疑難排解](../docs/installation.md)
- [vault 慣例及輔助程式指令](../docs/methodology.md)
- [評估及驗證限制](../docs/evaluation.md)

詳細指南以英文維護，韓文版位於 [`docs/ko/`](../docs/ko)。

## 參與貢獻

歡迎回報錯誤、提供範圍明確的修正、改善文件，以及更正翻譯。開發環境設定、檢查，以及技能參考資料與讀者用翻譯之間的區別，請閱讀 [CONTRIBUTING.md](../CONTRIBUTING.md)。請使用 [issue 表單](https://github.com/tag-ontology/tag-ontology-wiki/issues/new/choose)回報錯誤或提出功能建議。

## 支持

TOW 是免費的開放原始碼專案。如果它為你節省了時間，歡迎[請我喝杯咖啡](https://buymeacoffee.com/namhyunko)。

## 授權條款

[Apache-2.0](../LICENSE)
