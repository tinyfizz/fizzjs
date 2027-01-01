# エンジン比較

各エンジンのサイズは参考値です。ビルド方法や含まれる機能で変わります。

| エンジン | サイズ | 描画方式 | Zero-DOM | 主な用途 |
| --- | --- | --- | --- | --- |
| **FizzJS** | ≤ 28 KiB min+gzip | Canvas 2D | ✅ | 複数環境向けのカジュアルゲーム |
| KAPLAY | ~60–80 KB min+gzip | WebGL | ❌ DOM | ECS の試作 |
| Kontra.js | ~5–10 KB min+gzip | Canvas 2D | ❌ DOM | 小規模なブラウザゲーム |
| LeaferJS | ~70 KB+ min+gzip | Canvas 2D | ⚠️ `clip` | エディターや無限キャンバス |
| LittleJS | ~26–29 KB (2D) / ~165 KB+ (full) min+gzip | WebGL2 + C2D + 3D | ❌ DOM | 3D 演出のある Web ゲーム |

28 KiB min+gzip（非圧縮ソースの gzip 上限は 35 KiB）は `core + 2d + juice + host/web` が対象です。追加パッケージと画像は別途計測してください。

## 主な用途

オプションの `@tinyfizz/fizzjs-rig` でスプライトや Canvas 2D の図形を動かせます。ボーンと動作は JavaScript または FizzJS のマニフェストで定義します。ボーンやタイムラインのビジュアル編集、3D 描画には別のツールが必要です。 [2D キャラクターアニメーション](./character-animation.md)

着せ替えやコマアニメには `@tinyfizz/fizzjs-motion` の `Paperdoll2D` や `SpriteAnimator`、軌跡やヒットストップには `@tinyfizz/fizzjs-effects` を使います。

## サイズ

非圧縮のソースを gzip 圧縮したときの上限を `node scripts/check-contracts.mjs` で検証します。

<!-- fizzjs:budgets -->

| FizzJS | 上限 gzip (KiB) | ソース (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.24 | 8.99 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.69 | 25.95 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.50 | 32.65 |
| `fizzjs/geometry` | 4 | 12.17 | 3.86 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

[クイックスタート](./getting-started.md) · [アーキテクチャ](./architecture.md)
