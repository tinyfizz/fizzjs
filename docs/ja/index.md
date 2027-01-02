# FizzJS · 概要

FizzJS `v0.10.0` · [Rig `v0.3.0`](./character-animation.md)

AI と作る、35 KiB 以下の高速起動 2D ゲームエンジン

ブラウザや WebView で軽快に動く 2D カジュアルゲームを JavaScript で開発。安全領域 HUD、Node.js 自動検証、必要に応じてボーンアニメーションやミニゲーム向け宿主も追加できます。

**[2D キャラクターアニメーション](./character-animation.md)** — [レッサーパンダの表情と帽子を切り替える](https://fizzjs.tinyfizz.com/character-slots/?lang=ja)。

## AI と初めてのゲームを作る

まず[デモ](../demo/)で画面をタップしてみましょう。次にサンプルを動かし、得点や演出を変えてみてください。

1. [エンジン比較](./comparison.md) — 主な用途
2. [クイックスタート](./getting-started.md) — タップに合わせて弾む動き、パーティクル、得点表示を加えます。
3. AI に次の資料を渡します。 [REFERENCE.md](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md) · [AI Skill](https://github.com/tinyfizz/fizzjs/blob/main/skills/fizzjs/SKILL.md)

## 複数の環境で公開する

- [アーキテクチャ](./architecture.md) — 画面を回転しても HUD を安全領域内に保ちます。
- [API 仕様](./api-design.md) — `fizzjs` 全 18 サブパスの完全な API リファレンス。
- [公式拡張パッケージ](./extensions.md) — `@tinyfizz/fizzjs-motion`、`effects`、`rig`、`vector`、`host-minigame`。
- [プラットフォーム互換性](./platform-compatibility.md) — シードを固定し、Node.js で入力を再現します。

[CHANGELOG](https://github.com/tinyfizz/fizzjs/blob/main/CHANGELOG.md) · [English](../en/index.md)

## AI コーディング用

[AI スキルと自動検証](./ai-skills.md) · [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) · [llms-full.txt](https://fizzjs.tinyfizz.com/llms-full.txt) · [SKILL.md](https://fizzjs.tinyfizz.com/skills/fizzjs/SKILL.md) · [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md)
