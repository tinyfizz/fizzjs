# API Specification (`v0.1`)

This specification matches the canonical `.d.ts` definitions in `src/**/*.d.ts` and `REFERENCE.md`.

---

## 1. Host Abstraction (`HostAdapter`)

Core types rely strictly on minimal structural interfaces (`CanvasLike`, `Context2DLike`, `ImageLike`, `HostAudioAdapter`) with zero browser DOM type dependencies.

```ts
export interface HostAudioAdapter {
  playSfx(keyOrUrl: string, options?: { volume?: number }): void;
  playBgm(keyOrUrl: string, options?: { volume?: number; loop?: boolean }): void;
  stopBgm(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
}

export interface HostAdapter {
  canvas: CanvasLike;
  audio?: HostAudioAdapter;
  now(): number;
  requestFrame(callback: (timeMs: number) => void): number;
  cancelFrame(id: number): void;
  createImage(): ImageLike;
  createOffscreenCanvas?(width: number, height: number): CanvasLike | null;
  getViewport(): Viewport;
  getSafeArea(): SafeAreaSnapshot | null;
  onResize(callback: (viewport: Viewport) => void): () => void;
  onVisibilityChange(callback: (visible: boolean) => void): () => void;
  onMuteChange?(callback: (muted: boolean) => void): () => void;
  onPointer(callback: (event: HostPointerEvent) => void): () => void;
  dispose?(): void;
}
```

Built-in host factories (`fizzjs/host/*`):
- `createWebHost({ canvas, window?, document? })`
- `createDouyinStationHost({ canvas, dy })`
- `createHeadlessHost({ width?, height?, dpr?, safeArea? })`
- *(Next)* `createMinigameHost({ api, canvas? })` — unified zero-DOM adapter for `wx` / `tt` / `ks` / `my`

---

## 2. `fizzjs/core`

### `createApp(options)`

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
  seed?: number | string;
  theme?: ThemeConfig;
}
```

Key members:
- Lifecycle: `start()`, `stop()`, `pause()`, `resume()`, `mount(scene)` (defers safely to frame end if called mid-frame), `afterNextRender(fn)`, `step(dtMs)`, `destroy()`.
- Events: `app.on(event, fn)`, `app.once(event, fn)`, `app.off(event, fn)` for `'resize'`, `'safeAreaChange'`, `'metricsChange'`, `'firstRender'`, `'pause'`, `'resume'`, `'sceneChange'`, `'muteChange'`.
- Subsystems: `app.layout` (`SafeLayout`, with `dp(pt)` & `sizeClass`), `app.metrics` (`ResponsiveMetrics`), `app.dp(pt)`, `app.assets` (`AssetLoader`), `app.tweens` (`TweenManager`), `app.timers` (`TimerManager`), `app.rng` (`Rng`), `app.timeScale`.

### `TimerManager`, `TweenManager`, `createRng`, `EventBus`
- **`TimerManager`**: `after(delayMs, fn)` and `every(intervalMs, fn, maxCount?)` returning `TimerHandle` (`.cancel()`, `.active`). Auto-cleared on scene unmount.
- **`TweenManager`**: `to(target, props, durationMs, ease)`, `fromTo(...)`, `delay(ms)`, `killOf(target)`, `clear()`.
- **`createRng(seed)`**: Deterministic SplitMix32 generator (`next`, `range`, `int`, `chance`, `pick`, `reseed`).
- **`EventBus`**: Lightweight `on` / `once` / `off` / `emit` / `clear`.

---

## 3. `fizzjs/2d`

### `Node2D`
- Transform: `x`, `y`, `width`, `height`, `scale` / `scaleX` / `scaleY`, `rotation`, `alpha`, `visible`, `anchor` (`[ax, ay]` or `'center'` / `'top-left'` / ...), `zIndex`.
- Interaction: `interactive`, `hitPadding`, `onTap(fn)`, `onPointerDown(fn)`, `onPointerUp(fn)`, `onDrag(fn)`.
- Layout protocol: `flex`, `margin`, `alignSelf`, `minWidth`, `minHeight`, `maxWidth`, `maxHeight`, `markLayoutDirty()`, `updateLayout()`.
- Dirty-cached `zIndex` sorting and automatic tween cancellation on `destroy()`.

### `Scene2D extends Node2D`
- `background?: string | LinearGradientSpec`
- `camera: Camera2D` — `shake(intensity, durationMs)`, `zoom`, `offsetX`, `offsetY`
- `hud: Node2D` — fixed screen/safe-area overlay layer (immune to `camera`, hit-tested first)
- `tweens: TweenManager`, `timers: TimerManager`, `after()`, `every()`
- `designToWorld(designX, designY)` — exact inverse of camera zoom and translation

### Declarative Layout Containers
- **`SafeBox2D extends Stack2D`**: `{ mode: 'safe' | 'centeredBand' | 'viewport' | 'design', bandY?, bandHeight?, avoidPadding?, padding, gap, direction, align, justify }`. Automatically resizes and relayouts on `resize` and `safeAreaChange`.
- **`Stack2D extends LayoutNode`**: `{ direction: 'column' | 'row' | 'overlay', gap, padding, align, justify, fill?, stroke?, radius? }`. Supports `flex` distribution, hidden child collapse, hit-transparent gaps, and anchor-aware placement.
- **`Grid2D extends LayoutNode`**: `{ columns, gap | colGap | rowGap, padding, cellWidth?, cellHeight?, align, justify, fill?, stroke?, radius? }`.

### Content & UI Nodes
- **`Rect2D`**: Pure Canvas 2D rounded rectangle/card (`fill`, `stroke`, `strokeWidth`, `radius`, `shadow*`).
- **`Circle2D`**: Circle with exact radial hit testing (`radius`, `fill`, `stroke`, `strokeWidth`).
- **`Text2D`**: Multiline `\n`, CJK char-wrap + Latin word-wrap (`wrap: true`), `maxLines` + `ellipsis`, single-line `autoFit`, and automatic intrinsic measurement for layouts.
- **`Button2D`**: Composite interactive button (`Rect2D` or `NineSlice` background + auto-centered `Text2D`), with `pressedScale`, `pressedFill`, `disabled`, `disabledFill`, and `hitPadding`.
- **`Sprite` / `NineSlice`**: Accepts either an `ImageLike` or a string asset key resolved through `app.assets`.
- **`CustomNode2D`**: Direct Canvas 2D draw hook for boards, paths, progress rings, and custom effects.

---

## 4. `fizzjs/juice`

```ts
const juice = createJuice(scene, { maxParticles: 120, maxTexts: 24, layer: 'world' });
juice.pop(node, { scale: 1.14, durationMs: 240 });
juice.shake(scene.camera, 8, 140);
juice.burst({ x, y }, { count: 14, colors: ['#fde047', '#34d399'] });
juice.floatText({ x, y }, '+100');
juice.combo(count, { x, y });
```

`ParticlePool` uses fixed-capacity object pooling, frame-rate-independent damping (`Math.pow(0.94, dtMs / 16.67)`), and deterministic RNG via `app.rng`.

---

## 5. On-Demand Genre Subpaths (`v0.2` – `v0.5.1`)

Import only the subpaths your game needs (all zero-DOM, zero `ctx.clip()`):

- **`fizzjs/ui`**: `Badge2D`, `IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D` (auto-measuring zero-DOM casual UI kit with gradient/gloss surfaces and click-blocking modal backdrops).
- **`fizzjs/grid`**: `GridBoard` (`get`/`set`/`swap`/`inBounds`, `neighbors4`/`neighbors8`, `findMatches`, `collapseGravity`, `cellToDesign`/`designToCell`).
- **`fizzjs/fsm`**: `createStateMachine` (deterministic game-loop FSM with `allow` transition guards, re-entrancy protection, `elapsedMs`, and `reset()`).
- **`fizzjs/physics`**: `aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`, `resolveCircleCollision`, `createObjectPool`.
- **`fizzjs/juice` additions**: `confetti`, `countUp`, and cancellable `pulse`.
- **`fizzjs/host/douyin-station` additions**: `createStationBridgeHost(stationApp)` (design↔screen mapping, pooled audio, `forwardPointer`, `syncLayout`) and `drawBrandFooter(ctx, opts)` (dynamic `measureText` centering).
- **`fizzjs/host/headless` additions**: `tapNode(app, node)`, `swipeNode(app, node, dir)`, and `getNodeCenterScreen(app, node)` (accounts for anchor, rotation, parent transforms, and world camera).
- **`fizzjs/input`**, **`fizzjs/storage`**, **`fizzjs/dnd`**, **`fizzjs/poster`**, **`fizzjs/audio-synth`**, **`fizzjs/i18n`**, **`fizzjs/monetize`**.
