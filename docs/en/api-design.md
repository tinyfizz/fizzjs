# API Specification (RFC / Target v0.1–v0.2)

This document defines the planned TypeScript-first interfaces for **`fizzjs/core`**, **`fizzjs/2d`**, **`fizzjs/juice`**, and **`fizzjs/host/*`**.

---

## 1. Host Abstraction (`HostAdapter`)

Core types use minimal structural interfaces (`CanvasLike`, `Context2DLike`, `ImageLike`) so zero-DOM environments compile without DOM lib globals.

```ts
export interface Viewport {
  width: number;  // logical width
  height: number; // logical height
  dpr: number;
}

export interface RectBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SafeAreaSnapshot {
  safeArea: RectBounds;
  avoidAreas: RectBounds[];
}

export interface HostAdapter {
  canvas: CanvasLike;
  now(): number;

  requestFrame(callback: (timeMs: number) => void): number;
  cancelFrame(id: number): void;

  createImage(): ImageLike;
  createOffscreenCanvas?(width: number, height: number): CanvasLike;

  getViewport(): Viewport;
  getSafeArea(): SafeAreaSnapshot | null;

  onResize(callback: (viewport: Viewport) => void): () => void;
  onVisibilityChange(callback: (visible: boolean) => void): () => void;
  onPointer(callback: (event: HostPointerEvent) => void): () => void;
  dispose?(): void;
}
```

Built-in host factories (`fizzjs/host/*`):
- `createWebHost({ canvas, target? })`
- `createDouyinStationHost({ canvas, dy })`
- `createDouyinMinigameHost({ canvas, tt })`
- `createWechatMinigameHost({ canvas, wx })`
- `createHeadlessHost({ width, height, dpr? })` — exposes `step(dtMs)` and `simulateTap(x, y)` for Node.js tests.

---

## 2. `fizzjs/core`

### `createApp(options)`

```ts
export interface AppOptions {
  host: HostAdapter;
  designWidth: number;
  designHeight: number;
  maxDpr?: number; // default: 2
  theme?: ThemeConfig;
}
```

Lifecycle & control methods:
- `app.start()` / `app.stop()` / `app.pause()` / `app.resume()`
- `app.mount(scene)` — calls `prev.onUnmount()` (and optionally disposes if requested), then `next.onMount(app)`
- `app.afterNextRender(fn)` — runs once after the next completed render frame
- `app.destroy()` — stops loop, unmounts & disposes active scene, unsubscribes host listeners, releases caches
- `app.assets` — `AssetLoader`
- `app.layout` — `SafeLayout`

---

### `TweenManager` & `Ease` (Scene-Scoped)

Each `Scene2D` owns its own `scene.tweens` manager (also available on `app.tweens` for app-wide transitions). Unmounting or disposing a scene automatically cancels its active tweens — preventing cross-scene leaks and stale callbacks.

```ts
scene.tweens.to(target, props, durationMs, ease?): TweenHandle;
scene.tweens.fromTo(target, fromProps, toProps, durationMs, ease?): TweenHandle;
scene.tweens.delay(durationMs): TweenHandle;
scene.tweens.killOf(target): void;
scene.tweens.clear(): void;
```

`TweenHandle` supports `.onComplete(fn)` and `.cancel()` (canceling does not resolve completion handlers).

Built-in easings (`Ease`):
- `linear`, `quadIn`, `quadOut`, `quadInOut`, `cubicOut`, `backOut`, `elasticOut`, `bounceOut`.

---

### `AssetLoader` & `ThemeConfig`

```ts
export interface ThemeConfig {
  brand?: { name?: string; logo?: string };
  colors?: Record<string, string>;
  textures?: Record<string, string>; // asset key -> override PNG/JPG URL
  fonts?: Record<string, string>;
  sounds?: Record<string, string>;
  strings?: Record<string, string>;
  effects?: Record<string, unknown>;
}
```

Methods:
- `assets.load(manifest: Record<string, string>)` — applies `theme.textures` overrides automatically
- `assets.get(key)`
- `assets.unload(key)` — releases a single cached asset reference
- `assets.clear()` — releases all cached assets

---

### `SafeLayout`

Unified layout solver operating on `SafeAreaSnapshot` (`safeArea` + `avoidAreas`):
- `layout.updateSafeArea(snapshot)`
- `layout.getSafeRect()` — in design coordinates
- `layout.centeredBand(y, height)` — symmetric horizontal safe band around screen center
- `layout.isPointInteractive(x, y)` — returns `true` only inside `safeArea` and outside all `avoidAreas`
- `layout.screenToDesign(x, y)` / `layout.designToScreen(x, y)`

---

## 3. `fizzjs/2d`

### `Node2D`
Base display node:
- Properties: `x`, `y`, `width`, `height`, `scaleX`, `scaleY`, `rotation`, `alpha`, `visible`, `anchor: [ax, ay]`, `zIndex`
- Hierarchy: `add(...children)`, `remove()`, `clear()`, `destroy()`
- Input: `onTap(fn)`, `onPointerDown(fn)`, `onDrag(fn)` — math-based hit testing (no offscreen hit canvases)

### `Scene2D extends Node2D`
- `background?: string | LinearGradientSpec`
- `camera: Camera2D` — `shake(intensity, durationMs)`, `zoom`, `offsetX`, `offsetY`
- `tweens: TweenManager` — auto-paused with app and auto-cleared on `dispose()`
- Lifecycle hooks: `onMount(app)`, `onUpdate(dtMs)`, `onUnmount()`, `dispose()`

### `Sprite extends Node2D`
- Draws an image or atlas sub-rect (`frame: { x, y, w, h }`)
- Supports `tintFlash(color, durationMs)`

### `CustomNode2D extends Node2D`
Escape hatch for direct Canvas 2D drawing (game boards, trajectories, connectors, progress arcs, charts, custom effects) inside the scene graph:

```ts
const board = new CustomNode2D({
  x: 360,
  y: 720,
  width: 640,
  height: 640,
  anchor: [0.5, 0.5],
  draw(ctx) {
    drawBoard(ctx, gameState);
  },
});
```

### `NineSlice extends Node2D`
- 9-patch PNG renderer (`slice: [top, right, bottom, left]`) for distortion-free buttons, panels, and modals

### `Text2D extends Node2D`
- `text`, `fontSize`, `fontFamily`, `fontWeight`, `fill`, `stroke`, `strokeWidth`, `shadow`
- `align`, `maxWidth`, `lineHeight`, `autoFit` (shrinks font proportionally instead of squashing horizontally)

---

## 4. `fizzjs/juice`

High-level tactile feedback helpers built on `Scene2D`, `TweenManager`, `Camera2D`, and `ParticlePool`:

```ts
const juice = createJuice(scene);

juice.pop(node, { scale?: 1.15, durationMs?: 240 });
juice.shake(targetOrCamera, intensity?, durationMs?);
juice.burst({ x, y }, { count?, colors?, speed? });
juice.floatText({ x, y }, '+100', { color?, fontSize? });
juice.combo(count, { x, y });
```

`ParticlePool` pre-allocates a fixed-capacity object pool (`max`) to reduce temporary object allocations on hot frames.

---

## 5. Planned Extensions (`fizzjs/extensions/*`)

- **`fizzjs/extensions/poster`** *(v0.4)*: Reuses a single offscreen canvas to compose high-DPI share/radar posters and export via `toDataURL` or host file APIs.
- **`fizzjs/extensions/physics`** *(Future)*: Optional `matter-js` bridge syncing rigid bodies to `Node2D`.
- **`fizzjs/extensions/three`** *(Future)*: Thin Three.js (r160+) adapter reusing `fizzjs/core` and `fizzjs/2d` HUD overlays.
