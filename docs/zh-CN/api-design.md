# API 设计规范

完整签名见 `src/**/*.d.ts` 和 `packages/*/src/*.d.ts`。常用接口见[单页速查](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md)。

---

## 运行时行为与类型

设计宽高必须是有限正数。即使调用 `advanceTicks(0)`，也需要空闲的手动时钟。固定更新中暂停会保留尚未处理的时间。

`swipeThreshold` 使用设计坐标单位。指针 ID 复用时会取消上次按压。释放回调结束后，只有仍在场景中且可见的目标才会触发轻触。覆盖布局支持 `justify: 'stretch'`。弹性文本按分配宽度换行，无宽度约束的网格保留各列自然宽度。

未提供默认值时，`getJSON<T>(key)` 返回 `T | null`。请在构造时设置 `maxPoints` 和 `bubbleCount`。`lineCount` 可在运行时修改。

迁移 v0.8 存档时，只在 `legacyKeys` 中列出本游戏拥有的键。省略 `namespace` 时，`createStorage(host, { legacyKeys: ['score'] })` 将无前缀旧键迁入 `fizzjs:`，保留目标位置已有的值。指定原命名空间可在无法枚举键的宿主上为旧存档补建索引，供 `clear()` 使用。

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

正常播放时用 `host.audio.setMuted()` 设置用户静音偏好。宿主应在应用系统中断前通知 `onMuteChange`。页面可见且中断结束后，应用会恢复之前保存的偏好。

- `fizzjs/host/web` → `createWebHost({ canvas })`
- `fizzjs/host/headless` → `createHeadlessHost({ width, height, dpr, safeArea })`
- `@tinyfizz/fizzjs-host-minigame` → `createMinigameHost({ api, canvas })`
- `@tinyfizz/fizzjs-host-minigame/douyin-station` → `createDouyinStationHost({ canvas, dy })` / `createStationBridgeHost(stationApp, options)`
- `@tinyfizz/fizzjs-host-minigame/xiaohongshu` → `createXiaohongshuHost({ canvas, xhs })`

### WebHost 安全区域

使用 `fizzjs@0.10.0` 时，每个画布只选一个宿主，传给 `createApp({ host })`。`SafeAreaSnapshot` 使用视口 CSS 像素。`safeArea` 和 `avoidAreas` 中的矩形都填写四条边的坐标。不要乘以 DPR，也不要把右侧和底部的留白宽度直接当作边界坐标。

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

`safeArea` 接受快照、`null`（默认）或解析函数。`getSafeArea()` 会按需调用解析函数。视口尺寸或 DPR 改变时，宿主先通知 resize 监听器，再重新计算安全区域。若由容器推送更新，`onSafeAreaChange` 接收推送函数，请返回取消订阅函数，供 `app.dispose()` 调用。视口变化时推送新快照，传 `null` 清除。若同时配置解析函数，推送会通知监听器，后续读取仍以解析函数为准。

### 小红书小工具

使用 `@tinyfizz/fizzjs-host-minigame@0.4.0` 搭配 `fizzjs@0.10.0`。创建宿主时会拒绝较旧的 WebHost。该宿主使用 WebView 画布，目前只做了模拟验证，需在真机检查 HUD。

可显式传入 `xhs`，否则从宿主窗口读取。适配器读取系统安全区和菜单胶囊位置。下例在无运行时数据时，顶部坐标为 88，底部为 828，胶囊左上角为 (290, 44)，大小为 88 × 32。`topInset` 设置回退值，`safeInsets.top` 可覆盖实测顶部。`capsuleAvoid: false` 仅关闭模拟胶囊。显式传入 `safeArea`（包括 `null`）会替代自动解析。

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

[选型与回放契约](./architecture.md) · `createApp({ host: {}, renderer: 'none', fixedStepMs: 10 })` · `app.advanceTicks(count)` · `AppEvents`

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
  renderer?: '2d' | 'none'; // 默认 '2d'（'none' 为实验特性，供外部渲染器使用）
  seed?: number | string;
  theme?: ThemeConfig;
}
```

核心方法与属性：
- 生命周期：`start()`、`stop()`、`pause()`、`resume()`、`mount(scene, { disposePrev? })`（固定步长下每个子步结束时处理切换，绘制中请求的切换在绘制结束后处理）、`replaceScene(scene)`、`update(dtMs)`、`render()`、`step(dtMs)`、`cancelPointers(immediate?)`、`afterNextRender(fn)`、`track(item)` / `untrack(item)`、`destroy()`。
- 事件总线：`app.on(event, fn)`、`app.once(event, fn)`、`app.off(event, fn)`，支持 `'resize'`、`'safeAreaChange'`、`'metricsChange'`、`'firstRender'`、`'pause'`、`'resume'`、`'sceneChange'`、`'muteChange'`、`'beforeTick'`、`'afterFixedUpdate'`、`'afterUpdate'`、`'afterRender'`, `'tickEnd'`, `'unhandledPointerDown'`。
- 子系统：`app.layout`（`SafeLayout`，含 `dp(pt)` 与 `sizeClass`）、`app.metrics`（`ResponsiveMetrics`）、`app.dp(pt)`、`app.assets`（`AssetLoader`）、`app.tweens`（`TweenManager`）、`app.timers`（`TimerManager`）、`app.rng`（`Rng`）、`app.timeScale`。

### `TimerManager`、`TweenManager`、`createRng`、`EventBus`
- **`TimerManager`**：`after(delayMs, fn)` 与 `every(intervalMs, fn, maxCount?)`，返回 `TimerHandle`（`.cancel()`、`.active`），场景卸载自动清理（取代原生 `setTimeout`）。 延迟或间隔为非有限数时，返回未激活的句柄。
- **`TweenManager`**：`to(target, props, durationMs, ease)`、`fromTo(...)`、`delay(ms)`、`killOf(target)`、`clear()`。
- **`createRng(seed)`**：确定性 SplitMix32 随机数生成器（`next`、`range`、`int`、`chance`、`pick`、`reseed`）。
- **`EventBus`**：极简 `on` / `once` / `off` / `emit` / `clear`。

---

### `fizzjs/extensions`

将 `fizzjs/extensions` 的 `createSimulationStep` 绑定到 `SceneLike.update` 或 `Scene2D.onUpdate`。按下列顺序同步执行选中的阶段，仅在接入第三方库时转换一次毫秒单位。用 `afterFixedUpdate` 记录结果。某阶段抛错后立即停止后续阶段，禁止在同一步中途换库。

`input → decide → physics → resolve → present`

`renderer: 'none'` 手动模拟保留传入的宿主类型。自动启动需要宿主时钟，加载图片需要图片工厂。只有通过安全区检查且未被 HUD 和世界层消费的按下事件才会触发 `unhandledPointerDown(designX, designY, id)`。实时更新即使模拟抛错也会触发 `tickEnd` 执行收尾，严格回放跳过帧级事件。Station 原生触摸使用 `inputMode: 'native'`，浏览器画布可选 `'dom'`。逻辑坐标与 DPR 分开处理，失焦时清空按键状态。

## 3. `fizzjs/2d`

### `Node2D`
- 变换属性：`x`、`y`、`width`、`height`、`scale` / `scaleX` / `scaleY`、`rotation`、`alpha`、`blendMode`（`'source-over' | 'lighter' | null`）、`visible`、`anchor`（支持 `[ax, ay]` 或 `'center'` / `'top-left'` 等语义字符串）、`zIndex`。
- 交互：`interactive`、`hitPadding`（移动端热区扩展）、`onTap`/`offTap`、`onPointerDown`/`offPointerDown`、`onPointerUp`/`offPointerUp`、`onDrag`/`offDrag`、`onSwipe`/`offSwipe`（多指事件携带 `pointerId`；节点禁用、隐藏或移出场景树时自动取消活跃按压）。
- 布局协议：`flex`、`margin`、`alignSelf`、`minWidth`、`minHeight`、`maxWidth`、`maxHeight`、`markLayoutDirty()`、`updateLayout()`。
- 生命周期与清理：`destroyed`、`track(item)` / `untrack(item)` / `onDestroy(fn)`，内置 `zIndex` 脏排序缓存，`destroy()` 时自动终止挂载于该节点的缓动动画与活跃指针。

### `Scene2D extends Node2D`
- `background?: string | LinearGradientSpec | RadialGradientSpec | ImageBackgroundSpec | null`、`clearBeforeRender: boolean`
- `camera: Camera2D` — `shake(intensity, durationMs)`、`zoom`、`offsetX`、`offsetY`
- `hud: Node2D` — 固定屏幕/安全区叠层（不受 `camera` 影响，优先响应命中检测）
- `tweens: TweenManager`、`timers: TimerManager`、`after()`、`every()`、`trackMount(item)` / `untrackMount(item)`、`cancelPointers(immediate?)`、`dispose()`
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

重开时调用 `juice.particles.clearEffects()` 清除粒子和浮字。同一场景的世界层与 HUD 可双向拖放，支持相机缩放、偏移和抖动。松手位置会计入最后一段位移，成功放置不会再触发点击。确认和取消键的短按会保留到下一次 `input.read()`。

`ParticlePool` 采用固定容量对象池、时间无关阻尼（`Math.pow(0.94, dtMs / 16.67)`）与基于 `app.rng` 的确定性随机数。

---

## 5. 全品类按需子路径与官方扩展包（`v0.10.0`）

按游戏品类按需引入（全部零 DOM、零 `ctx.clip()`）：

- **`fizzjs/ui`**：`Badge2D`、`IconButton2D`、`Modal2D`、`RichText2D`、`Toast2D`（零 DOM 休闲游戏 UI 套件，支持渐变/高光、自动测量与弹窗底层点击拦截）。
- **`fizzjs/grid`**：`GridBoard`（`get`/`set`/`swap`/`inBounds`、`neighbors4`/`neighbors8`、`findMatches`、`collapseGravity`、`cellToDesign`/`designToCell`）。
- **`fizzjs/fsm`**：`createStateMachine`（带 `allow` 守卫、防重入保护、`elapsedMs` 与 `reset()` 的确定性状态机）。
- **`fizzjs/physics`**：`aabbOverlap`、`circleOverlap`、`circleRectOverlap`、`stepBody`、`predictTrajectory`、`checkStackBalance`、`resolveCircleCollision`、`createObjectPool`。
- **`fizzjs/juice` 扩展**：`confetti`（全屏彩带）、`countUp`（数字滚动跳变）、可取消 `pulse`（呼吸引导）。
- **`@tinyfizz/fizzjs-host-minigame`**：区域化零 DOM 宿主扩展包（微信/抖音/TikTok/快手/支付宝小游戏与 `./douyin-station` 的 `createDouyinStationHost` / `createStationBridgeHost`）。
- **`@tinyfizz/fizzjs-motion`**：`SpringManager` / `createSpringManager()` / `SpringHandle`（解析解阻尼弹簧）、`squashStretch(node, springs, options?)`、`createMicroMotion(target, options?)`（`breathe` / `bob` / `wobble` / `tailWag` / `blink`）、`SpriteAnimator` 与 `Paperdoll2D`。
- **`@tinyfizz/fizzjs-effects`**：`createHitStop(app)`（多实例仲裁顿帧）、`Trail2D`、`ScreenFX2D`、`createOffscreenMask(host, w, h)`、`SpriteParticlePool`（`burst` / `splash` / `steam` / `sparkle`）、`Shockwave2D`、`LiquidSurface2D`、`LightBurst2D` 与 `SpeedLines2D`。
  - `LiquidSurface2D` 的液体明暗效果随波动的液面变化。重置特效时，分别调用 `SpriteParticlePool` 的 `clearParticles()`、`Shockwave2D` 的 `clearRings()`、`LightBurst2D` 的 `clearPulse()` 和 `SpeedLines2D` 的 `clearLines()`。继承的 `clear()` 用于移除子节点。
- **`@tinyfizz/fizzjs-vector`**：零 DOM、零 `Path2D`、零 `ctx.clip()` 的 2D 矢量离屏烘焙（`bakeVectorDoc`、`createVectorSprite`）与 SVG 编译器（`compileVectorDocToSvg`），提供 `./organic`、`./anime`、`./nature`、`./props`、`./fx` 五个领域子路径，支持运行时调色板热切换、挂载到 `Rig2D` 骨骼以及通过 `createStampDoc` 烘焙粒子图章喂给 `SpriteParticlePool`。
  - 用 `hairBangs` / `hairFlow` (`{ variation: 0.8, splitTips: 0.6, flyaways: 4, seed: 31 }`) 生成可复现的发型。发束变化和分叉深度取 0–1，额外碎发数四舍五入并限制在 0–12，与 `wisps` 独立。三项默认均为零，保留旧画面。局部种子支持数字或字符串，默认为 9。
- **`fizzjs/host/headless` 扩展**：`tapNode(app, node)`、`swipeNode(app, node, dir)`、`getNodeCenterScreen(app, node)`（自动计入锚点、旋转、父级缩放与世界相机）。
- **`fizzjs/input`**、**`fizzjs/input/2d`**、**`fizzjs/storage`**、**`fizzjs/dnd`**、**`fizzjs/audio-synth`**、**`fizzjs/i18n`**。

### Vector 烘焙

赛璐珞、扁平和线稿可共用同一套 VectorDoc 布局。整组绘制完成后应用一次透明度。半透明组、遮罩、cel 和网点每个活跃层级各需一个临时面。celShape 传 base，inkStroke 传 points，hatchRegion 与 screentoneRegion 传 shape。非法路径和渐变色标会在渲染前被拒绝。

Chrome 验证像素，headless 验证结构。各目标需实测离屏合成、渐变和复制能力。借用的 targetCanvas 在烘焙时可能被清屏。精灵纹理由句柄独占，用完释放句柄。同尺寸重烘保留画布，要求宿主支持可靠的复制和回滚。释放后不能重烘。

Cel 子层按底色现有 alpha 依次合成；缺省或透明底会隐藏子层，轮廓和强调层另绘。SVG 使用内部滤镜引用，须验证目标支持；几何裁剪可使用显式 mask。零轮廓宽度会省略受影响的墨线。SVG 圆弧标志须为 0 或 1，特殊 ID 前缀会编码。重烘提交后的清理失败以 committed: true 的 AggregateError 交给 onCleanupError；未提供回调或回调抛错时会抛出已提交错误。复制及回滚均失败时像素可能无效。 在 onCleanupError 内对同一句柄重入 rebake 或 dispose 会抛错，请等外层调用结束后再操作。ES2020 声明按结构提供 errors 和 cause，运行时清理报告仍使用 AggregateError。圆弧运算溢出在分配前校验失败。

Canvas 优先使用原生 ellipse 或经变换的 arc 绘制 SVG 椭圆弧；两者不可用时沿用旧三次曲线近似。相比旧三次曲线近似，弧边缘和描边像素可能改变；parseSvgPath 仍返回规范化三次曲线命令，SVG 保留原始路径。

### Vector 0.2.0 与 `fizzjs/geometry`（`fizzjs@0.10.0`）

请使用有限坐标。长度非有限或输出超过 65,536 个点时，`resamplePolyline` 会抛出 `RangeError`。曲线细分深度最多为 16。


- `fizzjs/geometry` 提供零 DOM、零依赖的纯数学 2D 几何子路径（未用时生产增量 `+0 B`）：二维向量、仿射变换、精确旋转包围盒（`transformRectBounds`、`transformEllipseBounds`）、y 向下多边形环/孔绕序与 `pointInRegion`、线段相交、贝塞尔求值/展平及保尖角折线拆段。
- `@tinyfizz/fizzjs-vector@0.2.0` 直接消费 `fizzjs/geometry`，并彻底关闭原 0.1.0 全部四项限制：严格校验标准 SVG 空白符（拒绝 `U+00A0`）、按 SVG F.6.6 安全缩放极小正弧半径（`< 1e-6`）、绘制/复制与 `restore()` 双失败时通过 `AggregateError` 保留主异常、以及双后端精确旋转椭圆 `screentoneRegion` 包围盒。

## 6. 2D 角色动画

`@tinyfizz/fizzjs-rig` · [2D 角色动画](./character-animation.md)

`createRigFromManifest(manifest, resolvePart?, options?)` 返回的 `rig` 和 `poses` 分别是 `Rig2D` 和 `PosePlayer`。用 `rig.attach(name, node)` 将显示节点绑定到 `Bone2D`。用 `poses.transitionTo(name, { durationMs })` 切换姿势，用 `poses.play(name, { blendMs })` 混合播放动作片段。 若 `durationMs` 或 `blendMs` 为非有限数，调用会返回 `false`，且不会中断当前播放。

- `createWalkClip()` · `createRunClip()` · `createJumpClip()` · `createStrikeClip()`
- `SpringFollow` · `LookAt2D` · `BlinkController`
