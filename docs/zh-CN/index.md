# FizzJS 中文文档

欢迎阅读 **FizzJS** 官方文档 —— 一款为即点即玩的休闲游戏而设计的超轻量、零 DOM、AI 友好型 2D 游戏引擎，面向 **Web H5**、**抖音小站（`dy`）**、**抖音/微信小游戏（`tt` / `wx`）**、**单文件 HTML 兴趣卡** 以及 **海外 H5 门户** *（3D 规划为后续扩展）*。

> **当前状态**：RFC / Pre-v0.1 设计阶段。本文档为 v0.0.1～v0.4 研发实现的工程蓝图与接口契约。

[English Documentation](../en/index.md)

---

## 文档导航

1. **[架构设计](./architecture.md)**
   模块分层（`core`、`2d`、`juice`、`host/*`、`extensions/*`）、`HostAdapter` 宿主抽象、与业务平台层的职责边界、五层坐标系规范以及分级包体预算。
2. **[快速开始](./getting-started.md)**
   规划安装方式、基于 `HostAdapter` 与 `fizzjs/juice` 的最小 2D 游戏示例、规避异步竞态的抖音小站双场景接入模板，以及跨端素材约定。
3. **[API 设计规范](./api-design.md)**
   完整定义 `HostAdapter`、`createApp`、`SafeLayout`、`ThemeConfig`、场景级 `TweenManager`、`Node2D`、`Sprite`、`CustomNode2D`、`NineSlice`、`Text2D`、`fizzjs/juice` 及完整生命周期释放接口。
4. **[多端兼容与容器红线](./platform-compatibility.md)**
   平台支持成熟度追踪表、基于真实容器探针总结的 Canvas 2D 合同红线、构建期渠道隔离方案与发版验收清单。

---

## 核心设计原则

- **显式宿主抽象**：时钟、帧调度、图片创建、视口尺寸、安全区、前后台与输入事件统一通过 `HostAdapter` 注入。
- **合同优先的 Canvas 2D**：严格留在受限小游戏宿主可验证的安全绘制子集内，降低多端兼容与审核风险。
- **内置 Game Juice**：把九宫格 UI、弹性缓动、粒子池、震屏、飘字做成开箱即用的高层反馈能力，让开发者和 AI 都能快速做出统一品质的手感。
- **纯粹引擎、边界清晰**：广告、云存档、分享与渠道合规策略交由业务平台层与构建系统，不污染 FizzJS 内核。
