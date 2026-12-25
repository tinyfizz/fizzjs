# 架构设计

FizzJS 将 **运行时核心**、**2D 渲染**、**游戏表现力（Juice）**、**宿主适配器** 与 **可选扩展** 清晰解耦，并按子路径支持 Tree-Shaking。

---

## 1. 分层架构总览

```mermaid
flowchart TD
    subgraph App["游戏业务与平台层"]
        Logic["核心玩法逻辑与状态机"]
        Theme["ThemeConfig\n（品牌 / 配色 / 贴图 / 文案覆写）"]
        Platform["业务平台层（如 @tinyfizz/platform）\n广告 · 云存档 · 分享 · 渠道构建策略"]
    end

    subgraph Fizz["FizzJS（独立开源引擎）"]
        Core["fizzjs/core\nApp · Clock · Loop · Lifecycle · Input · SafeLayout · Assets · TweenManager"]
        R2D["fizzjs/2d\nRenderer · Scene2D · Node2D · Sprite · CustomNode2D · NineSlice · Text2D · Camera2D"]
        Juice["fizzjs/juice\nParticlePool · 高层手感预设（pop/shake/burst/floatText）"]
        Host["fizzjs/host/*\nweb · douyin-station · douyin-minigame · wechat-minigame · headless"]
        Ext["fizzjs/extensions/*（规划）\nposter · physics · three（Three.js r160+）"]
    end

    Logic --> Core
    Theme --> Core
    Logic --> Platform
    Core --> R2D --> Juice
    Host --> Core
    Core --> Ext
```

---

## 2. 职责边界（FizzJS 引擎 vs 业务平台层）

为了让 FizzJS 保持通用、独立且适合开源，所有渠道商业化与运营能力都留在业务平台层，**不放进 FizzJS 核心**：

| 模块 | 职责 |
| :--- | :--- |
| `fizzjs/core` | 时钟、主循环、生命周期、输入、场景级缓动、资源/主题、坐标与安全区计算 |
| `fizzjs/2d` | 零 DOM Canvas 2D 渲染、场景图、`Sprite`、`CustomNode2D`、`NineSlice`、`Text2D`、`Camera2D`、命中检测 |
| `fizzjs/juice` | 对象池粒子、受击闪白、飘字、高层交互反馈预设 |
| `fizzjs/host/*` | 桥接 Canvas、`Image`、帧调度、视口、安全区、前后台与指针事件 |
| `fizzjs/extensions/*` | 按需扩展：`poster`（海报）、`physics`（`matter-js` 桥接）、`three`（Three.js r160+ 3D 适配） |
| **业务平台层** *(如 `@tinyfizz/platform`)* | 广告（IAA）、存档、分享、多语言（i18n）、埋点，以及多端构建期的渠道合规隔离（如小游戏包物理剔除外链与二维码浮层） |

---

## 3. 显式 `HostAdapter` 与零 DOM 内核

仅传入一个 `canvas` 对象并不足以实现真正的跨平台——引擎还需要知道谁来创建图片、谁来调度下一帧、谁提供时钟、谁上报屏幕尺寸与安全区、谁监听前后台切换和触控事件。

FizzJS 通过统一的 **`HostAdapter`** 接口（`fizzjs/host/*`）封装所有宿主能力：
- **`fizzjs/host/web`**：标准浏览器 DOM、指针与触摸事件桥接；
- **`fizzjs/host/douyin-station`**：桥接抖音小站 `dy` 生命周期、`dy.watchSafeArea()` 与标准归一化指针坐标；
- **`fizzjs/host/douyin-minigame` / `wechat-minigame`**：桥接 `tt` / `wx` 画布、图片与触摸 API；
- **`fizzjs/host/headless`**：确定性 Node.js 无头宿主，支持在命令行自动跑玩法逻辑、模拟点击和回归测试（对 AI 自动开发尤为重要）。

核心 TypeScript 类型仅使用最小结构接口（`CanvasLike`、`Context2DLike`、`ImageLike`），不直接依赖 `HTMLCanvasElement`，确保无 DOM 的 TS 工程顺畅编译。

---

## 4. 五层坐标系规范

绘制与命中检测共享同一套显式坐标变换链路，明确区分五层坐标：

1. **屏幕坐标（Screen）**：宿主窗口的逻辑像素（原始指针事件与 `SafeAreaSnapshot` 所在空间）。
2. **Canvas 逻辑坐标（Canvas Logical）**：画布显示区域的 CSS/逻辑像素。
3. **Canvas 物理像素坐标（Canvas Physical）**：底层渲染缓冲像素（`logical * clampedDpr`）。
4. **游戏设计坐标（Design）**：统一虚拟分辨率（`designWidth × designHeight`），等比缩放并居中铺满。
5. **节点局部坐标（Node Local）**：相对 `Node2D` 自身变换（`x`、`y`、`scale`、`rotation`、`anchor`）的局部空间。

---

## 5. 分级包体预算（规划目标）

以下为工程规划预算，将从 v0.0.1 起通过真实构建与基准测试持续校验（不含物理、3D、海报扩展及图片/字体素材）：

| 使用场景 | 规划体积目标（gzip） |
| :--- | :---: |
| 最小可运行示例（`core` + 基础 `2d`） | **≤ 8 KB** |
| 标准 `core` + `2d` | **≤ 20 KB** |
| 完整 `2d` + `juice` + 单个宿主适配 | **≤ 35 KB** |

> 说明：gzip 体积、JavaScript AST 节点数、运行时内存与首屏耗时作为四个独立指标分别监控。

---

## 6. 后期 3D 演进策略（`fizzjs/extensions/three`）

FizzJS 当前聚焦 2D，**不会从零重写 WebGL 3D 渲染器**。后期需要 3D 时，`fizzjs/extensions/three` 将作为 **Three.js（r160+）的极薄适配器**推出，直接复用 `fizzjs/core`（循环、生命周期、缓动、`SafeLayout`、`ThemeConfig`）以及 `fizzjs/2d` 的 2D HUD 叠层。
