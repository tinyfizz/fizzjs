# エンジン比較

各エンジンのサイズは参考値です。ビルド方法や含まれる機能で変わります。

| エンジン | サイズ | 描画方式 | Zero-DOM | 主な用途 |
| --- | --- | --- | --- | --- |
| Kontra.js | ~5–15 KB | Canvas 2D | ❌ DOM | 小規模なブラウザゲーム |
| LeaferJS | ~70 KB+ | Canvas 2D | ⚠️ `clip` | エディターや無限キャンバス |
| LittleJS | ~204 KB gzip | WebGL2 + C2D + 3D | ❌ DOM | 3D 演出のある Web ゲーム |
| KAPLAY | ~150–250 KB+ | WebGL | ❌ DOM | ECS の試作 |
| **FizzJS** | ≤ 35 KiB gzip | Canvas 2D | ✅ | 複数環境向けのカジュアルゲーム |

gzip で 35 KiB の上限は `core + 2d + juice + host/web` が対象です。追加パッケージと画像は別途計測してください。

## 主な用途

オプションの `@tinyfizz/fizzjs-rig` でスプライトや Canvas 2D の図形を動かせます。ボーンと動作は JavaScript または FizzJS のマニフェストで定義します。ボーンやタイムラインのビジュアル編集、3D 描画には別のツールが必要です。 [2D キャラクターアニメーション](./character-animation.md)

着せ替えやコマアニメには `@tinyfizz/fizzjs-motion` の `Paperdoll2D` や `SpriteAnimator`、軌跡やヒットストップには `@tinyfizz/fizzjs-effects` を使います。

## サイズ

非圧縮のソースを gzip 圧縮したときの上限を `node scripts/check-contracts.mjs` で検証します。

<!-- fizzjs:budgets -->

| FizzJS | 上限 gzip (KiB) | ソース (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.37 | 8.96 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.81 | 25.93 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 139.74 | 32.45 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

[クイックスタート](./getting-started.md) · [アーキテクチャ](./architecture.md)
