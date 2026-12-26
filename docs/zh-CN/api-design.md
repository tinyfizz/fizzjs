# API 设计规范（`v0.1`）

本文档与源码 `.d.ts` 类型定义（`src/**/*.d.ts`）及单页速查 [REFERENCE.md](../../REFERENCE.md) 保持完全同步。

---

## 1. 宿主抽象接口（`HostAdapter`）

核心类型仅依赖最小结构接口（`CanvasLike`、`Context2DLike`、`ImageLike`、`HostAudioAdapter`），零浏览器 DOM 类型依赖。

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

内置宿主工厂（`fizzjs/host/*`）：
- `createWebHost({ canvas, window?, document? })`
- `createDouyinStationHost({ canvas, dy })`
- `createHeadlessHost({ width?, height?, dpr?, safeArea? })`
- *（下一步）* `createMinigameHost({ api, canvas? })` — 统一零 DOM 适配微信 `wx` / 抖音 `tt` / 快手 `ks` / 支付宝 `my`

---

## 2. `fizzjs/core`

### `createApp(options)`

```ts
export interface AppOptions {
  host: HostAdapter;
  designWidth?: number;  // 默认 720
  designHeight?: number; // 默认 1560
  maxDpr?: number;       // 默认 2
  fontFamily?: string;   // 默认 'sans-serif'
  uiScale?: number;      // 默认 1（自适应排版与热区全局倍率）
  fixedStepMs?: number;  // 可选固定步长（如 16.6667）；0 为限幅变步长
  timeScale?: number;    // 默认 1（支持顿帧 / 慢动作）
  seed?: number | string;
  theme?: ThemeConfig;
}
```

核心方法与属性：
- 生命周期：`start()`、`stop()`、`pause()`、`resume()`、`mount(scene)`（帧中调用自动延迟至帧末安全切换）、`afterNextRender(fn)`、`step(dtMs)`、`destroy()`。
- 事件总线：`app.on(event, fn)`、`app.once(event, fn)`、`app.off(event, fn)`，支持 `'resize'`、`'safeAreaChange'`、`'metricsChange'`、`'firstRender'`、`'pause'`、`'resume'`、`'sceneChange'`、`'muteChange'`。
- 子系统：`app.layout`（`SafeLayout`，含 `dp(pt)` 与 `sizeClass`）、`app.metrics`（`ResponsiveMetrics`）、`app.dp(pt)`、`app.assets`（`AssetLoader`）、`app.tweens`（`TweenManager`）、`app.timers`（`TimerManager`）、`app.rng`（`Rng`）、`app.timeScale`。

### `TimerManager`、`TweenManager`、`createRng`、`EventBus`
- **`TimerManager`**：`after(delayMs, fn)` 与 `every(intervalMs, fn, maxCount?)`，返回 `TimerHandle`（`.cancel()`、`.active`），场景卸载自动清理（取代原生 `setTimeout`）。
- **`TweenManager`**：`to(target, props, durationMs, ease)`、`fromTo(...)`、`delay(ms)`、`killOf(target)`、`clear()`。
- **`createRng(seed)`**：确定性 SplitMix32 随机数生成器（`next`、`range`、`int`、`chance`、`pick`、`reseed`）。
- **`EventBus`**：极简 `on` / `once` / `off` / `emit` / `clear`。

---

## 3. `fizzjs/2d`

### `Node2D`
- 变换属性：`x`、`y`、`width`、`height`、`scale` / `scaleX` / `scaleY`、`rotation`、`alpha`、`visible`、`anchor`（支持 `[ax, ay]` 或 `'center'` / `'top-left'` 等语义字符串）、`zIndex`。
- 交互：`interactive`、`hitPadding`（移动端热区扩展）、`onTap(fn)`、`onPointerDown(fn)`、`onPointerUp(fn)`、`onDrag(fn)`。
- 布局协议：`flex`、`margin`、`alignSelf`、`minWidth`、`minHeight`、`maxWidth`、`maxHeight`、`markLayoutDirty()`、`updateLayout()`。
- 内置 `zIndex` 脏排序缓存，`destroy()` 时自动终止挂载于该节点的缓动动画。

### `Scene2D extends Node2D`
- `background?: string | LinearGradientSpec`
- `camera: Camera2D` — `shake(intensity, durationMs)`、`zoom`、`offsetX`、`offsetY`
- `hud: Node2D` — 固定屏幕/安全区叠层（不受 `camera` 影响，优先响应命中检测）
- `tweens: TweenManager`、`timers: TimerManager`、`after()`、`every()`
- `designToWorld(designX, designY)` — 精确计算相机缩放与平移的逆变换

### 声明式布局容器
- **`SafeBox2D extends Stack2D`**：`{ mode: 'safe' | 'centeredBand' | 'viewport' | 'design', bandY?, bandHeight?, avoidPadding?, padding, gap, direction, align, justify }`。自动响应 `resize` 与 `safeAreaChange`。
- **`Stack2D extends LayoutNode`**：`{ direction: 'column' | 'row' | 'overlay', gap, padding, align, justify, fill?, stroke?, radius? }`。支持 `flex` 权重、隐藏节点自动塌陷、空白处点击穿透及 `anchor` 兼容定位。
- **`Grid2D extends LayoutNode`**：`{ columns, gap | colGap | rowGap, padding, cellWidth?, cellHeight?, align, justify, fill?, stroke?, radius? }`。

### 内容与 UI 节点
- **`Rect2D`**：纯安全 Canvas 2D 圆角矩形/卡片（`fill`、`stroke`、`strokeWidth`、`radius`、`shadow*`）。
- **`Circle2D`**：圆形节点，内置精确半径距离命中检测（`radius`、`fill`、`stroke`、`strokeWidth`）。
- **`Text2D`**：支持 `\n` 换行、**中文按字 + 英文按词自动折行**（`wrap: true`）、`maxLines` 省略号、单行 `autoFit` 与布局自动测量。
- **`Button2D`**：组合交互按钮（支持 `Rect2D` 或 `NineSlice` 底板 + 自动居中 `Text2D`），内置 `pressedScale`、`pressedFill`、`disabled`、`disabledFill` 与 `hitPadding`。
- **`Sprite` / `NineSlice`**：`texture` 既支持直接传入 `ImageLike`，也支持直接传入资源键字符串（自动从 `app.assets` 解析）。
- **`CustomNode2D`**：面向棋盘、轨迹、连线、进度环的直接 Canvas 2D 绘制节点。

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

`ParticlePool` 采用固定容量对象池、时间无关阻尼（`Math.pow(0.94, dtMs / 16.67)`）与基于 `app.rng` 的确定性随机数。

---

## 5. 全品类按需子路径（`v0.2` – `v0.5.1`）

按游戏品类按需引入（全部零 DOM、零 `ctx.clip()`）：

- **`fizzjs/ui`**：`Badge2D`、`IconButton2D`、`Modal2D`、`RichText2D`、`Toast2D`（零 DOM 休闲游戏 UI 套件，支持渐变/高光、自动测量与弹窗底层点击拦截）。
- **`fizzjs/grid`**：`GridBoard`（`get`/`set`/`swap`/`inBounds`、`neighbors4`/`neighbors8`、`findMatches`、`collapseGravity`、`cellToDesign`/`designToCell`）。
- **`fizzjs/fsm`**：`createStateMachine`（带 `allow` 守卫、防重入保护、`elapsedMs` 与 `reset()` 的确定性状态机）。
- **`fizzjs/physics`**：`aabbOverlap`、`circleOverlap`、`circleRectOverlap`、`stepBody`、`predictTrajectory`、`checkStackBalance`、`resolveCircleCollision`、`createObjectPool`。
- **`fizzjs/juice` 扩展**：`confetti`（全屏彩带）、`countUp`（数字滚动跳变）、可取消 `pulse`（呼吸引导）。
- **`fizzjs/host/douyin-station` 扩展**：`createStationBridgeHost(stationApp)`（设计坐标↔屏幕坐标映射、池化音效、`forwardPointer`、`syncLayout`）与 `drawBrandFooter(ctx, opts)`（基于 `measureText` 动态居中页脚）。
- **`fizzjs/host/headless` 扩展**：`tapNode(app, node)`、`swipeNode(app, node, dir)`、`getNodeCenterScreen(app, node)`（自动计入锚点、旋转、父级缩放与世界相机）。
- **`fizzjs/input`**、**`fizzjs/storage`**、**`fizzjs/dnd`**、**`fizzjs/poster`**、**`fizzjs/audio-synth`**、**`fizzjs/i18n`**、**`fizzjs/monetize`**。
