# API Specification

Complete TypeScript declarations live in `src/**/*.d.ts` and `packages/*/src/*.d.ts`. For a single-page cheat sheet, see [`REFERENCE.md`](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md). For official optional packages (`@tinyfizz/fizzjs-*`), see **[Official Extensions](./extensions.md)**.

---

## Core Subpath Map (`fizzjs@0.10.0`)

| Subpath | Purpose | Key Exports |
| :--- | :--- | :--- |
| `fizzjs` | Convenience root entry | Re-exports `fizzjs/core`, `fizzjs/2d`, `fizzjs/juice` |
| `fizzjs/core` | App loop, clock, RNG, timers, tweens, layout, assets | `createApp`, `SafeLayout`, `createResponsiveMetrics`, `AssetLoader`, `TimerManager`, `TweenManager`, `Ease`, `createRng`, `EventBus` |
| `fizzjs/2d` | Zero-DOM scene graph, HUD, layouts & UI primitives | `Scene2D`, `Node2D`, `Camera2D`, `SafeBox2D`, `Stack2D`, `Grid2D`, `LayoutNode`, `Rect2D`, `Circle2D`, `Text2D`, `Button2D`, `ProgressBar2D`, `Sprite`, `NineSlice`, `CustomNode2D`, drawing helpers |
| `fizzjs/juice` | Deterministic particles & game-feel feedback | `createJuice`, `ParticlePool` |
| `fizzjs/ui` | Zero-DOM casual game UI kit | `Badge2D`, `IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D` |
| `fizzjs/input` | Pure keyboard & gamepad input (zero 2D dep) | `createInput` |
| `fizzjs/input/2d` | Zero-DOM touch controls | `VirtualJoystick2D`, `DPad2D` |
| `fizzjs/storage` | Namespaced cross-host persistence | `createStorage`, `createMemoryStorage` |
| `fizzjs/dnd` | Drag-and-drop & snap zones | `makeDraggable`, `createDropZone`, `getNodeGlobalBounds` |
| `fizzjs/grid` | 2D board, match-3 & gravity grid | `GridBoard` |
| `fizzjs/fsm` | Deterministic game-loop state machine | `createStateMachine` |
| `fizzjs/physics` | Lightweight 2D arcade physics & object pool | `aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`, `resolveCircleCollision`, `createObjectPool` |
| `fizzjs/geometry` | Pure-math 2D vectors, matrices, regions & curves | 41 pure math functions (`+0 B` when unused) |
| `fizzjs/audio-synth` | Procedural Web Audio synth & BPM metronome | `createAudioSynth`, `createMetronome`, `noteToFreq` |
| `fizzjs/i18n` | 7-language interpolation & fallback chains | `createI18n`, `SUPPORTED_LOCALES` |
| `fizzjs/extensions` | Ordered simulation ticks & mount ownership | `createSimulationStep`, `createMountScope` |
| `fizzjs/host/web` | Standard W3C Web H5 host adapter | `createWebHost` |
| `fizzjs/host/headless` | Deterministic Node.js headless host & test helpers | `createHeadlessHost`, `tapNode`, `swipeNode`, `getNodeCenterScreen` |

---

## 1. Host Adapter (`HostAdapter`) & Built-in Hosts

Core types depend only on minimal structural interfaces (`CanvasLike`, `Context2DLike`, `ImageLike`, `HostAudioAdapter`, `HostStorageAdapter`) with zero browser DOM types.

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

Use `host.audio.setMuted()` for the user mute preference during active playback. Hosts should notify `onMuteChange` before applying system interruptions; when visibility and interruption both clear, the app restores the saved preference.

### `fizzjs/host/web` (`createWebHost`)

- Options: `{ canvas, safeArea?, onSafeAreaChange?, audioMap?, pointerInput?, keyboardInput?, maxSfxCache?, maxConcurrentAudio? }`.
- Choose one host per canvas and pass it to `createApp({ host })`.
- `safeArea` accepts a `SafeAreaSnapshot`, `null` (default), or a resolver `(viewport) => SafeAreaSnapshot | null` using viewport CSS pixel edge coordinates (do not multiply by DPR).
- `onSafeAreaChange` receives a push callback and returns an unsubscribe function invoked on `app.dispose()`.
- Set `pointerInput: false` or `keyboardInput: false` when an external view owns those input channels.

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

### `fizzjs/host/headless` (`createHeadlessHost`)

- `createHeadlessHost({ width?, height?, dpr?, safeArea? })` creates a deterministic Node.js host with zero browser dependencies.
- Host test methods: `advanceFrame(dtMs)`, `setViewport(w, h, dpr)`, `setSafeArea(snapshot)`, `setVisible(bool)`, `setMuted(bool)`, `simulatePointer(type, x, y, id?)`, `simulateTap(x, y)`, `simulateKey(type, code, key?)`, `setGamepad(state)`.
- Node helpers: `tapNode(app, node)`, `swipeNode(app, node, dir, dist?)`, `getNodeCenterScreen(app, node)` (accounts for anchors, rotation, parent transforms, and world camera).

For minigame, Douyin Station (`inputMode: 'native' | 'dom'`), and Xiaohongshu hosts, see [`@tinyfizz/fizzjs-host-minigame`](./extensions.md#5-tinyfizzfizzjs-host-minigame).

---

## 2. Core Runtime (`fizzjs/core`)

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

- **Lifecycle**: `start()`, `stop()`, `pause()`, `resume()`, `mount(scene, { disposePrev? })`, `replaceScene(scene)`, `update(dtMs)`, `render()`, `step(dtMs)`, `advanceTicks(count)`, `setTimeScaleLimit(limit)`, `cancelPointers(immediate?)`, `afterNextRender(fn)`, `track(item)` / `untrack(item)`, `destroy()`.
  - Fixed-step mode processes pending scene transitions after each substep; render-time transitions flush after render finishes.
  - `advanceTicks(count)` requires a positive `fixedStepMs` and an idle manual clock (even for `advanceTicks(0)`). Pausing during a fixed update preserves pending time.
  - Live updates emit `tickEnd` even if a simulation phase throws; strict replay skips frame-level events.
  - `unhandledPointerDown(designX, designY, id)` fires only for presses inside the interactive safe area that neither HUD nor world nodes consumed.
- **Events (`app.on` / `app.once` / `app.off`)**: `'resize'`, `'safeAreaChange'`, `'metricsChange'`, `'firstRender'`, `'pause'`, `'resume'`, `'sceneChange'`, `'muteChange'`, `'beforeTick'`, `'afterFixedUpdate'`, `'afterUpdate'`, `'afterRender'`, `'tickEnd'`, `'unhandledPointerDown'`.
- **Properties & Subsystems**: `app.host`, `app.ctx`, `app.layout`, `app.metrics`, `app.dp(pt)`, `app.assets`, `app.tweens`, `app.timers`, `app.rng`, `app.scene`, `app.fontFamily`, `app.isRunning`, `app.isPaused`, `app.timeScale`, `app.baseTimeScale`, `app.tickCount`, `app.droppedMs`.

### `SafeLayout` & `createResponsiveMetrics`

- `app.layout` (`SafeLayout`): `dp(pt)`, `sizeClass` (`'compact' | 'regular' | 'wide'`), `logicalWidth`, `logicalHeight`, `designScale`, `getSafeRect()`, `getAvoidRects()`, `getViewportDesignRect()`, `centeredBand(y, height, padding?)`, `isPointInteractive(designX, designY)`, `screenToDesign(x, y)`, `designToScreen(x, y)`, `clampToSafe(x, y)`.
- `app.metrics` (`createResponsiveMetrics(layout, overrides?, onChange?)`): adaptive `titleSize`, `headingSize`, `bodySize`, `captionSize`, `minFontSize`, `buttonHeight`, `buttonFontSize`, `badgeFontSize`, `gap`, `padding`, `radius`, plus mutable `uiScale` (emits `'metricsChange'` and re-layouts mounted scenes).

### `AssetLoader` & `ThemeConfig`

- `await app.assets.load({ 'ui/btn': './assets/btn.png' })` (automatically overridden by `theme.textures`).
- `app.assets.get(key)`, `.has(key)`, `.unload(key)`, `.clear()`, `.color(name, fallback)`, `.string(name, fallback)`.

### `TimerManager`, `TweenManager`, `Ease`, `createRng`, `EventBus`

- **`TimerManager`**: `after(delayMs, fn)` and `every(intervalMs, fn, maxCount?)` returning `TimerHandle` (`.cancel()`, `.active`). Non-finite delays/intervals return inactive handles.
- **`TweenManager`**: `to(target, props, durationMs, ease?)`, `fromTo(target, fromProps, toProps, durationMs, ease?)`, `delay(durationMs)`, `killOf(target)`, `clear()` returning `TweenHandle` (`.onComplete(fn)`, `.cancel()`, `.active`).
- **`Ease`**: `linear`, `quadIn`, `quadOut`, `quadInOut`, `cubicOut`, `backOut`, `elasticOut`, `bounceOut`.
- **`createRng(seed)`**: deterministic SplitMix32 PRNG — `next()`, `range(min, max)`, `int(min, max)`, `chance(p)`, `pick(arr)`, `fork(name)`, `reseed(seed)`.
- **`EventBus`**: `on(event, fn)`, `once(event, fn)`, `off(event, fn)`, `emit(event, ...args)`, `clear()`.

---

## 3. 2D Scene Graph, Layout & UI Primitives (`fizzjs/2d`)

### `Node2D`

- **Transform**: `x`, `y`, `width`, `height`, `scale` / `scaleX` / `scaleY`, `rotation` (radians, clockwise), `alpha`, `blendMode` (`'source-over' | 'lighter' | null`), `visible`, `anchor` (`[ax, ay]` or `'center'`, `'top-left'`, etc.), `zIndex`.
- **Interaction**: `interactive`, `hitPadding`, `onTap`/`offTap`, `onPointerDown`/`offPointerDown`, `onPointerUp`/`offPointerUp`, `onDrag`/`offDrag`, `onSwipe(fn, threshold?)`/`offSwipe` (`swipeThreshold` is in design units; reused pointer IDs cancel prior presses; taps require a visible, attached target after release).
- **Layout protocol**: `flex`, `margin`, `alignSelf`, `minWidth`, `minHeight`, `maxWidth`, `maxHeight`, `markLayoutDirty()`, `updateLayout()`.
- **Tree & lifecycle**: `add(...nodes)`, `remove()`, `clear()`, `getRenderChildren()`, `localToGlobal(lx, ly)`, `getGlobalPosition()`, `destroyed`, `track(item)` / `untrack(item)` / `onDestroy(fn)`, `destroy()`, `onUpdate(dtMs)`.

### `Scene2D extends Node2D`

- `background?: string | LinearGradientSpec | RadialGradientSpec | ImageBackgroundSpec | null`, `clearBeforeRender: boolean`.
- `camera: Camera2D` — `offsetX`, `offsetY`, `zoom`, `shake(intensity, durationMs)`.
- `hud: Node2D` — fixed overlay unaffected by `camera`, hit-tested first in design coordinates.
- `tweens: TweenManager`, `timers: TimerManager`, `after()`, `every()`, `trackMount(item)` / `untrackMount(item)`, `designToWorld(designX, designY)`, `cancelPointers(immediate?)`, `dispose()`.

### Declarative Layout Containers (`LayoutNode`)

All containers extend `LayoutNode`, collapse `visible === false` children, stay hit-transparent by default (`interactive = false`), respect child `anchor` and `margin`, and expose `shadowColor`, `shadowBlur`, `shadowOffsetX`, `shadowOffsetY`.

- **`SafeBox2D extends Stack2D`**: `{ mode: 'safe' | 'centeredBand' | 'viewport' | 'design', bandY?, bandHeight?, avoidPadding?, padding, gap, direction, align, justify, fill?, stroke?, radius? }` — auto-updates on `resize` and `safeAreaChange`.
- **`Stack2D extends LayoutNode`**: `{ direction: 'column' | 'row' | 'overlay', gap, padding, align, justify, fill?, stroke?, radius? }` — supports `flex` weights and `justify: 'stretch'` in overlay stacks.
- **`Grid2D extends LayoutNode`**: `{ columns, gap | colGap | rowGap, padding, cellWidth?, cellHeight?, align, justify, fill?, stroke?, radius? }` — unconstrained grids keep natural column widths.

### Visual & UI Nodes + Drawing Helpers

- **`Rect2D`**: rounded rectangle / card (`width`, `height`, `fill`, `stroke`, `strokeWidth`, `radius`, `gloss`, `shadow*`).
- **`Circle2D`**: circular node with exact radius hit-testing (`radius`, `fill`, `stroke`, `strokeWidth`).
- **`Text2D`**: `\n` line breaks, CJK char + Latin word wrapping (`wrap: true`, wraps at flex assigned width), `maxLines`, `ellipsis`, single-line `autoFit`, and automatic layout measurement.
- **`Button2D`**: interactive button (`text`, `subtitle`, `icon`, `trailingBadge`, `texture`, `slice`, `fill`, `pressedFill`, `disabledFill`, `depth`, `pressedScale`, `disabled`, `hitPadding`, `shadow*`, `onTap`).
- **`ProgressBar2D`**: `{ width, height, value (0..1), trackFill, fill, stroke?, strokeWidth?, radius? (-1 = pill), gloss? }`.
- **`Sprite` / `NineSlice`**: `texture` accepts an `ImageLike` or an `app.assets` key string. `Sprite` supports `frame` and `.tintFlash(color, durationMs)`; `NineSlice` supports `slice: [t, r, b, l]`, `fallbackFill`, `fallbackStroke`, `fallbackRadius`.
- **`CustomNode2D`**: direct Canvas 2D draw hook `{ width, height, anchor, draw(ctx, node) }`.
- **Drawing helpers**: `drawRoundedRectPath(ctx, x, y, w, h, r)`, `drawBoxSurface(ctx, x, y, w, h, opts)`, `buildFill(ctx, fill, x, y, w, h)`, `buildLinearGradient(ctx, spec, x, y, w, h)`.

---

## 4. Game Feel & Particles (`fizzjs/juice`)

```js
import { createJuice } from 'fizzjs/juice';

const juice = createJuice(scene, { maxParticles: 120, maxTexts: 24, layer: 'world' });
juice.pop(node, { scale: 1.14, durationMs: 240 });
juice.shake(scene.camera, 8, 140);
juice.burst({ x, y }, { count: 14, colors: ['#fde047', '#34d399'] });
juice.floatText({ x, y }, '+100');
juice.combo(count, { x, y });
```

- Additional helpers: `juice.confetti(pos, opts)`, `juice.countUp(from, to, durationMs, onUpdate)`, `juice.pulse(node, opts)` (returns `{ cancel() }`).
- Reset effects on game restart with `juice.particles.clearEffects()`.
- `ParticlePool` uses a fixed-capacity pool, dt-independent damping, and deterministic `app.rng`.

---

## 5. On-Demand Core Subpaths

Every subpath below is zero-DOM, zero-`ctx.clip()`, and tree-shaken (`+0 B` when unused).

### `fizzjs/ui` — Casual Game UI Kit

Exports: `Badge2D`, `IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D`.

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

### `fizzjs/input` & `fizzjs/input/2d` — Keyboard, Gamepad & Touch Controls

- `fizzjs/input` (zero 2D dependency): `createInput(host, { deadZone? })` → `.read()` returns `{ x, y, direction, confirm, cancel, confirmJustPressed, cancelJustPressed, gamepadConnected }`, plus `.dispose()`. Short confirm/cancel presses are retained until the next `input.read()`; keys clear on host blur.
- `fizzjs/input/2d`: `VirtualJoystick2D` and `DPad2D` matching the same `{ x, y, direction }` shape.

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

### `fizzjs/storage` — Cross-Host Persistence

Exports: `createStorage(host, options?)`, `createMemoryStorage()`.

- Choose a unique non-empty `namespace` without colons (default `'fizzjs'`). `clear()` removes only keys in that namespace.
- Check `storage.temporary` for in-memory fallback. Without a fallback argument, `getJSON<T>(key)` returns `T | null`.
- Upgrading v0.8 saves: list only keys owned by your game in `legacyKeys`. Omitting `namespace` migrates bare keys into `fizzjs:` while preserving existing destination values; specifying the original namespace builds a `clear()` index on hosts without key enumeration.

```js
import { createStorage } from 'fizzjs/storage';

const storage = createStorage(app.host, { namespace: 'my-game' });
storage.set('best', 120);
storage.setJSON('unlocks', ['cat']);
const best = storage.get('best', '0');
const unlocks = storage.getJSON('unlocks', []);
```

### `fizzjs/dnd` — Drag-and-Drop & Snap Zones

Exports: `createDropZone(node, options?)`, `makeDraggable(node, options?)`, `getNodeGlobalBounds(node)`.

- Supports world-to-HUD and HUD-to-world dragging within the same scene, even under camera zoom, offset, or shake.
- Release position accounts for the final displacement; a successful drop consumes the tap.

```js
import { createDropZone, makeDraggable } from 'fizzjs/dnd';

const zone = createDropZone(slotNode, { id: 'cup', accept: (d) => d.kind === 'tea', onDrop });
makeDraggable(itemNode, { data: { kind: 'tea' }, zones: [zone], tweens: scene.tweens });
```

### `fizzjs/grid` — 2D Board & Match-3 Grid

Exports: `GridBoard` (`get`, `set`, `swap`, `inBounds`, `neighbors4`, `neighbors8`, `findMatches`, `collapseGravity`, `cellToDesign`, `designToCell`).

```js
import { GridBoard } from 'fizzjs/grid';

const board = new GridBoard(6, 6, (r, c) => randomTile(r, c));
const matches = board.findMatches(3);
board.collapseGravity((v) => v == null, (r, c) => randomTile(r, c));
const cell = board.designToCell(pt.x, pt.y, boardRect);
```

### `fizzjs/fsm` — Deterministic State Machine

Exports: `createStateMachine({ initial, states })` with `allow` transition guards, re-entrancy protection, `update(dtMs)`, `transition(next)`, `can(next)`, `elapsedMs`, and `reset()`.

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

### `fizzjs/physics` — Lightweight 2D Arcade Physics

Exports: `aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`, `resolveCircleCollision`, `createObjectPool`.

```js
import { aabbOverlap, stepBody, predictTrajectory, createObjectPool } from 'fizzjs/physics';

const body = { x: 100, y: 200, vx: 120, vy: -300 };
stepBody(body, 16, { gravity: 980, bounds: { bottom: 600 }, bounce: 0.6 });
const dots = predictTrajectory(body, { gravity: 980, steps: 8 });
const hit = aabbOverlap({ x: 0, y: 0, w: 32, h: 32 }, { x: 16, y: 16, w: 32, h: 32 });
const pool = createObjectPool(() => ({ x: 0, y: 0 }), (p) => { p.x = 0; p.y = 0; }, 16);
```

### `fizzjs/geometry` — Pure-Math 2D Geometry

Independent of `core`, `2d`, and `host` (`+0 B` when unused). Uses y-down design coordinates, clockwise radians, and `[a, b, c, d, tx, ty]` affine matrices. All inputs must be finite; `resamplePolyline` throws `RangeError` for non-finite lengths or > 65,536 output points, and curve subdivision caps at depth 16.

| Category | Exports |
| :--- | :--- |
| **Vectors & Distance** | `vecAdd`, `vecSub`, `vecScale`, `vecLen`, `vecDot`, `vecCross`, `vecNorm`, `distSq`, `dist` |
| **Affine Matrices** | `matIdentity`, `matTranslate`, `matScale`, `matRotate`, `matMultiply`, `matInvert` |
| **Transforms & Exact Bounds** | `transformPoint`, `transformVector`, `transformRectBounds`, `transformEllipseBounds`, `transformRing`, `ringBounds`, `boundsIntersects`, `pointInBounds`, `circleIntersectsBounds` |
| **Polygons & Segments** | `signedArea`, `normalizeWinding`, `pointOnSegment`, `pointInRing`, `pointInRegion`, `segmentsIntersect` |
| **Bezier & Polylines** | `evalQuadBezier`, `evalCubicBezier`, `cubicTangent`, `cubicNormal`, `flattenQuadBezier`, `flattenCubicBezier`, `polylineLength`, `resamplePolyline`, `splitPolylineCorners` |

```js
import {
  matRotate, transformEllipseBounds, pointInRegion, flattenCubicBezier,
} from 'fizzjs/geometry';

const rotatedBounds = transformEllipseBounds(100, 100, 40, 20, Math.PI / 4, matRotate(Math.PI / 6));
const status = pointInRegion([10, 10], { outer: [[0, 0], [40, 0], [40, 40], [0, 40]] });
const poly = flattenCubicBezier([0, 0], [20, -30], [60, -30], [80, 0], 0.5);
```

### `fizzjs/audio-synth` — Procedural Web Audio & Metronome

Exports: `createAudioSynth(options?)` (`tone`, `playEffect` presets `pop`/`click`/`coin`/`jump`/`hit`/`win`, `setMuted`, `dispose`), `createMetronome(bpm, onBeat)`, `noteToFreq(note)`. Uses Web Audio when available and degrades safely otherwise.

```js
import { createAudioSynth, createMetronome, noteToFreq } from 'fizzjs/audio-synth';

const synth = createAudioSynth();
synth.playEffect('coin');
synth.tone('A4', { type: 'triangle', durationMs: 180 });
const hz = noteToFreq('C5');
const metro = createMetronome(120, (beat) => { if (beat % 4 === 0) synth.playEffect('click'); });
```

### `fizzjs/i18n` — 7-Language Interpolation

Exports: `SUPPORTED_LOCALES` (`zh-CN`, `en`, `ja`, `ko`, `es`, `pt-BR`, `tr`), `createI18n({ locale, fallbackLocale?, messages })` (`t(key, vars?)`, `setLocale(code)`, `locale`).

```js
import { SUPPORTED_LOCALES, createI18n } from 'fizzjs/i18n';

const i18n = createI18n({
  locale: 'en',
  messages: { en: { score: 'Score {n}' }, 'zh-CN': { score: '得分 {n}' } },
});
const label = i18n.t('score', { n: 100 });
const count = SUPPORTED_LOCALES.length;
```

### `fizzjs/extensions` — Ordered Simulation & Mount Ownership

- `createSimulationStep({ input?, decide?, physics?, resolve?, present? })`: bind the returned synchronous callback to `SceneLike.update` or `Scene2D.onUpdate`. Selected phases run synchronously in order (`input → decide → physics → resolve → present`). Convert milliseconds once at third-party boundaries; record completed ticks via `afterFixedUpdate`. A thrown phase stops later phases immediately.
- `createMountScope(scene)`: capture a mounted scene before starting async work. `scope.own(resource, release)` returns the resource or immediately releases stale results and returns `null`. Check `scope.isCurrent()` before side effects and call `scope.dispose()` to release owned resources in reverse order.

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

## 6. Official Extensions (`@tinyfizz/fizzjs-*`)

Optional workspace packages stay completely out of the core bundle when unused. See **[Official Extensions](./extensions.md)** for full API guides and examples covering:

- **`@tinyfizz/fizzjs-motion`** — Analytical springs, squash-and-stretch, procedural micro-motion, sprite animation, and `Paperdoll2D`.
- **`@tinyfizz/fizzjs-effects`** — `createHitStop`, `Trail2D`, `ScreenFX2D`, `createOffscreenMask`, `SpriteParticlePool`, `Shockwave2D`, `LiquidSurface2D`, `LightBurst2D`, `SpeedLines2D`.
- **`@tinyfizz/fizzjs-rig`** — `Rig2D`, `Bone2D`, `PosePlayer`, `createRigFromManifest`, `SpringFollow`, `LookAt2D`, `BlinkController` (see also [2D Character Animation](./character-animation.md)).
- **`@tinyfizz/fizzjs-vector`** — Zero-DOM 2D vector IR, offscreen Canvas 2D baking, standalone SVG compiler, plus `./organic`, `./anime`, `./nature`, `./props`, and `./fx`.
- **`@tinyfizz/fizzjs-host-minigame`** — WeChat/Douyin/TikTok/Kuaishou/Alipay minigame hosts, `./douyin-station`, and `./xiaohongshu`.
