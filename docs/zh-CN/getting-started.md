# 快速开始

本指南演示如何用 **FizzJS** 编写一份零 DOM、自动避让安全区的 2D 休闲游戏，以及如何接入抖音小站双场景与跨端素材规范。

---

## 1. 安装与子路径按需导入

```bash
npm install fizzjs
```

通过子路径按需导入，确保打包工具仅包含游戏实际使用的模块：

```js
import { createApp, Ease } from 'fizzjs/core';
import {
  Button2D,
  Circle2D,
  Grid2D,
  Rect2D,
  SafeBox2D,
  Scene2D,
  Stack2D,
  Text2D,
} from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';
```

---

## 2. 最小 2D 游戏示例（World 层 + 安全区固定 HUD + Juice）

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

// 1. 世界层互动目标（受相机震屏影响）
const mascot = new Circle2D({
  x: 360,
  y: 760,
  radius: 86,
  anchor: 'center',
  fill: '#34d399',
});
scene.add(mascot);

// 2. 声明式安全区 HUD（不受震屏影响，自动避让 SafeArea 与 AvoidAreas）
const hud = new SafeBox2D({
  mode: 'centeredBand',
  padding: [40, 24, 56, 24],
  gap: 16,
});

const header = new Stack2D({
  direction: 'row',
  justify: 'space-between',
  padding: [14, 20],
  fill: '#1e293b',
  radius: 18,
});
const scoreText = new Text2D({ text: '得分: 0', fontSize: 32, fontWeight: 'bold', fill: '#fde047' });
header.add(new Text2D({ text: 'Fizz 点击', fontSize: 32, fontWeight: 'bold' }), scoreText);

const spacer = new Rect2D({ flex: 1, fill: null }); // 空白占位区自动点击穿透到底层玩法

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

mascot.onTap((pt) => {
  score += 1;
  scoreText.text = `得分: ${score}`;
  juice.pop(mascot);
  juice.burst(pt);
  juice.floatText(pt, '+1');
  juice.shake(scene.camera, 6, 120);
});

hud.add(header, spacer, resetBtn);
scene.hud.add(hud);
app.mount(scene);
app.start();
```

---

[2D 角色动画](./character-animation.md) — 点击角色让它跳起来，观察它如何自动眨眼。

## 3. 抖音小站（`dy`）双场景防竞态接入模式

抖音小站要求将 **Feed 场景**（`scenes/feed.js`）与 **详情页场景**（`scenes/detail.js`）拆分为独立文件。用单调递增的 `switchToken` 守卫异步加载，防止过期分包覆盖当前场景，并在首帧绘制后触发一次 `ready()`：

```js
import { createApp } from 'fizzjs/core';
import { createDouyinStationHost } from '@tinyfizz/fizzjs-host-minigame/douyin-station';
import { createFeedScene } from './scenes/feed.js';

const ready = dy.deferFeedReady();
const app = createApp({
  host: createDouyinStationHost({ canvas, dy }),
  designWidth: 720,
  designHeight: 1560,
  maxDpr: 2,
});
app.start();

let currentSceneName = null;
let targetSceneName = null;
let switchToken = 0;
let readySent = false;

function signalReadyOnce() {
  if (readySent) return;
  readySent = true;
  app.afterNextRender(() => ready());
}

async function ensureScene(nextName) {
  targetSceneName = nextName;
  if (currentSceneName === nextName) return;
  const token = ++switchToken;

  try {
    const nextScene =
      nextName === 'detail'
        ? (await import('./scenes/detail.js')).createDetailScene(app)
        : createFeedScene(app);

    if (token !== switchToken || targetSceneName !== nextName) {
      nextScene.dispose?.();
      return;
    }

    currentSceneName = nextName;
    app.replaceScene(nextScene);
    signalReadyOnce();
  } catch {
    if (token === switchToken && nextName === 'detail') {
      currentSceneName = 'feed';
      app.replaceScene(createFeedScene(app));
      signalReadyOnce();
    }
  }
}

dy.onLifecycleChange(({ scene, visible }) => {
  if (visible === false) {
    app.pause();
    return;
  }
  app.resume();
  ensureScene(scene === 'detail' ? 'detail' : 'feed');
});
```

---

## 4. 跨平台素材兼容性建议

| 素材类型 | 推荐格式 | 建议避免 |
| :--- | :--- | :--- |
| 精灵图 / 九宫格 UI | `.png`（2x/3x 预烘焙高光与柔和阴影） | `.webp`（部分小游戏打包会剔除） |
| 大尺寸背景图 | `.jpg`（80%～85% 质量） | `.webp` |
| 音效 / 背景音乐 | `44.1 kHz .mp3` 预制音频 | `.ogg`（iOS 解码问题）；抖音小站禁止纯运行时合成音频 |
| 字体 | 系统字体或常用字子集 `.ttf` | `.woff2`（部分原生小游戏运行时不支持） |
| 资源路径 | 相对路径（`./assets/...`） | 根路径 `/assets/...`（`itch.io` 与 iframe 子路径会 404） |
