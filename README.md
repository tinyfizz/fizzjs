<p align="center">
  <img src="https://raw.githubusercontent.com/tinyfizz/fizzjs/main/assets/fizzjs-logo.svg" alt="FizzJS" width="240" />
</p>

<h1 align="center">FizzJS</h1>

<p align="center">
  <strong>A tiny, zero-DOM, AI-friendly 2D game engine for instant casual games</strong><br />
  Write once for Web H5, Douyin Station, Douyin &amp; WeChat Minigames, and HTML5 portals. <em>(3D planned as a future extension.)</em>
</p>

<p align="center">
  <a href="https://github.com/tinyfizz/fizzjs/blob/main/README.md">English</a> |
  <a href="https://github.com/tinyfizz/fizzjs/blob/main/README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://github.com/tinyfizz/fizzjs/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache-2.0" /></a>
  <a href="#roadmap"><img src="https://img.shields.io/badge/Status-v0.0.1%20Prototype-orange.svg" alt="Status: v0.0.1 Prototype" /></a>
</p>

---

## Why FizzJS?

Shipping casual games simultaneously to **Web H5**, **Douyin Station (`dy`)**, **Douyin Minigames (`tt`)**, **WeChat Minigames (`wx`)**, **single-file HTML cards**, and **global HTML5 portals (Poki / CrazyGames / itch.io)** exposes a clear gap in the JavaScript ecosystem:

- **Raw Canvas 2D** looks flat unless every game rewrites tweens, nine-slice UI, particles, DPR typography, safe-area layout, and asset pipelines.
- **Browser-first 2D libraries** (PixiJS, Phaser, KAPLAY, LeaferJS) often rely on DOM or restricted Canvas APIs (`ownerDocument`, `Path2D`, `lineDashOffset`, frequent offscreen hit canvases) that fail strict minigame container contracts and static AST budgets.
- **Heavy editor-driven engines** (Cocos Creator, Godot, Unity) carry heavier Web cold-start payloads, store scenes in opaque editor formats that hinder AI coding workflows and rapid reskinning, and are ill-suited for single-file HTML builds.

**FizzJS** is designed around four pillars:

1. **Host-Abstracted Zero-DOM Core**: All platform primitives (frame loop, clock, image creation, viewport, safe area, visibility, pointer events) flow through an explicit `HostAdapter` interface — keeping `fizzjs/core` and `fizzjs/2d` decoupled from browsers and specific minigame SDKs.
2. **Built-in "Game Juice" (`fizzjs/juice`)**: Nine-slice PNG UI, scene-scoped spring/elastic tweens, pooled particles, camera shake, floating combo text, and high-level feedback helpers (`juice.pop`, `juice.shake`, `juice.burst`, `juice.floatText`).
3. **Ultra-Light & Modular**: Subpath exports (`fizzjs/core`, `fizzjs/2d`, `fizzjs/juice`, `fizzjs/host/*`) with tiered gzip size targets (**≤ 8 KB** minimal, **≤ 20 KB** standard Core + 2D, **≤ 35 KB** full 2D + Juice + Host).
4. **AI-Friendly & Theme-Ready**: Pure declarative JS/TS with a built-in `headless` host for automated Node.js testing and a structured `ThemeConfig` protocol for fast brand/seasonal reskinning.

> **Current Status**: FizzJS is in its RFC / Pre-v0.1 design phase. Package code, benchmarks, and platform verification suites are under active planning and upcoming implementation.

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

## Quick Preview (Target API)

```js
import { createApp, Ease } from 'fizzjs/core';
import { Scene2D, NineSlice, Sprite, Text2D } from 'fizzjs/2d';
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

## Documentation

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

[Apache-2.0](./LICENSE) © 2026 TinyFizz
