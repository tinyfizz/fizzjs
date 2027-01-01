# 与主流 2D 游戏 JS SDK 选型对比

**FizzJS** 专注于 **AI 辅助的休闲游戏开发**，尤其适合需要适配**多种受限小游戏运行环境**的项目。下表对比了五款引擎的体积、渲染方式和平台兼容性。

> 如果你是初次开发游戏，可以直接跳到下面的[「一句话怎么选？」](#2-一句话怎么选)；如果你是**专业开发者**，重点关注表格里的**渲染底座、零 DOM 红线与包体上限**。

---

## 1. 五大开源 2D JS 引擎核心对比

| 引擎 | 典型体量 | 渲染底座 | 零 DOM / 受限小游戏红线 | 最佳适用场景 |
| :--- | :--- | :--- | :---: | :--- |
| **FizzJS** | **≤ 28 KiB min+gzip** | **契约安全 C2D** | ✅ **原生零 DOM + 自动红线门禁** | **跨平台 2D 休闲游戏与互动角色** |
| **KAPLAY** | ~60–80 KB min+gzip | 强制 WebGL | ❌ 浏览器 DOM + 强制 WebGL | 桌面/网页端组件化快速原型 |
| **Kontra.js** | ~5–10 KB min+gzip | Canvas 2D | ❌ 强依赖浏览器 DOM 与 `getComputedStyle` | js13kGames 极客浏览器小游戏 |
| **LeaferJS** | ~70 KB+ min+gzip（核心） | Canvas 2D | ⚠️ 离屏命中画布、`clip`、`ownerDocument` | Figma 级设计器、AI 无限画布、百万图元可视化 |
| **LittleJS** | ~26–29 KB（2D）/ ~165 KB+（全量）min+gzip | WebGL2 + C2D + 3D | ❌ 浏览器 DOM + ZzFX 实时音频合成 | 带内置关卡编辑器的全能 2D/3D 网页游戏 |

28 KiB min+gzip 生产构建上限（未压缩源码 gzip 上限为 35 KiB）适用于 `core + 2d + juice + host/web`。可选扩展包和美术资源需另行计量。

### 需要角色动画时怎么选？

使用可选扩展 `@tinyfizz/fizzjs-rig`，可以用 JavaScript 或 FizzJS 清单定义骨骼和动作，驱动分层精灵或 Canvas 2D 图形。例如，宠物可以边跑边眨眼，尾巴随身体摆动。参见[2D 角色动画](./character-animation.md)。

FizzJS 提供动画运行时。若制作流程依赖可视化绑骨或时间轴编辑，需另配创作工具。以 3D 场景为主的项目应选用具备 3D 渲染能力的引擎。

---

## 2. 一句话怎么选？

### 如果你是初学者 / 用 AI 做游戏
- 用 AI 制作原型时，可用 `SafeBox2D` 布局固定界面，用 `fizzjs/juice` 添加点击反馈，并将 `REFERENCE.md` 提供给编程助手。
- **只做网页端简单小 demo、喜欢像搭积木一样的组件写法** → 可以看 **KAPLAY** 或 **Kontra.js**。
- 只需要换装或序列帧动画时，可选用 `@tinyfizz/fizzjs-motion` 的 `Paperdoll2D` 或 `SpriteAnimator`。拖尾和打击停顿由 `@tinyfizz/fizzjs-effects` 提供。

### 如果你是专业开发者 / 多端发行团队
- 要在 Web 与小游戏之间复用玩法代码，先查看[平台支持状态](./platform-compatibility.md)，再逐一验证目标设备上的宿主适配器。
- **需要 WebGL 高级 Shader、复杂光照、大规模粒子或重型 Web 渲染** → 选 **LittleJS** 或专业渲染引擎。
- **做的是画板、流程图、设计稿编辑器而非游戏** → 选 **LeaferJS**。

---

## 3. FizzJS 的实测分级体量（gzip 预算）

由 `node scripts/check-contracts.mjs` 针对**未压缩源码**持续校验：

<!-- fizzjs:budgets -->

| FizzJS | 上限 gzip (KiB) | 源码 (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.24 | 8.99 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.69 | 25.95 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.50 | 32.65 |
| `fizzjs/geometry` | 4 | 12.17 | 3.86 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

---

## 4. 下一步去哪？

- **我是初学者 / 用 AI 做游戏**：直接前往 **[快速开始](./getting-started.md)**，复制最小示例并在浏览器里跑起来。
- **我是专业开发者**：继续阅读 **[架构设计](./architecture.md)** 了解分层与依赖铁律，或查看 **[多端兼容与容器红线](./platform-compatibility.md)**。
