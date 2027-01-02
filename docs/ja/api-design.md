# API 仕様

完全な TypeScript 定義は `src/**/*.d.ts` および `packages/*/src/*.d.ts` にあります。単一ページ早見表は [`REFERENCE.md`](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md)、公式拡張パッケージ（`@tinyfizz/fizzjs-*`）は **[公式拡張パッケージガイド](./extensions.md)** を参照してください。

---

## コアパッケージ公開サブパス一覧（`fizzjs@0.10.0`）

| サブパス | 用途 | 主なエクスポート |
| :--- | :--- | :--- |
| `fizzjs` | ルート集約エントリ | `fizzjs/core`、`fizzjs/2d`、`fizzjs/juice` を再エクスポート |
| `fizzjs/core` | ループ、クロック、RNG、タイマー、トゥイーン、レイアウト、アセット | `createApp`、`SafeLayout`、`createResponsiveMetrics`、`AssetLoader`、`TimerManager`、`TweenManager`、`Ease`、`createRng`、`EventBus` |
| `fizzjs/2d` | ゼロ DOM シーングラフ、HUD、宣言的レイアウト、UI ノード | `Scene2D`、`Node2D`、`Camera2D`、`SafeBox2D`、`Stack2D`、`Grid2D`、`LayoutNode`、`Rect2D`、`Circle2D`、`Text2D`、`Button2D`、`ProgressBar2D`、`Sprite`、`NineSlice`、`CustomNode2D`、描画ヘルパー |
| `fizzjs/juice` | 決定論的パーティクルと演出フィードバック | `createJuice`、`ParticlePool` |
| `fizzjs/ui` | ゼロ DOM カジュアルゲーム UI キット | `Badge2D`、`IconButton2D`、`Modal2D`、`RichText2D`、`Toast2D` |
| `fizzjs/input` | キーボード・ゲームパッド入力（2D 依存なし） | `createInput` |
| `fizzjs/input/2d` | ゼロ DOM バーチャル操作 UI | `VirtualJoystick2D`、`DPad2D` |
| `fizzjs/storage` | 名前空間付きクロスホスト永続化 | `createStorage`、`createMemoryStorage` |
| `fizzjs/dnd` | ドラッグ＆ドロップとスナップ領域 | `makeDraggable`、`createDropZone`、`getNodeGlobalBounds` |
| `fizzjs/grid` | 2D ボード・マッチ3・重力グリッド | `GridBoard` |
| `fizzjs/fsm` | 決定論的ゲームループ状態機械 | `createStateMachine` |
| `fizzjs/physics` | 軽量 2D アーケード物理とオブジェクトプール | `aabbOverlap`、`circleOverlap`、`circleRectOverlap`、`stepBody`、`predictTrajectory`、`checkStackBalance`、`resolveCircleCollision`、`createObjectPool` |
| `fizzjs/geometry` | 純粋数学 2D ベクトル・アフィン行列・領域・曲線 | 41 個の純粋数学関数（未使用時 `+0 B`） |
| `fizzjs/audio-synth` | Web Audio 手続き型シンセとメトロノーム | `createAudioSynth`、`createMetronome`、`noteToFreq` |
| `fizzjs/i18n` | 7 言語補間とフォールバック | `createI18n`、`SUPPORTED_LOCALES` |
| `fizzjs/extensions` | 順序付きシミュレーションとマウント所有権 | `createSimulationStep`、`createMountScope` |
| `fizzjs/host/web` | 標準 W3C Web H5 ホストアダプタ | `createWebHost` |
| `fizzjs/host/headless` | 決定論的 Node.js ヘッドレスホストとテスト補助 | `createHeadlessHost`、`tapNode`、`swipeNode`、`getNodeCenterScreen` |

---

## 1. ホストアダプタ（`HostAdapter`）と標準ホスト

コア型は最小限の構造インターフェース（`CanvasLike`、`Context2DLike`、`ImageLike`、`HostAudioAdapter`、`HostStorageAdapter`）のみに依存し、ブラウザ DOM 型を使用しません。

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

通常再生時のミュート設定は `host.audio.setMuted()` を使用します。ホストはシステム割り込み前に `onMuteChange` を通知し、復帰時にアプリが保存済みの設定を復元します。

### `fizzjs/host/web`（`createWebHost`）

- オプション：`{ canvas, safeArea?, onSafeAreaChange?, audioMap?, pointerInput?, keyboardInput?, maxSfxCache?, maxConcurrentAudio? }`。
- `safeArea` は `SafeAreaSnapshot`、`null`、または `(viewport) => SafeAreaSnapshot | null` を受け取り、CSS ピクセルの境界座標を使用します（DPR は掛けません）。
- 外部レンダラーが入力を管理する場合は `pointerInput: false` や `keyboardInput: false` を指定します。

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

### `fizzjs/host/headless`（`createHeadlessHost`）

- `createHeadlessHost({ width?, height?, dpr?, safeArea? })`：ブラウザ不要の決定論的テストホスト。
- テスト補助：`advanceFrame`、`setViewport`、`setSafeArea`、`setVisible`、`setMuted`、`simulatePointer`、`simulateTap`、`simulateKey`、`setGamepad`、および `tapNode`、`swipeNode`、`getNodeCenterScreen`。

ミニゲーム・Douyin Station（`inputMode: 'native' | 'dom'`）・Xiaohongshu 向けホストは [`@tinyfizz/fizzjs-host-minigame`](./extensions.md#5-tinyfizzfizzjs-host-minigame) を参照してください。

---

## 2. コアランタイム（`fizzjs/core`）

### `createApp(options)`

```ts
export interface AppOptions {
  host: HostAdapter;
  designWidth?: number;  // default 720 (must be positive finite)
  designHeight?: number; // default 1560 (must be positive finite)
  maxDpr?: number;       // default 2
  fontFamily?: string;   // default 'sans-serif'
  uiScale?: number;      // default 1 (global typography & hit-target multiplier)
  fixedStepMs?: number;  // optional fixed step (e.g. 16.6667); 0 = clamped variable dt
  timeScale?: number;    // default 1 (supports HitStop / slow motion)
  renderer?: '2d' | 'none'; // default '2d' ('none' skips canvas access for external renderers)
  seed?: number | string;
  theme?: ThemeConfig;
}
```

- **ライフサイクル**：`start()`、`stop()`、`pause()`、`resume()`、`mount(scene, { disposePrev? })`、`replaceScene(scene)`、`update(dtMs)`、`render()`、`step(dtMs)`、`advanceTicks(count)`、`setTimeScaleLimit(limit)`、`cancelPointers(immediate?)`、`afterNextRender(fn)`、`track(item)` / `untrack(item)`、`destroy()`。
  - `advanceTicks(count)` は正の `fixedStepMs` と停止中の手動クロックを必要とします。リアルタイム更新ではシミュレーション例外時も `tickEnd` が発火します。
  - `unhandledPointerDown(designX, designY, id)` は安全領域内で HUD とワールドのどちらも消費しなかった押下時にのみ発火します。
- **イベント**：`'resize'`、`'safeAreaChange'`、`'metricsChange'`、`'firstRender'`、`'pause'`、`'resume'`、`'sceneChange'`、`'muteChange'`、`'beforeTick'`、`'afterFixedUpdate'`、`'afterUpdate'`、`'afterRender'`、`'tickEnd'`、`'unhandledPointerDown'`。
- **サブシステム**：`app.layout`（`SafeLayout`、`dp(pt)`、`sizeClass`）、`app.metrics`（`createResponsiveMetrics`）、`app.assets`（`AssetLoader` / `ThemeConfig`）、`app.tweens`（`TweenManager` / `Ease`）、`app.timers`（`TimerManager`）、`app.rng`（`createRng`、`fork`）、`EventBus`。

---

## 3. 2D シーングラフ・レイアウト・UI（`fizzjs/2d`）

- **`Node2D`**：変換（`x`、`y`、`width`、`height`、`scale`、`rotation`、`alpha`、`blendMode`、`visible`、`anchor`、`zIndex`）、入力（`interactive`、`hitPadding`、`onTap`、`onPointerDown`、`onPointerUp`、`onDrag`、`onSwipe`）、レイアウトヒント（`flex`、`margin`、`alignSelf`、`min*`/`max*`）、`getRenderChildren()`、`track`/`onDestroy`、`destroy()`。
- **`Scene2D extends Node2D`**：`background`、`clearBeforeRender`、`camera: Camera2D`、`hud: Node2D`、`tweens`、`timers`、`after()`、`every()`、`trackMount()`、`designToWorld()`、`cancelPointers()`、`dispose()`。
- **レイアウトコンテナ（`LayoutNode`）**：`SafeBox2D`、`Stack2D`（`overlay` で `justify: 'stretch'` 対応）、`Grid2D`（非表示ノード自動畳み込み・余白タップ透過・`anchor` 対応）。
- **描画・UI ノード**：`Rect2D`、`Circle2D`、`Text2D`（CJK 文字折り返し・欧文単語折り返し・`autoFit`）、`Button2D`、`ProgressBar2D`、`Sprite`、`NineSlice`、`CustomNode2D`、および描画ヘルパー（`drawRoundedRectPath`、`drawBoxSurface`、`buildFill`、`buildLinearGradient`）。

---

## 4. ゲームフィールとパーティクル（`fizzjs/juice`）

```js
import { createJuice } from 'fizzjs/juice';

const juice = createJuice(scene, { maxParticles: 120, maxTexts: 24, layer: 'world' });
juice.pop(node, { scale: 1.14, durationMs: 240 });
juice.shake(scene.camera, 8, 140);
juice.burst({ x, y }, { count: 14, colors: ['#fde047', '#34d399'] });
juice.floatText({ x, y }, '+100');
juice.combo(count, { x, y });
```

追加ヘルパー：`juice.confetti`、`juice.countUp`、`juice.pulse`。リセット時は `juice.particles.clearEffects()` を呼び出します。

---

## 5. オンデマンドコアサブパス

### `fizzjs/ui` — カジュアルゲーム UI キット

エクスポート：`Badge2D`、`IconButton2D`、`Modal2D`、`RichText2D`、`Toast2D`。

```js
import { Badge2D, IconButton2D, Modal2D, RichText2D, Toast2D } from 'fizzjs/ui';

const badge = new Badge2D({ text: 'Stage 1', gloss: 0.16 });
const skillBtn = new IconButton2D({ title: 'Shuffle', subtitle: 'Reorder', badge: 2, icon: drawIcon, onTap });
const modal = new Modal2D({ closeOnBackdrop: true }).addContent(titleNode, retryBtn);
const rich = new RichText2D({ segments: [{ text: 'Score ', color: '#fff' }, { text: '+120', color: '#fde047', bold: true }] });
const toast = new Toast2D({ x: 360, y: 600 });
toast.show('Saved!', 1400);
scene.hud.add(badge, skillBtn, modal, rich, toast);
```

### `fizzjs/input` & `fizzjs/input/2d` — キーボード・ゲームパッド・仮想パッド

```js
import { createInput } from 'fizzjs/input';
import { VirtualJoystick2D, DPad2D } from 'fizzjs/input/2d';

const input = createInput(app.host, { deadZone: 0.15 });
const stick = new VirtualJoystick2D({ x: 140, y: 1280, radius: 64 });
const dpad = new DPad2D({ x: 580, y: 1280, size: 120 });
scene.hud.add(stick, dpad);
const state = input.read();
if (state.confirmJustPressed) input.dispose();
```

### `fizzjs/storage` — クロスホスト永続ストレージ

エクスポート：`createStorage(host, options?)`、`createMemoryStorage()`。コロンを含まない固有の `namespace` を指定し、`storage.temporary` を確認してください。デフォルト値なしの `getJSON<T>(key)` は `T | null` を返します。v0.8 からの移行は `legacyKeys` を使用します。

```js
import { createStorage } from 'fizzjs/storage';

const storage = createStorage(app.host, { namespace: 'my-game' });
storage.set('best', 120);
storage.setJSON('unlocks', ['cat']);
const best = storage.get('best', '0');
const unlocks = storage.getJSON('unlocks', []);
```

### `fizzjs/dnd` — ドラッグ＆ドロップ

エクスポート：`createDropZone`、`makeDraggable`、`getNodeGlobalBounds`。同一シーン内のワールド層と HUD 層の間で双方向ドラッグに対応します。

```js
import { createDropZone, makeDraggable } from 'fizzjs/dnd';

const zone = createDropZone(slotNode, { id: 'cup', accept: (d) => d.kind === 'tea', onDrop });
makeDraggable(itemNode, { data: { kind: 'tea' }, zones: [zone], tweens: scene.tweens });
```

### `fizzjs/grid` — 2D ボードグリッド

```js
import { GridBoard } from 'fizzjs/grid';

const board = new GridBoard(6, 6, (r, c) => randomTile(r, c));
const matches = board.findMatches(3);
board.collapseGravity((v) => v == null, (r, c) => randomTile(r, c));
const cell = board.designToCell(pt.x, pt.y, boardRect);
```

### `fizzjs/fsm` — 状態機械

```js
import { createStateMachine } from 'fizzjs/fsm';

const fsm = createStateMachine({
  initial: 'title',
  states: {
    title: { allow: ['playing'], onEnter: () => {} },
    playing: { allow: ['gameover'], onUpdate: (dtMs, elapsedMs) => {} },
    gameover: { allow: ['title'] },
  },
});
fsm.transition('playing');
```

### `fizzjs/physics` — 軽量 2D 物理

エクスポート：`aabbOverlap`、`circleOverlap`、`circleRectOverlap`、`stepBody`、`predictTrajectory`、`checkStackBalance`、`resolveCircleCollision`、`createObjectPool`。

```js
import { aabbOverlap, stepBody, predictTrajectory, createObjectPool } from 'fizzjs/physics';

const body = { x: 100, y: 200, vx: 120, vy: -300 };
stepBody(body, 16, { gravity: 980, bounds: { bottom: 600 }, bounce: 0.6 });
const dots = predictTrajectory(body, { gravity: 980, steps: 8 });
const hit = aabbOverlap({ x: 0, y: 0, w: 32, h: 32 }, { x: 16, y: 16, w: 32, h: 32 });
const pool = createObjectPool(() => ({ x: 0, y: 0 }), (p) => { p.x = 0; p.y = 0; }, 16);
```

### `fizzjs/geometry` — 純粋数学 2D ジオメトリ

41 個の純粋数学関数を提供（未使用時 `+0 B`）。有限座標のみを受け付け、`resamplePolyline` は非有限長または 65,536 点超で `RangeError` を送出します。

| カテゴリ | エクスポート |
| :--- | :--- |
| **ベクトル・距離** | `vecAdd`, `vecSub`, `vecScale`, `vecLen`, `vecDot`, `vecCross`, `vecNorm`, `distSq`, `dist` |
| **アフィン行列** | `matIdentity`, `matTranslate`, `matScale`, `matRotate`, `matMultiply`, `matInvert` |
| **変換・境界ボックス** | `transformPoint`, `transformVector`, `transformRectBounds`, `transformEllipseBounds`, `transformRing`, `ringBounds`, `boundsIntersects`, `pointInBounds`, `circleIntersectsBounds` |
| **多角形・線分** | `signedArea`, `normalizeWinding`, `pointOnSegment`, `pointInRing`, `pointInRegion`, `segmentsIntersect` |
| **ベジェ・折れ線** | `evalQuadBezier`, `evalCubicBezier`, `cubicTangent`, `cubicNormal`, `flattenQuadBezier`, `flattenCubicBezier`, `polylineLength`, `resamplePolyline`, `splitPolylineCorners` |

```js
import {
  matRotate, transformEllipseBounds, pointInRegion, flattenCubicBezier,
} from 'fizzjs/geometry';

const rotatedBounds = transformEllipseBounds(100, 100, 40, 20, Math.PI / 4, matRotate(Math.PI / 6));
const status = pointInRegion([10, 10], { outer: [[0, 0], [40, 0], [40, 40], [0, 40]] });
const poly = flattenCubicBezier([0, 0], [20, -30], [60, -30], [80, 0], 0.5);
```

### `fizzjs/audio-synth` — 手続き型 Web Audio とメトロノーム

```js
import { createAudioSynth, createMetronome, noteToFreq } from 'fizzjs/audio-synth';

const synth = createAudioSynth();
synth.playEffect('coin');
synth.tone('A4', { type: 'triangle', durationMs: 180 });
const hz = noteToFreq('C5');
const metro = createMetronome(120, (beat) => { if (beat % 4 === 0) synth.playEffect('click'); });
```

### `fizzjs/i18n` — 7 言語補間

```js
import { SUPPORTED_LOCALES, createI18n } from 'fizzjs/i18n';

const i18n = createI18n({
  locale: 'en',
  messages: { en: { score: 'Score {n}' }, 'zh-CN': { score: '得分 {n}' } },
});
const label = i18n.t('score', { n: 100 });
const count = SUPPORTED_LOCALES.length;
```

### `fizzjs/extensions` — 順序付きシミュレーションとマウント所有権

`createSimulationStep` は `input → decide → physics → resolve → present` の順で同期実行します。`createMountScope` は非同期処理の結果が古い場合に即座に解放します。

```js
import { createMountScope, createSimulationStep } from 'fizzjs/extensions';

const step = createSimulationStep({
  input: (dtMs) => {},
  physics: (dtMs) => {},
  present: (dtMs) => {},
});
scene.onUpdate = step;

const scope = createMountScope(scene);
if (scope.isCurrent()) {
  scope.own({ id: 'lease' }, () => {});
}
```

---

## 6. 公式拡張パッケージ（`@tinyfizz/fizzjs-*`）

5 つの公式拡張パッケージの詳細は **[公式拡張パッケージガイド](./extensions.md)** を参照してください：`@tinyfizz/fizzjs-motion`、`@tinyfizz/fizzjs-effects`、`@tinyfizz/fizzjs-rig`（[2D キャラクターアニメーション](./character-animation.md)）、`@tinyfizz/fizzjs-vector`、`@tinyfizz/fizzjs-host-minigame`。
