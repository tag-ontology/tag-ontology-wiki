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

エージェントに**あなたの**タグとカテゴリを使わせるプラグインです。別名と上下関係を持つタグ辞書を 1 つ管理し、そこからタグを提案し、それを使ってノートを探し、本文には一字も触れずに frontmatter を変更します。Obsidian vault でも、どの開発プロジェクトからでも、Claude Code、Codex、Google Antigravity で使えます。

> **バージョン:** 0.8.0。

## なぜ TOW を作ったのか

Tag Ontology エコシステムでは、「人と AI が同じ索引を使い、答えの断片ではなく読むべき本を見つける」という方針のもと、AI 検索のために文書を分割したり書き換えたりせず、**地図**（概念タグ、エイリアス、説明、およびそれらの階層関係）だけを索引化します。これにより、人間と AI エージェントが元のノートを損なうことなく同じナビゲーション索引を共有できます。詳しくは[エコシステムの哲学](https://github.com/tag-ontology/tag-ontology/blob/main/docs/philosophy.md)をご覧ください。

TOW は、PARA ベースの Obsidian vault における Inbox の整理を、LLM が書き手の意図や文章を改変することなく自動化する方法として始まりました。そこから関連度順の検索、辞書の保守、プロジェクト横断の連携を担うエージェントスキルへと発展しました。

## エコシステムにおける役割

TOW は Tag Ontology エコシステムの **AI エージェントクライアント**であり、Obsidian や VS Code で可視化するのと同じタグ辞書上で、Claude Code、Codex、Google Antigravity に決定論的な検索と安全なメタデータ／辞書ワークフローを提供します。

| リポジトリ | 役割 |
| --- | --- |
| [`tag-ontology`](https://github.com/tag-ontology/tag-ontology) | 共有コアライブラリ、CLI、`@tag-ontology/ui` ブラウザグラフエンジン |
| [`obsidian-tag-ontology`](https://github.com/tag-ontology/obsidian-tag-ontology) | Obsidian プラグイン（デスクトップ・モバイル）— vault のタグ管理とインタラクティブグラフ |
| [`vscode-tag-ontology`](https://github.com/tag-ontology/vscode-tag-ontology) | VS Code / Open VSX 拡張機能 — プロジェクト文書と接続済み Obsidian vault をサポート |
| **[`tag-ontology-wiki`](https://github.com/tag-ontology/tag-ontology-wiki)** *（このリポジトリ）* | **Claude Code・Codex・Google Antigravity 向け TOW エージェントスキル** |

## 概要

同じものを `ML`、`machine-learning`、`機械学習` とばらばらに書いてしまい、エージェントも毎回新しいタグを作ります。TOW は、あなたとエージェントが共有する基準を 1 つにします。

- **タグ辞書**: タグごとに説明、別名、上下関係を記録します。エージェントは新しいタグを提案する前に辞書を調べ、同意があるときだけ登録します。
- **カテゴリ辞書**（任意）: `ai/rag` のように、ノートがどこに属するかを決めます。
- **frontmatter の残りは自由です。** TOW はどのプロパティでもノートを探し、頼まれたものだけを変更します。今のフォルダとプロパティのまま使えます。

ほかのツールが得意なことは任せます。ノートの移動とリンクの確認は Obsidian CLI、正確な語の検索は `grep`、文章と書式はエージェントの仕事です。規則と使える書式の例は[ノートの整え方](../docs/methodology.md)（英語）にあります。

パッケージには、スキル、共通規約、エージェント用コマンド `tow`（[`scripts/tow.js`](../scripts/tow.js)）が含まれます。`tow` はノートとプロジェクト文書を検索し、分類ルールを検査し、パッケージに含まれる [`tag-ontology`](https://github.com/tag-ontology/tag-ontology) でタグ辞書を読み書きします。モデルとファイル操作ツールは、エージェントのホストが提供します。

TOW と [Obsidian プラグイン](https://github.com/tag-ontology/obsidian-tag-ontology)や [VS Code 拡張機能](https://github.com/tag-ontology/vscode-tag-ontology)を併用すると、同じタグ階層をインタラクティブなグラフで視覚的に探索・編集できます。

```text
tag-ontology              辞書の検査、検索、編集、ノートの解析
      ▲  scripts/tow.js に内蔵
tow (this plugin)         vault 規約の検査、エージェントスキル
      ▲  Claude Code / Codex / Antigravity
ユーザーの Obsidian vault と開発プロジェクト
```

## スキル

| スキル | 使う場面 | 変更するもの |
| --- | --- | --- |
| `tow-setup` | vault の設定、プロジェクトとの接続、他のエージェントへの TOW のインストール | 同意した設定 |
| `tow-frontmatter` | タグ、カテゴリ、その他のプロパティの提案、追加、変更、検査。プロジェクト文書へのタグ付け | 選んだ値だけ。ノートの本文とプロジェクト文書は変更しない |
| `tow-dictionary` | タグの登録、名前の変更、統合、参照。カテゴリの登録 | 辞書と、名前が変わったタグを使うノートの frontmatter |
| `tow-query` | vault と現在のプロジェクトから、話題、タグ、プロパティ、語でノートを探す | なし |
| `tow-send-vault` | プロジェクト文書を vault の新しいノートとして送る | 選んだ内容そのままのノートを 1 つ作る |

Claude Code では `/tow:tow-query`、Codex では `$` または `/skills` で `tow-query`、Antigravity では `/tow-query` を選びます。

## 本文はそのまま

`tow set` は指定した値だけを変更し、保存する前にノートの残りをバイト単位で比較します。コミットしていない変更があるノートでも同じです。Claude Code では、タグと辞書のスキルが依頼の終わりまで編集ツールを止めます。本文の変更は別に頼めば、いつもどおり行えます。

完全なロックではありません。指示に従わないエージェントがシェルコマンドでファイルを変えることはあり得るので、Git やバックアップは続けてください。

## 必要な環境

- プラグインをサポートする Claude Code、Codex、または Google Antigravity
- GitHub からのインストールに使用する Git
- Node.js 22.18 以降
- Obsidian CLI は任意。ネイティブ検索には、CLI が有効で、実行中のアプリから対象 vault にアクセスできることが必要。CLI がなくてもファイル検索は利用可能
- Python 3.10 以降（検索、インストール、更新以外のコマンドに必要。標準ライブラリのみ）

スキルは指定された範囲の vault ファイルを読み取り、承認された変更のみを適用します。開いたノートの内容は、エージェントのホストが自身のモデルとプライバシー設定に従って処理します。TOW にホスト型バックエンドはありません。コマンドの実行時に何もダウンロードせず、ファイルへのアクセスはホストが制御します。

## GitHub からのインストール

この公開リポジトリから直接インストールします。公式ディレクトリへの登録は任意です。以下のコマンドは `main` を使用します。インストール後はホストの新しいセッションを開始してください。検証、vault 設定、更新については、[インストールとトラブルシューティングのガイド](../docs/installation.md)を参照してください。

### Claude Code

```text
/plugin install tow --marketplace tag-ontology/tag-ontology-wiki
```

Claude Code 2.1.275 より前のバージョンでは、次を使用します。

```text
/plugin marketplace add tag-ontology/tag-ontology-wiki
/plugin install tow@tag-ontology-wiki
```

### Codex

シェルで実行します。

```bash
codex plugin marketplace add tag-ontology/tag-ontology-wiki --ref main
codex plugin add tow@tag-ontology-wiki
```

### Antigravity

シェルで実行し、その後 Antigravity の新しいセッションを開始します。

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

## 更新

使用するホストのコマンドをターミナルで実行し、新しいセッションを開始します。

**Claude Code:**

```bash
claude plugin update tow@tag-ontology-wiki
```

**Codex:**

```bash
codex plugin marketplace upgrade tag-ontology-wiki
codex plugin add tow@tag-ontology-wiki
```

**Antigravity:** 同じソースから再インストールします。

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

ホストのプラグイン一覧・詳細コマンドで、インストール済みのバージョンを確認してください。ホストごとの動作と確認方法は、[更新とトラブルシューティング](../docs/installation.md#update)を参照してください。

## 初めて使う

vault の保守だけを行う場合は、vault をホストのワークスペースとして開きます。vault 側の TOW ファイルは可視の `tow/` に置き、外部プロジェクトのメタデータは引き続きプロジェクト `.tow/` に置きます。プロジェクトで使う場合は、プロジェクトのワークスペースを開き、`tow-setup` を選択して vault を接続し、プロジェクトメタデータを登録します。新しいプロジェクトセッションで `tow-query` を選択し、次のように依頼します。

```text
私の vault は /absolute/path/to/vault です。カテゴリーまたは概念で、RAG に関する
プロジェクトノートを探し、置き換え済みの文書は除外してください。現在のプロジェクトと
接続済み vault の両方を検索し、一致するノートを読んでから要約して、出典・パス・一致理由・件数を返してください。ファイルは変更しないでください。
```

プロジェクト登録や辞書なしでも検索できます。プロジェクトへのタグ付けには `.tow/` メタデータが必要です。個人接続は `$TOW_VAULT` または `~/.tow/config.json` に保存され、プロジェクトファイルには記録されません。現在のディレクトリが vault 内にある場合、その vault が個人接続より優先されます。明示的に選ぶには `--root` を使います。vault 内での検索はその vault のみを対象にします。vault を整理するには `tow-setup` を選択してください。PARA の採用を確認し、既存の構成・スキーマを保持します。新しい vault 設定は `tow/config.json` に置かれ、従来の `.tow/` および 0.4.x vault も `tow/` に移行するまでは読み取れます。移行では従来の Markdown ルール文書を `tow/tags.md` / `tow/categories.md` に取り込み、元ファイルを削除した後はそれらへのノートリンクを更新してください。[セットアップガイド](../docs/installation.md#configure-the-vault)と[プロジェクト接続手順](../docs/installation.md#connect-a-vault-to-a-project)を参照してください。

## CLI とセットアップの確認

エージェントは `tow` コマンドを使います。`tow-setup` で一度登録すると、常にインストール済みのプラグインを実行するため、プラグインを更新すればコマンドも更新されます。`tow install` は他のエージェントにも TOW をインストールし、`tow update` はすべてのエージェントの TOW を更新します。どちらも `--apply` を付けるまでは予定を表示するだけです。登録しなくても `node <plugin>/scripts/tow.js` で同じことができます。コマンドの一覧は `tow help` にあります。プロジェクト用のコマンドはプロジェクトで実行し、vault を指定するときは `--root <vault>` を使います。

TOW 0.8.0 にも `tag-ontology` 0.8.0 にも、`doctor` コマンドはありません。まず次を実行してください。

```bash
python3 --version
node --version
tow --version
```

続いて[セットアップの確認](../docs/installation.md#check-the-setup)に従ってください。`tow check` は、辞書にないタグとカテゴリを一覧にします。辞書のない vault はエラーではありません。

## ドキュメント

- [インストール、vault 設定、トラブルシューティング](../docs/installation.md)
- [vault の規約とヘルパーコマンド](../docs/methodology.md)
- [評価と検証の限界](../docs/evaluation.md)

詳細ガイドは英語で管理しており、韓国語版は [`docs/ko/`](../docs/ko) にあります。

## コントリビューション

バグ報告、対象を絞った修正、ドキュメントの改善、翻訳の訂正を歓迎します。開発環境のセットアップ、検査、スキル参照資料と読者向け翻訳の区別については、[CONTRIBUTING.md](../CONTRIBUTING.md)をお読みください。バグの報告や機能の提案には、[Issue フォーム](https://github.com/tag-ontology/tag-ontology-wiki/issues/new/choose)をご利用ください。

## サポート

TOW は無料のオープンソースです。時間の節約に役立った場合は、[コーヒーで応援](https://buymeacoffee.com/namhyunko)していただけます。

## ライセンス

[Apache-2.0](../LICENSE)
