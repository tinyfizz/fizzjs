<p align="center">
  <img src="https://raw.githubusercontent.com/tinyfizz/fizzjs/main/assets/fizzjs-logo.svg" alt="FizzJS" width="240" />
</p>

<h1 align="center">FizzJS</h1>

<p align="center">
  <strong>An ultra-light, contract-safe zero-DOM, AI-native 2D casual game engine</strong><br />
  专为 <strong>AI 生成</strong> 与 <strong>受限轻游戏容器</strong>（抖音小站 / 微信与抖音小游戏 / H5 门户 / 单文件兴趣卡）打造的超轻 2D 休闲游戏引擎
</p>

<p align="center">
  <a href="https://fizzjs.tinyfizz.com"><strong>Docs &amp; Live Demo</strong></a> ·
  <a href="./README.zh-CN.md"><strong>简体中文</strong></a> ·
  <a href="./REFERENCE.md"><strong>Quick Reference</strong></a> ·
  <a href="./skills/fizzjs/SKILL.md"><strong>AI Skill</strong></a> ·
  <a href="https://tinyfizz.com">TinyFizz</a>
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache-2.0" /></a>
  <a href="#roadmap"><img src="https://img.shields.io/badge/Status-v0.1%20Architecture-orange.svg" alt="Status: v0.1 Architecture" /></a>
  <a href="./scripts/check-contracts.mjs"><img src="https://img.shields.io/badge/Core%2B2D-%3C18KB%20gzip%20source-brightgreen.svg" alt="Core+2D < 18KB gzip" /></a>
</p>

---

## Why FizzJS? (Sharp Positioning)

FizzJS is built for **two specific audiences** underserved by existing 2D engines:

1. **AI Coding Agents & AI-Driven Creators (Claude, Cursor, Antigravity, ChatGPT)**
   - **Safe-area declarative layouts (`SafeBox2D`, `Stack2D`, `Grid2D`)**: No fragile hand-calculated pixel coordinates — HUDs automatically adapt to notches, capsules, Douyin Station `avoidAreas`, and landscape/portrait flips.
   - **World vs. Fixed HUD separation (`Scene2D` + `scene.hud`)**: Camera shake and zoom move gameplay naturally while HUD overlays stay rock-steady.
   - **Built-in Game Juice (`fizzjs/juice`)**: `pop`, `shake`, `burst`, `floatText`, and `combo` eliminate "flat AI Canvas" feel in one call.
   - **Zero-browser Node.js verification (`fizzjs/host/headless`) + AI Skill**: Deterministic RNG, scoped timers/tweens, `REFERENCE.md`, `llms.txt`, and `skills/fizzjs/SKILL.md` let AI write, simulate, and verify games in milliseconds.

2. **Multi-Channel Casual Game Teams**
   - **Contract-safe zero-DOM core**: `fizzjs/core`, `fizzjs/2d`, and `fizzjs/juice` never touch `window`, `document`, `Path2D`, `lineDashOffset`, `ownerDocument`, or offscreen hit-test canvases — passing strict minigame and Douyin Station probes cleanly.
   - **One codebase, 15+ channels**: Target Web H5, single-file HTML cards, Douyin Station (`dy`), WeChat/Douyin/Kuaishou/Alipay Minigames (`wx`/`tt`/`ks`/`my`), and global H5 portals (itch.io, CrazyGames, Poki, YouTube Playables, Yandex, Telegram, Discord).
   - **Tiny, guarded footprint**: Core `6.0 KB` gzip, Core + 2D + Layout `17.8 KB` gzip, Full 2D + Juice + Web Host `20.7 KB` gzip *(measured on unminified source; even smaller when bundled/minified)*.

### Engine Selection Matrix

| Engine | Typical Footprint | Renderer | Zero-DOM / Restricted Minigame Safe | Best Fit |
| :--- | :--- | :--- | :---: | :--- |
| **Kontra.js** | ~5–15 KB | Canvas 2D | ❌ Uses DOM nodes & `getComputedStyle` | js13kGames browser micro-games |
| **LeaferJS** | ~70 KB+ core | Canvas 2D | ⚠️ Offscreen hit canvases, `clip`, `ownerDocument` | Figma-grade editors, AI infinite canvas, million-shape UI |
| **LittleJS** | ~204 KB gzip (full) | WebGL2 + C2D + 3D | ❌ Browser DOM + ZzFX runtime Web Audio | Full-featured 2D/3D web games with built-in editors |
| **KAPLAY** | ~150–250 KB+ | WebGL required | ❌ Browser DOM + WebGL required | Rapid ECS-style web game prototyping |
| **FizzJS** | **≤ 8–35 KB gzip** | **Contract-safe C2D** | ✅ **Native zero-DOM & redline-checked** | **AI-generated & multi-channel casual games (Web + Minigames + Station)** |

---

## Install

```bash
npm install fizzjs
```

## Quick Preview (Declarative Safe-Area Layout + World/HUD + Juice)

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

// World layer (responds to camera zoom & shake)
const orb = new Circle2D({ x: 360, y: 760, radius: 84, anchor: 'center', fill: '#34d399' });
scene.add(orb);

// Fixed HUD layer (immune to camera shake, automatically clears safeArea & avoidAreas)
const hud = new SafeBox2D({ mode: 'centeredBand', padding: [36, 24, 56, 24], gap: 16 });
const topBar = new Stack2D({ direction: 'row', justify: 'space-between', padding: [12, 20], fill: '#1e293b', radius: 16 });
const scoreText = new Text2D({ text: 'Score: 0', fontSize: 32, fontWeight: 'bold', fill: '#fde047' });
topBar.add(new Text2D({ text: 'Fizz Tap', fontSize: 32, fontWeight: 'bold' }), scoreText);

const playSpacer = new Rect2D({ flex: 1, fill: null }); // transparent gap passes clicks to orb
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

orb.onTap((pt) => {
  score += 10;
  scoreText.text = `Score: ${score}`;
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

## Package Architecture

```text
fizzjs
├── fizzjs/core              # App, EventBus, Rng, Ease, TimerManager, TweenManager, SafeLayout, AssetLoader/Theme
├── fizzjs/2d                # Scene2D (world + hud), Node2D, SafeBox2D, Stack2D, Grid2D, Rect2D, Circle2D, Button2D, Text2D (CJK wrap), Sprite, NineSlice, CustomNode2D, Camera2D
├── fizzjs/juice             # Deterministic dt-independent ParticlePool & createJuice presets
├── fizzjs/host/*            # web, douyin-station, headless (next: unified minigame wx/tt/ks/my)
└── skills/fizzjs/SKILL.md   # Official AI Agent skill (+ REFERENCE.md & llms.txt)
```

---

## Documentation & AI Resources

- **For AI Agents**: [skills/fizzjs/SKILL.md](./skills/fizzjs/SKILL.md) · [REFERENCE.md](./REFERENCE.md) · [llms.txt](./llms.txt) · [AGENTS.md](./AGENTS.md)
- **Online Docs**: **[fizzjs.tinyfizz.com](https://fizzjs.tinyfizz.com)**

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
| **v0.0.1** | Prototype | Core loop, Web/Douyin Station/Headless hosts, dual-scene demo |
| **v0.1** | Architecture & Layout Foundation *(Current)* | World/HUD split, `SafeBox2D`/`Stack2D`/`Grid2D`, CJK multiline `Text2D`, `Button2D`, scoped timers, deterministic RNG, contract gate, AI Skill & `REFERENCE.md` |
| **v0.2** | Minigame Host & Production Dogfooding | Unified zero-DOM `host/minigame` (`wx`/`tt`/`ks`/`my`) + audio adapter; migrate 2 distinct production casual games |
| **v0.3** | Gameplay Primitives & AI Verifier | `SpriteSheet`/`Animation`, `ObjectPool`, `Swipe` gestures, `fizzjs/testing` automated AI smoke verifier |
| **v1.0** | Stable Open-Source Release | Frozen API, complete TypeScript definitions, multi-channel production proof |

---

## License

[Apache-2.0](./LICENSE) © 2026 [TinyFizz](https://tinyfizz.com)
