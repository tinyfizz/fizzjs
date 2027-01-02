# FizzJS Quick Reference Sheet (`REFERENCE.md`)

A single-file API, coordinate, layout, and contract reference for developers and AI agents.

Target `fizzjs@0.10.0` for these examples. Rig is optional. Character playback checks require `@tinyfizz/fizzjs-rig@0.3.0` for `PosePlayer.clipTimeMs`. Merge duplicate spring targets before loading older manifests.

Run `node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs` per project. From 0.9.1, `--update` requires the FizzJS owner and version markers and a matching skill name. Move an unmarked installation (including 0.9.0) aside and run the installer without flags. Updates verify a staged copy and print the backup path. Recover local edits from that backup. Use real directory paths without symbolic links. Use `--check` to compare version markers.

[Choose a game template](./skills/fizzjs/references/templates.md) · [Run gameplay acceptance](./skills/fizzjs/references/testing.md) · [Repair a failure](./skills/fizzjs/references/troubleshooting.md)

[Benchmark gameplay and rendering](./skills/fizzjs/references/performance.md) with `npm run benchmark` in a checkout. Use `npm run check:perf` for reproducible operation budgets.

## Units, Coordinates & Conventions
- **Time**: All durations, delays, intervals, and `dtMs` are in **milliseconds (`ms`)**.
- **Angles**: `rotation` is in **radians**, clockwise (`+y` points down).
- **Design space**: Virtual logical resolution `designWidth × designHeight` (portrait default `720 × 1560`), uniformly scaled and centered inside the physical canvas (`maxDpr` default `2`).
- **Two scene layers**:
  - `scene` (World): affected by `scene.camera` (`offsetX`, `offsetY`, `zoom`, `shake`).
  - `scene.hud` (Fixed HUD): immune to `scene.camera`, rendered on top, hit-tested first in design space.
- **Anchors**: Accepts `[ax, ay]` (`0..1`) or semantic strings: `'top-left'`, `'top'`, `'top-right'`, `'left'`, `'center'`, `'right'`, `'bottom-left'`, `'bottom'`, `'bottom-right'`.
- **Insets (`padding` / `margin`)**: Accepts `n`, `[v, h]`, `[top, right, bottom, left]`, or `{ top, right, bottom, left }`.
- **Zero-DOM rule**: Never reference `window`, `document`, `Image`, `Audio`, `Path2D`, `lineDashOffset`, `ownerDocument`, `localStorage`, or raw `setTimeout` inside game scenes or engine code.

---

- Use positive finite design dimensions. Even `advanceTicks(0)` requires an idle manual clock. Pausing during a fixed update preserves pending time.
- Set `swipeThreshold` in design units. A reused pointer ID cancels its old press. A tap requires a visible, attached target after release. Overlay stacks support `justify: 'stretch'`. Flex text wraps at its assigned width and unconstrained grids keep natural column widths.
- Without a fallback, `getJSON<T>(key)` returns `T | null`. Set `maxPoints` and `bubbleCount` at construction. You can change `lineCount` later.
- `LayoutNode` and `Button2D` expose `shadowColor`, `shadowBlur`, `shadowOffsetX` and `shadowOffsetY`. On `NineSlice`, use `fallbackFill`, `fallbackStroke` and `fallbackRadius` for missing textures.

## 1. `fizzjs/core`

```js
import {
  createApp,
  createResponsiveMetrics,
  createRng,
  Ease,
  EventBus,
  SafeLayout,
  TimerManager,
  TweenManager,
  AssetLoader,
} from 'fizzjs/core';
```

### `createApp(options)`
- Options: `{ host, designWidth = 720, designHeight = 1560, maxDpr = 2, fontFamily = 'sans-serif', uiScale = 1, fixedStepMs = 0, timeScale = 1, renderer = '2d', seed, theme }` (`renderer: 'none'` skips `getContext('2d')` for external WebGL engines)
- Properties: `app.host`, `app.ctx`, `app.layout`, `app.metrics`, `app.assets`, `app.tweens`, `app.timers`, `app.rng`, `app.fontFamily`, `app.scene`, `app.isRunning`, `app.isPaused`, `app.timeScale`
- Methods:
  - `app.dp(pt)` — Shorthand for `app.metrics.dp(pt)`; converts logical pt into design pixels consistent across devices and DPRs.
  - `app.mount(scene, { disposePrev? })` — Switches after the current input, update, fixed step or render pass. The latest pending request wins. Unmounting clears scene tweens and timers.
  - `app.replaceScene(scene)` — Shorthand for `app.mount(scene, { disposePrev: true })`.
  - `app.cancelPointers(immediate = false)` — Pass `true` for immediate cancellation when resetting a board. `app.pause()` does this automatically.
  - `app.update(dtMs)` / `app.render()` — Decoupled simulation and single-pass render for external RAF hosts (`app.step(dtMs)` runs both).
  - `app.start()` / `app.stop()` / `app.pause()` / `app.resume()` / `app.step(dtMs)` / `app.destroy()` (`resume()` only restarts internal RAF if started via `start()`).
  - `app.afterNextRender(fn)` — Fires once after the next actual draw that begins after registration (use for `dy.deferFeedReady()` / `firstFrameReady`).
  - `app.on(event, fn)` / `app.once(event, fn)` / `app.off(event, fn)` — Events: `'resize'`, `'safeAreaChange'`, `'metricsChange'`, `'firstRender'`, `'pause'`, `'resume'`, `'sceneChange'`, `'muteChange'`, `'beforeTick'` (`rawDtMs`), `'afterFixedUpdate'` (`fixedStepMs`), `'tickEnd'` (live frame cleanup), `'unhandledPointerDown'` (`designX, designY, id` after HUD/world), `'afterUpdate'` (`scaledDtMs`), `'afterRender'` (`ctx, layout`).
  - `app.track(item)` / `app.untrack(item)` — App-scoped LIFO automatic cleanup on `app.destroy()`.

### Ownership and replay

- Give each app a distinct host and scene. Destruction disposes the host. A plain `SceneLike` uses public `update(dtMs)`, `render(ctx, layout)` and `handlePointer(type, x, y, id, layout)` as needed. Observe typed `AppEvents`. Use one writer per input channel and Rig controller.
- For a manual simulation, `createApp({ host: {}, renderer: 'none', fixedStepMs: 10 })` needs no display or scheduling. Automatic mode needs a clock and frame callbacks. Never mix manual and automatic drivers.
- `app.advanceTicks(count)` requires a positive fixed step and a nonnegative integer count. It runs simulation and `afterFixedUpdate`, independent of real-time scaling, frame events and drawing. Live frames accept 100 ms and at most five fixed steps. Track simulated steps via `app.tickCount` and discarded scaled time via `app.droppedMs`.
- Setting `app.timeScale` changes `app.baseTimeScale`. The getter returns the effective rate capped by `app.setTimeScaleLimit(limit)`. Assign one owner to the cap and clear it with `null`. A zero effective scale defers pending live fixed steps until the scale is positive again.
- Keep `app.rng` for rules. Create each visual stream once via `app.rng.fork('visual')`. The same seed and name reproduce the sequence without consuming the parent stream.
- Choose modules per target with the [planner](./skills/fizzjs/scripts/select-modules.mjs). Provide observed features via `--evidence=probe.json`. Only `verified` returns imports. Resolve `review` or `blocked` first. Accept `keep-engine` for existing engines without a reuse case.

### `TweenManager` & `Ease`
- `scene.tweens.to(target, props, durationMs, ease)` → `TweenHandle` (`.onComplete(fn)`, `.cancel()`, `.active`)
- `scene.tweens.fromTo(target, fromProps, toProps, durationMs, ease)`
- `scene.tweens.delay(durationMs)` / `.killOf(target)` / `.clear()`
- Built-in `Ease`: `linear`, `quadIn`, `quadOut`, `quadInOut`, `cubicOut`, `backOut`, `elasticOut`, `bounceOut`.

### `TimerManager` (Scoped — prefer over `setTimeout`)
- `scene.after(delayMs, fn)` → `TimerHandle` (`.cancel()`, `.active`)
- `scene.every(intervalMs, fn, maxCount?)` → `TimerHandle`
- Non-finite delays and intervals return inactive handles.

### `createRng(seed)` (Deterministic SplitMix32)
- `rng.next()` (`[0, 1)`), `rng.range(min, max)`, `rng.int(min, max)`, `rng.chance(p)`, `rng.pick(arr)`, `rng.reseed(seed)`

### `SafeLayout` (`app.layout`) & `ResponsiveMetrics` (`app.metrics`)
- `dp(pt)` — Converts device-independent logical pt into design-space pixels (invariant across `designWidth` and DPR).
- `sizeClass` — `'compact'` (short Feed / small phone), `'regular'` (portrait mobile), or `'wide'` (tablet / landscape), computed from active safe area / viewport logical dimensions.
- `logicalWidth` / `logicalHeight` / `designScale` — Current logical screen dimensions and `designWidth / 390` ratio.
- `app.metrics` (`createResponsiveMetrics(layout, overrides, onChange)`): adaptive `titleSize`, `headingSize`, `bodySize`, `captionSize`, `minFontSize`, `buttonHeight`, `buttonFontSize`, `badgeFontSize`, `gap`, `padding`, `radius`, plus mutable `uiScale` (emits `'metricsChange'` and re-layouts mounted scenes).
- `getSafeRect()` — Safe area in design coordinates.
- `getAvoidRects()` — Obstruction boxes (notches, Douyin right bar, capsules) in design coordinates.
- `getViewportDesignRect()` — Full visible screen in design coordinates.
- `centeredBand(y, height, padding = 12)` — Symmetric centered band clearing `avoidAreas`.
- `isPointInteractive(designX, designY)` — `true` iff inside `safeArea` and outside all `avoidAreas`.
- `screenToDesign(x, y)` / `designToScreen(x, y)` / `clampToSafe(x, y)`.

### `AssetLoader` (`app.assets`) & `ThemeConfig`
- `await app.assets.load({ 'ui/btn': './assets/btn.png' })` (automatically overridden by `theme.textures`)
- `app.assets.get(key)` / `.has(key)` / `.unload(key)` / `.clear()` / `.color(name, fallback)` / `.string(name, fallback)`

---

## 2. `fizzjs/2d`

```js
import {
  Scene2D,
  Node2D,
  SafeBox2D,
  Stack2D,
  Grid2D,
  Rect2D,
  Circle2D,
  Button2D,
  ProgressBar2D,
  Text2D,
  Sprite,
  NineSlice,
  CustomNode2D,
  Camera2D,
  drawRoundedRectPath,
  drawBoxSurface,
  buildFill,
} from 'fizzjs/2d';
```

### `Node2D` (Base for all 2D nodes)
- Transform: `x`, `y`, `width`, `height`, `scale` / `scaleX` / `scaleY`, `rotation`, `alpha`, `blendMode` (`'source-over' | 'lighter' | null`), `visible`, `anchor`, `zIndex`
- Interaction: `interactive`, `hitPadding`, `onTap(fn)` / `offTap(fn)`, `onPointerDown(fn)` / `offPointerDown(fn)`, `onPointerUp(fn)` / `offPointerUp(fn)`, `onDrag(fn)` / `offDrag(fn)`, `onSwipe(fn, threshold?)` / `offSwipe(fn)` (multi-touch payloads include `pointerId`).
- Layout hints: `flex`, `margin`, `alignSelf` (`'auto' | 'start' | 'center' | 'end' | 'stretch'`), `minWidth`, `minHeight`, `maxWidth`, `maxHeight`
- Tree & lifecycle: `add(...nodes)`, `remove()`, `clear()`, `track(item)` / `untrack(item)` / `onDestroy(fn)`, `markLayoutDirty()`, `updateLayout()`, `localToGlobal(lx, ly)`, `getGlobalPosition()`, `destroy(ownerScene?)`, `onUpdate(dtMs)`

### `Scene2D extends Node2D`
- **`Scene2D extends Node2D`**: `new Scene2D({ background })` (`'#hex'`, `{ type: 'linear', stops }`, `{ type: 'radial', cx?, cy?, r?, stops }`, or `{ type: 'image', image }`)
- `scene.camera` (`offsetX`, `offsetY`, `zoom`, `shake(intensity, durationMs)`)
- `scene.hud` (fixed overlay `Node2D` unaffected by camera)
- `scene.tweens`, `scene.timers`, `scene.after()`, `scene.every()`, `scene.trackMount(item)` / `scene.untrackMount(item)`, `scene.cancelPointers()`, `scene.dispose()`

### Declarative Layout Containers (Hit-Transparent, Collapse Hidden Children, Anchor-Aware)
- **`SafeBox2D`** (extends `Stack2D`): `{ mode: 'safe' | 'centeredBand' | 'viewport' | 'design', bandY?, bandHeight?, avoidPadding?, padding, gap, direction, align, justify, fill?, radius? }` — auto-updates on `resize` & `safeAreaChange`.
- **`Stack2D`**: `{ direction: 'column' | 'row' | 'overlay', gap, padding, align: 'start' | 'center' | 'end' | 'stretch', justify: 'start' | 'center' | 'end' | 'space-between' | 'space-around', fill?, stroke?, radius? }`
- **`Grid2D`**: `{ columns, gap | colGap | rowGap, padding, cellWidth?, cellHeight?, align, justify, fill?, stroke?, radius? }`

### Visual & UI Nodes
- **`Rect2D`**: `{ width, height, fill, stroke, strokeWidth, radius, shadowColor, shadowBlur, shadowOffsetY }`
- **`Circle2D`**: `{ radius, fill, stroke, strokeWidth }` (true circular hit-test)
- **`Text2D`**: `{ text, fontSize?, minFontSize?, fontFamily, fontWeight, fill, stroke, strokeWidth, align, lineHeight, wrap, maxWidth, maxLines, ellipsis, autoFit }` (auto-adopts `app.metrics.bodySize` & `minFontSize` when omitted; supports `\n`, CJK char wrap + Latin word wrap, automatic intrinsic measurement)
- **`Button2D`**: `{ text, subtitle?, icon?, iconSize?, trailingBadge?, align?, width?, height?, fontSize?, depth?, depthColor?, dash?, texture?, slice?, fill, pressedFill, disabledFill, radius, padding, pressedScale, disabled, hitPadding, onTap }` (auto-adopts `app.metrics.buttonHeight` & `buttonFontSize` when omitted)
- **`ProgressBar2D`**: `{ width, height, value (0..1), trackFill, fill, stroke?, strokeWidth?, radius? (-1 = pill) }`
- **`Sprite`**: `{ texture: string | ImageLike, frame?: { x, y, w, h } }`, `.tintFlash(color, durationMs)`
- **`NineSlice`**: `{ texture: string | ImageLike, slice: [t, r, b, l], fallbackFill, fallbackStroke, fallbackRadius }`
- **`CustomNode2D`**: `{ width, height, anchor, draw(ctx, node) }`
- **Drawing helpers**: `drawRoundedRectPath(ctx, x, y, w, h, r)` (contract-safe rounded rect path), `drawBoxSurface(ctx, x, y, w, h, opts)`

---

## 3. `fizzjs/juice`

```js
import { createJuice, ParticlePool } from 'fizzjs/juice';

const juice = createJuice(scene, { maxParticles: 120, maxTexts: 24, layer: 'world' });
juice.pop(node, { scale: 1.14, durationMs: 240 });
juice.shake(scene.camera, 8, 140);
juice.burst({ x, y }, { count: 14, colors: ['#fde047', '#34d399'] });
juice.floatText({ x, y }, '+100');
juice.combo(count, { x, y });
```

Call `juice.particles.clearEffects()` on reset to clear particles and floating text. Drag between world and HUD nodes in the same scene, even during camera zoom, movement or shake. The release position counts even without a final move event. A successful drop consumes the tap. Short confirm and cancel presses are retained until the next `input.read()`.

---

## 4. On-Demand Modular Subpaths (Zero-DOM, Tree-Shaken)

### `fizzjs/input` & `fizzjs/input/2d` (Keyboard, Gamepad & Virtual Touch Controls)

```js
import { createInput } from 'fizzjs/input';
import { VirtualJoystick2D, DPad2D } from 'fizzjs/input/2d';

const input = createInput(app.host, { deadZone: 0.15 });
// Inside scene.onUpdate(dtMs):
const { x, y, direction, confirm, cancel, confirmJustPressed, cancelJustPressed, gamepadConnected } = input.read();
// Call input.dispose() on scene teardown.
```
- `fizzjs/input` has **zero 2D dependency** (pure keyboard `WASD` / `Arrow*` / `Enter` / `Space` / `Esc` + W3C gamepad).
- `fizzjs/input/2d` provides zero-DOM `VirtualJoystick2D` and `DPad2D` touch controls matching the same `{ x, y, direction }` shape.
- Safe zero-DOM no-op on touch-only hosts without `onKey` / `getGamepad`.

### `fizzjs/storage` (Cross-Host Persistence)

Choose a unique nonempty namespace without colons (default `fizzjs`). `storage.clear()` removes only this namespace. Hosts without key enumeration reserve its empty key for an index. Check `storage.temporary` for memory fallback. Catch quota and serialization errors.

To upgrade v0.8 saves, list only keys owned by this game in `legacyKeys`. With no `namespace`, `createStorage(host, { legacyKeys: ['score'] })` moves the bare key into `fizzjs:`. Existing destination values win. Specify the original namespace to index existing keys for `clear()` on hosts without enumeration. Passing `undefined` as the JSON fallback has the same effect as omitting it. Use nonempty keys without colons. A successful import retires the original bare key, including when the destination already exists. If a write fails, retry the migration.

```js
import { createStorage } from 'fizzjs/storage';

const storage = createStorage(app.host, { namespace: 'my-game' });
storage.set('best', 120);
storage.setJSON('unlocks', ['cat']);
const best = storage.get('best', '0');
const unlocks = storage.getJSON('unlocks', []);
```
- Bridges `localStorage` (Web), `*StorageSync` (WeChat / Douyin / Kuaishou / Alipay / Douyin Station), and in-memory `Map` (Headless) behind one namespaced API.

### `fizzjs/dnd` (Drag-and-Drop / Snap Zones)
```js
import { createDropZone, makeDraggable } from 'fizzjs/dnd';

const zone = createDropZone(slotNode, { id: 'cup', accept: (d) => d.kind === 'tea', onDrop });
makeDraggable(itemNode, { data: { kind: 'tea' }, zones: [zone], tweens: scene.tweens });
```
- `getNodeGlobalBounds(node)` encloses the four transformed corners. Drop tests map the dragged center into the rotated target’s local rectangle. Movement and snapping account for nested scale and rotation.
- Handles drag lift (`zIndex`), drop-zone hover/enter/leave, center snap, and tween return on invalid drop. Detached zones are ignored. A drag handle cancels its own return tween on `reset()` or `destroy()`.

### `fizzjs/geometry` (Pure-Math 2D Geometry — Zero DOM, Zero Deps, ≤ 3 KiB minified gzip)
```js
import {
  matIdentity, matMultiply, matRotate, matTranslate, matInvert,
  transformPoint, transformRectBounds, transformEllipseBounds,
  signedArea, normalizeWinding, pointInRing, pointInRegion, segmentsIntersect,
  evalCubicBezier, flattenCubicBezier, splitPolylineCorners,
} from 'fizzjs/geometry';
```
- Pure-math layer independent of `core`, `2d`, and `host` (`+0 B` when unused). Uses y-down design coordinates, clockwise radians, `[a, b, c, d, tx, ty]` affine matrices, and epsilon-aware `'inside' | 'boundary' | 'outside'` hole containment.

- Use finite coordinates. `resamplePolyline` throws `RangeError` for a non-finite length or more than 65,536 output points. Curve subdivision stops at depth 16 at most.

### `fizzjs/physics` (Lightweight 2D Arcade Physics)
```js
import { aabbOverlap, circleOverlap, circleRectOverlap, stepBody, predictTrajectory, checkStackBalance } from 'fizzjs/physics';
```
- Zero-dependency collision helpers, gravity/drag/bounce integration, parabolic aiming dots, and vertical stack balance checks.

### `fizzjs/audio-synth` (Zero-Copyright Procedural Audio + Metronome — Web Audio only)
```js
import { createAudioSynth, createMetronome, noteToFreq } from 'fizzjs/audio-synth';

const synth = createAudioSynth();
synth.playEffect('coin');
synth.tone('A4', { type: 'triangle', durationMs: 180 });
const metro = createMetronome(120, (beat) => console.log(beat));
```
- Zero-copyright Web Audio oscillator synth with presets (`pop`, `click`, `coin`, `jump`, `hit`, `win`) and a deterministic `dtMs`-driven BPM metronome.

### `fizzjs/i18n` (7-Language Interpolation)
```js
import { SUPPORTED_LOCALES, createI18n } from 'fizzjs/i18n';

const i18n = createI18n({
  locale: 'zh-CN',
  messages: { 'zh-CN': { score: '得分 {n}' }, en: { score: 'Score {n}' } },
});
i18n.t('score', { n: 100 }); // '得分 100'
```
- Supports `zh-CN / en / ja / ko / es / pt-BR / tr` fallback chains and `{var}` interpolation.

### `fizzjs/ui` (Zero-DOM Casual Game UI Kit)
```js
import { Badge2D, IconButton2D, Modal2D, RichText2D, Toast2D } from 'fizzjs/ui';

const badge = new Badge2D({ text: 'Stage 1', gloss: 0.16 });
const skillBtn = new IconButton2D({ title: 'Shuffle', subtitle: 'Reorder', badge: 2, icon: drawIcon, onTap });
const modal = new Modal2D({ closeOnBackdrop: true }).addContent(titleNode, retryBtn);
const rich = new RichText2D({ segments: [{ text: 'Score ', color: '#fff' }, { text: '+120', color: '#fde047', bold: true }] });
const toast = new Toast2D({ x: 360, y: 600 });
toast.show('Saved!', 1400);
```
- Zero-DOM, zero-`ctx.clip()` UI components with auto-sizing (`_measure`), proportional text auto-fit, and click-blocking modal backdrops.

### `fizzjs/grid` (Board / Match-3 / Puzzle Grid)
```js
import { GridBoard } from 'fizzjs/grid';

const board = new GridBoard(6, 6, (r, c) => randomTile(r, c));
const matches = board.findMatches(3);
board.collapseGravity(undefined, () => randomTile());
const cell = board.designToCell(pt.x, pt.y, boardRect);
```
- Built-in bounds checks, `swap`, `neighbors4`/`neighbors8`, `findMatches`, `collapseGravity`, and `cellToDesign`/`designToCell`.

### `fizzjs/fsm` (Game-Loop State Machine)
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
- Deterministic FSM with `allow` transition guards, re-entrancy protection, `elapsedMs`, and `reset()`.

### Additional `fizzjs/juice`, `fizzjs/physics`, `core` & `2d` Helpers
- `fizzjs/juice`: `juice.confetti(pos, opts)`, `juice.countUp(from, to, durationMs, onUpdate)`, `juice.pulse(node, opts)` (returns `{ cancel() }`).
- `fizzjs/physics`: `resolveCircleCollision(a, b, restitution)` (separates concentric & overlapping circles) and `createObjectPool(factory, reset, initialSize)` (zero-GC object pooling).
- `fizzjs/core` & `fizzjs/2d`: `createApp({ fontFamily })` global font inheritance, linear gradient `fill` objects + `gloss` highlights on `Button2D`/`Stack2D`/`Rect2D`/`ProgressBar2D`, and `Scene2D({ clear: false, background: 'transparent' | { type: 'image', image } })` (stored on `scene.clearBeforeRender`, preserving `scene.clear()`).

---

## 5. `fizzjs/host/*` & `@tinyfizz/fizzjs-host-minigame`
- `createWebHost({ canvas, safeArea?, onSafeAreaChange?, audioMap?, maxSfxCache?, maxConcurrentAudio? })` from `'fizzjs/host/web'` (standard W3C browser host covering Web, itch.io, Poki, CrazyGames, YouTube Playables, Facebook Instant Games, Telegram, Discord, and Aippy)
- `createHeadlessHost({ width, height, dpr, safeArea })` + `tapNode(app, node)` + `swipeNode(app, node, dir, dist?)` + `getNodeCenterScreen(app, node)` from `'fizzjs/host/headless'`
  - Test helpers: `host.advanceFrame(dtMs)`, `host.setViewport(w, h, dpr)`, `host.setSafeArea(snapshot)`, `host.setVisible(bool)`, `host.setMuted(bool)`, `host.simulatePointer(type, x, y)`, `host.simulateTap(x, y)`, `host.simulateKey(type, code, key?)`, `host.setGamepad(state)`.
- **Official Minigame & Station Hosts (`@tinyfizz/fizzjs-host-minigame`)**:
  - `createMinigameHost({ api?, canvas?, audioMap?, capsuleInsetTop?, maxSfxCache?, maxConcurrentAudio? })` from `'@tinyfizz/fizzjs-host-minigame'` (unified zero-DOM adapter for `wx` / `tt` / `TTMinis.game` / `ks` / `my`, includes `exportImage()`)
  - `createDouyinStationHost({ dy?, canvas?, audioMap?, maxSfxCache?, maxConcurrentAudio? })` + `createStationBridgeHost(stationApp, opts)` from `'@tinyfizz/fizzjs-host-minigame/douyin-station'` (both support `exportImage()`)

Use `host.audio.setMuted()` for the user preference during active playback. The app saves it on hide or interruption and restores it when both conditions clear. Custom hosts should notify `onMuteChange` before changing audio state. Headless `host.setMuted()` simulates that notification.

### WebHost safe areas

With `fizzjs@0.10.0` (introduced in `0.9.1`), choose one host per canvas and pass it to `createApp({ host })`. Use viewport CSS pixels for `SafeAreaSnapshot`. Both `safeArea` and each rectangle in `avoidAreas` use edge coordinates. Do not multiply by DPR or pass inset widths as right and bottom.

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

Use `@tinyfizz/fizzjs-host-minigame@0.4.0` with `fizzjs@0.10.0` (or `0.3.0` on `0.9.1+` in the 0.9.x line). Host creation rejects older WebHost versions. This is a WebView canvas with simulated coverage. Check the HUD on devices.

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

## 6. Forbidden Canvas / DOM APIs (Zero-DOM Contract)
Never use inside game scenes or engine core:
`window.*`, `document.*`, `new Image()`, `new Audio()`, `localStorage`, `requestAnimationFrame`, `Path2D`, `ctx.roundRect`, `ctx.clip()`, `ctx.lineDashOffset`, `canvas.ownerDocument`, `canvas.parentElement`, `event.canvasX/Y`, advanced `globalCompositeOperation` blend modes, or per-frame offscreen canvas allocation.

---

### Instance ownership and independent renderers

Use `createSimulationStep({ input, decide, physics, resolve, present })` from `fizzjs/extensions`. Install the returned synchronous callback on `SceneLike.update` or `Scene2D.onUpdate`. Omit unused phases. Each receives `dtMs` in the listed order. Convert units once in the provider. A thrown phase stops later phases. Record completed steps with `afterFixedUpdate`. A manual `renderer: 'none'` app preserves the supplied host type. Automatic start requires a clock and image loading requires an image factory.

`HostAdapter.onBlur` and `onFocus` are optional subscriptions. Station prefers native touch and supports explicit `inputMode: 'native'` or `'dom'` for the browser preview. See [bridge delivery](./skills/fizzjs/references/bridge-delivery.md) and [selection evidence](./skills/fizzjs/references/modules.md). Verify the selected build, runtime and device independently.

`createMountScope(scene)` from `fizzjs/extensions` captures a mounted scene. `scope.own(value, release)` returns the value or releases stale results immediately and returns null. Check `scope.isCurrent()` before other side effects. `scope.dispose()` releases in reverse order. Use `node.getRenderChildren()` for borrowed read-only render order.

`renderer: 'none'` skips canvas access in core. Use `createWebHost({ canvas, pointerInput: false, keyboardInput: false })` to leave pointer and keyboard capture to another renderer. Advance simulation once per external frame with `app.update(dtMs)`. See [the integration guide](./skills/fizzjs/references/extensions.md) and [available packages](./skills/fizzjs/assets/extensions.json). Rig controllers accept optional `phase` set to `pose` or `constraint`. `LiquidSurface2D` accepts a `createMask` factory.

## 7. Official Extensions & Third-Party SDK Ecosystem

Keep the existing project integration when it satisfies the target host. In new projects use `stepBody` for simple motion, `host.audio?.playSfx(key)` for mapped sound files and `createAudioSynth` for procedural effects on Web Audio hosts. Select one provider at scene or app creation. The [instance override example](./skills/fizzjs/assets/bounce-scene.mjs) accepts game-defined callbacks. These options belong to the example. See [module selection and ownership](./skills/fizzjs/references/modules.md).

Use **FizzJS core + built-in subpaths** first. When a game needs heavier capabilities, pick from the matrix below based on **target runtime**:

| Capability | Recommended Package | Integration Style | Web / Poki / CrazyGames | Douyin Station / Minigame (Zero-DOM) |
| :--- | :--- | :--- | :---: | :---: |
| **Spring physics, squash/stretch, micro-anim, paperdoll** | `@tinyfizz/fizzjs-motion` | Official zero-DOM package (`Node2D`) | ✅ | ✅ |
| **HitStop, Trail2D, ScreenFX2D, safe mask, SpriteParticlePool, Shockwave2D, LiquidSurface2D, LightBurst2D, SpeedLines2D** | `@tinyfizz/fizzjs-effects` | Official zero-DOM package (`Node2D`) | ✅ | ✅ |
| **Orthogonal tile maps, viewport culling, dynamic tiles & AABB tile collision** | `@tinyfizz/fizzjs-map` | Official zero-DOM package (`TileMap2D extends Node2D`) | ✅ | ✅ |
| **Grid A*, NavMesh A* + Funnel smoothing & weighted graph search** | `@tinyfizz/fizzjs-navigation` | Official zero-DOM package (reusable TypedArray workspaces) | ✅ | ✅ |
| **Pure logic (simplex noise, math)** | Any pure-JS ESM lib (`simplex-noise`, `flatbush`) | Direct import (no bridge needed) | ✅ | ✅ |
| **2D rigid-body physics (rotation, friction, joints)** | `matter-js` / `planck` (via `fixedStepMs` + `createSimulationStep` physics phase) | Thin bridge (`app.track` / `node.onDestroy`) | ✅ | ⚠️ Full `matter-js` fails Douyin Station check; use `fizzjs/physics` or verify a stripped subset |
| **2D skeletal animation and layered characters** | `@tinyfizz/fizzjs-rig` | `Rig2D` with `Bone2D` attachments | ✅ | ✅ |
| **Vector baking & SVG** | `@tinyfizz/fizzjs-vector` (`.`, `/organic`, `/anime`, `/nature`, `/props`, `/fx`) | Offscreen Canvas 2D or standalone SVG | Chrome subset | Unverified |
| **Spine animation assets** | `@esotericsoftware/spine-canvas` | Bridge via `CustomNode2D` + `afterUpdate` | ✅ | ⚠️ Verify bundle size & zero-DOM rules |
| **3D / WebGL shaders + FizzJS safe-area HUD** | `three` / `pixi.js` (dual-canvas + `app.update`/`render`) | Dual-canvas bridge | ✅ | ❌ Not for strict C2D-only containers |

- **Effect resets** use `pool.clearParticles()`, `waves.clearRings()`, `burst.clearPulse()`, and `lines.clearLines()`. The inherited `clear()` detaches children.
- **Not recommended for FizzJS**: AAA 3D FPS/open-world games (use Three.js/Unity/Godot directly), or Figma-grade million-shape vector editors (use LeaferJS).

### `@tinyfizz/fizzjs-motion`
```js
import { createSpringManager, squashStretch, createMicroMotion, SpriteAnimator, Paperdoll2D } from '@tinyfizz/fizzjs-motion';

const springs = createSpringManager(); // SpringManager: .to(target, props, opts), .springTo, .killOf, .clear, .update(dtMs), .dispose
squashStretch(node, springs, { scaleX: 1.2, scaleY: 0.82 });
const breathe = createMicroMotion(node, { mode: 'breathe', amplitude: 0.04 }); // 'breathe' | 'bob' | 'wobble' | 'tailWag' | 'blink'
const anim = new SpriteAnimator({ walk: { frames: ['f0', 'f1'], fps: 10, loop: true } });
const doll = new Paperdoll2D({ slots: ['body', 'outfit', 'hat'] }); // .setSlot / .getSlot / .clearSlot
```

### `@tinyfizz/fizzjs-effects`
- `createHitStop(app)` (arbitrated unscaled-time freeze), `Trail2D`, `ScreenFX2D`, `createOffscreenMask(host, w, h)`.
- `SpriteParticlePool` (`burst` / `splash` / `steam` / `sparkle`), `Shockwave2D`, `LiquidSurface2D` (accepts `createMask`), `LightBurst2D`, `SpeedLines2D`.

### `@tinyfizz/fizzjs-rig`

Use the [authoring guide](./skills/fizzjs/references/character-animation.md), [manifest schema](./schemas/rig-manifest.schema.json) and [clip schema](./schemas/animation-clip.schema.json) for JSON assets. Run `npm run validate:rig -- manifest path/to/rig.json` or `npm run validate:rig -- clip path/to/clip.json` from a checkout. The CLI uses Ajv only during development. A standalone clip needs a manifest to check bone references.

- For finished characters, follow the [PNG export guide](./skills/fizzjs/references/character-art.md) and [slot example](./skills/fizzjs/references/character-slots.md). Keep one aligned mouth sprite and change `texture`. For different hat footprints, toggle preattached sprites with `visible`. Keep blinking on the eyes bone. Run `npm run check:character` for the sample or `npm run check:character -- --entry ./character-slots/scene.mjs --json` for a trusted copy. Check the reported resource paths. Configure [motion, blink and slot expectations](./skills/fizzjs/assets/character-slots/character-check.json). Concurrent loads for the same key and resolved URL share one request per app. Unload cached keys before changing URLs.
- Build a `new Rig2D({ bones })` from nested bone definitions. Use `rig.getBone(name)` and `rig.attach(name, node)` for visuals. Position and rotation deltas add to the rest pose, while scale factors multiply it.
- `createRigFromManifest(manifest, resolvePart?, options?)` returns `{ rig, poses, gaze, blink, springs, features, manifest }`. Supply a resolver that returns a visual node for each part or image. Add the rig to a scene for automatic updates.
- `PosePlayer.clipTimeMs` reports signed playback time without wrapping at loop boundaries. It returns `null` outside a clip. A reverse one-shot starts at the duration. See [character artwork](./schemas/character-art.schema.json) and [acceptance settings](./schemas/character-check.schema.json).
- Register a `PosePlayer` with `rig.use()` when constructing manually. Call `transitionTo(name, { durationMs })` for static poses or `play(name, { blendMs, loop, speed })` for clips. The built-in presets are `createWalkClip`, `createRunClip`, `createJumpClip`, and `createStrikeClip`. A one-shot reaches its playback endpoint before `onComplete`. Use `speed: -1` to play a one-shot backward from the end. Zero speed and non-finite values for `speed`, `blendMs` or `durationMs` return `false` without interrupting playback. The validator preserves spaces and escapes `/` and `~` in JSON Pointer paths.
- Use one spring per bone. A non-looping clip holds its nearest endpoint outside the keyed interval. JSON authoring requires `durationMs >= 16`.
- `SpringFollow` and `LookAt2D` add offsets after playback. `BlinkController` multiplies the animated eye scale or toggles open and closed nodes. Scene updates already call `rig.tick(dtMs)`.

```js
import { createRigFromManifest } from '@tinyfizz/fizzjs-rig';

const { rig, poses } = createRigFromManifest({
  skeleton: [{ name: 'body', children: [{ name: 'head', y: -40 }] }],
  features: ['walk', 'lookAt'],
});
rig.attach('head', headSprite);
scene.add(rig);
poses.play('walk');
```

### `@tinyfizz/fizzjs-vector`

Canvas renders SVG elliptical arcs with native ellipse or a transformed arc when available; otherwise it retains the previous cubic approximation. This can change edge and stroke pixels compared with the former cubic approximation. The public parseSvgPath output remains cubic; SVG retains the original path.

VectorDoc supports eight node types. A group applies alpha once to its complete content. A translucent group, mask, cel or tone needs one full-size scratch canvas per active level. Provide a fresh 2D surface factory and the composite modes and gradients the art uses. Web pixels were checked in Chrome. Headless checks structure. Test each mini-game runtime independently. SVG and Canvas may differ at edges.

Supply celShape({ base }), inkStroke({ points }), hatchRegion({ shape }) and screentoneRegion({ shape }). Validate documents and palette overrides before use. Invalid paths, geometry or stops can throw during baking and SVG compilation. Use RGB hex colors for gradient stops with separate opacity. Assign an idPrefix for stable SVG output.

Direct bake results own only self-created canvases. Treat targetCanvas as exclusively writable during bake. A sprite handle owns its canvas and lends views. Dispose the handle once done. Rebake preserves same-size canvas identity via staged copy and backup. Size changes replace the texture. Retry with the last committed inputs after failure. Require reliable copy and rollback. Disposed handles reject rebake.

The selector checks `canvas2d` and `offscreen-canvas` for `vector-baking`. Standalone `vector-svg` requires neither. Verify real pixels before enabling a target. A failed rollback can leave pixels invalid.

Zero-DOM, zero-`Path2D`, zero-`ctx.clip()` 2D vector IR, offscreen Canvas 2D baking (`host.createOffscreenCanvas`), and standalone SVG compiler across six subpaths:

### Vector 0.2.0 (Resolved 0.1.0 limitations)

- Consumes `fizzjs/geometry` (`transformEllipseBounds`, `matMultiply`, `matRotate`, `matScale`, `matTranslate`, `ringBounds`, `transformPoint`, `transformRing`, `dist`, `vecNorm`, `vecSub`, `evalCubicBezier`, `evalQuadBezier`).
- Rejects non-standard SVG whitespace (such as `U+00A0`), scales tiny positive arc radii (`< 1e-6`) safely per SVG F.6.6, preserves primary draw/copy errors via `AggregateError` when `restore()` also fails, and computes exact rotated ellipse bounds for `screentoneRegion` on both Canvas and SVG backends.

### Vector exports

- `@tinyfizz/fizzjs-vector`: `bakeVectorDoc`, `createVectorSprite`, `compileVectorDocToSvg`, `validateVectorDoc`, `parseSvgPath`, `buildInkPolygon`, `hachureFill`, `buildScreentoneDots`, `celShape`, `inkStroke`, `mirrorGroup`, `outlineGroup`, `hatchRegion`, `screentoneRegion`, `softGlow`, `tintedOutline`.
- `@tinyfizz/fizzjs-vector/organic`: `deriveHueShiftedRamp`, `solveTwoBoneIK`, `evalWidthProfile`, `pointsToSmoothPath`, `spineEnvelope`, `taperBlade`, `fluffContour`, `radialCluster`.
- `@tinyfizz/fizzjs-vector/anime`: `createBodyRig`, `BODY_PRESETS`, `ANIME_PALETTES`, `animeTorso`, `bustForm`, `hipPelvisForm`, `animeLimb`, `animeHand`, `animeFoot`, `animeHead`, `animeEye`, `animeEyebrow`, `animeNose`, `animeMouth`, `animeEar`, `hairClump`, `hairBangs`, `hairFlow`, `hairAhoge`, `pleatedSkirt`, `clothFold`, and manga/anime VFX (`speechBubble`, `sparkleStar`, `rosePetal`, `heartPop`, `sweatDrop`, `angerVein`, `gloomLines`, `shockBolts`, `energySlashAura`, `speedLinesVfx`).
  - For seeded hair, use `hairBangs` / `hairFlow` (`{ variation: 0.8, splitTips: 0.6, flyaways: 4, seed: 31 }`). Variation and split depth range from 0 to 1. Extra strands round to 0–12 independently of `wisps`. All three default to zero to preserve existing art. The local seed accepts numbers or strings and defaults to 9.
- `@tinyfizz/fizzjs-vector/nature`: `ANIMAL_PALETTES`, `SEASON_PALETTES`, `celAnimalHead`, `animalPaw`, `animalTail`, `furTuft`, `fluffyEar`, `fluffyTail`, `celCat`, `celTree`, `celFlower`, `celGrassTuft`, `celCloud`, `celRock`, `celTerrain`.
- `@tinyfizz/fizzjs-vector/props`: `PROP_PALETTES`, `celBox`, `bevelPanel`, `celCylinder`, `materialPattern`, `celRoof`, `celBuilding`, `celWheel`, `celVehicle`, `celContainer`, `celTool`, `celFurniture`.
- `@tinyfizz/fizzjs-vector/fx`: `WEATHER_PALETTES`, `jaggedPath`, `celSunMoon`, `celRainbow`, `celFogBand`, `celLightning`, `windRibbon`, `rainDropStamp`, `snowFlakeStamp`, `leafPetalStamp`, `flameStamp`, `smokePuffStamp`, `splashStamp`, `magicCircle`, `createStampDoc`.

```js
import { bakeVectorDoc, createVectorSprite } from '@tinyfizz/fizzjs-vector';
import { PROP_PALETTES, celWheel } from '@tinyfizz/fizzjs-vector/props';
import { createStampDoc, snowFlakeStamp } from '@tinyfizz/fizzjs-vector/fx';
import { Rig2D } from '@tinyfizz/fizzjs-rig';
import { SpriteParticlePool, ScreenFX2D } from '@tinyfizz/fizzjs-effects';

// 1. Runtime offscreen bake + hot-swap palette without rebuilding geometry
const wheel = createVectorSprite(app.host, {
  viewBox: [120, 120],
  pivot: [60, 60],
  palette: PROP_PALETTES.cozyDay,
  layers: [celWheel({ cx: 60, cy: 60, radius: 44 })],
}, { scale: 2 });
const wheelRig = new Rig2D({ bones: [{ name: 'wheel' }] });
wheelRig.attach('wheel', wheel.sprite);
wheel.rebake({ paletteOverrides: PROP_PALETTES.cozyNight });

// 2. Bake a weather stamp once and feed it into SpriteParticlePool + ScreenFX2D
const snow = bakeVectorDoc(app.host, createStampDoc(snowFlakeStamp({ radius: 18 }), { size: 48 }), { scale: 2 });
const pool = new SpriteParticlePool({ max: 120, texture: snow.canvas });
const fx = new ScreenFX2D();
wheel.sprite.track(wheel);
pool.track(snow);
scene.add(wheelRig, pool, fx);
```


Cel children composite in order within the base fill alpha; missing or fully transparent fill hides them. Outlines and accents draw separately. SVG uses internal filter references; verify support in each consumer. For geometric clipping on a transparent base, use an explicit mask instead. Zero outline width omits affected ink strokes; a minimal-width stroke may have been visible before. SVG arc flags must be literal 0 or 1; special idPrefix values are encoded, so use generated IDs rather than old literal IDs. For rebake cleanup failures, onCleanupError receives an AggregateError with committed: true. Without a callback it is thrown; a throwing callback also results in a committed error. Do not retry as if the previous image were still active. A failed copy and rollback can leave pixels invalid. During onCleanupError, rebake and dispose on the same handle throw. Defer them until the call returns. ES2020 declarations expose errors and cause structurally. Runtime cleanup reporting still uses AggregateError. Arc arithmetic overflow fails validation before allocation.

### `@tinyfizz/fizzjs-map`
Zero-DOM orthogonal tilemap runtime (`schemaVersion: '1.0'`, compatible with `fizzdev map compile`):
- **Data & Sheets**: `MAP_SCHEMA_VERSION`, `parseTileMap(input)`, `createTileMapData(options)`, `loadTileMapSheets(host, map)`.
- **GID Math**: `GID_FLIP_H`, `GID_FLIP_V`, `GID_FLIP_D`, `GID_ROT_HEX120`, `GID_MASK`, `decodeRawGid`, `encodeRawGid`, `tileFlagsToMatrix`, `transformTilePoint`, `transformTileCollisionRect`.
- **Coordinates, Mutation & Markers**: `worldToCell`, `cellToWorld`, `getWorldBounds`, `getTile`, `setTile`, `clearTile`, `getMarker`, `getMarkers`.
- **Collision & Node**: `isCellSolid`, `querySolidRects`, `resolveTileCollision(map, body, dx, dy, options?)` (separated X/Y resolution, `grounded`/`ceiling`/`wallLeft`/`wallRight`, `hitX`/`hitY`/`hits`, optional `oneWayLayers`/`oneWayGids`/`dropThrough`), and `TileMap2D extends Node2D` (`Camera2D`-aware half-open viewport culling, multi-layer visibility/opacity, 16 GID transforms).

```js
import { createTileMapData, loadTileMapSheets, TileMap2D } from '@tinyfizz/fizzjs-map';

const mapData = createTileMapData({
  width: 6,
  height: 4,
  solidGids: [1],
  layers: [{ name: 'ground', tiles: new Array(24).fill(0) }],
});
const images = await loadTileMapSheets(app.host, mapData);
const tileMap = new TileMap2D({ map: mapData, images });
scene.add(tileMap);

const hit = tileMap.resolveTileCollision({ x: 32, y: 32, width: 24, height: 30 }, 4, -8, { oneWayLayers: ['platforms'] });
if (hit.ceiling && hit.hitY[0]) tileMap.clearTile(hit.hitY[0].layer, hit.hitY[0].col, hit.hitY[0].row);
```

### `@tinyfizz/fizzjs-navigation`
Zero-DOM deterministic pathfinding with reusable TypedArray workspaces:
- **Grid A***: `createAStarWorkspace(width, height)` (4/8-way, `allowCornerCutting`, automatic admissible `heuristicScale` for `< 1` terrain costs), `buildGridCostsFromMap(map, options?)`, `createGridNavigator(options)` (`setCellCost`, `setCellBlocked`, `worldToCell`, `cellToWorld`, `findPath`, `findWorldPath`).
- **NavMesh A* + Funnel**: `parseNavMesh(input, regionIdOrIndex?)` (consumes `fizzdev geometry compile` `nav-collision.json`), `createNavMeshNavigator(navMesh, regionIdOrIndex?)` (`findTriangle`, `setTriangleCost`, `setTriangleBlocked`, `findPath` using portal-midpoint A* + SSFA Funnel smoothing).
- **Weighted Graph**: `createGraphNavigator({ getNeighbors, heuristic? })`.

```js
import { createGridNavigator, createNavMeshNavigator } from '@tinyfizz/fizzjs-navigation';

const gridNav = createGridNavigator({ width: 8, height: 6, tileWidth: 32, tileHeight: 32, diagonal: true });
const route = gridNav.findWorldPath(16, 16, 208, 144);

const navMesh = createNavMeshNavigator({
  id: 'arena',
  vertices: [[0, 0], [100, 0], [100, 100], [0, 100]],
  triangles: [{ id: 0, indices: [0, 1, 2] }, { id: 1, indices: [0, 2, 3] }],
});
const smooth = navMesh.findPath([10, 50], [90, 50]);
```
