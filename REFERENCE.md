# FizzJS Quick Reference Sheet (`REFERENCE.md`)

A single-file API, coordinate, layout, and contract reference for developers and AI agents.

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
- Options: `{ host, designWidth = 720, designHeight = 1560, maxDpr = 2, fontFamily = 'sans-serif', uiScale = 1, fixedStepMs = 0, timeScale = 1, seed, theme }`
- Properties: `app.host`, `app.ctx`, `app.layout`, `app.metrics`, `app.assets`, `app.tweens`, `app.timers`, `app.rng`, `app.fontFamily`, `app.scene`, `app.isRunning`, `app.isPaused`, `app.timeScale`
- Methods:
  - `app.dp(pt)` — Shorthand for `app.metrics.dp(pt)`; converts logical pt into design pixels consistent across devices and DPRs.
  - `app.mount(scene)` — Safe scene switch (defers to frame end if called mid-frame); clears old scene's `tweens` and `timers`.
  - `app.start()` / `app.stop()` / `app.pause()` / `app.resume()` / `app.step(dtMs)` / `app.destroy()`
  - `app.afterNextRender(fn)` — Fires once after the next rendered frame (use for `dy.deferFeedReady()` / `firstFrameReady`).
  - `app.on(event, fn)` / `app.once(event, fn)` / `app.off(event, fn)` — Events: `'resize'`, `'safeAreaChange'`, `'metricsChange'`, `'firstRender'`, `'pause'`, `'resume'`, `'sceneChange'`, `'muteChange'`.

### `TweenManager` & `Ease`
- `scene.tweens.to(target, props, durationMs, ease)` → `TweenHandle` (`.onComplete(fn)`, `.cancel()`, `.active`)
- `scene.tweens.fromTo(target, fromProps, toProps, durationMs, ease)`
- `scene.tweens.delay(durationMs)` / `.killOf(target)` / `.clear()`
- Built-in `Ease`: `linear`, `quadIn`, `quadOut`, `quadInOut`, `cubicOut`, `backOut`, `elasticOut`, `bounceOut`.

### `TimerManager` (Scoped — prefer over `setTimeout`)
- `scene.after(delayMs, fn)` → `TimerHandle` (`.cancel()`, `.active`)
- `scene.every(intervalMs, fn, maxCount?)` → `TimerHandle`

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
  VirtualJoystick2D,
  DPad2D,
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
- Transform: `x`, `y`, `width`, `height`, `scale` / `scaleX` / `scaleY`, `rotation`, `alpha`, `visible`, `anchor`, `zIndex`
- Interaction: `interactive`, `hitPadding`, `onTap(fn)`, `onPointerDown(fn)`, `onPointerUp(fn)`, `onDrag(fn)`, `onSwipe(fn, threshold?)` (fires once per gesture with `{ direction, dx, dy, startLocalX, startLocalY }`)
- Layout hints: `flex`, `margin`, `alignSelf` (`'auto' | 'start' | 'center' | 'end' | 'stretch'`), `minWidth`, `minHeight`, `maxWidth`, `maxHeight`
- Tree & lifecycle: `add(...nodes)`, `remove()`, `clear()`, `markLayoutDirty()`, `updateLayout()`, `localToGlobal(lx, ly)`, `getGlobalPosition()`, `destroy()`, `onUpdate(dtMs)`

### `Scene2D extends Node2D`
- **`Scene2D extends Node2D`**: `new Scene2D({ background })` (`'#hex'`, `{ type: 'linear', stops }`, `{ type: 'radial', cx?, cy?, r?, stops }`, or `{ type: 'image', image }`)
- `scene.camera` (`offsetX`, `offsetY`, `zoom`, `shake(intensity, durationMs)`)
- `scene.hud` (fixed overlay `Node2D` unaffected by camera)
- `scene.tweens`, `scene.timers`, `scene.after()`, `scene.every()`, `scene.dispose()`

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
- **`VirtualJoystick2D`**: `{ radius, knobRadius?, deadZone?, baseFill?, baseStroke?, knobFill?, onChange({ x, y, angle, strength, active }) }`
- **`DPad2D`**: `{ size, fill?, activeFill?, stroke?, onDirection('up' | 'down' | 'left' | 'right' | null) }`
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

---

## 4. On-Demand Modular Subpaths (Zero-DOM, Tree-Shaken)

### `fizzjs/input` (Keyboard + Gamepad Mapper)

```js
import { createInput } from 'fizzjs/input';

const input = createInput(app.host, { deadZone: 0.15 });
// Inside scene.onUpdate(dtMs):
const { x, y, direction, confirm, cancel, confirmJustPressed, cancelJustPressed, gamepadConnected } = input.read();
// Call input.dispose() on scene teardown.
```
- Combines keyboard (`WASD` / `Arrow*` / `Enter` / `Space` / `Esc`) and standard W3C gamepad (left stick, D-pad, A/B buttons) into the same `{ x, y, direction }` shape as `VirtualJoystick2D` / `DPad2D`.
- Safe zero-DOM no-op on touch-only hosts without `onKey` / `getGamepad`.

### `fizzjs/storage` (Cross-Host Persistence)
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
- Handles drag lift (`zIndex`), drop-zone hover/enter/leave, center snap, and tween return on invalid drop.

### `fizzjs/physics` (Lightweight 2D Arcade Physics)
```js
import { aabbOverlap, circleOverlap, circleRectOverlap, stepBody, predictTrajectory, checkStackBalance } from 'fizzjs/physics';
```
- Zero-dependency collision helpers, gravity/drag/bounce integration, parabolic aiming dots, and vertical stack balance checks.

### `fizzjs/poster` (Radar Chart + Share Poster Export)
```js
import { RadarChart2D, exportCanvasImage } from 'fizzjs/poster';

const radar = new RadarChart2D({ size: 320, labels: ['反应', '色彩', '乐感', '专注'], values: [0.9, 0.7, 0.8, 0.85] });
const imgUrlOrPath = await exportCanvasImage(app.host, { type: 'image/png' });
```
- Zero-DOM multi-axis polygon radar chart plus cross-host export (`toDataURL` on Web, `canvasToTempFilePath` on minigames).

### `fizzjs/audio-synth` (Zero-Copyright Procedural Audio + Metronome)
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

### `fizzjs/monetize` (Channel Compliance + Rewarded Video Ads)
```js
import { createAdsClient, isPartnerCtaAllowed, resolveChannelConfig } from 'fizzjs/monetize';

const cfg = resolveChannelConfig(rawTheme, 'douyin-minigame'); // partnerCTA force-disabled!
const ads = createAdsClient(app.host, { adUnitIds: { revive: 'adunit-xxx' } });
const { rewarded } = await ads.showRewardedVideo('revive');
```
- Enforces `partnerCTA` isolation (`enabled: false` on `douyin-minigame` / `wechat-minigame` / `web-arcade`, `true` only on `web-h5-partner`).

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

### `fizzjs/juice` & `fizzjs/physics` v0.5 Additions
- `fizzjs/juice`: `juice.confetti(pos, opts)`, `juice.countUp(from, to, durationMs, onUpdate)`, `juice.pulse(node, opts)` (returns `{ cancel() }`).
- `fizzjs/physics`: `resolveCircleCollision(a, b, restitution)` (separates concentric & overlapping circles) and `createObjectPool(factory, reset, initialSize)` (zero-GC object pooling).
- `fizzjs/core` & `fizzjs/2d`: `createApp({ fontFamily })` global font inheritance, linear gradient `fill` objects + `gloss` highlights on `Button2D`/`Stack2D`/`Rect2D`/`ProgressBar2D`, and `Scene2D({ clear: false, background: 'transparent' | { type: 'image', image } })` (stored on `scene.clearBeforeRender`, preserving `scene.clear()`).

---

## 5. `fizzjs/host/*`
- `createWebHost({ canvas, audioMap? })` from `'fizzjs/host/web'` (supports mouse + touch via `PointerEvent`, keyboard via `onKey`, and gamepad via `getGamepad`)
- `createDouyinStationHost({ dy?, canvas?, audioMap? })` from `'fizzjs/host/douyin-station'` (works in both WebView & zero-DOM native mode)
- `createStationBridgeHost(stationApp, { designWidth?, designHeight?, dy?, audioMap? })` + `drawBrandFooter(ctx, opts)` from `'fizzjs/host/douyin-station'` (official dual-scene bridge with design↔screen mapping, pooled audio, `forwardPointer`, `syncLayout`, and dynamic `measureText` footer centering)
- `createMinigameHost({ api?, canvas?, audioMap?, capsuleInsetTop? })` from `'fizzjs/host/minigame'` (unified zero-DOM adapter for `wx` / `tt` / `ks` / `my` with capsule safe-area inset & `InnerAudioContext` MP3 playback)
- `createHeadlessHost({ width, height, dpr, safeArea })` + `tapNode(app, node)` + `swipeNode(app, node, dir, dist?)` + `getNodeCenterScreen(app, node)` from `'fizzjs/host/headless'`
  - Test helpers: `host.advanceFrame(dtMs)`, `host.setViewport(w, h, dpr)`, `host.setSafeArea(snapshot)`, `host.setVisible(bool)`, `host.setMuted(bool)`, `host.simulatePointer(type, x, y)`, `host.simulateTap(x, y)`, `host.simulateKey(type, code, key?)`, `host.setGamepad(state)`.

---

## 6. Forbidden Canvas / DOM APIs (Zero-DOM Contract)
Never use inside game scenes or engine core:
`window.*`, `document.*`, `new Image()`, `new Audio()`, `localStorage`, `requestAnimationFrame`, `Path2D`, `ctx.roundRect`, `ctx.clip()`, `ctx.lineDashOffset`, `canvas.ownerDocument`, `canvas.parentElement`, `event.canvasX/Y`, advanced `globalCompositeOperation` blend modes, or per-frame offscreen canvas allocation.
