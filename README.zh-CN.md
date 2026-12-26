<p align="center">
  <img src="https://raw.githubusercontent.com/tinyfizz/fizzjs/main/assets/fizzjs-logo.svg" alt="FizzJS" width="240" />
</p>

<h1 align="center">FizzJS</h1>

<p align="center">
  <strong>专为 AI 生成与受限轻游戏容器打造的超轻、零 DOM、契约安全 2D 休闲游戏引擎</strong><br />
  一份零 DOM Canvas 2D 代码，直出 Web H5、抖音小站、微信/抖音小游戏、单文件兴趣卡与海外 H5 门户。
</p>

<p align="center">
  <a href="https://fizzjs.tinyfizz.com"><strong>中文文档与在线 Demo</strong></a> ·
  <a href="./README.md"><strong>English README</strong></a> ·
  <a href="./REFERENCE.md"><strong>单页速查 REFERENCE</strong></a> ·
  <a href="./skills/fizzjs/SKILL.md"><strong>AI Skill</strong></a> ·
  <a href="https://tinyfizz.com">TinyFizz 官网</a>
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache-2.0" /></a>
  <a href="#路线图"><img src="https://img.shields.io/badge/Version-v0.7.0-orange.svg" alt="Version: v0.7.0" /></a>
  <a href="./scripts/check-contracts.mjs"><img src="https://img.shields.io/badge/Core%2B2D-%3C24KB%20gzip%20源码-brightgreen.svg" alt="Core+2D < 24KB gzip" /></a>
</p>

---

## 为什么做 FizzJS？（聚焦定位）

FizzJS 不做全能重装 3D 引擎，也不做 Figma 级百万图形编辑器，而是精准聚焦两类被现有引擎忽视的核心用户：

### 1. AI Coding Agent 与 AI 驱动的游戏创作者（第一优先级）
用 **Claude、Cursor、Antigravity、ChatGPT** 生成休闲游戏时，最容易翻车的是「手算坐标重叠」「刘海/避让区遮挡」「画面干瘪塑料」「`setTimeout` 切场景泄漏」：
- **安全区声明式布局（`SafeBox2D`、`Stack2D`、`Grid2D`）+ 硬件自适应尺度（`app.dp`、`sizeClass`、`app.metrics`）**：不用手算绝对像素坐标，也不会在不同设计稿或高低清屏下把字号/按钮算偏小，自动适配异形屏、胶囊区、抖音小站 `avoidAreas` 及 Feed 紧凑屏 / 详情页 / 平板宽屏。
- **世界层与固定 HUD 分离（`Scene2D` + `scene.hud`）**：震屏与镜头缩放只作用在玩法世界，顶部计分与底部按钮纹丝不动。
- **开箱即用 Game Juice（`fizzjs/juice`）**：内置 `pop`、`shake`、`burst`、`floatText`、`combo`，一键告别“AI 画出来的塑料感”。
- **AI 原生交付套件**：仓库内置 `skills/fizzjs/SKILL.md`、单页速查 `REFERENCE.md`、`llms.txt` 与确定性 Node.js 无头宿主 `fizzjs/host/headless`，让 AI 写完代码即可在命令行自动模拟游玩和验收。

### 2. 多渠道轻游戏研发与发行团队
受够了浏览器优先的 2D 库在微信/抖音小游戏和抖音小站里反复踩红线、报静检错误？
- **契约级零 DOM 内核**：`fizzjs/core`、`fizzjs/2d`、`fizzjs/juice` 彻底不碰 `window`、`document`、`Path2D`、`lineDashOffset`、`ownerDocument` 和离屏命中画布，由 `npm run check` 自动门禁守卫。
- **一份代码，覆盖 15+ 渠道**：同一套零 DOM Canvas 2D 代码适配 Web H5、单文件 HTML 兴趣卡、抖音小站（`dy`）、微信/抖音/快手/支付宝小游戏（`wx`/`tt`/`ks`/`my`）与海外 H5 门户（itch.io / CrazyGames / Poki / YouTube Playables / Yandex / Telegram / Discord）。
- **极致轻量化与按需拆分**：未压缩源码 `core` 仅 **7.3 KB** gzip、`core + 2d`（含完整布局、硬件自适应尺度、多行中文排版与富按钮/3D 材质）仅 **24.0 KB** gzip、`core + 2d + juice + web` 仅 **28.5 KB** gzip；所有品类扩展（`ui` / `grid` / `fsm` / `input` / `storage` / `dnd` / `physics` / `poster` / `audio-synth` / `i18n` / `monetize`）均为独立按需子路径，不用不加载。

### 与主流 2D 开源引擎选型对比

| 引擎 | 典型体量 | 渲染底座 | 零 DOM / 受限小游戏红线 | 最佳适用场景 |
| :--- | :--- | :--- | :---: | :--- |
| **Kontra.js** | ~5–15 KB | Canvas 2D | ❌ 强依赖浏览器 DOM 与 `getComputedStyle` | js13kGames 极客浏览器小游戏 |
| **LeaferJS** | ~70 KB+ 核心 | Canvas 2D | ⚠️ 离屏命中画布、`clip`、`ownerDocument` | Figma 级设计器、AI 无限画布、百万图元可视化 |
| **LittleJS** | ~204 KB gzip（全量） | WebGL2 + C2D + 3D | ❌ 浏览器 DOM + ZzFX 实时音频合成 | 带内置关卡编辑器的全能 2D/3D 网页游戏 |
| **KAPLAY** | ~150–250 KB+ | 强制 WebGL | ❌ 浏览器 DOM + 强制 WebGL | 桌面/网页端组件化快速原型 |
| **FizzJS** | **≤ 8–35 KB gzip** | **契约安全 C2D** | ✅ **原生零 DOM + 自动红线门禁** | **AI 生成与国内外多端受限容器休闲游戏（Web + 小站 + 小游戏）** |

---

## 安装

```bash
npm install fizzjs
```

## 快速预览（安全区声明式布局 + World/HUD 分离 + Juice）

```js
import { createApp } from 'fizzjs/core';
import {
  Button2D,
  Circle2D,
  Rect2D,
  SafeBox2D,
  Scene2D,
  Stack2D,
  Text2D,
} from 'fizzjs/2d';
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
let score = 0;

// 1. 世界层（受相机缩放与震屏影响）
const orb = new Circle2D({ x: 360, y: 760, radius: 84, anchor: 'center', fill: '#34d399' });
scene.add(orb);

// 2. 固定 HUD 层（不受相机震屏影响，自动避让 SafeArea 与 AvoidAreas）
const hud = new SafeBox2D({ mode: 'centeredBand', padding: [36, 24, 56, 24], gap: 16 });
const topBar = new Stack2D({ direction: 'row', justify: 'space-between', padding: [12, 20], fill: '#1e293b', radius: 16 });
const scoreText = new Text2D({ text: '得分: 0', fontSize: 32, fontWeight: 'bold', fill: '#fde047' });
topBar.add(new Text2D({ text: 'Fizz 点击', fontSize: 32, fontWeight: 'bold' }), scoreText);

const playSpacer = new Rect2D({ flex: 1, fill: null }); // 空白区自动点击穿透到底层玩法
const resetBtn = new Button2D({
  text: '重置分数',
  height: 92,
  fill: '#f97316',
  pressedFill: '#ea580c',
  radius: 24,
  onTap: () => {
    score = 0;
    scoreText.text = '得分: 0';
    juice.pop(resetBtn);
  },
});

orb.onTap((pt) => {
  score += 10;
  scoreText.text = `得分: ${score}`;
  juice.pop(orb);
  juice.burst(pt);
  juice.floatText(pt, '+10');
  juice.shake(scene.camera, 6, 120);
});

hud.add(topBar, playSpacer, resetBtn);
scene.hud.add(hud);
app.mount(scene);
app.start();
```

---

## 模块架构

```text
fizzjs
├── fizzjs/core              # App、EventBus、Rng、Ease、TimerManager、TweenManager、SafeLayout、AssetLoader/Theme
├── fizzjs/2d                # Scene2D（world + hud）、Node2D（含 onSwipe）、SafeBox2D、Stack2D、Grid2D、Rect2D、Circle2D、Button2D、ProgressBar2D、VirtualJoystick2D、DPad2D、Text2D（多行中文折行）、Sprite、NineSlice、CustomNode2D、Camera2D、drawRoundedRectPath
├── fizzjs/juice             # 确定性、帧率无关 ParticlePool 与 createJuice 爽感预设
├── fizzjs/input             # 按需：键盘（WASD/方向键）与标准游戏手柄统一输入映射
├── fizzjs/storage           # 按需：命名空间跨端本地存档（localStorage / *StorageSync / 内存）
├── fizzjs/dnd               # 按需：拖拽提层、DropZone 吸附槽位与回弹
├── fizzjs/physics           # 按需：2D 碰撞检测、重力反弹、抛物线轨迹预测与堆叠重心平衡
├── fizzjs/poster            # 按需：RadarChart2D 雷达图与跨端海报图片导出
├── fizzjs/audio-synth       # 按需：Web Audio 零版权程序合成音效与 BPM 节拍器
├── fizzjs/i18n              # 按需：7 语言插值与回退链
├── fizzjs/monetize          # 按需：channelMode 合规隔离协议与激励视频广告统一封装
├── fizzjs/ui                # 按需：零 DOM 休闲游戏 UI 套件（Badge2D、IconButton2D、Modal2D、RichText2D、Toast2D）
├── fizzjs/grid              # 按需：2D 棋盘网格引擎（GridBoard：三消检测、重力下落、邻格与坐标互转）
├── fizzjs/fsm               # 按需：游戏主循环有限状态机（createStateMachine）
├── fizzjs/host/*            # web、douyin-station（含 createStationBridgeHost 与 drawBrandFooter）、minigame、headless（含 tapNode/swipeNode）
└── skills/fizzjs/SKILL.md   # 官方 AI Agent 技能（配套 REFERENCE.md 与 llms.txt）
```

---

## 文档与 AI 资源

- **给 AI Agent 使用**：[skills/fizzjs/SKILL.md](./skills/fizzjs/SKILL.md) · [REFERENCE.md](./REFERENCE.md) · [llms.txt](./llms.txt) · [AGENTS.md](./AGENTS.md)
- **在线文档站**：**[fizzjs.tinyfizz.com](https://fizzjs.tinyfizz.com)**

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
| **v0.1.0** | 架构、布局与小游戏宿主 | World/HUD 分层、`SafeBox2D`/`Stack2D`/`Grid2D`、多行中文 `Text2D`、`Button2D`、`ProgressBar2D`、`VirtualJoystick2D`、`DPad2D`、`onSwipe`、`fizzjs/input`、统一零 DOM `host/minigame`、红线自动门禁、AI Skill 与 `REFERENCE.md` |
| **v0.2.0** | 全品类按需子路径 | 零 DOM 按需拆分 `fizzjs/storage`、`fizzjs/dnd`、`fizzjs/physics`、`fizzjs/poster`、`fizzjs/audio-synth`（核心 0 增长） |
| **v0.3.0** | 出海多语言与商业化隔离 | `fizzjs/i18n`（7 语言插值）、`fizzjs/monetize`（`channelMode` 合规隔离 + 激励视频统一封装与小游戏/无头桥接） |
| **v0.4.x** | 玻璃高光质感与真机加固 | 线性渐变 `fill`、零 `ctx.clip()` `gloss` 高光、`Scene2D` 透明/图片背景、`getCanvas()`/`onSafeAreaChange`/指针 `x/y` 兼容 |
| **v0.5.1** | 全品类工具箱与小站官方桥接 *(当前)* | `fizzjs/ui`、`fizzjs/grid`、`fizzjs/fsm`、`createStationBridgeHost`、`drawBrandFooter`、无头 `tapNode`/`swipeNode`、`confetti`/`countUp`/`pulse`、`resolveCircleCollision`/`createObjectPool`、全局 `fontFamily` |
| **v1.0** | 稳定开源版本 | API 冻结、全品类多端线上游戏矩阵验证 |

---

## 开源协议

[Apache-2.0](./LICENSE) © 2026 [TinyFizz](https://tinyfizz.com)
