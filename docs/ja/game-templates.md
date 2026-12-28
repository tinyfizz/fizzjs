# ゲームテンプレートと自動テスト

表からゲームを選び、コード でソースを開きます。タップ以外はシーンと一緒に `stage.mjs` + `messages.mjs` をコピーします。ペットと対話キャラクターには `buddy.mjs` と `@tinyfizz/fizzjs-rig`、着せ替えには `@tinyfizz/fizzjs-motion` が必要です。対話キャラクターは既定でローカル動作し、AI が生成した動作の配列も `setSequence` で受け取れます。

全10種類が英語、簡体字中国語、日本語、韓国語、スペイン語、ブラジルポルトガル語に対応し、進行状況を保ったまま言語を切り替えられます。

`createGameScene(app, 'ja')` · `game.setLocale('ja')`

| 10 種類のゲームを試す | ID |
| --- | --- |
| [タップ](../starters/?game=tap-game) | `tap-game` |
| [マッチ 3](../starters/?game=match-3) | `match-3` |
| [合成](../starters/?game=merge) | `merge` |
| [放置](../starters/?game=idle) | `idle` |
| [ラン](../starters/?game=runner) | `runner` |
| [バーチャルペット](../starters/?game=virtual-pet) | `virtual-pet` |
| [着せ替え](../starters/?game=dress-up) | `dress-up` |
| [神経衰弱](../starters/?game=cards) | `cards` |
| [診断カード](../starters/?game=interest-card) | `interest-card` |
| [対話キャラクター](../starters/?game=character) | `character` |

`game.reset()` は操作中のポインターを解除します。`app.mount(null)` の後に同じシーンを再マウントするとタイマーとレイアウト監視が再開します。ターン途中の切り替えと操作後の HUD を確認してください。

## 自動検証

依存関係のインストール後、リポジトリで順に実行すると、単体、全テンプレート、AI 向け資料を検証できます。変更後は自分のシーン生成関数を `acceptGame` に渡し、入力後の得点や盤面を確認します。

```sh
npm run check:games -- merge
npm run check:games
npm run check:ai
npm run --silent check:games -- merge --json
```

750ミリ秒以内にタップするとコンボが続き、3回ごとに倍率適用後に10点加算されます。ドラッグと吸着は親の拡縮と回転に対応します。再開時にタッチを解除し、50回の再開、5回のシーン再生成と購読解除を確認します。

## テスト失敗時の対処

- タップが効かない — 対象の中心と HUD の入力遮断を確認します。
- HUD が重なる — `scene.hud` に `SafeBox2D` を配置し、狭い画面で再確認します。
- 再開始後も前の処理が走る — 古いタイマーを解除し、カードが不一致の間に再開始して 700 ミリ秒待ちます。
- 再生結果が違う — `app.rng` に統一し、保存状態を分離して最初の差分を調べます。

[10 種類のゲームを試す](../starters/) · [テンプレートのソース](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [自動検証](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [トラブルシューティング](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md)

## パフォーマンス測定

10種類のゲーム、1,000ノード、100セル、500粒子、20体と100体のリグを測定します。Node では初回フレーム、P50、P95、P99 と Canvas 操作数を記録します。同じ端末で変更前後を比較してください。

```sh
npm run benchmark -- --output before.json
npm run benchmark -- --compare before.json --output after.json
npm run check:perf
npm run perf:trend -- before.json after.json
npx --no-install playwright-core install chromium
npm run test:browser
npm run test:consumer-browser
```

50回のリセットごとにゲームを進め、ボタンの反応が1回で状態が戻ることを確認します。Chromium の導入後に `npm run test:acceptance-faults` を実行し、入力の遮断、粒子の欠落、アニメーション停止を検出します。844 × 310 の横長キャンバスでも安全領域と HUD 操作を検証します。

同じ端末で5回の中央値を比較します。再作成と同じシーンの再マウントを各48回行い、強制GC後のヒープ増加を各2 MiB以内に抑えます。Chromium で6言語、タブレット、横画面、終了画面と CPU を4倍減速した4種類の負荷を確認します。実機では別途計測してください。

[ブラウザーのフレーム間隔を測定](../starters/?perf=1&game=virtual-pet&lang=ja)

最初の60区間を除き、300区間を記録して JSON で保存できます。リサイズ、非表示、言語変更で測定が再開します。 [測定方法と参考値](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
