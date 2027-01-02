# API 设计规范

完整 TypeScript 声明见 `src/**/*.d.ts` 和 `packages/*/src/*.d.ts`。单页速查见 [`REFERENCE.md`](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md)。官方可选扩展包（`@tinyfizz/fizzjs-*`）完整文档见 **[官方扩展包指南](./extensions.md)**。

---

## 核心包公开子路径总览（`fizzjs@0.10.0`）

| 子路径 | 定位与能力 | 核心导出 |
| :--- | :--- | :--- |
| `fizzjs` | 便捷根入口 | 聚合导出 `fizzjs/core`、`fizzjs/2d`、`fizzjs/juice` |
| `fizzjs/core` | 主循环、时钟、随机数、定时器、缓动、安全区与资源 | `createApp`、`SafeLayout`、`createResponsiveMetrics`、`AssetLoader`、`TimerManager`、`TweenManager`、`Ease`、`createRng`、`EventBus` |
| `fizzjs/2d` | 零 DOM 场景图、HUD、声明式布局与基础 UI 节点 | `Scene2D`、`Node2D`、`Camera2D`、`SafeBox2D`、`Stack2D`、`Grid2D`、`LayoutNode`、`Rect2D`、`Circle2D`、`Text2D`、`Button2D`、`ProgressBar2D`、`Sprite`、`NineSlice`、`CustomNode2D`、绘图辅助函数 |
| `fizzjs/juice` | 确定性粒子池与爽感反馈预设 | `createJuice`、`ParticlePool` |
| `fizzjs/ui` | 零 DOM 休闲游戏 UI 套件 | `Badge2D`、`IconButton2D`、`Modal2D`、`RichText2D`、`Toast2D` |
| `fizzjs/input` | 纯键盘与手柄输入（零 2D 依赖） | `createInput` |
| `fizzjs/input/2d` | 零 DOM 虚拟触控控件 | `VirtualJoystick2D`、`DPad2D` |
| `fizzjs/storage` | 命名空间跨端本地存档 | `createStorage`、`createMemoryStorage` |
| `fizzjs/dnd` | 拖拽提层与吸附槽位 | `makeDraggable`、`createDropZone`、`getNodeGlobalBounds` |
| `fizzjs/grid` | 2D 棋盘、三消检测与重力下落 | `GridBoard` |
| `fizzjs/fsm` | 确定性游戏主循环状态机 | `createStateMachine` |
| `fizzjs/physics` | 轻量 2D 街机物理与对象池 | `aabbOverlap`、`circleOverlap`、`circleRectOverlap`、`stepBody`、`predictTrajectory`、`checkStackBalance`、`resolveCircleCollision`、`createObjectPool` |
| `fizzjs/geometry` | 纯数学 2D 向量、仿射矩阵、区域与贝塞尔曲线 | 41 个纯数学函数（未引入时生产增量 `+0 B`） |
| `fizzjs/audio-synth` | Web Audio 零版权程序合成音效与节拍器 | `createAudioSynth`、`createMetronome`、`noteToFreq` |
| `fizzjs/i18n` | 7 语言插值与回退链 | `createI18n`、`SUPPORTED_LOCALES` |
| `fizzjs/extensions` | 有序模拟管线与挂载生命周期归属 | `createSimulationStep`、`createMountScope` |
| `fizzjs/host/web` | 标准 W3C Web H5 宿主适配器 | `createWebHost` |
| `fizzjs/host/headless` | 确定性 Node.js 无头测试宿主与交互辅助 | `createHeadlessHost`、`tapNode`、`swipeNode`、`getNodeCenterScreen` |

---

## 1. 宿主抽象接口（`HostAdapter`）与内置宿主

核心类型仅依赖最小结构接口（`CanvasLike`、`Context2DLike`、`ImageLike`、`HostAudioAdapter`、`HostStorageAdapter`），零浏览器 DOM 类型依赖。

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

正常播放时使用 `host.audio.setMuted()` 设置用户静音偏好。宿主应在应用系统中断前通知 `onMuteChange`；页面恢复可见且中断结束后，应用会自动恢复先前保存的静音偏好。

### `fizzjs/host/web`（`createWebHost`）

- 选项：`{ canvas, safeArea?, onSafeAreaChange?, audioMap?, pointerInput?, keyboardInput?, maxSfxCache?, maxConcurrentAudio? }`。
- 每个画布只创建一个宿主并传给 `createApp({ host })`。
- `safeArea` 接受 `SafeAreaSnapshot`、`null`（默认）或解析函数 `(viewport) => SafeAreaSnapshot | null`，使用视口 CSS 像素边界坐标（不要乘以 DPR）。
- `onSafeAreaChange` 接收推送函数并返回取消订阅函数，供 `app.dispose()` 清理。
- 当外部渲染器或视图层接管指针或键盘时，可分别设置 `pointerInput: false` 或 `keyboardInput: false`。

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

- `createHeadlessHost({ width?, height?, dpr?, safeArea? })` 创建确定性 Node.js 无头宿主，零浏览器依赖。
- 宿主测试方法：`advanceFrame(dtMs)`、`setViewport(w, h, dpr)`、`setSafeArea(snapshot)`、`setVisible(bool)`、`setMuted(bool)`、`simulatePointer(type, x, y, id?)`、`simulateTap(x, y)`、`simulateKey(type, code, key?)`、`setGamepad(state)`。
- 节点交互辅助：`tapNode(app, node)`、`swipeNode(app, node, dir, dist?)`、`getNodeCenterScreen(app, node)`（自动计入锚点、旋转、父级变换与世界相机）。

小游戏、抖音小站（`inputMode: 'native' | 'dom'`）与小红书小工具宿主详见 [`@tinyfizz/fizzjs-host-minigame`](./extensions.md#5-tinyfizzfizzjs-host-minigame)。

---

## 2. 运行时核心（`fizzjs/core`）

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

- **生命周期方法**：`start()`、`stop()`、`pause()`、`resume()`、`mount(scene, { disposePrev? })`、`replaceScene(scene)`、`update(dtMs)`、`render()`、`step(dtMs)`、`advanceTicks(count)`、`setTimeScaleLimit(limit)`、`cancelPointers(immediate?)`、`afterNextRender(fn)`、`track(item)` / `untrack(item)`、`destroy()`。
  - 固定步长下每个子步结束时处理待切换场景；绘制中请求的切换在绘制结束后处理。
  - `advanceTicks(count)` 需要正数 `fixedStepMs` 与空闲的手动时钟（即使 `advanceTicks(0)` 也是如此）。固定更新中暂停会保留尚未处理的时间。
  - 实时更新即使模拟阶段抛错也会触发 `tickEnd` 执行收尾；严格回放跳过帧级事件。
  - 只有通过安全区检查且未被 HUD 和世界层消费的按下事件才会触发 `unhandledPointerDown(designX, designY, id)`。
- **事件总线（`app.on` / `app.once` / `app.off`）**：`'resize'`、`'safeAreaChange'`、`'metricsChange'`、`'firstRender'`、`'pause'`、`'resume'`、`'sceneChange'`、`'muteChange'`、`'beforeTick'`、`'afterFixedUpdate'`、`'afterUpdate'`、`'afterRender'`、`'tickEnd'`、`'unhandledPointerDown'`。
- **属性与子系统**：`app.host`、`app.ctx`、`app.layout`、`app.metrics`、`app.dp(pt)`、`app.assets`、`app.tweens`、`app.timers`、`app.rng`、`app.scene`、`app.fontFamily`、`app.isRunning`、`app.isPaused`、`app.timeScale`、`app.baseTimeScale`、`app.tickCount`、`app.droppedMs`。

### `SafeLayout` 与 `createResponsiveMetrics`

- `app.layout`（`SafeLayout`）：`dp(pt)`、`sizeClass`（`'compact' | 'regular' | 'wide'`）、`logicalWidth`、`logicalHeight`、`designScale`、`getSafeRect()`、`getAvoidRects()`、`getViewportDesignRect()`、`centeredBand(y, height, padding?)`、`isPointInteractive(designX, designY)`、`screenToDesign(x, y)`、`designToScreen(x, y)`、`clampToSafe(x, y)`。
- `app.metrics`（`createResponsiveMetrics(layout, overrides?, onChange?)`）：自适应 `titleSize`、`headingSize`、`bodySize`、`captionSize`、`minFontSize`、`buttonHeight`、`buttonFontSize`、`badgeFontSize`、`gap`、`padding`、`radius`，以及可变 `uiScale`（修改时触发 `'metricsChange'` 并重排场景）。

### `AssetLoader` 与 `ThemeConfig`

- `await app.assets.load({ 'ui/btn': './assets/btn.png' })`（自动接受 `theme.textures` 覆写）。
- `app.assets.get(key)`、`.has(key)`、`.unload(key)`、`.clear()`、`.color(name, fallback)`、`.string(name, fallback)`。

### `TimerManager`、`TweenManager`、`Ease`、`createRng`、`EventBus`

- **`TimerManager`**：`after(delayMs, fn)` 与 `every(intervalMs, fn, maxCount?)`，返回 `TimerHandle`（`.cancel()`、`.active`）。非有限延迟或间隔返回未激活句柄。
- **`TweenManager`**：`to(target, props, durationMs, ease?)`、`fromTo(target, fromProps, toProps, durationMs, ease?)`、`delay(durationMs)`、`killOf(target)`、`clear()`，返回 `TweenHandle`（`.onComplete(fn)`、`.cancel()`、`.active`）。
- **`Ease`**：`linear`、`quadIn`、`quadOut`、`quadInOut`、`cubicOut`、`backOut`、`elasticOut`、`bounceOut`。
- **`createRng(seed)`**：确定性 SplitMix32 随机数生成器 —— `next()`、`range(min, max)`、`int(min, max)`、`chance(p)`、`pick(arr)`、`fork(name)`、`reseed(seed)`。
- **`EventBus`**：`on(event, fn)`、`once(event, fn)`、`off(event, fn)`、`emit(event, ...args)`、`clear()`。

---

## 3. 2D 场景图、声明式布局与基础节点（`fizzjs/2d`）

### `Node2D`

- **变换属性**：`x`、`y`、`width`、`height`、`scale` / `scaleX` / `scaleY`、`rotation`（弧度，顺时针）、`alpha`、`blendMode`（`'source-over' | 'lighter' | null`）、`visible`、`anchor`（`[ax, ay]` 或 `'center'`、`'top-left'` 等语义字符串）、`zIndex`。
- **交互**：`interactive`、`hitPadding`、`onTap`/`offTap`、`onPointerDown`/`offPointerDown`、`onPointerUp`/`offPointerUp`、`onDrag`/`offDrag`、`onSwipe(fn, threshold?)`/`offSwipe`（`swipeThreshold` 使用设计坐标单位；指针 ID 复用时取消上次按压；释放后只有仍在场景中且可见的目标才会触发轻触）。
- **布局协议**：`flex`、`margin`、`alignSelf`、`minWidth`、`minHeight`、`maxWidth`、`maxHeight`、`markLayoutDirty()`、`updateLayout()`。
- **树与生命周期**：`add(...nodes)`、`remove()`、`clear()`、`getRenderChildren()`、`localToGlobal(lx, ly)`、`getGlobalPosition()`、`destroyed`、`track(item)` / `untrack(item)` / `onDestroy(fn)`、`destroy()`、`onUpdate(dtMs)`。

### `Scene2D extends Node2D`

- `background?: string | LinearGradientSpec | RadialGradientSpec | ImageBackgroundSpec | null`、`clearBeforeRender: boolean`。
- `camera: Camera2D` — `offsetX`、`offsetY`、`zoom`、`shake(intensity, durationMs)`。
- `hud: Node2D` — 固定屏幕/安全区叠层（不受 `camera` 影响，在设计坐标系中优先命中检测）。
- `tweens: TweenManager`、`timers: TimerManager`、`after()`、`every()`、`trackMount(item)` / `untrackMount(item)`、`designToWorld(designX, designY)`、`cancelPointers(immediate?)`、`dispose()`。

### 声明式布局容器（`LayoutNode`）

所有布局容器继承自 `LayoutNode`，自动塌陷 `visible === false` 的子节点、默认空白处点击穿透（`interactive = false`）、兼容子节点任意 `anchor` 与 `margin`，并支持 `shadowColor`、`shadowBlur`、`shadowOffsetX`、`shadowOffsetY`。

- **`SafeBox2D extends Stack2D`**：`{ mode: 'safe' | 'centeredBand' | 'viewport' | 'design', bandY?, bandHeight?, avoidPadding?, padding, gap, direction, align, justify, fill?, stroke?, radius? }` — 自动响应 `resize` 与 `safeAreaChange`。
- **`Stack2D extends LayoutNode`**：`{ direction: 'column' | 'row' | 'overlay', gap, padding, align, justify, fill?, stroke?, radius? }` — 支持 `flex` 弹性权重，覆盖布局支持 `justify: 'stretch'`。
- **`Grid2D extends LayoutNode`**：`{ columns, gap | colGap | rowGap, padding, cellWidth?, cellHeight?, align, justify, fill?, stroke?, radius? }` — 无宽度约束的网格保留各列自然宽度。

### 视觉与 UI 节点及绘图辅助

- **`Rect2D`**：纯安全 Canvas 2D 圆角矩形/卡片（`width`、`height`、`fill`、`stroke`、`strokeWidth`、`radius`、`gloss`、`shadow*`）。
- **`Circle2D`**：圆形节点，内置精确半径距离命中检测（`radius`、`fill`、`stroke`、`strokeWidth`）。
- **`Text2D`**：支持 `\n` 换行、中文按字 + 英文按词自动折行（`wrap: true`，弹性文本按分配宽度换行）、`maxLines`、`ellipsis`、单行 `autoFit` 与布局自动测量。
- **`Button2D`**：组合交互按钮（`text`、`subtitle`、`icon`、`trailingBadge`、`texture`、`slice`、`fill`、`pressedFill`、`disabledFill`、`depth`、`pressedScale`、`disabled`、`hitPadding`、`shadow*`、`onTap`）。
- **`ProgressBar2D`**：`{ width, height, value (0..1), trackFill, fill, stroke?, strokeWidth?, radius? (-1 为胶囊圆角), gloss? }`。
- **`Sprite` / `NineSlice`**：`texture` 既支持 `ImageLike` 也支持 `app.assets` 资源键字符串。`Sprite` 支持 `frame` 与 `.tintFlash(color, durationMs)`；`NineSlice` 支持 `slice: [t, r, b, l]`、`fallbackFill`、`fallbackStroke`、`fallbackRadius`。
- **`CustomNode2D`**：自定义 Canvas 2D 绘制节点 `{ width, height, anchor, draw(ctx, node) }`。
- **绘图辅助函数**：`drawRoundedRectPath(ctx, x, y, w, h, r)`、`drawBoxSurface(ctx, x, y, w, h, opts)`、`buildFill(ctx, fill, x, y, w, h)`、`buildLinearGradient(ctx, spec, x, y, w, h)`。

---

## 4. 爽感反馈与粒子（`fizzjs/juice`）

```js
import { createJuice } from 'fizzjs/juice';

const juice = createJuice(scene, { maxParticles: 120, maxTexts: 24, layer: 'world' });
juice.pop(node, { scale: 1.14, durationMs: 240 });
juice.shake(scene.camera, 8, 140);
juice.burst({ x, y }, { count: 14, colors: ['#fde047', '#34d399'] });
juice.floatText({ x, y }, '+100');
juice.combo(count, { x, y });
```

- 扩展方法：`juice.confetti(pos, opts)`、`juice.countUp(from, to, durationMs, onUpdate)`、可取消 `juice.pulse(node, opts)`（返回 `{ cancel() }`）。
- 游戏重开时调用 `juice.particles.clearEffects()` 清除粒子和浮字。
- `ParticlePool` 采用固定容量对象池、时间无关阻尼与基于 `app.rng` 的确定性随机数。

---

## 5. 按需核心子路径

以下所有子路径均零 DOM、零 `ctx.clip()`，按需导入（未引入时生产包体增量 `+0 B`）。

### `fizzjs/ui` — 休闲游戏 UI 套件

导出：`Badge2D`、`IconButton2D`、`Modal2D`、`RichText2D`、`Toast2D`。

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

### `fizzjs/input` 与 `fizzjs/input/2d` — 键盘、手柄与虚拟触控

- `fizzjs/input`（零 2D 依赖）：`createInput(host, { deadZone? })` → `.read()` 返回 `{ x, y, direction, confirm, cancel, confirmJustPressed, cancelJustPressed, gamepadConnected }`，并提供 `.dispose()`。确认和取消键的短按会保留到下一次 `input.read()`，失焦时自动清空按键状态。
- `fizzjs/input/2d`：`VirtualJoystick2D` 与 `DPad2D`，输出统一的 `{ x, y, direction }` 方向结构。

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

### `fizzjs/storage` — 跨端本地存档

导出：`createStorage(host, options?)`、`createMemoryStorage()`。

- 请为每个游戏指定不含冒号的非空 `namespace`（默认 `'fizzjs'`），`clear()` 只清理当前命名空间。
- 检查 `storage.temporary` 判断是否回退到了内存存档；未提供默认值时 `getJSON<T>(key)` 返回 `T | null`。
- 迁移 v0.8 存档时，只在 `legacyKeys` 中列出本游戏拥有的键。省略 `namespace` 时将无前缀旧键迁入 `fizzjs:` 并保留目标位置已有值；指定原命名空间可在无法枚举键的宿主上为旧存档补建 `clear()` 索引。

```js
import { createStorage } from 'fizzjs/storage';

const storage = createStorage(app.host, { namespace: 'my-game' });
storage.set('best', 120);
storage.setJSON('unlocks', ['cat']);
const best = storage.get('best', '0');
const unlocks = storage.getJSON('unlocks', []);
```

### `fizzjs/dnd` — 拖拽与吸附槽位

导出：`createDropZone(node, options?)`、`makeDraggable(node, options?)`、`getNodeGlobalBounds(node)`。

- 支持同一场景内世界层与 HUD 之间的双向拖放，兼容相机缩放、偏移和抖动。
- 松手位置会计入最后一段位移，成功放置后自动消费本次轻触事件。

```js
import { createDropZone, makeDraggable } from 'fizzjs/dnd';

const zone = createDropZone(slotNode, { id: 'cup', accept: (d) => d.kind === 'tea', onDrop });
makeDraggable(itemNode, { data: { kind: 'tea' }, zones: [zone], tweens: scene.tweens });
```

### `fizzjs/grid` — 2D 棋盘与三消网格

导出：`GridBoard`（`get`、`set`、`swap`、`inBounds`、`neighbors4`、`neighbors8`、`findMatches`、`collapseGravity`、`cellToDesign`、`designToCell`）。

```js
import { GridBoard } from 'fizzjs/grid';

const board = new GridBoard(6, 6, (r, c) => randomTile(r, c));
const matches = board.findMatches(3);
board.collapseGravity((v) => v == null, (r, c) => randomTile(r, c));
const cell = board.designToCell(pt.x, pt.y, boardRect);
```

### `fizzjs/fsm` — 确定性有限状态机

导出：`createStateMachine({ initial, states })`，内置 `allow` 转换守卫、防重入保护、`update(dtMs)`、`transition(next)`、`can(next)`、`elapsedMs` 与 `reset()`。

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

### `fizzjs/physics` — 轻量 2D 街机物理

导出：`aabbOverlap`、`circleOverlap`、`circleRectOverlap`、`stepBody`、`predictTrajectory`、`checkStackBalance`、`resolveCircleCollision`、`createObjectPool`。

```js
import { aabbOverlap, stepBody, predictTrajectory, createObjectPool } from 'fizzjs/physics';

const body = { x: 100, y: 200, vx: 120, vy: -300 };
stepBody(body, 16, { gravity: 980, bounds: { bottom: 600 }, bounce: 0.6 });
const dots = predictTrajectory(body, { gravity: 980, steps: 8 });
const hit = aabbOverlap({ x: 0, y: 0, w: 32, h: 32 }, { x: 16, y: 16, w: 32, h: 32 });
const pool = createObjectPool(() => ({ x: 0, y: 0 }), (p) => { p.x = 0; p.y = 0; }, 16);
```

### `fizzjs/geometry` — 纯数学 2D 几何

独立于 `core`、`2d` 与 `host`（未引入时生产增量 `+0 B`）。采用 y 向下设计坐标系、顺时针弧度与 `[a, b, c, d, tx, ty]` 仿射矩阵。所有坐标须为有限数；长度非有限或输出超过 65,536 个点时 `resamplePolyline` 抛出 `RangeError`，曲线细分深度上限为 16。

| 分类 | 导出函数 |
| :--- | :--- |
| **向量与距离** | `vecAdd`、`vecSub`、`vecScale`、`vecLen`、`vecDot`、`vecCross`、`vecNorm`、`distSq`、`dist` |
| **仿射矩阵** | `matIdentity`、`matTranslate`、`matScale`、`matRotate`、`matMultiply`、`matInvert` |
| **变换与精确包围盒** | `transformPoint`、`transformVector`、`transformRectBounds`、`transformEllipseBounds`、`transformRing`、`ringBounds`、`boundsIntersects`、`pointInBounds`、`circleIntersectsBounds` |
| **多边形与线段** | `signedArea`、`normalizeWinding`、`pointOnSegment`、`pointInRing`、`pointInRegion`、`segmentsIntersect` |
| **贝塞尔曲线与折线** | `evalQuadBezier`、`evalCubicBezier`、`cubicTangent`、`cubicNormal`、`flattenQuadBezier`、`flattenCubicBezier`、`polylineLength`、`resamplePolyline`、`splitPolylineCorners` |

```js
import {
  matRotate, transformEllipseBounds, pointInRegion, flattenCubicBezier,
} from 'fizzjs/geometry';

const rotatedBounds = transformEllipseBounds(100, 100, 40, 20, Math.PI / 4, matRotate(Math.PI / 6));
const status = pointInRegion([10, 10], { outer: [[0, 0], [40, 0], [40, 40], [0, 40]] });
const poly = flattenCubicBezier([0, 0], [20, -30], [60, -30], [80, 0], 0.5);
```

### `fizzjs/audio-synth` — 程序合成音效与节拍器

导出：`createAudioSynth(options?)`（`tone`、`playEffect` 内置 `pop`/`click`/`coin`/`jump`/`hit`/`win` 预设、`setMuted`、`dispose`）、`createMetronome(bpm, onBeat)`、`noteToFreq(note)`。在支持 Web Audio 的环境生效，其余宿主安全降级。

```js
import { createAudioSynth, createMetronome, noteToFreq } from 'fizzjs/audio-synth';

const synth = createAudioSynth();
synth.playEffect('coin');
synth.tone('A4', { type: 'triangle', durationMs: 180 });
const hz = noteToFreq('C5');
const metro = createMetronome(120, (beat) => { if (beat % 4 === 0) synth.playEffect('click'); });
```

### `fizzjs/i18n` — 7 语言插值

导出：`SUPPORTED_LOCALES`（`zh-CN`、`en`、`ja`、`ko`、`es`、`pt-BR`、`tr`）、`createI18n({ locale, fallbackLocale?, messages })`（`t(key, vars?)`、`setLocale(code)`、`locale`）。

```js
import { SUPPORTED_LOCALES, createI18n } from 'fizzjs/i18n';

const i18n = createI18n({
  locale: 'en',
  messages: { en: { score: 'Score {n}' }, 'zh-CN': { score: '得分 {n}' } },
});
const label = i18n.t('score', { n: 100 });
const count = SUPPORTED_LOCALES.length;
```

### `fizzjs/extensions` — 有序模拟管线与挂载作用域

- `createSimulationStep({ input?, decide?, physics?, resolve?, present? })`：将返回的同步回调绑定到 `SceneLike.update` 或 `Scene2D.onUpdate`，按 `input → decide → physics → resolve → present` 顺序执行选中阶段。仅在第三方库边界转换一次毫秒单位，通过 `afterFixedUpdate` 记录结果；任一阶段抛错会立即终止后续阶段。
- `createMountScope(scene)`：在异步操作开始前捕获已挂载场景。`scope.own(resource, release)` 遇到过期结果会立即释放并返回 `null`；副作用前检查 `scope.isCurrent()`，调用 `scope.dispose()` 按逆序释放资源。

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

## 6. 官方扩展包（`@tinyfizz/fizzjs-*`）

官方可选扩展包未引入时零包体开销，完整接口与示例见 **[官方扩展包指南](./extensions.md)**：

- **`@tinyfizz/fizzjs-motion`**：解析解弹簧、挤压拉伸、程序化微动画、序列帧播放与 `Paperdoll2D` 换装。
- **`@tinyfizz/fizzjs-effects`**：`createHitStop`、`Trail2D`、`ScreenFX2D`、`createOffscreenMask`、`SpriteParticlePool`、`Shockwave2D`、`LiquidSurface2D`、`LightBurst2D`、`SpeedLines2D`。
- **`@tinyfizz/fizzjs-rig`**：`Rig2D`、`Bone2D`、`PosePlayer`、`createRigFromManifest`、`SpringFollow`、`LookAt2D`、`BlinkController`（另见 [2D 角色动画](./character-animation.md)）。
- **`@tinyfizz/fizzjs-vector`**：零 DOM 2D 矢量 IR、Canvas 2D 离屏烘焙、独立 SVG 编译，以及 `./organic`、`./anime`、`./nature`、`./props`、`./fx`。
- **`@tinyfizz/fizzjs-host-minigame`**：微信/抖音/TikTok/快手/支付宝小游戏宿主、`./douyin-station` 与 `./xiaohongshu`。
