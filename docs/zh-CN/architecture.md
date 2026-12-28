# 架构设计

FizzJS 将 **宿主无关运行时核心**、**零 DOM 2D 场景图与声明式布局引擎**、**游戏爽感反馈（`juice`）**、**平台宿主适配器** 与 **AI 交付套件** 清晰解耦，并通过单向依赖铁律与子路径导出严格守卫包体。

> 还在做技术选型？查看 **[与主流 2D 游戏 JS SDK 选型对比](./comparison.md)**（Kontra.js / LeaferJS / LittleJS / KAPLAY / FizzJS）。

---

## 1. 分层架构总览

```mermaid
flowchart TD
    subgraph App["游戏业务与商业平台层"]
        Logic["核心玩法规则与状态机"]
        Theme["ThemeConfig\n（配色 / 贴图 / 文案覆写）"]
        Platform["业务平台层（如 @tinyfizz/platform）\n广告 · 云存档 · 分享 · 品牌 · 渠道策略"]
    end

    subgraph Official["官方可选扩展包（@tinyfizz/*）"]
        Motion["@tinyfizz/fizzjs-motion\nSpringManager · Paperdoll2D · SpriteAnimator"]
        Rig["@tinyfizz/fizzjs-rig\nRig2D · Bone2D · PosePlayer"]
        Effects["@tinyfizz/fizzjs-effects\nHitStop · Trail2D · ScreenFX2D · OffscreenMask"]
        MiniHost["@tinyfizz/fizzjs-host-minigame\nwx · tt · TTMinis · ks · my · ./douyin-station"]
    end

    subgraph Fizz["FizzJS 核心开源包（fizzjs — 零外部依赖）"]
        Toolkit["按需工具模块\nui · input · input/2d · dnd · grid · fsm · physics · storage · i18n · audio-synth"]
        Juice["fizzjs/juice\n确定性 ParticlePool · pop / shake / burst / floatText / combo"]
        R2D["fizzjs/2d\nScene2D（World + HUD） · Node2D · SafeBox2D · Stack2D · Grid2D\nRect2D · Circle2D · Button2D · ProgressBar2D · Text2D（多行中文） · Sprite · NineSlice"]
        Core["fizzjs/core\nApp · EventBus · Rng · TimerManager · TweenManager · SafeLayout · AssetLoader · Scope"]
        Host["fizzjs/host/*\nweb · headless"]
    end

    Logic --> Toolkit
    Logic --> Platform
    Theme --> Core
    Motion --> R2D
    Rig --> R2D
    Effects --> R2D
    MiniHost --> Core
    Toolkit --> R2D
    Juice --> R2D
    R2D --> Core
    Host --> Core
```

### 分层角色动画

使用 `@tinyfizz/fizzjs-rig` 将显示节点挂到 `Bone2D` 骨骼树上。可以直接构建 `Rig2D`，也可以调用 `createRigFromManifest(manifest, resolvePart)` 将各个部件映射到显示节点。将骨架加入场景后，场景会自动驱动更新。每帧先由 `PosePlayer` 计算姿势，再叠加 `SpringFollow`、`LookAt2D` 和 `BlinkController` 的效果。播放动画和切换姿势时，弹性跟随、视线追踪和眨眼仍会生效。

只需要换装或序列帧动画时，可选用 `@tinyfizz/fizzjs-motion` 的 `Paperdoll2D` 或 `SpriteAnimator`。拖尾和打击停顿由 `@tinyfizz/fizzjs-effects` 提供。

[2D 角色动画](./character-animation.md)

---

## 2. 职责边界（FizzJS 引擎 vs 业务平台层）

| 模块 | 职责 |
| :--- | :--- |
| `fizzjs/core` | 主循环（支持 `fixedStepMs` 固定步长与 `timeScale`）、`EventBus`、确定性 `createRng`、作用域 `TimerManager` / `TweenManager`、`SafeLayout`、`AssetLoader` / `ThemeConfig` |
| `fizzjs/2d` | 零 DOM Canvas 2D 场景图、World/HUD 分层、声明式布局容器（`SafeBox2D`、`Stack2D`、`Grid2D`）、基础内容节点（`Rect2D`、`Circle2D`、`Button2D`、多行中文 `Text2D`、`Sprite`、`NineSlice`、`CustomNode2D`）、纯数学命中检测 |
| `fizzjs/juice` | 固定容量对象池 `ParticlePool`（时间无关阻尼、确定性随机）与高层手感反馈预设 |
| `fizzjs/host/*` | 桥接 Canvas、`Image`、可选音频、帧调度、视口、安全区、前后台、静音变化与指针事件 |
| **业务平台层** | 广告（IAA/IAP）、云存档、分享、多语言（i18n）、埋点，以及构建期渠道合规裁剪 |

### 强制单向依赖铁律
- `src/core` 禁止导入 `2d`、`juice` 或 `host`。
- `src/2d` 仅可导入 `core`。
- `src/juice` 仅可导入 `core` 和 `2d`。
- `src/host/*` 仅可导入 `core`。
- 运行时零外部第三方依赖。

---

## 3. 世界层与固定 HUD 分离（`Scene2D`）

每个 `Scene2D` 显式区分两层渲染与命中空间：
1. **世界层（`scene.add(...)`）**：受 `scene.camera`（`zoom`、`offsetX`、`offsetY`、`shake`）控制；点击命中时自动执行精确的相机缩放与平移逆变换（`scene.designToWorld()`）。
2. **固定 HUD 层（`scene.hud.add(...)`）**：始终绘制在世界层之上、直接锚定在设计坐标系/安全区内（完全不受震屏与镜头缩放干扰），并在指针事件中**优先进行命中检测**。

---

## 4. 安全区优先的声明式布局管线

为解决 AI 生成游戏与多端异形屏下“手算绝对坐标易重叠、撞避让区”的核心痛点，所有 `Node2D` 均遵循统一的两阶段脏布局协议：

1. **脏标记向上冒泡**：修改 `width`、`height`、`visible`、`text`、`padding`、`gap` 或增删子节点时自动触发 `markLayoutDirty()`。
2. **测量与重排（`_measure(ctx, maxWidth)` → `_layout(ctx, safeLayout)`）**：
   - `SafeBox2D` 自动订阅 `app` 的 `'resize'` 与 `'safeAreaChange'` 事件，按 `'safe'` / `'centeredBand'` / `'viewport'` / `'design'` 模式实时同步安全矩形；
   - `Stack2D`（`column` / `row` / `overlay`）支持 `flex` 弹性分配、交叉轴拉伸，并将容器宽度约束向下传递给多行折行的 `Text2D`；
   - `Grid2D` 支持等分列宽或固定格子尺寸排布；
   - **三条布局行为铁律**：`visible === false` 的隐藏节点自动塌陷不留 `gap`；布局容器默认点击穿透（空白区域不截胡底层玩法点击）；定位自动兼容子节点的任意 `anchor`（如 `anchor: 'center'` 的按钮既能对齐排版又能原地弹性缩放）。

---

## 5. 五层坐标系规范

1. **屏幕坐标（Screen）**：宿主窗口逻辑像素（原始指针事件与 `SafeAreaSnapshot` 所在空间）。
2. **Canvas 逻辑坐标（Canvas Logical）**：画布显示区域的逻辑像素。
3. **Canvas 物理像素坐标（Canvas Physical）**：底层渲染缓冲像素（`logical * clampedDpr`）。
4. **游戏设计坐标（Design）**：统一虚拟分辨率（`designWidth × designHeight`），等比缩放并居中铺满。
5. **世界与节点局部坐标（World / Node Local）**：经相机变换后的世界空间与节点自身变换（`x`、`y`、`rotation`、`scaleX`、`scaleY`、`anchor`）局部空间。

用 CSS 设置画布的显示尺寸，Web 宿主会根据画布边界映射触点，按设备像素比调整绘图缓冲区。

固定步长模式在每次 `afterFixedUpdate` 后处理场景切换，后续子步使用新场景。生命周期回调中提出的多个待处理请求以最后一次为准。`pause()` 会立即取消按压。在绘制过程中注册的 `afterNextRender` 回调会等待下一次实际绘制。

---

## 6. 实测分级包体预算

由 `node scripts/check-contracts.mjs` 直接针对未压缩源码持续校验：

| 使用场景 | 预算上限（gzip） | 当前未压缩源码实测 |
| :--- | :---: | :---: |
| `fizzjs/core` | **≤ 9 KiB** | **~8.47 KiB** |
| `fizzjs/core` + `fizzjs/2d`（含布局系统与多行中文排版） | **≤ 26 KiB** | **~25.63 KiB** |
| 完整 `core` + `2d` + `juice` + `host/web` | **≤ 35 KiB** | **~31.28 KiB** |
| `fizzjs/input`（纯键盘/手柄，零 2D 依赖） | **≤ 2 KiB** | **~1.31 KiB** |

35 KiB 的 gzip 上限适用于 `core + 2d + juice + host/web`。可选扩展包和美术资源需另行计量。
