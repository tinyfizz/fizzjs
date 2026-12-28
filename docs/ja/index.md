# FizzJS · 概要

FizzJS `v0.9.0` · [Rig `v0.2.0`](./character-animation.md)

AI と作る、DOM に依存しない軽量 2D ゲームエンジン

JavaScript でブラウザやミニゲーム向けのゲームを開発。必要に応じてボーンアニメーション、着せ替え、エフェクトを追加できます。

**[2D キャラクターアニメーション](./character-animation.md)** — [レッサーパンダの表情と帽子を切り替える](https://fizzjs.tinyfizz.com/character-slots/?lang=ja)。

## AI と初めてのゲームを作る

まず[デモ](../demo/)で画面をタップしてみましょう。次にサンプルを動かし、得点や演出を変えてみてください。

1. [エンジン比較](./comparison.md) — 主な用途
2. [クイックスタート](./getting-started.md) — タップに合わせて弾む動き、パーティクル、得点表示を加えます。
3. AI に次の資料を渡します。 [REFERENCE.md](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md) · [AI Skill](https://github.com/tinyfizz/fizzjs/blob/main/skills/fizzjs/SKILL.md)

## 複数の環境で公開する

- [アーキテクチャ](./architecture.md) — 画面を回転しても HUD を安全領域内に保ちます。
- [API 仕様](./api-design.md) — 入力、音声、フレーム制御をゲームロジックから分離します。
- [プラットフォーム互換性](./platform-compatibility.md) — シードを固定し、Node.js で入力を再現します。

[CHANGELOG](https://github.com/tinyfizz/fizzjs/blob/main/CHANGELOG.md) · [English](../en/index.md)

## AI コーディング用

[llms.txt](https://fizzjs.tinyfizz.com/llms.txt) · [llms-full.txt](https://fizzjs.tinyfizz.com/llms-full.txt) · [SKILL.md](https://fizzjs.tinyfizz.com/skills/fizzjs/SKILL.md) · [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md)

[10 種類のゲームを試す](../starters/) · [ゲームテンプレートと自動テスト](./game-templates.md)
