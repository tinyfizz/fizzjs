# Getting Started

This guide walks through creating a `≤ 35 KiB` gzip, safe-area-aware 2D casual game with **FizzJS**, verifying gameplay headlessly in Node.js, and preparing portable assets for browsers, mobile WebViews, and minigame hosts.

---

## 1. Install & Subpath Imports

```bash
npm install fizzjs
```

Import from subpaths for optimal tree-shaking:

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

## 2. Minimal Casual Game (World + Fixed Safe-Area HUD + Juice)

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

// 1. Gameplay target in World layer (moves with camera shake)
const mascot = new Circle2D({
  x: 360,
  y: 760,
  radius: 86,
  anchor: 'center',
  fill: '#34d399',
});
scene.add(mascot);

// 2. Declarative Safe-Area HUD (immune to camera shake, clears avoidAreas)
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
const scoreText = new Text2D({ text: 'Score: 0', fontSize: 32, fontWeight: 'bold', fill: '#fde047' });
header.add(new Text2D({ text: 'Fizz Tap', fontSize: 32, fontWeight: 'bold' }), scoreText);

const spacer = new Rect2D({ flex: 1, fill: null }); // transparent gap passes clicks to mascot

const resetBtn = new Button2D({
  text: 'Reset',
  height: 92,
  fill: '#f97316',
  pressedFill: '#ea580c',
  radius: 24,
  onTap: () => {
    score = 0;
    scoreText.text = 'Score: 0';
    juice.pop(resetBtn);
  },
});

mascot.onTap((pt) => {
  score += 1;
  scoreText.text = `Score: ${score}`;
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

[2D character animation](./character-animation.md) — Tap the character to make it jump and watch it blink on its own.

## 3. Verify Headlessly in Node.js (`fizzjs/host/headless`)

Because `fizzjs/core` and `fizzjs/2d` never touch browser DOM APIs, you (or your AI coding assistant) can mount the exact same scene in Node.js, simulate taps, and assert game state in milliseconds without launching a browser:

```js
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { Circle2D, Scene2D } from 'fizzjs/2d';
import { createHeadlessHost, tapNode } from 'fizzjs/host/headless';

const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
const app = createApp({ host, designWidth: 720, designHeight: 1560 });

let score = 0;
const scene = new Scene2D({ background: '#14172b' });
const target = new Circle2D({ x: 360, y: 760, radius: 86, anchor: 'center', fill: '#34d399' });
target.onTap(() => { score += 1; });
scene.add(target);

app.mount(scene);
app.start();
host.advanceFrame(16);

assert.equal(tapNode(app, target), true);
assert.equal(score, 1);
```

Need to ship the same game to restricted minigame runtimes (such as TikTok Minis, WeChat, or Douyin Station) via `@tinyfizz/fizzjs-host-minigame`? Swap only the `host` adapter — see [Platform Compatibility](./platform-compatibility.md).

---

## 4. Portable Asset Guidelines

Use formats that work cleanly across mobile browsers, in-app WebViews, iframes, and restricted minigame runtimes:

| Asset Type | Recommended | Avoid |
| :--- | :--- | :--- |
| Sprites & Nine-Slice UI | `.png` (2x/3x pre-baked highlights & soft shadows) | `.webp` (stripped by some minigame packagers) |
| Full-screen Backgrounds | `.jpg` (80–85% quality) | `.webp` |
| SFX & BGM | `44.1 kHz .mp3` | `.ogg` (iOS issues); runtime Web Audio synthesis on restricted minigame runtimes |
| Fonts | System fonts or subset `.ttf` | `.woff2` (limited native minigame support) |
| Paths | Relative paths (`./assets/...`) | Root-relative `/assets/...` (breaks itch.io & iframe subpaths) |
