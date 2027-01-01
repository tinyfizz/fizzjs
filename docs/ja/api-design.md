# API 仕様

[TypeScript](https://github.com/tinyfizz/fizzjs/blob/main/src) · [REFERENCE.md](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md)

## 実行時の動作と型

設計幅と高さには有限の正数を指定します。`advanceTicks(0)` にも停止中の手動クロックが必要です。固定更新中に一時停止すると未処理の時間が保持されます。

`swipeThreshold` は設計座標の単位で指定します。ポインター ID の再利用で前の押下が解除されます。解放後もシーン内に表示されている対象だけがタップを受け取ります。重ね合わせでは `justify: 'stretch'` を使えます。テキストは割り当て幅で折り返し、幅指定のないグリッドは列ごとの自然幅を維持します。

既定値を省くと `getJSON<T>(key)` の戻り値は `T | null` です。`maxPoints` と `bubbleCount` は生成時に指定し、`lineCount` は後からも変更できます。

v0.8 のセーブデータを移行する場合は、このゲームが所有するキーだけを `legacyKeys` に指定します。`namespace` を省略すると、`createStorage(host, { legacyKeys: ['score'] })` は接頭辞のないキーを `fizzjs:` に移し、移行先に値があればその値を保持します。キーを列挙できないホストでは、元の名前空間を指定して `clear()` 用の索引に登録できます。

## 1. HostAdapter

入力、音声、フレーム制御をゲームロジックから分離します。

```ts
export interface HostAudioAdapter {
  playSfx(keyOrUrl: string, options?: { volume?: number }): void;
  playBgm(keyOrUrl: string, options?: { volume?: number; loop?: boolean }): void;
  stopBgm(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
}

export interface HostStorageAdapter {
  readonly temporary?: boolean;
  readonly length?: number;
  key?(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
}

export interface HostAdapter {
  canvas?: CanvasLike;
  getCanvas?(): CanvasLike;
  audio?: HostAudioAdapter;
  storage?: HostStorageAdapter;
  now(): number;
  requestFrame(callback: (timeMs: number) => void): number;
  cancelFrame(id: number): void;
  createImage(): ImageLike;
  createOffscreenCanvas?(width: number, height: number): CanvasLike | null;
  getViewport(): Viewport;
  getSafeArea(): SafeAreaSnapshot | null;
  exportImage?(options?: { type?: string; quality?: number }): Promise<string | null> | string | null;
  onResize(callback: (viewport: Viewport) => void): () => void;
  onSafeAreaChange?(callback: (snapshot: SafeAreaSnapshot | null) => void): () => void;
  onVisibilityChange(callback: (visible: boolean) => void): () => void;
  onMuteChange?(callback: (muted: boolean) => void): () => void;
  onPointer(callback: (event: HostPointerEvent) => void): () => void;
  onFocus?(callback: () => void): () => void;
  onBlur?(callback: () => void): () => void;
  onKey?(callback: (event: HostKeyEvent) => void): () => void;
  getGamepad?(index?: number): HostGamepadState | null;
  dispose?(): void;
}
```

通常の再生中に `host.audio.setMuted()` でユーザーのミュート設定を変更します。システムの割り込みを適用する前に `onMuteChange` に通知してください。画面が表示され、割り込みが終了すると、保存した設定に戻ります。

- `fizzjs/host/web` → `createWebHost({ canvas })`
- `fizzjs/host/headless` → `createHeadlessHost({ width, height, dpr, safeArea })`
- `@tinyfizz/fizzjs-host-minigame` → `createMinigameHost({ api, canvas })`
- `@tinyfizz/fizzjs-host-minigame/douyin-station` → `createDouyinStationHost({ canvas, dy })`
- `@tinyfizz/fizzjs-host-minigame/xiaohongshu` → `createXiaohongshuHost({ canvas, xhs })`

[構成の選択とリプレイ](./architecture.md) · `createApp({ host: {}, renderer: 'none', fixedStepMs: 10 })` · `app.advanceTicks(count)` · `AppEvents`

### WebHost のセーフエリア

`fizzjs@0.10.0` ではキャンバスごとにホストを一つ選び、`createApp({ host })` に渡します。`SafeAreaSnapshot` の `safeArea` と `avoidAreas` の各矩形には、ビューポートの CSS ピクセルで四辺の座標を指定します。DPR を掛けたり、右端や下端に余白の幅を指定したりしないでください。

```ts
import { createWebHost } from 'fizzjs/host/web';
import type * as Core from 'fizzjs/core';

export function embeddedHost(canvas: Core.CanvasLike) {
  return createWebHost({
    canvas,
    safeArea: ({ width, height }) => ({
      safeArea: { left: 0, top: Math.min(44, height), right: width, bottom: height },
      avoidAreas: [],
    }),
  });
}

export function subscribedHost(
  canvas: Core.CanvasLike,
  initial: Core.SafeAreaSnapshot | null,
  subscribe: (push: (value: Core.SafeAreaSnapshot | null) => void) => () => void,
) {
  return createWebHost({ canvas, safeArea: initial, onSafeAreaChange: subscribe });
}
```

`safeArea` はスナップショット、`null`（既定値）、または関数を受け取ります。`getSafeArea()` はその都度関数を呼びます。サイズや DPR が変わると resize の通知後にも再計算します。外部更新には `onSafeAreaChange` が受け取る通知関数を使い、`app.dispose()` 用に購読解除関数を返します。サイズ変更時は新しい値を送り、解除には `null` を送ります。計算用の関数も指定した場合、通知後も読み取りにはその関数が使われます。

### 小紅書のミニツール

`@tinyfizz/fizzjs-host-minigame@0.4.0` は `fizzjs@0.10.0` と併用します。古い WebHost では作成時にエラーになります。WebView の検証はシミュレーションのみです。実機で HUD を確認してください。

`xhs` を省略するとホストのウィンドウから取得します。システム情報とメニュー位置が不明な場合、下の例では上端が 88、下端が 828、カプセルは (290, 44) に 88 × 32 で配置されます。`topInset` は代替値で、`safeInsets.top` は実測値も上書きします。`capsuleAvoid: false` は代替カプセルだけを無効にします。`null` を含め `safeArea` を指定すると自動計算を置き換えます。

```ts
import type * as Core from 'fizzjs/core';
import {
  createXiaohongshuHost,
  resolveXiaohongshuSafeArea,
} from '@tinyfizz/fizzjs-host-minigame/xiaohongshu';

export function miniToolHost(canvas: Core.CanvasLike, xhs: unknown) {
  return createXiaohongshuHost({ canvas, xhs, safeInsets: { bottom: 16 } });
}

export const preview = resolveXiaohongshuSafeArea(
  { width: 390, height: 844 },
  { xhs: null, safeInsets: { bottom: 16 } },
);
```

---

## 2. fizzjs/core

### createApp(options)

```ts
export interface AppOptions {
  host: HostAdapter;
  designWidth?: number;  // default: 720
  designHeight?: number; // default: 1560
  maxDpr?: number;       // default: 2
  fontFamily?: string;   // default: 'sans-serif'
  uiScale?: number;      // default: 1 (global multiplier for responsive metrics)
  fixedStepMs?: number;  // optional fixed timestep (e.g. 16.6667); 0 = clamped variable step
  timeScale?: number;    // default: 1 (supports slow-motion / hit-stop)
  renderer?: '2d' | 'none'; // default: '2d' ('none' is @experimental for external renderers)
  seed?: number | string;
  theme?: ThemeConfig;
}
```

`app.mount(scene)` でシーンを設定し `start()` で開始します。`pause()` で押下状態を解除し、`resume()` で再開します。`app.on` で画面と安全領域の変化を監視します。

- `EventBus` → `on` / `once` / `off` / `emit` / `clear`
- `TimerManager` → `after(delayMs, fn)` / `every(intervalMs, fn, maxCount?)` 遅延や間隔が有限値でない場合は無効なハンドルを返します。
- `TweenManager` → `to(target, props, durationMs, ease)` / `fromTo` / `delay`
- `createRng(seed)` → `next` / `range` / `int`

シーンを外すと `scene.timers` と `scene.tweens` は自動的に消去されます。

### `fizzjs/extensions`

`fizzjs/extensions` の `createSimulationStep` を `SceneLike.update` または `Scene2D.onUpdate` に設定します。選択した処理を下記の順に同期実行し、ミリ秒からの変換は外部ライブラリとの境界で一度だけ行います。`afterFixedUpdate` で結果を記録します。例外が発生したら後続の処理を中止し、ステップの途中で実装を切り替えないでください。

`input → decide → physics → resolve → present`

`renderer: 'none'` の手動実行ではホストの型を維持します。自動実行には時計、画像の読み込みには画像ファクトリが必要です。安全領域内で HUD とワールドが消費しなかった押下だけが `unhandledPointerDown(designX, designY, id)` に届きます。実時間更新では例外時も `tickEnd` で後処理します。厳密なリプレイはフレームイベントを省きます。Station のネイティブ入力は `inputMode: 'native'`、ブラウザは `'dom'` を使えます。論理座標と DPR を分け、フォーカスを失ったらキー状態を消去します。

## 3. fizzjs/2d

### Node2D / Scene2D

`anchor` を基準に回転や拡大を行います。`hitPadding` でタップ領域を広げ、`onTap` で反応を登録します。ノードの破棄時には `track`、シーンの切り替え時には `trackMount` を利用します。

- `SafeBox2D` → `safe` / `centeredBand` / `viewport` / `design`
- `Stack2D` → `column` / `row` / `overlay`, `gap`, `padding`, `flex`
- `Grid2D` → `columns`, `colGap`, `rowGap`, `cellWidth`
- `Scene2D` → `camera.shake(intensity, durationMs)`, `hud`, `designToWorld(x, y)`

図形には `Rect2D` と `Circle2D`、操作には `Button2D` を使います。`Text2D` の `wrap: true` は日中韓の文字と欧文の単語を区別します。`Sprite` と `NineSlice` は画像またはアセットキーを受け取ります。独自描画には `CustomNode2D` を使います。

## 4. fizzjs/juice

タップに合わせて弾む動き、パーティクル、得点表示を加えます。

```ts
const juice = createJuice(scene, { maxParticles: 120, maxTexts: 24, layer: 'world' });
juice.pop(node, { scale: 1.14, durationMs: 240 });
juice.shake(scene.camera, 8, 140);
juice.burst({ x, y }, { count: 14, colors: ['#fde047', '#34d399'] });
juice.floatText({ x, y }, '+100');
juice.combo(count, { x, y });
```

リセット時に `juice.particles.clearEffects()` で粒子と浮動テキストを消去します。同じシーンのワールドと HUD 間で、カメラの移動、拡大縮小、揺れを考慮してドラッグできます。最後に指を離した位置で判定し、ドロップ成功時にタップは発生しません。決定とキャンセルの短押しは次の `input.read()` まで保持されます。

`ParticlePool` は固定数の粒子を再利用し、`app.rng` と経過時間に基づく減衰を使います。

## 5. 追加モジュール

- `fizzjs/ui` → `Badge2D`, `IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D`
- `fizzjs/grid` → `GridBoard`, `neighbors4`, `neighbors8`, `findMatches`, `collapseGravity`
- `fizzjs/fsm` → `createStateMachine`, `allow`, `elapsedMs`, `reset()`
- `fizzjs/physics` → `aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`, `resolveCircleCollision`, `createObjectPool`
- `fizzjs/juice` → `confetti`, `countUp`, `pulse`
- `fizzjs/host/headless` → `tapNode`, `swipeNode`, `getNodeCenterScreen`
- `fizzjs/input`, `fizzjs/input/2d`, `fizzjs/storage`, `fizzjs/dnd`, `fizzjs/audio-synth`, `fizzjs/i18n`
- `@tinyfizz/fizzjs-motion` → `SpringManager`, `Paperdoll2D`
- `@tinyfizz/fizzjs-effects` → `HitStop`, `Trail2D`, `ScreenFX2D`, `LiquidSurface2D`
- `@tinyfizz/fizzjs-vector` → `bakeVectorDoc`, `createVectorSprite`, `compileVectorDocToSvg`（`./organic`, `./anime`, `./nature`, `./props`, `./fx`）
  - 再現可能な髪には `hairBangs` / `hairFlow` (`{ variation: 0.8, splitTips: 0.6, flyaways: 4, seed: 31 }`) を使います。毛束の変化と毛先の分岐の深さは 0〜1、追加の後れ毛は四捨五入して 0〜12 本に制限され、`wisps` とは独立です。既存の描画を保つため、3 項目の初期値は 0 です。ローカルシードは数値または文字列で、初期値は 9 です。

`clear()` は子を取り外します。効果だけをリセットするには次のメソッドを使います。

- `SpriteParticlePool.clearParticles()`
- `Shockwave2D.clearRings()`
- `LightBurst2D.clearPulse()`
- `SpeedLines2D.clearLines()`

[アーキテクチャ](./architecture.md)

### Vector のベイク

セル塗り、フラットな絵、線画で同じ VectorDoc の配置を使えます。グループ全体を描いた後に不透明度を一度だけ適用します。半透明グループ、マスク、cel、網点には処理中の階層ごとに一時描画面が必要です。celShape には base、inkStroke には points、hatchRegion と screentoneRegion には shape を渡します。不正なパスやグラデーションの色停止点は描画前に拒否されます。

Chrome で画素、headless で構造を確認しました。各環境でオフスクリーン合成、グラデーション、コピーを検証してください。借用した targetCanvas の内容はベイク時に消去される場合があります。テクスチャを所有するのはハンドルだけです。使用後に解放してください。同じサイズで再ベイクするとキャンバスが維持されるため、確実なコピーと復元が必要です。解放後は更新できません。

cel の子要素はベース塗りの既存 alpha 内で順に合成され、塗りがないか透明なら表示されません。輪郭とアクセントは別に描画します。SVG の内部フィルターは対象環境で確認し、幾何学的なクリップには明示的な mask を使います。輪郭幅 0 では対象線を省略します。SVG 円弧フラグは 0 または 1 で、特殊な ID 接頭辞はエンコードされます。rebake 確定後の後片付けエラーは committed: true の AggregateError として onCleanupError に渡され、コールバックがないか失敗した場合は送出されます。コピーと復元が共に失敗するとピクセルは無効になり得ます。 onCleanupError 中に同じハンドルの rebake や dispose を呼ぶと例外になります。呼び出し終了まで待ってください。ES2020 型は errors と cause を構造的に公開し、実行時は AggregateError を使います。円弧演算のオーバーフローは割り当て前に拒否します。

Canvas は SVG の楕円弧を利用可能なネイティブ ellipse または変換した arc で描画し、両方がない場合は従来の三次曲線近似を維持します。従来の三次曲線近似と比べて境界や線のピクセルが変わる場合があります。parseSvgPath は引き続き正規化された三次曲線コマンドを返し、SVG は元のパスを保持します。

### Vector 0.2.0 と `fizzjs/geometry`（`fizzjs@0.10.0`）

有限の座標を使用してください。長さが有限でない場合や出力が 65,536 点を超える場合、`resamplePolyline` は `RangeError` を送出します。曲線の分割深度は最大 16 です。


- `fizzjs/geometry` はゼロ DOM・依存なしの純粋 2D 幾何サブパス（未使用時 `+0 B`）を提供し、2D ベクトル、アフィン変換、回転バウンディングボックス（`transformRectBounds` / `transformEllipseBounds`）、穴あき多角形の `pointInRegion`、線分交差、ベジェ評価・フラット化、角保持分割を備えます。
- `@tinyfizz/fizzjs-vector@0.2.0` は `fizzjs/geometry` を利用し、0.1.0 の 4 つの制限をすべて解消しました（標準 SVG 空白の厳格検証、`< 1e-6` 正弧半径の SVG F.6.6 スケーリング、`restore()` 同時失敗時の `AggregateError` 主例外保持、回転楕円 `screentoneRegion` の正確な範囲計算）。

## 6. 2D キャラクターアニメーション

`@tinyfizz/fizzjs-rig` · [2D キャラクターアニメーション](./character-animation.md)

`createRigFromManifest(manifest, resolvePart?, options?)` は `rig` に `Rig2D`、`poses` に `PosePlayer` を返します。`rig.attach(name, node)` で `Bone2D` に取り付けます。ポーズには `poses.transitionTo(name, { durationMs })`、クリップには `poses.play(name, { blendMs })` を使います。 `durationMs` または `blendMs` が有限値でない場合は、再生を中断せずに `false` を返します。

- `createWalkClip()` · `createRunClip()` · `createJumpClip()` · `createStrikeClip()`
- `SpringFollow` · `LookAt2D` · `BlinkController`
