# API Specification

See `src/**/*.d.ts` and `packages/*/src/*.d.ts` for complete signatures, including optional extensions.

---

## Runtime and type guarantees

Use positive finite design dimensions. Even `advanceTicks(0)` requires an idle manual clock. Pausing during a fixed update preserves pending time.

Set `swipeThreshold` in design units. A reused pointer ID cancels its old press. A tap requires a visible, attached target after release. Overlay stacks support `justify: 'stretch'`. Flex text wraps at its assigned width and unconstrained grids keep natural column widths.

Without a fallback, `getJSON<T>(key)` returns `T | null`. Set `maxPoints` and `bubbleCount` at construction. You can change `lineCount` later.

To upgrade v0.8 saves, list only keys owned by this game in `legacyKeys`. With no `namespace`, `createStorage(host, { legacyKeys: ['score'] })` moves the bare key into `fizzjs:`. Existing destination values win. Specify the original namespace to index existing keys for `clear()` on hosts without enumeration.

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

Use `host.audio.setMuted()` for a user preference during active playback. Notify `onMuteChange` before applying a system interruption. The app restores the saved preference when visible and uninterrupted.

- `fizzjs/host/web` → `createWebHost({ canvas })`
- `fizzjs/host/headless` → `createHeadlessHost({ width, height, dpr, safeArea })`
- `@tinyfizz/fizzjs-host-minigame` → `createMinigameHost({ api, canvas })`
- `@tinyfizz/fizzjs-host-minigame/douyin-station` → `createDouyinStationHost({ canvas, dy })` / `createStationBridgeHost(stationApp, options)`
- `@tinyfizz/fizzjs-host-minigame/xiaohongshu` → `createXiaohongshuHost({ canvas, xhs })`

### WebHost safe areas

With `fizzjs@0.10.0`, choose one host per canvas and pass it to `createApp({ host })`. Use viewport CSS pixels for `SafeAreaSnapshot`. Both `safeArea` and each rectangle in `avoidAreas` use edge coordinates. Do not multiply by DPR or pass inset widths as right and bottom.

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

`safeArea` accepts a snapshot, `null` (the default) or a resolver. `getSafeArea()` reads the resolver on demand. A viewport size or DPR change also recomputes it after resize listeners run. For external updates, `onSafeAreaChange` receives a push function. Return an unsubscribe function for `app.dispose()`. Push a fresh snapshot when the viewport changes, or `null` to clear it. With a resolver, pushes notify listeners but subsequent reads still call the resolver.

### Xiaohongshu mini tools

Use `@tinyfizz/fizzjs-host-minigame@0.4.0` with `fizzjs@0.10.0`. Host creation rejects older WebHost versions. This is a WebView canvas with simulated coverage. Check the HUD on devices.

The adapter looks for `xhs` on the host window unless supplied. It reads system and menu metrics. With no metrics, the preview below has top 88, bottom 828 and an 88 × 32 capsule at (290, 44). `topInset` sets the fallback. `safeInsets.top` overrides even the measured top. `capsuleAvoid: false` disables only the fallback capsule. An explicit `safeArea`, including `null`, replaces automatic resolution.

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

## 2. `fizzjs/core`

[Selection and replay contracts](./architecture.md) · `createApp({ host: {}, renderer: 'none', fixedStepMs: 10 })` · `app.advanceTicks(count)` · `AppEvents`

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
  renderer?: '2d' | 'none'; // default: '2d' ('none' is @experimental for external renderers)
  seed?: number | string;
  theme?: ThemeConfig;
}
```

Key members:
- Lifecycle: `start()`, `stop()`, `pause()`, `resume()`, `mount(scene, { disposePrev? })` (commits after each fixed step or after the current update, input or render pass), `replaceScene(scene)`, `update(dtMs)`, `render()`, `step(dtMs)`, `cancelPointers(immediate?)`, `afterNextRender(fn)`, `track(item)` / `untrack(item)`, `destroy()`.
- Events: `app.on(event, fn)`, `app.once(event, fn)`, `app.off(event, fn)` for `'resize'`, `'safeAreaChange'`, `'metricsChange'`, `'firstRender'`, `'pause'`, `'resume'`, `'sceneChange'`, `'muteChange'`, `'beforeTick'`, `'afterFixedUpdate'`, `'afterUpdate'`, `'afterRender'`, `'tickEnd'`, `'unhandledPointerDown'`.
- Subsystems: `app.layout` (`SafeLayout`, with `dp(pt)` & `sizeClass`), `app.metrics` (`ResponsiveMetrics`), `app.dp(pt)`, `app.assets` (`AssetLoader`), `app.tweens` (`TweenManager`), `app.timers` (`TimerManager`), `app.rng` (`Rng`), `app.timeScale`.

### `TimerManager`, `TweenManager`, `createRng`, `EventBus`
- **`TimerManager`**: `after(delayMs, fn)` and `every(intervalMs, fn, maxCount?)` returning `TimerHandle` (`.cancel()`, `.active`). Auto-cleared on scene unmount. Non-finite delays and intervals return inactive handles.
- **`TweenManager`**: `to(target, props, durationMs, ease)`, `fromTo(...)`, `delay(ms)`, `killOf(target)`, `clear()`.
- **`createRng(seed)`**: Deterministic SplitMix32 generator (`next`, `range`, `int`, `chance`, `pick`, `reseed`).
- **`EventBus`**: Lightweight `on` / `once` / `off` / `emit` / `clear`.

---

### `fizzjs/extensions`

Install `createSimulationStep` from `fizzjs/extensions` on `SceneLike.update` or `Scene2D.onUpdate`. Selected phases run synchronously in the order below. Convert milliseconds once at the provider boundary. Record results in `afterFixedUpdate`. If a phase throws, later phases stop. Never switch providers halfway through a tick.

`input → decide → physics → resolve → present`

Manual simulation with `renderer: 'none'` preserves the supplied host type. Starting the loop requires a clock. Loading images requires an image factory. A press reaches `unhandledPointerDown(designX, designY, id)` only after safe-area, HUD and world checks. Live updates emit `tickEnd` for cleanup even on simulation failure. Strict replay skips frame events. Station uses `inputMode: 'native'` for native touch or `'dom'` for a browser canvas. Keep logical coordinates independent of DPR and clear held input on blur.

## 3. `fizzjs/2d`

### `Node2D`
- Transform: `x`, `y`, `width`, `height`, `scale` / `scaleX` / `scaleY`, `rotation`, `alpha`, `blendMode` (`'source-over' | 'lighter' | null`), `visible`, `anchor` (`[ax, ay]` or `'center'` / `'top-left'` / ...), `zIndex`.
- Interaction: `interactive`, `hitPadding`, `onTap`/`offTap`, `onPointerDown`/`offPointerDown`, `onPointerUp`/`offPointerUp`, `onDrag`/`offDrag`, `onSwipe`/`offSwipe` (multi-touch payloads carry `pointerId`; disabling, hiding, or removing a pressed node cancels its active pointers).
- Layout protocol: `flex`, `margin`, `alignSelf`, `minWidth`, `minHeight`, `maxWidth`, `maxHeight`, `markLayoutDirty()`, `updateLayout()`.
- Ownership & lifecycle: `destroyed`, `track(item)` / `untrack(item)` / `onDestroy(fn)`, dirty-cached `zIndex` sorting, and automatic tween/pointer cancellation on `destroy()`.

### `Scene2D extends Node2D`
- `background?: string | LinearGradientSpec | RadialGradientSpec | ImageBackgroundSpec | null`, `clearBeforeRender: boolean`
- `camera: Camera2D` — `shake(intensity, durationMs)`, `zoom`, `offsetX`, `offsetY`
- `hud: Node2D` — fixed screen/safe-area overlay layer (immune to `camera`, hit-tested first)
- `tweens: TweenManager`, `timers: TimerManager`, `after()`, `every()`, `trackMount(item)` / `untrackMount(item)`, `cancelPointers(immediate?)`, `dispose()`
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

Call `juice.particles.clearEffects()` on reset to clear particles and floating text. Drag between world and HUD nodes in the same scene, even during camera zoom, movement or shake. The release position counts even without a final move event. A successful drop consumes the tap. Short confirm and cancel presses are retained until the next `input.read()`.

`ParticlePool` uses fixed-capacity object pooling, frame-rate-independent damping (`Math.pow(0.94, dtMs / 16.67)`), and deterministic RNG via `app.rng`.

---

## 5. On-Demand Subpaths & Official Extensions (`v0.10.0`)

Import only the subpaths your game needs (all zero-DOM, zero `ctx.clip()`):

- **`fizzjs/ui`**: `Badge2D`, `IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D` (auto-measuring zero-DOM casual UI kit with gradient/gloss surfaces and click-blocking modal backdrops).
- **`fizzjs/grid`**: `GridBoard` (`get`/`set`/`swap`/`inBounds`, `neighbors4`/`neighbors8`, `findMatches`, `collapseGravity`, `cellToDesign`/`designToCell`).
- **`fizzjs/fsm`**: `createStateMachine` (deterministic game-loop FSM with `allow` transition guards, re-entrancy protection, `elapsedMs`, and `reset()`).
- **`fizzjs/physics`**: `aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`, `resolveCircleCollision`, `createObjectPool`.
- **`fizzjs/juice` additions**: `confetti`, `countUp`, and cancellable `pulse`.
- **`@tinyfizz/fizzjs-host-minigame`**: regional zero-DOM host adapters for WeChat/Douyin/TikTok/Kuaishou/Alipay minigames and `./douyin-station` (`createDouyinStationHost`, `createStationBridgeHost`).
- **`@tinyfizz/fizzjs-motion`**: `SpringManager` / `createSpringManager()` / `SpringHandle` (closed-form analytical damped springs), `squashStretch(node, springs, options?)`, `createMicroMotion(target, options?)` (`breathe` / `bob` / `wobble` / `tailWag` / `blink`), `SpriteAnimator`, and `Paperdoll2D`.
- **`@tinyfizz/fizzjs-effects`**: `createHitStop(app)` (arbitrated unscaled-time freeze), `Trail2D`, `ScreenFX2D`, `createOffscreenMask(host, w, h)`, `SpriteParticlePool` (`burst` / `splash` / `steam` / `sparkle`), `Shockwave2D`, `LiquidSurface2D`, `LightBurst2D`, and `SpeedLines2D`.
  - `LiquidSurface2D` follows the wave surface when shading the liquid. Reset effects with `clearParticles()` on `SpriteParticlePool`, `clearRings()` on `Shockwave2D`, `clearPulse()` on `LightBurst2D`, and `clearLines()` on `SpeedLines2D`. The inherited `clear()` detaches children.
- **`@tinyfizz/fizzjs-vector`**: zero-DOM, zero-`Path2D`, zero-`ctx.clip()` 2D vector baking (`bakeVectorDoc`, `createVectorSprite`), SVG compiler (`compileVectorDocToSvg`), and five domain subpaths (`./organic`, `./anime`, `./nature`, `./props`, `./fx`) for runtime palette swaps, `Rig2D` attachment, and `SpriteParticlePool` particle stamps (`createStampDoc`).
  - For seeded hair, use `hairBangs` / `hairFlow` (`{ variation: 0.8, splitTips: 0.6, flyaways: 4, seed: 31 }`). Variation and split depth range from 0 to 1. Extra strands round to 0–12 independently of `wisps`. All three default to zero to preserve existing art. The local seed accepts numbers or strings and defaults to 9.
- **`fizzjs/host/headless` additions**: `tapNode(app, node)`, `swipeNode(app, node, dir)`, and `getNodeCenterScreen(app, node)` (accounts for anchor, rotation, parent transforms, and world camera).
- **`fizzjs/input`**, **`fizzjs/input/2d`**, **`fizzjs/storage`**, **`fizzjs/dnd`**, **`fizzjs/audio-synth`**, **`fizzjs/i18n`**.

### Vector baking

Cel, flat and line art can share one VectorDoc layout. Group opacity applies once after drawing the group. Each active translucent group, mask, cel or tone requires a temporary surface. Supply base for celShape, points for inkStroke and shape for hatchRegion and screentoneRegion. Invalid paths and gradient stops fail before rendering.

Chrome was checked for pixels and headless for structure. Verify offscreen compositing, gradients and copy on each target. A borrowed targetCanvas may be cleared during baking. Only the handle owns the sprite texture. Dispose the handle when done. Same-size rebakes keep the canvas and require reliable copy and rollback. A disposed handle rejects updates.

Cel children are composited within the existing base fill alpha; missing or transparent fills hide them. Outlines and accents are separate. SVG uses internal filter references; verify the target. Use an explicit mask for geometric clipping. Zero outline width omits affected strokes. SVG arc flags must be 0 or 1, and special ID prefixes are encoded. After rebake commits, cleanup failures reach onCleanupError as an AggregateError with committed: true, or are thrown if no callback is supplied; a throwing callback also throws a committed error. Copy and rollback failures may leave pixels invalid. During onCleanupError, rebake and dispose on the same handle throw. Defer them until the call returns. ES2020 declarations expose errors and cause structurally. Runtime cleanup reporting still uses AggregateError. Arc arithmetic overflow fails validation before allocation.

Canvas renders SVG elliptical arcs using native ellipse or a transformed arc when available; otherwise it retains the previous cubic approximation. Arc edge and stroke pixels can change from the former cubic approximation; parseSvgPath continues to return normalized cubic commands, and SVG keeps the original path.

### Vector 0.2.0 & `fizzjs/geometry` (`fizzjs@0.10.0`)

Use finite coordinates. `resamplePolyline` throws `RangeError` for a non-finite length or more than 65,536 output points. Curve subdivision stops at depth 16 at most.


- `fizzjs/geometry` provides pure-math 2D vectors, affine transforms, exact rotated bounds (`transformRectBounds`, `transformEllipseBounds`), y-down ring/hole winding & `pointInRegion`, segment intersection, Bezier evaluation/flattening, and corner-preserving polyline splitting (zero DOM, zero deps, `+0 B` when unused).
- `@tinyfizz/fizzjs-vector@0.2.0` consumes `fizzjs/geometry` and resolves all four 0.1.0 limitations: strict SVG whitespace validation (rejecting `U+00A0`), SVG F.6.6 scaling for tiny positive arc radii (`< 1e-6`), primary error preservation via `AggregateError` when `restore()` also throws, and exact rotated ellipse bounds for `screentoneRegion` on both Canvas and SVG backends.

## 6. 2D character animation

`@tinyfizz/fizzjs-rig` · [2D character animation](./character-animation.md)

`createRigFromManifest(manifest, resolvePart?, options?)` returns `rig` (`Rig2D`) and `poses` (`PosePlayer`). Bind a node to a `Bone2D` with `rig.attach(name, node)`. Use `poses.transitionTo(name, { durationMs })` for poses and `poses.play(name, { blendMs })` for clips. Non-finite `durationMs` or `blendMs` values cause the request to return `false` without interrupting playback.

- `createWalkClip()` · `createRunClip()` · `createJumpClip()` · `createStrikeClip()`
- `SpringFollow` · `LookAt2D` · `BlinkController`
