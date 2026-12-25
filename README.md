<p align="center">
  <img src="https://raw.githubusercontent.com/tinyfizz/fizzjs/main/assets/fizzjs-logo.svg" alt="FizzJS" width="240" />
</p>

<h1 align="center">FizzJS</h1>

<p align="center">
  <strong>A tiny, zero-DOM, AI-friendly 2D game engine for instant casual games</strong><br />
  一款专为 Web H5、抖音小站、抖音/微信小游戏与单文件兴趣卡设计的超轻量、零 DOM、AI 友好型 2D 游戏引擎<br />
  <em>Write once — ship to Web H5, Douyin Station, Douyin &amp; WeChat Minigames, and HTML5 portals. (3D planned later.)</em>
</p>

<p align="center">
  <a href="https://fizzjs.tinyfizz.com"><strong>Docs &amp; Live Demo / 中文文档</strong></a> ·
  <a href="https://github.com/tinyfizz/fizzjs/blob/main/README.zh-CN.md"><strong>简体中文 README</strong></a> ·
  <a href="https://tinyfizz.com">TinyFizz</a>
</p>

<p align="center">
  <a href="https://github.com/tinyfizz/fizzjs/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache-2.0" /></a>
  <a href="#roadmap"><img src="https://img.shields.io/badge/Status-v0.0.1%20Prototype-orange.svg" alt="Status: v0.0.1 Prototype" /></a>
</p>

---

## Who Is FizzJS For?

You don't need to be a senior game engineer to ship a polished 2D casual game. FizzJS is built for three kinds of creators:

### 1. Beginners & AI Creators (Vibe Coders)
Want to make a playable mini-game with **ChatGPT, Claude, Cursor, or Antigravity** without installing Unity or Godot?
- **No heavy editor lock-in**: Everything is plain, readable JavaScript — AI can generate, read, and fix the entire game in one go.
- **Instant "good game feel"**: Instead of flat, lifeless AI-drawn shapes, FizzJS gives AI built-in bounce animations, particle bursts, screen shake, and floating `+100` popups (`fizzjs/juice`).
- **One prompt to get started**:

```text
Build a vertical 2D casual tap game (720x1560) using fizzjs:
- Import createApp from 'fizzjs/core', Scene2D/NineSlice/Text2D from 'fizzjs/2d',
  createJuice from 'fizzjs/juice', and createWebHost from 'fizzjs/host/web'.
- Add pop, particle burst, and floating score feedback on every tap.
- Keep all logic zero-DOM so it can later run on Douyin Station and Minigames.
```

### 2. Product Managers, Indie Makers & Growth Teams
Need to validate a game idea fast and launch across channels without rebuilding it 4 times?
- **Write once, publish everywhere**: Target Web H5, Douyin Station (`dy`), Douyin/WeChat Minigames (`tt`/`wx`), single-file HTML interactive cards, and global portals (Poki / CrazyGames / itch.io).
- **1–3 day reskinning**: Swap art, colors, and seasonal themes via a structured `ThemeConfig` without rewriting gameplay.
- **Instant cold start**: Tiny gzipped footprint (**≤ 8 KB** minimal, **≤ 20 KB** Core + 2D, **≤ 35 KB** full) means faster opens and better player retention.

### 3. Frontend & Game Developers
Tired of browser-first Canvas libraries breaking inside strict minigame runtimes?
- **Zero-DOM `HostAdapter` core**: Clock, frame loop, image loading, viewport, safe area, visibility, and pointer input are injected explicitly — `fizzjs/core` and `fizzjs/2d` never touch browser globals or restricted Canvas APIs (`ownerDocument`, `Path2D`, `lineDashOffset`, etc.).
- **Modular subpath exports**: Import only what you need (`fizzjs/core`, `fizzjs/2d`, `fizzjs/juice`, `fizzjs/host/*`) with CI-enforced gzip budgets.
- **Headless automated testing**: Run gameplay regression tests directly in Node.js with `fizzjs/host/headless` — no browser required.

> **Current Status**: `v0.0.1` prototype is live with core modules (`core`, `2d`, `juice`, `host/web`, `host/douyin-station`, `host/headless`), tests, and the dual-scene demo. Explore the docs & live demo at [fizzjs.tinyfizz.com](https://fizzjs.tinyfizz.com).

---

## Install

```bash
npm install fizzjs
```

## Quick Preview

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

## Package Architecture

```text
fizzjs
├── fizzjs/core              # App, Clock, Loop, Lifecycle, Input, SafeLayout, Assets/Theme, Scoped TweenManager
├── fizzjs/2d                # Zero-DOM Canvas 2D renderer, Scene2D, Node2D, Sprite, CustomNode2D, NineSlice, Text2D, Camera2D
├── fizzjs/juice             # ParticlePool, hit-flash, floating text, high-level feedback presets
├── fizzjs/host/*            # web, douyin-station, douyin-minigame, wechat-minigame, headless
└── fizzjs/extensions/*      # Planned: poster, physics (matter-js bridge), three (Three.js r160+ 3D adapter)
```

---

## Documentation

Browse online at **[fizzjs.tinyfizz.com](https://fizzjs.tinyfizz.com)** or read in this repo:

| Topic | English | 简体中文 |
| :--- | :--- | :--- |
| Documentation Home | [docs/en/index.md](./docs/en/index.md) | [docs/zh-CN/index.md](./docs/zh-CN/index.md) |
| Architecture & Design | [docs/en/architecture.md](./docs/en/architecture.md) | [docs/zh-CN/architecture.md](./docs/zh-CN/architecture.md) |
| Getting Started | [docs/en/getting-started.md](./docs/en/getting-started.md) | [docs/zh-CN/getting-started.md](./docs/zh-CN/getting-started.md) |
| API Specification | [docs/en/api-design.md](./docs/en/api-design.md) | [docs/zh-CN/api-design.md](./docs/zh-CN/api-design.md) |
| Platform Compatibility & Contracts | [docs/en/platform-compatibility.md](./docs/en/platform-compatibility.md) | [docs/zh-CN/platform-compatibility.md](./docs/zh-CN/platform-compatibility.md) |

---

## Roadmap

| Version | Focus | Acceptance Goal |
| :--- | :--- | :--- |
| **v0.0.1** | Technical Prototype | Same game code runs on Web, Douyin Station, and Headless Node host |
| **v0.1** | 2D Core & Lifecycle | Complete migration of 1 production casual game + unit & regression tests |
| **v0.2** | UI & Game Juice | `NineSlice`, `Text2D`, `fizzjs/juice` presets; migrate 2nd game of a different genre |
| **v0.3** | Minigame Hosts | Real-device verification on WeChat & Douyin Minigames |
| **v0.4** | Theme, Poster & Single-HTML | `ThemeConfig` reskin pipeline, `PosterExporter`, single-HTML output |
| **v0.5** | AI Tooling & Templates | Official AI Skill, game templates, automated headless verification |
| **v1.0** | Stable Open-Source Release | Frozen API, complete TypeScript definitions, multi-game production proof |
| **Future** | Extensions | Optional `physics` (`matter-js` bridge) and `three` (Three.js r160+ 3D adapter) |

---

## License

[Apache-2.0](./LICENSE) © 2026 [TinyFizz](https://tinyfizz.com)
