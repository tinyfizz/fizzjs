# 快速开始

> **当前状态**：FizzJS 处于 RFC / Pre-v0.1 阶段。下文中的 `npm install fizzjs` 与代码示例为 v0.1～v0.2 的目标用法。

---

## 1. 规划安装方式

```bash
# 规划在 v0.1 发布至 npm 后可用
npm install fizzjs
# 或
pnpm add fizzjs
```

通过子路径按需导入，确保打包工具只打入游戏实际使用的模块：

```js
import { createApp, Ease } from 'fizzjs/core';
import { Scene2D, Sprite, NineSlice, Text2D, CustomNode2D } from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';
```

---

## 2. 最小 2D 游戏示例

```js
import { createApp } from 'fizzjs/core';
import { Scene2D, Sprite, NineSlice, Text2D } from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';

// 1. 创建宿主适配器（Web、抖音小站、小游戏或 Headless 无头测试）
const canvas = document.createElement('canvas');
document.body.appendChild(canvas);

const app = createApp({
  host: createWebHost({ canvas }),
  designWidth: 720,
  designHeight: 1560,
  maxDpr: 2,
});

// 2. 预加载 PNG/JPG 素材（自动支持 ThemeConfig 纹理覆写）
await app.assets.load({
  'ui/card': 'assets/ui/card.png',
  'pet/capybara': 'assets/pet/capybara.png',
});

// 3. 构建 2D 场景并挂载 Game Juice 反馈
const scene = new Scene2D({ background: '#14172b' });
const juice = createJuice(scene);

const card = new NineSlice({
  texture: app.assets.get('ui/card'),
  slice: [28, 28, 28, 28],
  x: 360,
  y: 640,
  width: 600,
  height: 460,
  anchor: [0.5, 0.5],
});

const mascot = new Sprite({
  texture: app.assets.get('pet/capybara'),
  x: 360,
  y: 580,
  anchor: [0.5, 0.5],
});

const scoreText = new Text2D({
  text: '得分: 0',
  x: 360,
  y: 220,
  fontSize: 48,
  fontWeight: 'bold',
  fill: '#ffffff',
  stroke: '#1e293b',
  strokeWidth: 6,
  align: 'center',
});

let score = 0;
mascot.onTap((pt) => {
  score += 1;
  scoreText.text = `得分: ${score}`;
  juice.pop(mascot);
  juice.burst(pt);
  juice.floatText(pt, '+1');
  juice.shake(scene.camera, 6, 120);
});

scene.add(card, mascot, scoreText);
app.mount(scene);
app.start();
```

---

## 3. 抖音小站（`dy`）双场景安全接入模式（防异步竞态）

抖音小站要求将 **Feed 场景**（`scenes/feed.js`）与 **详情页场景**（`scenes/detail.js`）拆分为独立文件。动态加载详情页分包时，必须处理以下 4 个边界：
- **异步竞态**：用户切到详情后在加载完成前又滑回 Feed，绝不能让迟到的详情模块覆盖当前 Feed；
- **前后台切换不重建场景**：仅暂停/恢复循环，保留当前对局状态；
- **独立详情冷启动**：直接从详情页启动时，同样必须在首帧完成后上报 `ready()`；
- **分包加载失败兜底**：失败时回退至 Feed，不卡死白屏。

```js
import { createApp } from 'fizzjs/core';
import { createDouyinStationHost } from 'fizzjs/host/douyin-station';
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

    // 若加载期间已发生新的切页，直接丢弃过期场景
    if (token !== switchToken || targetSceneName !== nextName) {
      nextScene.dispose?.();
      return;
    }

    currentSceneName = nextName;
    app.mount(nextScene);
    signalReadyOnce();
  } catch (err) {
    // 详情分包加载失败时兜底回退至 Feed
    if (token === switchToken && nextName === 'detail') {
      currentSceneName = 'feed';
      app.mount(createFeedScene(app));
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
  const nextName = scene === 'detail' ? 'detail' : 'feed';
  ensureScene(nextName);
});
```

---

## 4. 跨端素材规范建议

为降低 Web、抖音小站、抖音/微信小游戏打包踩坑风险，建议全项目统一采用：

| 素材类型 | 推荐格式 | 建议避免 |
| :--- | :--- | :--- |
| 精灵图 / 九宫格 UI | `.png`（2x/3x 预烘焙柔和阴影与高光） | `.webp`（部分小游戏打包会剔除） |
| 大尺寸背景图 | `.jpg`（80%～85% 质量） | `.webp` |
| 音效 / 背景音乐 | `.mp3`（44.1 kHz 预制音频） | `.ogg`（iOS 解码问题）；抖音小站禁止纯运行时合成音频 |
| 字体 | 常用字子集 `.ttf` | `.woff2`（部分原生小游戏运行时不支持） |
