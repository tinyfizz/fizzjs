# 架构设计

FizzJS 将 **宿主无关运行时核心**、**零 DOM 2D 场景图与声明式布局引擎**、**游戏爽感反馈（`juice`）**、**平台宿主适配器** 与 **AI 交付套件** 清晰解耦，并通过单向依赖铁律与子路径导出严格守卫包体。

> 还在做技术选型？查看 **[与主流 2D 游戏 JS SDK 选型对比](./comparison.md)**（FizzJS / KAPLAY / Kontra.js / LeaferJS / LittleJS）。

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
        Effects["@tinyfizz/fizzjs-effects\nHitStop · Trail2D · ScreenFX2D · OffscreenMask\nSpriteParticlePool · Shockwave2D · LiquidSurface2D · LightBurst2D · SpeedLines2D"]
        Vector["@tinyfizz/fizzjs-vector\nCore · organic · anime · nature · props · fx"]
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
    Vector --> R2D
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

<!-- fizzjs:budgets -->

| FizzJS | 上限 gzip (KiB) | 源码 (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.24 | 8.99 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.69 | 25.95 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.50 | 32.65 |
| `fizzjs/geometry` | 4 | 12.17 | 3.86 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

35 KiB 的 gzip 上限适用于 `core + 2d + juice + host/web`。可选扩展包和美术资源需另行计量。

## 7. 扩展包与实例级覆盖

简单运动继续用 `fizzjs/physics`，Web Audio 合成音效用 `fizzjs/audio-synth`，播放映射好的音频文件用 `host.audio?.playSfx(key)`。关节求解等专业系统优先放在独立扩展包。官方原生扩展通过 `peerDependencies` 声明兼容的 `fizzjs` 版本，只引用公开的 `fizzjs/*` 子路径和包内模块。

优先复用项目已有的兼容实现，未配置时使用内置默认值。创建应用或场景时，每项职责只选一个实现。新增能力用节点或工厂函数组合，替换同一行为用显式回调。遇到配置冲突或回调类型错误，在初始化时直接报错。禁止全局注册和修改共享原型。

[小球反弹示例](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/bounce-scene.mjs)中的两个选项由游戏定义。`advance` 默认使用 `stepBody`，每个模拟步按毫秒数 `dtMs` 更新一次世界坐标中的物体，返回 `{ grounded, bounced }`。`playBounce` 只替换当前场景的反弹音效。用 `scene.trackMount()` 托管本次挂载创建的资源，重新挂载时重建，共享服务由所有者释放。验收时同时运行默认实例和自定义实例，确认互不影响。

## 8. 按能力和平台组装游戏

核心负责时钟、事件、定时器、补间、资源和场景生命周期。宿主和场景通过公开契约接入。Canvas 2D、HUD、输入、玩法工具通过子路径选用。品类系统和外部渲染器放在可选包。应用在构建时为每项职责选择一个实现，依次考虑已有兼容实现、内置能力、官方扩展、直接使用外部库和桥接包。

规则、输入指令、存档和回放数据可以共享。渲染、操作、音频、存储按目标平台设计独立入口。下方的小游戏把同一套玩法打成三个版本，每个版本仅引入选定的渲染器。更换物理库时需重新验证碰撞与回放一致性。

启用 `renderer: 'none'` 后核心不请求画布。外部帧循环每帧调用一次 `app.update(dtMs)`，不要再调用 `app.start()`。外部视图负责指针时，WebHost 设置 `pointerInput: false`。Three.js 使用 WebGL 画布，LeaferJS 管理自己的布局和重绘。每个平台都要验证尺寸、像素比、暂停、输入和销毁。Chromium 测试不能替代小游戏真机验收。

场景挂载后、异步操作开始前，从 `fizzjs/extensions` 调用 `createMountScope(scene)`。`scope.own(resource, release)` 遇到过期结果会立即释放并返回 null。借用资源交还所有者管理。只读遍历 `getRenderChildren()`。Rig 先执行 `pose`，再执行 `constraint`。更新中新加的控制器下一步生效，`unuse` 只解绑，调用方负责销毁。

脚手架支持节点、模拟系统、桥接包和宿主适配器，默认私有。只有桥接包可额外声明带上下界的第三方 peer。方法和参数用小驼峰并标明单位。交付前核对能力清单，对照两个独立实例，检查最终构建、素材、操作、重开和资源释放。

[能力清单](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/extensions.json) · [集成指南](https://fizzjs.tinyfizz.com/skills/fizzjs/references/extensions.md) · [共享玩法](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/game.mjs) · [Canvas 2D](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/canvas.mjs) · [LeaferJS](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/leafer.mjs) · [Three.js](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/three.mjs)

### 平台验收

```sh
node skills/fizzjs/scripts/select-modules.mjs headless animated-character
node skills/fizzjs/scripts/select-modules.mjs web dress-up --evidence=probe.json
node skills/fizzjs/scripts/select-modules.mjs web platformer --engine=kaplay
npm run new:extension -- simulation @tinyfizz/fizzjs-example packages/example
npm run catalog
npm run check:extensions
npm run check:compat
npm run check:size
```

## 9. 选型与回放契约

1. 轻量 2D 新项目从 FizzJS 主包起步。已有完整引擎的项目优先沿用原引擎，有可复用且已验证的模拟逻辑时再评估接入。LittleJS 只做页面隔离测试，KAPLAY 和 Kontra 用于架构对照。
2. 按平台分别选型，向 WebHost 传入该入口的 `hostOptions`。每个时钟、画布和输入通道只由一方控制。视图库接管键盘时设 `keyboardInput: false`。HUD 已消费的手势不得再次提交给世界层。
3. 每个 App 独占宿主和场景。按需实现 `SceneLike.update`、`render`、`handlePointer`，通过 `AppEvents` 观察。在同一步内依次执行输入、决策、物理、结算和表现。控制器只归一个 Rig，换父节点不会让同一节点在一步内更新两次。
4. 初始化时用 `app.rng.fork('visual')` 派生表现随机流。实时每帧最多接收 100 ms、追赶五步，查看 `app.tickCount` 和 `app.droppedMs`。顿帧只限制有效倍率，保留 `app.baseTimeScale`。严格回放设正固定步，停用自动循环，调用 `app.advanceTicks(count)`，跳过实时倍率和帧事件。物理变化要标记模拟版本并逐步比对玩法状态。
5. 为 `createStorage` 指定不含冒号的独立游戏命名空间，检查 `temporary` 并处理写入错误。清理只影响本命名空间。每端仅打包选定实现，只在启动时切到已验证的降级方案，禁止在模拟步中途换库。
6. 把实测能力写入 `probe.json`。仅 `verified` 返回可用导入项。遇到 `review` 补证据，`blocked` 先解决冲突，`keep-engine` 沿用现有引擎。最终包和真机另行验收。下表分列声明支持范围和验证环境，`simulated` 使用模拟平台 API。

执行前检查 `commands` 中列出的项目脚本，空值表示没有匹配的命令。

`probe.json`

```json
{ "host": "web", "features": ["canvas2d", "pointer"] }
```

`@tinyfizz/fizzjs-vector` · `vector-baking` → `canvas2d` + `offscreen-canvas` · `vector-svg` → SVG · [Vector](./api-design.md)

<!-- fizzjs:entries -->

| 入口 | 声明支持的宿主 | 必需能力 | 验证环境 |
| --- | --- | --- | --- |
| `@tinyfizz/fizzjs-effects` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-host-minigame` | wx, tt, ks, my, ttminis | minigame-api | simulated |
| `@tinyfizz/fizzjs-host-minigame/douyin-station` | douyin-station | station-api | simulated |
| `@tinyfizz/fizzjs-host-minigame/xiaohongshu` | web | web-canvas | simulated |
| `@tinyfizz/fizzjs-map` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-motion` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-navigation` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-rig` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-vector` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/organic` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/anime` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/nature` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/props` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/fx` | web, headless | — | headless |

<!-- /fizzjs:entries -->

## 10. 单步顺序、资源归属与验收

核心负责时钟、事件、场景生命周期和带种子的随机数。按目标平台选择渲染、输入与品类系统。已有完整引擎的项目优先复用纯玩法规则，整个游戏只保留一个模拟时钟。

将 `fizzjs/extensions` 的 `createSimulationStep` 绑定到 `SceneLike.update` 或 `Scene2D.onUpdate`。按下列顺序同步执行选中的阶段，仅在接入第三方库时转换一次毫秒单位。用 `afterFixedUpdate` 记录结果。某阶段抛错后立即停止后续阶段，禁止在同一步中途换库。

`input → decide → physics → resolve → present`

`renderer: 'none'` 手动模拟保留传入的宿主类型。自动启动需要宿主时钟，加载图片需要图片工厂。只有通过安全区检查且未被 HUD 和世界层消费的按下事件才会触发 `unhandledPointerDown(designX, designY, id)`。实时更新即使模拟抛错也会触发 `tickEnd` 执行收尾，严格回放跳过帧级事件。Station 原生触摸使用 `inputMode: 'native'`，浏览器画布可选 `'dom'`。逻辑坐标与 DPR 分开处理，失焦时清空按键状态。

每次挂载单独管理资源。取得资源后立刻用 `createMountScope` 登记，卸载时逆序释放，过期的异步结果立即回收。借用对象归调用方，共享资源只释放自己持有的租约。新场景挂载失败后，应用处于无场景状态。仅在确定要销毁旧场景时调用 `replaceScene`。

桥接包放在 `bridges/<slug>`，隔离测试各自的 peer 依赖。构建库时将 `fizzjs`、`fizzjs/*` 和所有 peer 保留为外部依赖。在目标环境调用真实方法。对各平台构建重放相同指令，逐步比对状态，并验证像素、重启与初始化失败后的清理。

`verified` 只确认静态选型。用 `planId` 关联构建，实测 gzip 大小，再用 `artifactId` 关联运行和真机报告。缺少证据时保留 `unknown`，模拟宿主不能证明真机兼容。

[bridges](https://fizzjs.tinyfizz.com/skills/fizzjs/references/bridge-delivery.md) · [select-modules.mjs](https://fizzjs.tinyfizz.com/skills/fizzjs/references/modules.md)
