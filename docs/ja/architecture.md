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
        Effects["@tinyfizz/fizzjs-effects\nHitStop · Trail2D · ScreenFX2D · OffscreenMask\nSpriteParticlePool · Shockwave2D · LiquidSurface2D · LightBurst2D · SpeedLines2D"]
        Vector["@tinyfizz/fizzjs-vector\nCore · organic · anime · nature · props · fx"]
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
    Vector --> R2D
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

<!-- fizzjs:budgets -->

| FizzJS | 上限 gzip (KiB) | ソース (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.24 | 8.99 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.69 | 25.95 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.50 | 32.65 |
| `fizzjs/geometry` | 4 | 12.17 | 3.86 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

gzip で 35 KiB の上限は `core + 2d + juice + host/web` が対象です。追加パッケージと画像は別途計測してください。

## 7. 拡張パッケージとインスタンス単位の差し替え

簡単な運動には `fizzjs/physics`、Web Audio の合成音には `fizzjs/audio-synth`、登録済みの音声ファイルには `host.audio?.playSfx(key)` を使います。関節の制約を解くような専門機能は拡張パッケージに分けます。公式のネイティブ拡張は `fizzjs` の対応範囲を `peerDependencies` に宣言し、公開された `fizzjs/*` とパッケージ内のモジュールだけを参照します。

互換性のある既存の実装を優先し、未指定なら組み込みの動作を使います。アプリやシーンの作成時に役割ごとに実装を一つ選びます。機能の追加にはノードやファクトリを組み合わせ、同じ動作の差し替えにはコールバックを渡します。指定の競合や型の誤りは初期化時に検出します。グローバル登録や共有プロトタイプの変更は避けてください。

[ボールの反発例](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/bounce-scene.mjs)のオプションはゲーム側で定義しています。`advance` の既定値は `stepBody` です。シミュレーションの各ステップで `dtMs`（ミリ秒）を使ってワールド座標の物体を一度更新し、`{ grounded, bounced }` を返します。`playBounce` はそのシーンの効果音だけを差し替えます。マウントごとのリソースは `scene.trackMount()` に登録し、再マウント時に作り直します。共有サービスの解放は所有者に任せます。既定とカスタムの両方を同時に動かして独立性を確認してください。

## 8. 機能と配信先で組み立てる

コアは時間、イベント、タイマー、補間、リソースとシーンの寿命を管理します。ホストとシーンは公開契約で接続します。Canvas 2D、HUD、入力、ゲーム用ツールはサブパスで選びます。専用システムや外部描画は任意です。役割ごとに既存の互換実装、組み込み、公式拡張、直接利用できるライブラリ、ブリッジの順で検討します。

ルール、入力コマンド、セーブ、リプレイを共有し、描画、操作、音声、保存の入口は配信先別に用意します。下の例は同じロジックから三つのビルドを作り、選んだ描画処理だけを含めます。物理エンジンを替えた場合は衝突とリプレイを再検証します。

`renderer: 'none'` ではコアはキャンバスを要求しません。外部ループから毎フレーム一度 `app.update(dtMs)` を呼びます。別のビューが入力を扱う場合は WebHost に `pointerInput: false` を指定します。Three.js は WebGL、LeaferJS は独自のレイアウトと再描画を使います。サイズ、画素比、停止、入力、解放を配信先ごとに確認します。Chromium の結果だけではミニゲーム実機の動作を保証できません。

マウント後、非同期処理の前に `fizzjs/extensions` の `createMountScope(scene)` を呼びます。`scope.own(resource, release)` は古い結果を解放して null を返します。借用したものは所有者に任せます。`getRenderChildren()` は読み取り専用です。Rig は `pose`、`constraint` の順で処理します。追加は次のステップから有効で、`unuse` は登録だけを解除します。

ノード、シミュレーション、ブリッジ、ホストの非公開ひな形を生成できます。外部 peer のバージョン範囲はブリッジだけに宣言します。メソッドと引数には単位を明記し lowerCamelCase を使います。機能一覧、二つのインスタンス、成果物、素材、操作、再開と解放を確認します。

[機能一覧](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/extensions.json) · [統合ガイド](https://fizzjs.tinyfizz.com/skills/fizzjs/references/extensions.md) · [共通ロジック](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/game.mjs) · [Canvas 2D](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/canvas.mjs) · [LeaferJS](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/leafer.mjs) · [Three.js](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/three.mjs)

### 動作確認

```sh
node skills/fizzjs/scripts/select-modules.mjs headless animated-character
node skills/fizzjs/scripts/select-modules.mjs web dress-up --evidence=probe.json
node skills/fizzjs/scripts/select-modules.mjs web platformer --engine=kaplay
npm run new:extension -- simulation @tinyfizz/fizzjs-example packages/example
npm run catalog
npm run check:extensions
npm run check:compat
npm run check:size
```

## 9. 構成の選択とリプレイ

1. 軽量な 2D ゲームは FizzJS 本体から始めます。検証済みのシミュレーションを再利用する利点がなければ既存のエンジンを維持します。LittleJS はページ分離の試験専用で、KAPLAY と Kontra は設計の比較対象です。
2. 配信先ごとに構成を選び、入口の `hostOptions` を WebHost に渡します。時計、描画面、入力経路ごとに管理者を一つに絞ります。ビューがキーを扱う場合は `keyboardInput: false` を設定し、HUD が処理した操作はワールドに渡しません。
3. ホストとシーンはアプリごとに用意します。必要に応じて `SceneLike.update`、`render`、`handlePointer` を実装し、`AppEvents` で観測します。入力、判断、物理、判定、演出の順に進めます。各コントローラーを一つの Rig に割り当て、親の変更時も同じステップで二重更新しません。
4. 演出用に初期化時に `app.rng.fork('visual')` を呼びます。実時間では 1 フレーム最大 100 ms、固定更新は最大 5 回です。`app.tickCount` と `app.droppedMs` を確認します。ヒットストップ中も `app.baseTimeScale` は保持されます。再生時は自動ループを止め、正の固定刻みで `app.advanceTicks(count)` を呼び、倍率とフレームイベントを除外します。物理の変更はバージョン管理し、各ステップの状態を比較します。
5. `createStorage` にはコロンを含まないゲーム固有の名前空間を指定し、`temporary` と書き込みエラーを確認します。消去はその範囲内に限ります。選んだ実装だけを同梱し、検証済みの代替実装への切り替えは起動時に限定します。
6. 実測機能を `probe.json` に記録します。`verified` の場合だけインポートを採用し、`review` なら証拠を追加、`blocked` なら競合を解消、`keep-engine` なら既存エンジンを維持します。最終ビルドと実機は別途検証します。表の `simulated` は模擬 API による試験です。

実行前に `commands` のスクリプトを確認します。null は該当するコマンドがないことを示します。

`probe.json`

```json
{ "host": "web", "features": ["canvas2d", "pointer"] }
```

`@tinyfizz/fizzjs-vector` · `vector-baking` → `canvas2d` + `offscreen-canvas` · `vector-svg` → SVG · [Vector](./api-design.md)

<!-- fizzjs:entries -->

| エントリ | 対応ホスト | 必須機能 | 検証環境 |
| --- | --- | --- | --- |
| `@tinyfizz/fizzjs-effects` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-host-minigame` | wx, tt, ks, my, ttminis | minigame-api | simulated |
| `@tinyfizz/fizzjs-host-minigame/douyin-station` | douyin-station | station-api | simulated |
| `@tinyfizz/fizzjs-host-minigame/xiaohongshu` | web | web-canvas | simulated |
| `@tinyfizz/fizzjs-map` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-motion` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-navigation` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-rig` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-vector` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/organic` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/anime` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/nature` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/props` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/fx` | web, headless | — | headless |

<!-- /fizzjs:entries -->

## 10. ステップの順序、所有権、検証

コアは時計、イベント、シーンの寿命、シード付き乱数を管理します。描画、入力、ジャンル固有の機能は配信先ごとに選びます。既存のエンジンがある場合はゲームルールの共有を優先し、シミュレーションの時計を一つにします。

`fizzjs/extensions` の `createSimulationStep` を `SceneLike.update` または `Scene2D.onUpdate` に設定します。選択した処理を下記の順に同期実行し、ミリ秒からの変換は外部ライブラリとの境界で一度だけ行います。`afterFixedUpdate` で結果を記録します。例外が発生したら後続の処理を中止し、ステップの途中で実装を切り替えないでください。

`input → decide → physics → resolve → present`

`renderer: 'none'` の手動実行ではホストの型を維持します。自動実行には時計、画像の読み込みには画像ファクトリが必要です。安全領域内で HUD とワールドが消費しなかった押下だけが `unhandledPointerDown(designX, designY, id)` に届きます。実時間更新では例外時も `tickEnd` で後処理します。厳密なリプレイはフレームイベントを省きます。Station のネイティブ入力は `inputMode: 'native'`、ブラウザは `'dom'` を使えます。論理座標と DPR を分け、フォーカスを失ったらキー状態を消去します。

マウントごとに `createMountScope` を作り、取得したリソースをすぐに登録します。解除時は逆順に解放し、期限切れの結果は即座に解放します。借りたオブジェクトは呼び出し元に任せ、共有リソースは自分の利用権だけを返します。マウントに失敗するとシーンは空になります。以前のシーンを破棄するときだけ `replaceScene` を使います。

ブリッジは `bridges/<slug>` に置き、各 peer 依存を個別にテストします。ライブラリのビルドでは `fizzjs`、`fizzjs/*`、peer を外部依存にします。対象環境で実際のメソッドを呼び、同じ入力を再生して各ステップの状態、画素、再起動、初期化失敗時の解放を確認します。

`verified` は静的な選択の確認です。`planId` にビルドを対応付け、gzip サイズを測定し、実行結果と実機報告を `artifactId` に関連付けます。証拠がない場合は `unknown` です。模擬ホストだけで実機対応を判断できません。

[bridges](https://fizzjs.tinyfizz.com/skills/fizzjs/references/bridge-delivery.md) · [select-modules.mjs](https://fizzjs.tinyfizz.com/skills/fizzjs/references/modules.md)
