<p align="center">
  <img src="https://raw.githubusercontent.com/tinyfizz/fizzjs/main/assets/fizzjs-logo.svg" alt="FizzJS" width="240" />
</p>

<h1 align="center">FizzJS</h1>

<p align="center">
  <strong>专为 AI 生成与受限轻游戏容器打造的超轻、零 DOM、契约安全 2D 休闲游戏引擎</strong><br />
  用 JavaScript 开发跨平台休闲游戏，按需加入骨骼动画、角色换装和视觉特效。
</p>

<p align="center">
  <a href="https://fizzjs.tinyfizz.com"><strong>中文文档与在线 Demo</strong></a> ·
  <a href="./README.md"><strong>English README</strong></a> ·
  <a href="./REFERENCE.md"><strong>单页速查 REFERENCE</strong></a> ·
  <a href="./skills/fizzjs/SKILL.md"><strong>AI Skill</strong></a> ·
  <a href="https://tinyfizz.com">TinyFizz 官网</a>
</p>

<p align="center">
  <a href="./docs/ja/index.md">日本語</a> ·
  <a href="./docs/ko/index.md">한국어</a> ·
  <a href="./docs/es/index.md">Español</a> ·
  <a href="./docs/pt-BR/index.md">Português (Brasil)</a>
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache-2.0" /></a>
  <a href="./CHANGELOG.md"><img src="https://img.shields.io/badge/Version-v0.10.0-blue.svg" alt="Version: v0.10.0" /></a>
  <a href="./scripts/check-contracts.mjs"><img src="https://img.shields.io/badge/Core%2B2D-%E2%89%A426KiB%20gzip%20源码-brightgreen.svg" alt="Core+2D ≤ 26 KiB gzip" /></a>
</p>

---

## 为什么做 FizzJS？（聚焦定位）

FizzJS 不做全能重装 3D 引擎，也不做 Figma 级百万图形编辑器，而是精准聚焦两类被现有引擎忽视的核心用户：

### 1. AI Coding Agent 与 AI 驱动的游戏创作者（第一优先级）
用 **Claude、Cursor、Antigravity、ChatGPT** 生成休闲游戏时，最容易翻车的是「手算坐标重叠」「刘海/避让区遮挡」「画面干瘪塑料」「`setTimeout` 切场景泄漏」：
- **安全区声明式布局（`SafeBox2D`、`Stack2D`、`Grid2D`）+ 硬件自适应尺度（`app.dp`、`sizeClass`、`app.metrics`）**：不用手算绝对像素坐标，也不会在不同设计稿或高低清屏下把字号/按钮算偏小，自动适配异形屏、胶囊区、抖音小站 `avoidAreas` 及 Feed 紧凑屏 / 详情页 / 平板宽屏。
- **世界层与固定 HUD 分离（`Scene2D` + `scene.hud`）**：震屏与镜头缩放只作用在玩法世界，顶部计分与底部按钮纹丝不动。
- **开箱即用 Game Juice（`fizzjs/juice`）**：内置 `pop`、`shake`、`burst`、`floatText`、`combo`，一键告别“AI 画出来的塑料感”。
- **[2D 角色动画](./docs/zh-CN/character-animation.md)**：可选扩展 `@tinyfizz/fizzjs-rig` 支持分层精灵与矢量角色、动作混合、弹性跟随、视线追踪和眨眼。扩展和美术资源的体积另计。
- **AI 原生交付套件**：仓库内置 `skills/fizzjs/SKILL.md`、单页速查 `REFERENCE.md`、`llms.txt` 与确定性 Node.js 无头宿主 `fizzjs/host/headless`，让 AI 写完代码即可在命令行自动模拟游玩和验收。

### 2. 多渠道轻游戏研发与发行团队
受够了浏览器优先的 2D 库在微信/抖音小游戏和抖音小站里反复踩红线、报静检错误？
- **契约级零 DOM 内核**：`fizzjs/core`、`fizzjs/2d`、`fizzjs/juice` 彻底不碰 `window`、`document`、`Path2D`、`lineDashOffset`、`ownerDocument` 和离屏命中画布，由 `npm run check` 自动门禁守卫。
- **跨平台开发**：通过宿主适配器复用 Web、抖音小站和小游戏的玩法代码。各渠道的验证进度见[平台兼容性](./docs/zh-CN/platform-compatibility.md)。
- **按需加载与体积预算**。未压缩源码经 gzip 后，`core`、`core + 2d`、`core + 2d + juice + web` 的上限分别为 9、26、35 KiB。运行 `npm run check` 可查看实测值。`fizzjs/input` 只包含键盘和手柄，虚拟控件从 `fizzjs/input/2d` 导入。

### 与主流 2D 开源引擎选型对比

| 引擎 | 典型体量 | 渲染底座 | 零 DOM / 受限小游戏红线 | 最佳适用场景 |
| :--- | :--- | :--- | :---: | :--- |
| **FizzJS** | **core + 2d + juice + web ≤ 28 KiB min+gzip** | **契约安全 C2D** | ✅ **原生零 DOM + 自动红线门禁** | **跨平台 2D 休闲游戏与互动角色** |
| **KAPLAY** | ~60–80 KB min+gzip | 强制 WebGL | ❌ 浏览器 DOM + 强制 WebGL | 桌面/网页端组件化快速原型 |
| **Kontra.js** | ~5–10 KB min+gzip | Canvas 2D | ❌ 强依赖浏览器 DOM 与 `getComputedStyle` | js13kGames 极客浏览器小游戏 |
| **LeaferJS** | ~70 KB+ min+gzip（核心） | Canvas 2D | ⚠️ 离屏命中画布、`clip`、`ownerDocument` | Figma 级设计器、AI 无限画布、百万图元可视化 |
| **LittleJS** | ~26–29 KB（2D）/ ~165 KB+（全量）min+gzip | WebGL2 + C2D + 3D | ❌ 浏览器 DOM + ZzFX 实时音频合成 | 带内置关卡编辑器的全能 2D/3D 网页游戏 |

---

## 安装

```bash
npm install fizzjs
```

查看[模块选型与第三方接入规范](./skills/fizzjs/references/extensions.md)和[能力清单](./skills/fizzjs/assets/extensions.json)。只需要模拟时，从 `fizzjs/core` 导入并设置 `renderer: 'none'`。同一游戏可按平台构建不同入口。

在项目中运行 `node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs` 安装独立 [Skill](./skills/fizzjs/SKILL.md)。在源码仓库运行 `npx --no-install playwright-core install chromium` 和 `npm run test:browser` 检查六语画面和输入，用 `npm run perf:trend -- before.json after.json` 查看耗时与内存变化。

[体验小熊猫装扮室](https://fizzjs.tinyfizz.com/character-slots/?lang=zh-CN)，查看[分层贴图与热切换示例](./docs/zh-CN/character-animation.md)。在仓库运行 `npm run check:character` 可验证内置示例。验收自己的角色时追加 `-- --entry ./character-slots/scene.mjs --json` 并核对资源路径。

模板支持六种语言实时切换。运行 `npm run benchmark` 测量帧耗时，使用 `npm run check:perf` 检查操作量与堆内存预算。安装 Chromium 后，可用 `npm run test:consumer-browser` 验证从打包产物安装并改编的游戏。详见[性能基准说明](./skills/fizzjs/references/performance.md)。

从[十种游戏模板](./skills/fizzjs/references/templates.md)选择玩法。用 `npm run check:games -- merge` 验收合成游戏，省略 ID 可运行全部十种。失败时查阅[常见错误修复指南](./skills/fizzjs/references/troubleshooting.md)。

在仓库根目录运行 `npm ci` 和 `npm run verify`，检查主包、扩展、架构契约和体积预算。验证脚本还会在临时项目中离线安装六个本地 tarball，运行公开入口和 TypeScript 严格模式测试。运行 `npm run build:site` 构建文档站。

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

const canvas = document.createElement('canvas');
canvas.style.cssText = 'display:block;position:fixed;inset:0;width:100%;height:100%;touch-action:none';
document.body.appendChild(canvas);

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
fizzjs                                   # 零外部依赖、零 DOM 核心引擎包
├── fizzjs/core                          # App、EventBus、Rng、Ease、TimerManager、TweenManager、SafeLayout、AssetLoader/Theme、createScope
├── fizzjs/2d                            # Scene2D（world + hud）、Node2D（含 onSwipe、track/onDestroy、destroyed）、SafeBox2D、Stack2D、Grid2D、Rect2D、Circle2D、Button2D、ProgressBar2D、Text2D（多行中文折行）、Sprite、NineSlice、CustomNode2D、Camera2D
├── fizzjs/juice                         # 确定性、帧率无关 ParticlePool 与 createJuice 爽感预设
├── fizzjs/extensions                    # createMountScope, createSimulationStep
├── fizzjs/input                         # 按需：纯键盘（WASD/方向键）与标准游戏手柄映射（零 2D 依赖）
├── fizzjs/input/2d                      # 按需：虚拟触控控件 VirtualJoystick2D 与 DPad2D
├── fizzjs/storage                       # 按需：命名空间跨端本地存档
├── fizzjs/dnd                           # 按需：拖拽提层、DropZone 吸附槽位与回弹
├── fizzjs/geometry                      # 按需引入的向量、仿射变换、区域与曲线
├── fizzjs/physics                       # 按需：2D 碰撞检测、重力反弹、抛物线轨迹预测与堆叠重心平衡
├── fizzjs/audio-synth                   # 按需：Web Audio 零版权程序合成音效与 BPM 节拍器
├── fizzjs/i18n                          # 按需：7 语言插值与回退链
├── fizzjs/ui                            # 按需：零 DOM 休闲游戏 UI 套件（Badge2D、IconButton2D、Modal2D、RichText2D、Toast2D）
├── fizzjs/grid                          # 按需：2D 棋盘网格引擎（GridBoard：三消检测、重力下落、邻格与坐标互转）
├── fizzjs/fsm                           # 按需：游戏主循环有限状态机（createStateMachine）
├── fizzjs/host/web                      # 标准 Web H5 宿主适配器
├── fizzjs/host/headless                 # 确定性 Node.js 无头测试宿主（含 tapNode/swipeNode）
└── skills/fizzjs/SKILL.md               # 官方 AI Agent 技能（配套 REFERENCE.md 与 llms.txt）

官方可选扩展包（@tinyfizz/*）
├── @tinyfizz/fizzjs-rig                 # Rig2D, Bone2D, PosePlayer, createRigFromManifest, SpringFollow, LookAt2D, BlinkController
├── @tinyfizz/fizzjs-motion              # 解析解弹簧 SpringManager、squashStretch、微动画、序列帧与 Paperdoll2D 换装
├── @tinyfizz/fizzjs-effects             # createHitStop、Trail2D、ScreenFX2D、createOffscreenMask、SpriteParticlePool、Shockwave2D、LiquidSurface2D、LightBurst2D、SpeedLines2D
├── @tinyfizz/fizzjs-vector              # VectorDoc, Canvas 2D, SVG
├── @tinyfizz/fizzjs-map                 # TileMap2D、视口裁剪、动态改格、标记点与 AABB 瓦片碰撞
├── @tinyfizz/fizzjs-navigation          # 零 GC 格网 A*、NavMesh A* + Funnel 路径平滑与通用图寻路
└── @tinyfizz/fizzjs-host-minigame       # 微信/抖音/TikTok/快手/支付宝小游戏与 ./douyin-station, ./xiaohongshu 抖音小站宿主
```

---

### [WebHost 安全区域](./docs/zh-CN/api-design.md)

WebHost 支持安全区域快照、动态解析和订阅。小红书 WebView 示例使用 host-minigame 0.4.0 和 fizzjs 0.10.0。请在真机检查胶囊避让。

### 可选扩展

按需选择 Rig 0.3.0、Motion 0.3.0、Effects 0.4.0、Vector 0.2.0、Map 0.1.0、Navigation 0.1.0 和 Host Minigame 0.4.0。七个扩展都要求 `fizzjs >=0.10.0 <0.11.0`。升级 SDK 时一起升级已使用的扩展。

Vector 0.2.0 复用 `fizzjs/geometry`，修复旋转椭圆网点覆盖、SVG 空白字符和极小正弧半径处理，并在绘制与恢复同时失败时保留两项异常。

## 文档与 AI 资源

- **给 AI Agent 使用**：[skills/fizzjs/SKILL.md](./skills/fizzjs/SKILL.md) · [REFERENCE.md](./REFERENCE.md) · [llms.txt](./llms.txt) · [AGENTS.md](./AGENTS.md)
- **更新日志**：[CHANGELOG.md](./CHANGELOG.md)
- **在线文档站**：**[fizzjs.tinyfizz.com](https://fizzjs.tinyfizz.com)**

| 主题 | 简体中文 | English |
| :--- | :--- | :--- |
| 文档首页 | [docs/zh-CN/index.md](./docs/zh-CN/index.md) | [docs/en/index.md](./docs/en/index.md) |
| 架构设计 | [docs/zh-CN/architecture.md](./docs/zh-CN/architecture.md) | [docs/en/architecture.md](./docs/en/architecture.md) |
| 快速开始 | [docs/zh-CN/getting-started.md](./docs/zh-CN/getting-started.md) | [docs/en/getting-started.md](./docs/en/getting-started.md) |
| 2D 角色动画 | [docs/zh-CN/character-animation.md](./docs/zh-CN/character-animation.md) | [docs/en/character-animation.md](./docs/en/character-animation.md) |
| API 设计规范 | [docs/zh-CN/api-design.md](./docs/zh-CN/api-design.md) | [docs/en/api-design.md](./docs/en/api-design.md) |
| 官方扩展包 | [docs/zh-CN/extensions.md](./docs/zh-CN/extensions.md) | [docs/en/extensions.md](./docs/en/extensions.md) |
| 多端兼容与容器红线 | [docs/zh-CN/platform-compatibility.md](./docs/zh-CN/platform-compatibility.md) | [docs/en/platform-compatibility.md](./docs/en/platform-compatibility.md) |

---

## 开源协议

[Apache-2.0](./LICENSE) © 2026 [TinyFizz](https://tinyfizz.com)
