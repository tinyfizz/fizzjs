# Getting Started

> **Status**: FizzJS is currently in its RFC / Pre-v0.1 phase. Package installation (`npm install fizzjs`) and code examples below represent the target v0.1–v0.2 API.

---

## 1. Planned Installation

```bash
# Planned once v0.1 is published to npm
npm install fizzjs
# or
pnpm add fizzjs
```

Subpath imports let bundlers include only what your game uses:

```js
import { createApp, Ease } from 'fizzjs/core';
import { Scene2D, Sprite, NineSlice, Text2D, CustomNode2D } from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';
```

---

## 2. Minimal 2D Game Example

```js
import { createApp } from 'fizzjs/core';
import { Scene2D, Sprite, NineSlice, Text2D } from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';

// 1. Create a host adapter (Web, Douyin Station, Minigame, or Headless)
const canvas = document.createElement('canvas');
document.body.appendChild(canvas);

const app = createApp({
  host: createWebHost({ canvas }),
  designWidth: 720,
  designHeight: 1560,
  maxDpr: 2,
});

// 2. Preload PNG/JPG assets (supports ThemeConfig texture overrides)
await app.assets.load({
  'ui/card': 'assets/ui/card.png',
  'pet/capybara': 'assets/pet/capybara.png',
});

// 3. Build a 2D scene with built-in Game Juice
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
  text: 'Score: 0',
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
  scoreText.text = `Score: ${score}`;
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

## 3. Race-Safe Dual-Scene Setup for Douyin Station (`dy`)

Douyin Station requires splitting **Feed** (`scenes/feed.js`) and **Detail** (`scenes/detail.js`) into separate files. When dynamically importing `detail.js`, always guard against:
- **Async race conditions** (user returns to Feed before Detail finishes loading);
- **Unnecessary scene recreation** when toggling background/foreground visibility;
- **Cold-starting directly into Detail** (must still fire `ready()` after first frame).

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

    // Abort if another scene switch occurred while loading
    if (token !== switchToken || targetSceneName !== nextName) {
      nextScene.dispose?.();
      return;
    }

    currentSceneName = nextName;
    app.mount(nextScene);
    signalReadyOnce();
  } catch (err) {
    // Fallback to Feed if detail subpackage fails to load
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

## 4. Recommended Asset Conventions

To minimize cross-platform packaging issues across Web, Douyin Station, and WeChat/Douyin Minigames:

| Asset Type | Recommended Format | Avoid |
| :--- | :--- | :--- |
| Sprites & Nine-Slice UI | `.png` (2x/3x pre-baked with soft shadows) | `.webp` (stripped by some minigame packagers) |
| Backgrounds | `.jpg` (80–85% quality) | `.webp` |
| Sound Effects & BGM | `.mp3` (44.1 kHz, pre-rendered) | `.ogg` (iOS decode issues); runtime-only synthesis on Douyin Station |
| Fonts | Subset `.ttf` | `.woff2` (unsupported in some native minigame runtimes) |
