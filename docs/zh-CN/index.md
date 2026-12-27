# FizzJS 中文文档

欢迎阅读 **FizzJS** 官方文档 —— 一款专为 **AI 生成** 与 **多端受限轻游戏容器**（Web H5、单文件 HTML 兴趣卡、抖音小站 `dy`、微信/抖音小游戏 `wx`/`tt` 及海外 H5 门户）打造的超轻、零 DOM、契约安全 2D 休闲游戏引擎。

> **当前状态**：`v0.8.0` —— 三层引擎边界（`fizzjs` 核心包 + `@tinyfizz/fizzjs-*` 官方扩展包 + 业务平台层），配套自动化零 DOM 红线检查、分级 gzip 体积守卫、Node.js 无头回归测试与 4 包离线打包 + TypeScript 消费校验。

[English Documentation](../en/index.md) · [单页速查 (`REFERENCE.md`)](../../REFERENCE.md) · [更新日志 (`CHANGELOG.md`)](../../CHANGELOG.md) · [AI Skill](../../skills/fizzjs/SKILL.md)

---

## 文档导航

1. **[架构设计](./architecture.md)**
   聚焦定位与 5 引擎选型矩阵、模块分层与依赖铁律、`HostAdapter` 宿主契约、World/HUD 分层、声明式布局管线与实测包体预算。
2. **[快速开始](./getting-started.md)**
   子路径按需导入、基于 `SafeBox2D` + `Stack2D` + `Button2D` + `fizzjs/juice` 的标准示例、防异步竞态的抖音小站双场景接入与跨端素材规范。
3. **[API 设计规范](./api-design.md)**
   完整定义 `fizzjs/core`、`fizzjs/2d`（含布局容器与多行中文 `Text2D`）、`fizzjs/juice` 及 `fizzjs/host/*` 接口契约。
4. **[多端兼容与容器红线](./platform-compatibility.md)**
   平台成熟度矩阵、由 `npm run check` 强制校验的 Canvas 2D 红线、构建期渠道隔离与发版验收清单。

---

## 五大核心原则

- **契约级零 DOM 内核**：所有平台能力通过 `HostAdapter` 注入，`core`/`2d`/`juice` 严格留在可移植 Canvas 2D 安全子集内。
- **世界层与固定 HUD 分离**：玩法世界随 `camera` 缩放与震屏；`scene.hud` 固定在设计视口/安全区，优先响应点击且不受震屏干扰。
- **安全区优先的声明式布局**：`SafeBox2D`、`Stack2D`、`Grid2D` 彻底替代手算绝对坐标，自动避让刘海、胶囊区与抖音 `avoidAreas`。
- **作用域自动回收与确定性**：场景级 `tweens` 与 `timers`、确定性 `createRng`、可选 `fixedStepMs` 与 Node.js `headless` 无头测试。
- **纯粹引擎、边界清晰**：广告、云存档、分享与渠道合规策略交由业务平台层与构建系统，绝不污染 FizzJS 内核。
