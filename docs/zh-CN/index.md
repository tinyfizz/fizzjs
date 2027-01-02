# FizzJS 中文文档

**FizzJS** 是一款轻量级、零 DOM 的 2D 休闲游戏引擎，支持 AI 辅助开发。你可以用 JavaScript 和 Canvas 2D 为 Web 与小游戏平台编写游戏，按需加入骨骼动画、角色换装和视觉特效。

> **当前状态**：`v0.10.0` —— 三层引擎边界（`fizzjs` 核心包 + `@tinyfizz/fizzjs-*` 官方扩展包 + 业务平台层），配套自动化零 DOM 红线检查、分级 gzip 体积守卫、Node.js 无头回归测试与 6 包离线打包 + TypeScript 消费校验。

[English Documentation](../en/index.md) · [单页速查 (`REFERENCE.md`)](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md) · [更新日志 (`CHANGELOG.md`)](https://github.com/tinyfizz/fizzjs/blob/main/CHANGELOG.md) · [AI Skill](https://github.com/tinyfizz/fizzjs/blob/main/skills/fizzjs/SKILL.md)

---

**[2D 角色动画](./character-animation.md)** — [给小熊猫换表情和帽子](https://fizzjs.tinyfizz.com/character-slots/?lang=zh-CN)。

## 按你的身份快速开始

### 初次开发游戏或使用 AI 辅助开发
不懂底层渲染也没关系，按这个顺序看最快上手：

1. **[引擎选型对比](./comparison.md)** — 30 秒搞懂 FizzJS 和 KAPLAY / Kontra / Leafer / LittleJS 有什么区别，适不适合你的想法。
2. **[快速开始](./getting-started.md)** — 复制一段声明式代码，直接跑出带安全区布局和爽感特效的小游戏。
3. **打开 [在线 Demo](../demo/)** — 先直观感受实际跑起来的点击反馈、布局与视觉效果。
4. **使用 AI 辅助开发**：把 [`REFERENCE.md`](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md) 或 [`SKILL.md`](https://github.com/tinyfizz/fizzjs/blob/main/skills/fizzjs/SKILL.md) 提供给编程助手，帮助它遵循布局和宿主约束。

### 我是专业开发者 / 多端发行团队
关心包体预算、架构边界、零 DOM 合同与发布流水线，建议直接看：

1. **[引擎选型对比](./comparison.md)** — 查看 5 引擎核心指标（包体、渲染底座、受限小游戏红线）对比。
2. **[架构设计](./architecture.md)** — 模块分层、单向依赖铁律、`World`/`HUD` 分离、五层坐标系与实测包体预算。
3. **[API 设计规范](./api-design.md)** — 完整定义 `HostAdapter`、`fizzjs/core`、`fizzjs/2d`、`fizzjs/juice` 与按需子路径接口。
4. **[多端兼容与容器红线](./platform-compatibility.md)** — 平台成熟度矩阵、`npm run check` 强制红线与发版前验收清单。

---

## 全部文档导航

| 分组 | 文档 | 说明 |
| :--- | :--- | :--- |
| 入门与选型 | **[引擎选型对比](./comparison.md)** | 5 款主流 2D JS 引擎对比、选型建议与实测 gzip 体量 |
| 入门与选型 | **[快速开始](./getting-started.md)** | 按需导入、最小可运行示例、抖音小站双场景接入与素材规范 |
| 入门与选型 | **[AI Skill 与自动化验收](./ai-skills.md)** | Codex / Gemini / Claude 接入、多版本 SDK 同步、起步源码与无头验收 |
| 核心文档 | **[架构设计](./architecture.md)** | 分层架构图、`HostAdapter` 契约、声明式布局管线与包体预算 |
| 核心文档 | **[API 设计规范](./api-design.md)** | 完整覆盖 `fizzjs` 全部 18 个核心子路径（`core`、`2d`、`juice`、`ui`、`input`、`storage`、`dnd`、`grid`、`fsm`、`physics`、`geometry`、`audio-synth`、`i18n`、`extensions`、`host/*`） |
| 扩展生态 | **[官方扩展包指南](./extensions.md)** | `@tinyfizz/fizzjs-motion`、`effects`、`rig`、`vector` 与 `host-minigame` 完整接口与示例 |
| 扩展生态 | **[2D 角色动画](./character-animation.md)** | `Rig2D`、`PosePlayer`、`BlinkController` 与分层 PNG 换装专题 |
| 多端发布 | **[多端兼容与容器红线](./platform-compatibility.md)** | 平台支持矩阵、Canvas 2D 红线、渠道合规隔离与验收清单 |

---

## 五大核心原则

- **契约级零 DOM 内核**：所有平台能力通过 `HostAdapter` 注入，`core`/`2d`/`juice` 严格留在可移植 Canvas 2D 安全子集内。
- **世界层与固定 HUD 分离**：玩法世界随 `camera` 缩放与震屏；`scene.hud` 固定在设计视口/安全区，优先响应点击且不受震屏干扰。
- **安全区优先的声明式布局**：`SafeBox2D`、`Stack2D`、`Grid2D` 减少手动计算绝对坐标的工作，自动避让刘海、胶囊区与抖音 `avoidAreas`。
- **作用域自动回收与确定性**：场景级 `tweens` 与 `timers`、确定性 `createRng`、可选 `fixedStepMs` 与 Node.js `headless` 无头测试。
- **纯粹引擎、边界清晰**：广告、云存档、分享与渠道合规策略交由业务平台层与构建系统，绝不污染 FizzJS 内核。

## AI 编程助手入口

[AI Skill 与自动化验收](./ai-skills.md) · [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) · [llms-full.txt](https://fizzjs.tinyfizz.com/llms-full.txt) · [SKILL.md](https://fizzjs.tinyfizz.com/skills/fizzjs/SKILL.md) · [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md)
