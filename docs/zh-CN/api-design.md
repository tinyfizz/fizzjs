# API 设计规范（RFC / 目标 v0.1–v0.2）

本文档定义 **`fizzjs/core`**、**`fizzjs/2d`**、**`fizzjs/juice`** 与 **`fizzjs/host/*`** 的 TypeScript 优先接口契约。后续正式发布时将以源码 `.d.ts` 类型定义为唯一事实源。

---

## 1. 宿主抽象接口（`HostAdapter`）

核心类型仅依赖最小结构接口（`CanvasLike`、`Context2DLike`、`ImageLike`），不引用 `HTMLCanvasElement`，以适配无 DOM TypeScript 环境。

```ts
export interface Viewport {
  width: number;  // 逻辑宽度
  height: number; // 逻辑高度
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

内置宿主工厂（`fizzjs/host/*`）：
- `createWebHost({ canvas, target? })`
- `createDouyinStationHost({ canvas, dy })`
- `createDouyinMinigameHost({ canvas, tt })`
- `createWechatMinigameHost({ canvas, wx })`
- `createHeadlessHost({ width, height, dpr? })` — 提供 `step(dtMs)` 与 `simulateTap(x, y)`，支持 Node.js 自动测试。

---

## 2. `fizzjs/core`

### `createApp(options)`

```ts
export interface AppOptions {
  host: HostAdapter;
  designWidth: number;
  designHeight: number;
  maxDpr?: number; // 默认: 2
  theme?: ThemeConfig;
}
```

生命周期与控制方法：
- `app.start()` / `app.stop()` / `app.pause()` / `app.resume()`
- `app.mount(scene)` — 依次触发旧场景 `onUnmount()` 与新场景 `onMount(app)`
- `app.afterNextRender(fn)` — 下一帧完成绘制后触发一次
- `app.destroy()` — 停止循环、卸载并销毁当前场景、解绑宿主监听、释放缓存
- `app.assets` — `AssetLoader`
- `app.layout` — `SafeLayout`

---

### 场景级缓动管理器（`TweenManager` 与 `Ease`）

每个 `Scene2D` 持有独立的 `scene.tweens`（`app.tweens` 用于跨场景全局过渡）。场景卸载或销毁时自动取消其所有未完成动画，避免多实例串扰与内存泄漏。

```ts
scene.tweens.to(target, props, durationMs, ease?): TweenHandle;
scene.tweens.fromTo(target, fromProps, toProps, durationMs, ease?): TweenHandle;
scene.tweens.delay(durationMs): TweenHandle;
scene.tweens.killOf(target): void;
scene.tweens.clear(): void;
```

`TweenHandle` 提供 `.onComplete(fn)` 与 `.cancel()`（调用 `.cancel()` 后不再触发完成回调）。

内置缓动曲线（`Ease`）：
- `linear`、`quadIn`、`quadOut`、`quadInOut`、`cubicOut`、`backOut`、`elasticOut`、`bounceOut`。

---

### `AssetLoader` 与 `ThemeConfig`

```ts
export interface ThemeConfig {
  brand?: { name?: string; logo?: string };
  colors?: Record<string, string>;
  textures?: Record<string, string>; // 资源键 -> 换皮 PNG/JPG 地址
  fonts?: Record<string, string>;
  sounds?: Record<string, string>;
  strings?: Record<string, string>;
  effects?: Record<string, unknown>;
}
```

方法：
- `assets.load(manifest: Record<string, string>)` — 自动应用 `theme.textures` 覆写
- `assets.get(key)`
- `assets.unload(key)` — 释放单个资源引用
- `assets.clear()` — 清空全部缓存资源

---

### `SafeLayout`

统一基于 `SafeAreaSnapshot`（`safeArea` + `avoidAreas`）计算布局与命中区域：
- `layout.updateSafeArea(snapshot)`
- `layout.getSafeRect()` — 返回设计坐标系下的安全矩形
- `layout.centeredBand(y, height)` — 计算指定 Y 区间的对称居中安全宽
- `layout.isPointInteractive(x, y)` — 仅当点落在 `safeArea` 内且避开所有 `avoidAreas` 时返回 `true`
- `layout.screenToDesign(x, y)` / `layout.designToScreen(x, y)`

---

## 3. `fizzjs/2d`

### `Node2D`
所有 2D 显示节点的基类：
- 属性：`x`、`y`、`width`、`height`、`scaleX`、`scaleY`、`rotation`、`alpha`、`visible`、`anchor: [ax, ay]`、`zIndex`
- 层级：`add(...children)`、`remove()`、`clear()`、`destroy()`
- 交互：`onTap(fn)`、`onPointerDown(fn)`、`onDrag(fn)` — 纯数学几何命中检测（不建离屏命中画布）

### `Scene2D extends Node2D`
- `background?: string | LinearGradientSpec`
- `camera: Camera2D` — `shake(intensity, durationMs)`、`zoom`、`offsetX`、`offsetY`
- `tweens: TweenManager` — 随应用自动暂停，随 `dispose()` 自动清理
- 生命周期钩子：`onMount(app)`、`onUpdate(dtMs)`、`onUnmount()`、`dispose()`

### `Sprite extends Node2D`
- 绘制整图或图集子区域（`frame: { x, y, w, h }`）
- 支持 `tintFlash(color, durationMs)` 受击/消除闪白

### `CustomNode2D extends Node2D`
面向棋盘、轨迹、连线、进度环、雷达图与自定义特效的直接绘制节点，方便存量游戏平滑迁移：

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
- 九宫格 PNG 渲染（`slice: [top, right, bottom, left]`），任意缩放按钮、卡片、弹窗不失真

### `Text2D extends Node2D`
- `text`、`fontSize`、`fontFamily`、`fontWeight`、`fill`、`stroke`、`strokeWidth`、`shadow`
- `align`、`maxWidth`、`lineHeight`、`autoFit`（超宽自动等比缩字，禁止横向压扁）

---

## 4. `fizzjs/juice`

基于 `Scene2D`、`TweenManager`、`Camera2D` 与 `ParticlePool` 封装的高层反馈工具：

```ts
const juice = createJuice(scene);

juice.pop(node, { scale?: 1.15, durationMs?: 240 });
juice.shake(targetOrCamera, intensity?, durationMs?);
juice.burst({ x, y }, { count?, colors?, speed? });
juice.floatText({ x, y }, '+100', { color?, fontSize? });
juice.combo(count, { x, y });
```

`ParticlePool` 采用固定容量对象池（`max`），在热路径减少临时对象分配以降低低端移动设备卡顿风险。

---

## 5. 规划扩展模块（`fizzjs/extensions/*`）

- **`fizzjs/extensions/poster`** *(v0.4 规划)*：复用单个离屏画布合成高清战绩图/雷达图海报，通过 `toDataURL` 或宿主临时文件 API 导出。
- **`fizzjs/extensions/physics`** *(后续规划)*：可选 `matter-js` 2D 物理桥接。
- **`fizzjs/extensions/three`** *(后续规划)*：Three.js（r160+）极薄适配器，复用 `fizzjs/core` 与 `fizzjs/2d` HUD。
