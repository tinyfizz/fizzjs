<p align="center">
  <img src="https://raw.githubusercontent.com/tinyfizz/fizzjs/main/assets/fizzjs-logo.svg" alt="FizzJS" width="240" />
</p>

<h1 align="center">FizzJS</h1>

<p align="center">
  <strong>一款为即点即玩的休闲游戏而设计的超轻量、零 DOM、AI 友好型 2D 游戏引擎</strong><br />
  一次编写，适配 Web H5、抖音小站、抖音/微信小游戏与海外 H5 门户。<em>（3D 规划为后续扩展。）</em>
</p>

<p align="center">
  <a href="https://github.com/tinyfizz/fizzjs/blob/main/README.md">English</a> |
  <a href="https://github.com/tinyfizz/fizzjs/blob/main/README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://github.com/tinyfizz/fizzjs/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache-2.0" /></a>
  <a href="#路线图"><img src="https://img.shields.io/badge/Status-v0.0.1%20Prototype-orange.svg" alt="Status: v0.0.1 Prototype" /></a>
</p>

---

## 为什么做 FizzJS？

当你需要把休闲轻游戏同时发布到 **Web H5**、**抖音小站（`dy`）**、**抖音小游戏（`tt`）**、**微信小游戏（`wx`）**、**单文件 HTML 兴趣卡** 以及 **海外 H5 门户（Poki / CrazyGames / itch.io）** 时，现有前端生态存在明显断层：

- **裸写原生 Canvas 2D**：每款游戏都要重复造缓动、九宫格 UI、粒子、DPR 排版、安全区与资源加载轮子，直接手绘几何又容易显得“平、素”。
- **浏览器优先的 2D 开源库**（PixiJS、Phaser、KAPLAY、LeaferJS）：常隐式依赖浏览器 DOM 或受限 Canvas API（如 `ownerDocument`、`Path2D`、`lineDashOffset`、高频离屏命中画布），容易在受限小游戏容器与静态 AST 校验中失败。
- **重型可视化编辑器引擎**（Cocos Creator、Godot、Unity）：Web 首包和冷启动较重，场景锁死在编辑器序列化文件中，不利于 AI 直接生成代码、1～3 天换皮和单文件 HTML 交付。

**FizzJS** 围绕四个核心竞争力构建：

1. **宿主抽象的零 DOM 内核**：时钟、帧调度、图片创建、视口尺寸、安全区、前后台切换和指针事件统一通过 `HostAdapter` 注入，`fizzjs/core` 与 `fizzjs/2d` 彻底独立于浏览器和具体小游戏 SDK。
2. **开箱即用的“爽感（Game Juice）”**：九宫格 PNG UI、绑定场景生命周期的弹性缓动、对象池粒子、相机震屏、飘字与高层反馈预设（`juice.pop`、`juice.shake`、`juice.burst`、`juice.floatText`）。
3. **极低包体与按需加载**：子路径按需导出（`fizzjs/core`、`fizzjs/2d`、`fizzjs/juice`、`fizzjs/host/*`），设定分级体积目标（最小示例 **≤ 8 KB**、标准 Core + 2D **≤ 20 KB**、完整 2D + Juice + 宿主 **≤ 35 KB**，均按 gzip 计）。
4. **AI 友好与配置化换皮**：纯声明式 JS/TS 代码，内置 `headless` 无头测试宿主（可在 Node.js 中自动跑玩法回归），并提供标准 `ThemeConfig` 换皮协议。

> **当前状态**：FizzJS 处于 RFC / Pre-v0.1 设计阶段，核心源码、性能基准与多端验证工程即将按路线图分阶段落地。

---

## 模块架构

```text
fizzjs
├── fizzjs/core              # App、时钟、主循环、生命周期、输入、安全区、资源/主题、场景级 TweenManager
├── fizzjs/2d                # 零 DOM Canvas 2D 渲染器、Scene2D、Node2D、Sprite、CustomNode2D、NineSlice、Text2D、Camera2D
├── fizzjs/juice             # 粒子池、受击闪白、飘字、高层手感反馈预设
├── fizzjs/host/*            # web、douyin-station、douyin-minigame、wechat-minigame、headless
└── fizzjs/extensions/*      # 后续规划：poster（海报）、physics（matter-js 桥接）、three（Three.js r160+ 3D 适配）
```

---

## 快速预览（目标 API）

```js
import { createApp } from 'fizzjs/core';
import { Scene2D, NineSlice } from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';

const app = createApp({
  host: createWebHost({ canvas }),
  designWidth: 720,
  designHeight: 1560,
  maxDpr: 2,
});

const scene = new Scene2D({ background: '#14172b' });
const juice = createJuice(scene);

const button = new NineSlice({
  texture: 'ui/btn-primary',
  slice: [24, 24, 24, 24],
  x: 360,
  y: 1200,
  width: 360,
  height: 108,
  anchor: [0.5, 0.5],
});

button.onTap((pt) => {
  juice.pop(button);
  juice.burst(pt);
  juice.floatText(pt, '+100');
});

scene.add(button);
app.mount(scene);
app.start();
```

---

## 文档目录

| 主题 | 简体中文 | English |
| :--- | :--- | :--- |
| 文档首页 | [docs/zh-CN/index.md](./docs/zh-CN/index.md) | [docs/en/index.md](./docs/en/index.md) |
| 架构设计 | [docs/zh-CN/architecture.md](./docs/zh-CN/architecture.md) | [docs/en/architecture.md](./docs/en/architecture.md) |
| 快速开始 | [docs/zh-CN/getting-started.md](./docs/zh-CN/getting-started.md) | [docs/en/getting-started.md](./docs/en/getting-started.md) |
| API 设计规范 | [docs/zh-CN/api-design.md](./docs/zh-CN/api-design.md) | [docs/en/api-design.md](./docs/en/api-design.md) |
| 多端兼容与容器红线 | [docs/zh-CN/platform-compatibility.md](./docs/zh-CN/platform-compatibility.md) | [docs/en/platform-compatibility.md](./docs/en/platform-compatibility.md) |

---

## 路线图

| 版本 | 阶段目标 | 验收标准 |
| :--- | :--- | :--- |
| **v0.0.1** | 技术原型 | 同一份游戏代码跑通 Web、抖音小站与 Headless 无头测试 |
| **v0.1** | 2D 核心与生命周期 | 完成首款真实游戏迁移 + 单元测试与回归基线通过 |
| **v0.2** | UI 与 Game Juice | 完善 `NineSlice`、`Text2D`、`fizzjs/juice`，完成第二款不同类型游戏迁移 |
| **v0.3** | 微信与抖音小游戏 | 完成跨宿主真机验证 |
| **v0.4** | Theme、海报、单文件输出 | 验证品牌换皮、海报导出与单文件 HTML 交付 |
| **v0.5** | AI Skill、模板与自动验收 | 验证 AI 独立生成完整可玩游戏的能力 |
| **v1.0** | 稳定开源版本 | API 稳定、TS 类型完整、多款线上游戏验证 |
| **后续** | 能力扩展 | 按需推进 `physics`（2D 物理）与 `three`（Three.js r160+ 3D 适配） |

---

## 开源协议

[Apache-2.0](./LICENSE) © 2026 TinyFizz
