<p align="center">
  <img src="https://raw.githubusercontent.com/tinyfizz/fizzjs/main/assets/fizzjs-logo.svg" alt="FizzJS" width="240" />
</p>

<h1 align="center">FizzJS</h1>

<p align="center">
  <strong>一款为即点即玩的休闲游戏而设计的超轻量、零 DOM、AI 友好型 2D 游戏引擎</strong><br />
  一次编写，适配 Web H5、抖音小站、抖音/微信小游戏、单文件兴趣卡与海外 H5 门户。<em>（3D 规划为后续扩展。）</em>
</p>

<p align="center">
  <a href="https://fizzjs.tinyfizz.com"><strong>中文文档与在线 Demo</strong></a> ·
  <a href="https://github.com/tinyfizz/fizzjs/blob/main/README.md">English README</a> ·
  <a href="https://tinyfizz.com">TinyFizz 官网</a>
</p>

<p align="center">
  <a href="https://github.com/tinyfizz/fizzjs/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache-2.0" /></a>
  <a href="#路线图"><img src="https://img.shields.io/badge/Status-v0.0.1%20Prototype-orange.svg" alt="Status: v0.0.1 Prototype" /></a>
</p>

---

## FizzJS 适合谁？

现在做一款好玩的小游戏，不一定非得是资深游戏程序员。FizzJS 从设计之初就面向三类创作者：

### 1. 小白用户 / 用 AI 做游戏的创作者
想用 **ChatGPT、Claude、Cursor、Antigravity** 做出能直接发给朋友玩的休闲小游戏，但不想折腾 Unity、Cocos、Godot？
- **不需要学复杂编辑器**：游戏全部由清晰、易读的纯 JS 代码描述，AI 可以直接从头生成、修改和排错，不会被编辑器里的二进制/序列化场景文件卡住。
- **告别“AI 画出来的塑料感”**：裸写 Canvas 很容易又平又素。FizzJS 内置开箱即用的“爽感反馈（`fizzjs/juice`）”——按钮回弹、点击爆粒子、屏幕微震、飘字 `+100`，一句话让 AI 调出来就有成品手感。
- **直接复制给 AI 的提示词示例**：

```text
请用 fizzjs 帮我做一个竖屏 2D 休闲点击小游戏（720x1560）：
- 从 'fizzjs/core' 引入 createApp，从 'fizzjs/2d' 引入 Scene2D/NineSlice/Text2D，
  从 'fizzjs/juice' 引入 createJuice，从 'fizzjs/host/web' 引入 createWebHost。
- 每次点击按钮或目标时，调用 juice.pop、juice.burst 和 juice.floatText 给出爽感反馈。
- 保持零 DOM 写法，方便我后面直接发布到抖音小站或小游戏。
```

### 2. 产品经理 / 独立创作者 / 增长运营
想快速验证玩法创意、做互动营销页或批量上架多渠道，又不想每个平台重写一遍？
- **一次开发，多端发布**：同一份玩法代码可适配 **Web H5**、**抖音小站（`dy`）**、**抖音/微信小游戏（`tt` / `wx`）**、**单文件 HTML 兴趣卡** 以及 **海外 H5 门户（Poki / CrazyGames / itch.io）**。
- **1～3 天快速换皮**：内置 `ThemeConfig` 换皮协议，换节日主题、品牌配色与素材不需要改核心玩法代码。
- **秒开不流失**：严格控制首包体积（最小示例 **≤ 8 KB**、Core + 2D **≤ 20 KB**、完整 2D + Juice + 宿主 **≤ 35 KB**，均按 gzip 计），手机端即点即玩。

### 3. 前端与游戏开发者
受够了浏览器优先的 2D 库在小游戏容器里踩坑、报错、过不了静态检查？
- **零 DOM 宿主抽象内核**：时钟、帧调度、图片创建、视口尺寸、安全区、前后台切换和指针事件统一通过 `HostAdapter` 注入，`fizzjs/core` 与 `fizzjs/2d` 彻底不碰浏览器 DOM 与受限 Canvas API（如 `ownerDocument`、`Path2D`、`lineDashOffset` 等）。
- **按需导入 + 体积守卫**：支持子路径导出（`fizzjs/core`、`fizzjs/2d`、`fizzjs/juice`、`fizzjs/host/*`），CI 自动校验 gzip 包体预算。
- **无头自动化测试**：内置 `fizzjs/host/headless`，可直接在 Node.js 中跑玩法回归与状态测试，无需启动浏览器。

> **当前状态**：`v0.0.1` 原型已落地，包含核心模块（`core`、`2d`、`juice`、`host/web`、`host/douyin-station`、`host/headless`）、单元测试与双场景 Demo。在线文档与可玩 Demo：[fizzjs.tinyfizz.com](https://fizzjs.tinyfizz.com)。

---

## 安装

```bash
npm install fizzjs
```

## 快速预览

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

## 文档目录

可直接访问在线文档站 **[fizzjs.tinyfizz.com](https://fizzjs.tinyfizz.com)**，或在仓库内阅读：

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

[Apache-2.0](./LICENSE) © 2026 [TinyFizz](https://tinyfizz.com)
