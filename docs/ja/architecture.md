# アーキテクチャ

## 1. 基本ガイド

入力、音声、フレーム制御をゲームロジックから分離します。

```mermaid
flowchart TD
    subgraph App["Game & Business Platform Layer"]
        Logic["Gameplay Rules & State"]
        Theme["ThemeConfig\n(Colors / Textures / Strings)"]
        Platform["Business Platform Layer (e.g. @tinyfizz/platform)\nAds · Cloud Save · Share · Brand · Channel Rules"]
    end

    subgraph Official["Official Optional Packages (@tinyfizz/*)"]
        Motion["@tinyfizz/fizzjs-motion\nSpringManager · Paperdoll2D · SpriteAnimator"]
        Rig["@tinyfizz/fizzjs-rig\nRig2D · Bone2D · PosePlayer"]
        Effects["@tinyfizz/fizzjs-effects\nHitStop · Trail2D · ScreenFX2D · OffscreenMask"]
        MiniHost["@tinyfizz/fizzjs-host-minigame\nwx · tt · TTMinis · ks · my · ./douyin-station"]
    end

    subgraph Fizz["FizzJS Core Package (fizzjs — Zero Deps)"]
        Toolkit["On-Demand Toolkits\nui · input · input/2d · dnd · grid · fsm · physics · storage · i18n · audio-synth"]
        Juice["fizzjs/juice\nDeterministic ParticlePool · pop / shake / burst / floatText / combo"]
        R2D["fizzjs/2d\nScene2D (World + HUD) · Node2D · SafeBox2D · Stack2D · Grid2D\nRect2D · Circle2D · Button2D · ProgressBar2D · Text2D (CJK) · Sprite · NineSlice"]
        Core["fizzjs/core\nApp · EventBus · Rng · TimerManager · TweenManager · SafeLayout · AssetLoader · Scope"]
        Host["fizzjs/host/*\nweb · headless"]
    end

    Logic --> Toolkit
    Logic --> Platform
    Theme --> Core
    Motion --> R2D
    Rig --> R2D
    Effects --> R2D
    MiniHost --> Core
    Toolkit --> R2D
    Juice --> R2D
    R2D --> Core
    Host --> Core
```

### @tinyfizz/fizzjs-rig

`Rig2D` を直接作るか `createRigFromManifest(manifest, resolvePart)` で各パーツを `Bone2D` に割り当てます。リグは一度だけシーンに追加します。毎フレーム `PosePlayer` の後に `SpringFollow`、`LookAt2D`、`BlinkController` が動作し、遷移中も効果が続きます。

着せ替えやコマアニメには `@tinyfizz/fizzjs-motion` の `Paperdoll2D` や `SpriteAnimator`、軌跡やヒットストップには `@tinyfizz/fizzjs-effects` を使います。

[2D キャラクターアニメーション](./character-animation.md)

## 2. 依存関係

外部の実行時依存はありません。`core` は独立し、`2d` と `host/*` は `core` にのみ依存します。`juice` は `core` と `2d` を使用します。広告、課金、共有、クラウド保存はアプリ側で実装します。

## 3. Scene2D / HUD

`scene.add(node)` で追加したノードはカメラの移動、拡大、揺れに追従します。`scene.hud.add(node)` はデザイン座標で最前面に描画され、入力判定も優先されます。

## 4. SafeBox2D / Stack2D / Grid2D

`markLayoutDirty()` → `_measure(ctx, maxWidth)` → `_layout(ctx, safeLayout)`

テキストや表示状態を変更すると親まで再計算の対象になります。画面や安全領域が変わると `SafeBox2D` が追従します。`Stack2D` は行、列、重ね合わせに対応し、`Grid2D` は均等幅か固定幅の列に配置します。非表示の要素は間隔も消えます。余白はタップを通し、配置には `anchor` が反映されます。

## 5. 座標とフレーム

Web では CSS で表示サイズを指定します。画面入力は Canvas の境界を使って論理座標に変換され、描画バッファは DPR に応じて拡大されます。デザイン座標から `designToWorld` でワールド座標へ変換し、各ノードのローカル変換を考慮します。

固定ステップでは `afterFixedUpdate` の直後に最後のシーン変更要求を適用します。描画中に登録した `afterNextRender` は次の描画を待ちます。

## 6. サイズ

非圧縮のソースを gzip 圧縮したときの上限を `node scripts/check-contracts.mjs` で検証します。

| FizzJS | gzip |
| --- | --- |
| `fizzjs/core` | ≤ 9 KiB |
| + `fizzjs/2d` | ≤ 26 KiB |
| + `fizzjs/juice` + `fizzjs/host/web` | ≤ 35 KiB |
| `fizzjs/input` | ≤ 2 KiB |

gzip で 35 KiB の上限は `core + 2d + juice + host/web` が対象です。追加パッケージと画像は別途計測してください。
