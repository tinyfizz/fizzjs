# AI スキルと自動検証

FizzJS は公式 AI スキル（`skills/fizzjs/`）を npm パッケージに同梱しています。`llms.txt`、`REFERENCE.md`、スターターテンプレート、Node.js ヘッドレス検証スクリプトと組み合わせることで、コーディングエージェントが導入済み SDK バージョンの規約に従って開発・検証できます。

スキルは単独で動作します。[FizzDev](https://fizzjs.tinyfizz.com/skills/fizzjs/references/fizzdev.md) はインストール済みの場合に限り任意で使用できます。SDK と導入済みの公式拡張を一緒に更新してください。

ブラウザ上でエンジンの表現を体験したい場合は [デモ](../demo/) を開いてください。

---

## 1. コーディングエージェントへのインストール

プロジェクトごとに導入した `fizzjs` パッケージからインストールし、エージェントがそのプロジェクトの SDK バージョンに一致するスキルを参照できるようにします。

```sh
npm install fizzjs
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs
```

| ツール / 環境 | 推奨セットアップ |
| :--- | :--- |
| **Codex、Gemini CLI、Antigravity、Cursor** | 上記の `install.mjs` を実行（プロジェクト内の `.agents/skills/fizzjs` に配置）。 |
| **Claude Code** | `node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --target .claude/skills/fizzjs` を実行。 |
| **Web チャット（ChatGPT、Gemini、Claude）** | [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) または [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md) を共有（複数モジュールにまたがる場合は [llms-full.txt](https://fizzjs.tinyfizz.com/llms-full.txt)）。 |

---

## 2. 複数バージョンの並行開発と SDK 更新

旧バージョンのゲームを保守しながら新バージョンで新作を開発する場合は、次の運用でスキルのバージョンずれを防ぎます。

1. **グローバルではなくプロジェクト単位で配置する。** 各リポジトリの `.agents/skills/fizzjs/` はそのリポジトリの `node_modules/fizzjs` から生成します。
2. **SDK を更新したらスキルも同期する。** インストーラーは `.fizzjs-version` にバージョンを記録します。更新時は `--update` を実行します。

```sh
npm install fizzjs@0.10.0
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --update
```

0.9.1 以降の `--update` は FizzJS の所有マーカー、バージョンマーカーとスキル名を確認します。0.9.0 などマーカーのない旧版は別の場所に移し、引数なしでインストールしてください。更新時は一時コピーを検証し、バックアップ先を表示します。ローカルの変更はそこから復元できます。シンボリックリンクを含まない実パスを指定してください。ローカルの更新バックアップを誤ってコミットしないよう、`.fizzjs-*`（例：`.agents/skills/.fizzjs-*`）を `.gitignore` に追加することを推奨します。

3. **バージョンずれを自動検出する。** CI や更新後に `--check` を実行すると、SDK とスキルの不一致を非ゼロ終了で検出できます。

```sh
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --check
```

4. **導入済みの `.d.ts` 型定義を最終基準にする。** `check-api.mjs` はプロジェクト内の `node_modules/fizzjs` の型定義に対してインポートと引数を検証します。

---

## 3. 同梱スターターテンプレート（ソース参照）

スキルには AI や開発者がコピーして改変できる 10 種類の最小シーンファクトリー（各 50〜90 行）が含まれています。タップゲーム以外は `stage.mjs` と `messages.mjs` を一緒にコピーします（キャラクター系は `buddy.mjs` と `@tinyfizz/fizzjs-rig`、着せ替えは `@tinyfizz/fizzjs-motion` が必要です）。

| ジャンル | ID | ソース |
| :--- | :--- | :--- |
| タップ | `tap-game` | [tap-game/scene.mjs](../../skills/fizzjs/assets/tap-game/scene.mjs) |
| マッチ 3 | `match-3` | [templates/match-3.mjs](../../skills/fizzjs/assets/templates/match-3.mjs) |
| 合成 | `merge` | [templates/merge.mjs](../../skills/fizzjs/assets/templates/merge.mjs) |
| 放置 | `idle` | [templates/idle.mjs](../../skills/fizzjs/assets/templates/idle.mjs) |
| ラン | `runner` | [templates/runner.mjs](../../skills/fizzjs/assets/templates/runner.mjs) |
| バーチャルペット | `virtual-pet` | [templates/virtual-pet.mjs](../../skills/fizzjs/assets/templates/virtual-pet.mjs) |
| 着せ替え | `dress-up` | [templates/dress-up.mjs](../../skills/fizzjs/assets/templates/dress-up.mjs) |
| 神経衰弱 | `cards` | [templates/cards.mjs](../../skills/fizzjs/assets/templates/cards.mjs) |
| 診断カード | `interest-card` | [templates/interest-card.mjs](../../skills/fizzjs/assets/templates/interest-card.mjs) |
| 対話キャラクター | `character` | [templates/character.mjs](../../skills/fizzjs/assets/templates/character.mjs) |

全 10 テンプレートは `createGameScene(app, 'ja')` と `game.setLocale('ja')` で 6 言語のライブ切替に対応しています。

---

## 4. AI 編集後の自動検証

```sh
node .agents/skills/fizzjs/scripts/check-api.mjs scene.mjs --json
node .agents/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json
node .agents/skills/fizzjs/scripts/check-games.mjs merge --json
```

独自ゲームへ改変した後は `.agents/skills/fizzjs/scripts/acceptance.mjs` の `acceptGame` に自分のシーンファクトリーを渡し、得点・盤面・リセット・再マウントを検証します。

### よくある失敗と修正

- **タップが効かない** — 対象の中心座標と、HUD 装飾が入力を遮っていないか確認し、装飾は `interactive: false` にします。
- **HUD が重なる** — `scene.hud` に `SafeBox2D` を使い、ゲーム領域に `flex: 1` の余白を置きます。
- **リセット後に古い処理が動く** — `reset()` でタイマーを止め、`scene.cancelPointers(true)` を呼び出します。
- **同じシードで再現がずれる** — 乱数は `app.rng` に統一し、保存領域の名前空間をゲームごとに分けます。

---

## スキル関連資料

[SKILL.md](https://fizzjs.tinyfizz.com/skills/fizzjs/SKILL.md) · [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) · [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md) · [テンプレートのソース](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [自動検証](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [トラブルシューティング](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md) · [パフォーマンス計測](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
