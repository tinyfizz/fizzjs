# プラットフォーム互換性

## 1. 複数の環境で公開する

| 環境 | アダプター | 状態 | 確認項目 |
| --- | --- | --- | --- |
| Node.js | `fizzjs/host/headless` | 検証済み | シードを固定し、Node.js で入力を再現します。 |
| Web H5 | `fizzjs/host/web` | 実験段階 | DPR 1× / 2× |
| 小紅書のミニツール (`xiaohongshu-minitool`) | `@tinyfizz/fizzjs-host-minigame/xiaohongshu` | シミュレーション | [WebHost 0.10.0](./api-design.md) · 実機でカプセル回避と画面回転を確認 |
| Douyin Station | `@tinyfizz/fizzjs-host-minigame/douyin-station` | 実験段階 | `dy.watchSafeArea()`, `centeredBand` |
| WeChat / Douyin / TikTok / Kuaishou / Alipay | `@tinyfizz/fizzjs-host-minigame` | 実験段階 | `wx` / `tt` / `TTMinis.game` / `ks` / `my` |
| HTML / itch.io / CrazyGames / Poki / YouTube / Yandex / Telegram / Discord | `fizzjs/host/web` | 計画中 | HTML + JS + CSS |

## 2. Zero-DOM / Canvas 2D

`core`、`2d`、`juice` では `window` や `document`、`localStorage` を直接参照しません。画像、音声、入力は `HostAdapter` 経由で扱います。ヒット判定は数式で行い、オフスクリーン Canvas を割り当てません。

次の操作は避けてください。

- `ctx.lineDashOffset = …`, `Path2D`, `ctx.roundRect()`, `ctx.clip()`
- `canvas.ownerDocument`, `canvas.parentElement`, `canvas.parentNode`
- `event.canvasX`, `event.canvasY`
- `CanvasRenderingContext2D.prototype.* = …`

合成モードは `source-over` と `lighter` に限定します。

## 3. 配信先ごとの規則

外部リンク、QR コード、広告、起動画面の制御はアプリのプラットフォーム層に置きます。

## 4. 公開前の確認

1. `node scripts/link-local.mjs` → `npm run check`
2. `npm run test:all` → `npm run verify:pack`
3. `examples/douyin-station-demo` → `douyin-interact-bridge-cli check`
4. 実機で縦横の表示、DPR 1× と 2×、安全領域、タッチ入力を確認します。

[クイックスタート](./getting-started.md)

[2D キャラクターアニメーション](./character-animation.md) — 実機で画像の読み込み、関節の位置、画面回転後のタップ位置、複数のキャラクターを表示したときのフレーム時間を確認します。
