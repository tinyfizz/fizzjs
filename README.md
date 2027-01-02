<p align="center">
  <img src="https://raw.githubusercontent.com/tinyfizz/fizzjs/main/assets/fizzjs-logo.svg" alt="FizzJS" width="240" />
</p>

<h1 align="center">FizzJS</h1>

<p align="center">
  <strong>A ≤ 35 KiB, AI-ready 2D casual game engine that boots fast and tests in Node.js</strong><br />
  Build instant 2D games in JavaScript for browsers, mobile WebViews, and minigame hosts — with safe-area HUDs, built-in game juice, and optional skeletal animation.
</p>

<p align="center">
  <a href="https://fizzjs.tinyfizz.com"><strong>Docs &amp; Live Demo</strong></a> ·
  <a href="./README.zh-CN.md"><strong>简体中文</strong></a> ·
  <a href="./REFERENCE.md"><strong>Quick Reference</strong></a> ·
  <a href="./skills/fizzjs/SKILL.md"><strong>AI Skill</strong></a> ·
  <a href="https://tinyfizz.com">TinyFizz</a>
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
  <a href="./scripts/check-contracts.mjs"><img src="https://img.shields.io/badge/Core%2B2D-%E2%89%A426KiB%20gzip%20source-brightgreen.svg" alt="Core+2D ≤ 26 KiB gzip" /></a>
</p>

---

## Why FizzJS? (Sharp Positioning)

FizzJS is built for **two specific audiences** underserved by existing 2D engines:

1. **AI Coding Agents & AI-Driven Creators (Claude, Cursor, Antigravity, ChatGPT)**
   - **Safe-area declarative layouts (`SafeBox2D`, `Stack2D`, `Grid2D`) + hardware-adaptive sizing (`app.dp`, `sizeClass`, `app.metrics`)**: No fragile hand-calculated pixel coordinates or tiny mobile fonts — HUDs automatically adapt to notches, system bars, compact vs full vs tablet viewports, host `avoidAreas`, and device DPR.
   - **World vs. Fixed HUD separation (`Scene2D` + `scene.hud`)**: Camera shake and zoom move gameplay naturally while HUD overlays stay rock-steady.
   - **Built-in Game Juice (`fizzjs/juice`)**: `pop`, `shake`, `burst`, `floatText`, and `combo` eliminate "flat AI Canvas" feel in one call.
   - **[2D character animation](./docs/en/character-animation.md)** with the optional `@tinyfizz/fizzjs-rig` package supports layered sprites, vector characters, clip blending, spring motion, gaze and blinking. Budget extensions and artwork separately.
   - **Zero-browser Node.js verification (`fizzjs/host/headless`) + AI Skill**: Deterministic RNG, scoped timers/tweens, `REFERENCE.md`, `llms.txt`, and `skills/fizzjs/SKILL.md` let AI write, simulate, and verify games in milliseconds.

2. **Instant Web, Mobile WebView & Multi-Channel Casual Game Teams**
   - **Tiny footprint & instant startup**: Bundle budgets cap gzipped source at 9 KiB for core, 26 KiB with 2D, and 35 KiB with juice and the Web host (`npm run check`) — ideal for mobile WebViews, iframes, playable ads, and web game portals. Use `fizzjs/input` for keyboard and gamepad support and `fizzjs/input/2d` for on-screen controls.
   - **Contract-safe zero-DOM core**: `fizzjs/core`, `fizzjs/2d`, and `fizzjs/juice` never touch `window`, `document`, `Path2D`, `lineDashOffset`, `ownerDocument`, or offscreen hit-test canvases — keeping browser/WebView overhead minimal and passing strict minigame probes cleanly.
   - **Portable host architecture**: Swap `HostAdapter` without rewriting gameplay logic — from browsers and headless Node.js to restricted minigame hosts (TikTok Minis, WeChat, Douyin, and more). Check [platform compatibility](./docs/en/platform-compatibility.md) for verification status.

### Engine Selection Matrix

| Engine | Typical Footprint | Renderer | Zero-DOM / Restricted Minigame Safe | Best Fit |
| :--- | :--- | :--- | :---: | :--- |
| **FizzJS** | **core + 2d + juice + web ≤ 28 KiB min+gzip** | **Contract-safe C2D** | ✅ **Native zero-DOM & redline-checked** | **Cross-platform 2D games with interactive characters** |
| **KAPLAY** | ~60–80 KB min+gzip | WebGL required | ❌ Browser DOM + WebGL required | Rapid ECS-style web game prototyping |
| **Kontra.js** | ~5–10 KB min+gzip | Canvas 2D | ❌ Uses DOM nodes & `getComputedStyle` | js13kGames browser micro-games |
| **LeaferJS** | ~70 KB+ min+gzip (core) | Canvas 2D | ⚠️ Offscreen hit canvases, `clip`, `ownerDocument` | Figma-grade editors, AI infinite canvas, million-shape UI |
| **LittleJS** | ~26–29 KB (2D) / ~165 KB+ (full) min+gzip | WebGL2 + C2D + 3D | ❌ Browser DOM + ZzFX runtime Web Audio | Full-featured 2D/3D web games with built-in editors |

---

## Install

```bash
npm install fizzjs
```

[Choose modules and external renderers](./skills/fizzjs/references/extensions.md) or inspect the [capability catalog](./skills/fizzjs/assets/extensions.json). Use `fizzjs/core` with `renderer: 'none'` for simulation-only projects. Build a separate entry per target.

Install the project skill with `node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs`. See [the skill](./skills/fizzjs/SKILL.md) for JSON diagnostics. In a checkout, run `npx --no-install playwright-core install chromium` then `npm run test:browser` for six-language visual and input regression. Compare multiple benchmark reports with `npm run perf:trend -- before.json after.json`.

[Try the red panda studio](https://fizzjs.tinyfizz.com/character-slots/?lang=en) or [copy the layered PNG example](./skills/fizzjs/references/character-slots.md). Run `npm run check:character` to verify the sample. For your copied rig add `-- --entry ./character-slots/scene.mjs --json` and verify the reported paths.

Run `npm run benchmark` for frame timing and `npm run check:perf` for operation and retained heap budgets. Run `npm run test:consumer-browser` with Chromium to verify a modified template from installed tarballs. See [benchmark methodology](./skills/fizzjs/references/performance.md). The gallery supports live switching between six languages.

Explore [ten playable starters](./skills/fizzjs/references/templates.md). Run `npm run check:games -- merge` to verify one game or omit the ID to test all ten. See [common fixes](./skills/fizzjs/references/troubleshooting.md).

From a checkout, run `npm ci` and `npm run verify` to check the core, extensions, architecture contracts and size limits. Verification also installs all six local tarballs offline into a temporary project and tests public imports and strict TypeScript usage. Use `npm run build:site` to build the documentation site.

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
fizzjs                                   # Core zero-DOM engine (zero runtime deps)
├── fizzjs/core                          # App, EventBus, Rng, Ease, TimerManager, TweenManager, SafeLayout, AssetLoader/Theme, createScope
├── fizzjs/2d                            # Scene2D (world + hud), Node2D (+ onSwipe, track/onDestroy, destroyed), SafeBox2D, Stack2D, Grid2D, Rect2D, Circle2D, Button2D, ProgressBar2D, Text2D (CJK wrap), Sprite, NineSlice, CustomNode2D, Camera2D
├── fizzjs/juice                         # Deterministic dt-independent ParticlePool & createJuice presets
├── fizzjs/extensions                    # createMountScope, createSimulationStep
├── fizzjs/input                         # On-demand pure keyboard (WASD/arrows) & W3C gamepad mapper (zero 2D dep)
├── fizzjs/input/2d                      # On-demand touch controls: VirtualJoystick2D & DPad2D
├── fizzjs/storage                       # On-demand namespaced cross-host persistence
├── fizzjs/dnd                           # On-demand drag-and-drop, drop zones, center snap & tween return
├── fizzjs/geometry                      # Opt-in vectors, affine transforms, regions and curves
├── fizzjs/physics                       # On-demand 2D overlaps, gravity/bounce integration, trajectory prediction & stack balance
├── fizzjs/audio-synth                   # On-demand zero-copyright Web Audio synth & deterministic BPM metronome
├── fizzjs/i18n                          # On-demand 7-language interpolation & fallback chain
├── fizzjs/ui                            # On-demand zero-DOM UI kit: Badge2D, IconButton2D, Modal2D, RichText2D, Toast2D
├── fizzjs/grid                          # On-demand 2D GridBoard (match-3, gravity collapse, neighbors, cell↔design coords)
├── fizzjs/fsm                           # On-demand game-loop finite state machine (createStateMachine)
├── fizzjs/host/web                      # Standard Web H5 HostAdapter
├── fizzjs/host/headless                 # Deterministic Node.js testing HostAdapter (+ tapNode/swipeNode)
└── skills/fizzjs/SKILL.md               # Official AI Agent skill (+ REFERENCE.md & llms.txt)

Official Workspace Extensions (@tinyfizz/*)
├── @tinyfizz/fizzjs-rig                 # Rig2D, Bone2D, PosePlayer, createRigFromManifest, SpringFollow, LookAt2D, BlinkController
├── @tinyfizz/fizzjs-motion              # SpringManager (analytical), squashStretch, createMicroMotion, SpriteAnimator, Paperdoll2D
├── @tinyfizz/fizzjs-effects             # createHitStop, Trail2D, ScreenFX2D, createOffscreenMask, SpriteParticlePool, Shockwave2D, LiquidSurface2D, LightBurst2D, SpeedLines2D
├── @tinyfizz/fizzjs-vector              # VectorDoc, Canvas 2D, SVG
├── @tinyfizz/fizzjs-map                 # TileMap2D, viewport culling, dynamic tiles, markers & AABB tile collision
├── @tinyfizz/fizzjs-navigation          # Zero-GC Grid A*, NavMesh A* + Funnel smoothing & weighted graph search
└── @tinyfizz/fizzjs-host-minigame       # WeChat/Douyin/TikTok/Kuaishou/Alipay Minigame & ./douyin-station, ./xiaohongshu HostAdapters
```

---

### [WebHost safe areas](./docs/en/api-design.md)

WebHost accepts safe-area snapshots, resolvers and subscriptions. Use host-minigame 0.4.0 with fizzjs 0.10.0 for the Xiaohongshu WebView example. Check capsule avoidance on devices.

### Optional extensions

Choose Rig 0.3.0, Motion 0.3.0, Effects 0.4.0, Vector 0.2.0, Map 0.1.0, Navigation 0.1.0 and Host Minigame 0.4.0 as needed. All seven require `fizzjs >=0.10.0 <0.11.0`. Upgrade installed extensions together with the SDK.

Vector 0.2.0 uses `fizzjs/geometry`, fixes rotated ellipse screentones, SVG whitespace and tiny positive arc radii, and preserves both drawing and restoration errors.

## Documentation & AI Resources

- **For AI Agents**: [skills/fizzjs/SKILL.md](./skills/fizzjs/SKILL.md) · [REFERENCE.md](./REFERENCE.md) · [llms.txt](./llms.txt) · [AGENTS.md](./AGENTS.md)
- **Changelog**: [CHANGELOG.md](./CHANGELOG.md)
- **Online Docs**: **[fizzjs.tinyfizz.com](https://fizzjs.tinyfizz.com)**

| Topic | English | 简体中文 |
| :--- | :--- | :--- |
| Documentation Home | [docs/en/index.md](./docs/en/index.md) | [docs/zh-CN/index.md](./docs/zh-CN/index.md) |
| Architecture & Design | [docs/en/architecture.md](./docs/en/architecture.md) | [docs/zh-CN/architecture.md](./docs/zh-CN/architecture.md) |
| Getting Started | [docs/en/getting-started.md](./docs/en/getting-started.md) | [docs/zh-CN/getting-started.md](./docs/zh-CN/getting-started.md) |
| 2D character animation | [docs/en/character-animation.md](./docs/en/character-animation.md) | [docs/zh-CN/character-animation.md](./docs/zh-CN/character-animation.md) |
| API Specification | [docs/en/api-design.md](./docs/en/api-design.md) | [docs/zh-CN/api-design.md](./docs/zh-CN/api-design.md) |
| Official Extensions | [docs/en/extensions.md](./docs/en/extensions.md) | [docs/zh-CN/extensions.md](./docs/zh-CN/extensions.md) |
| Platform Compatibility & Contracts | [docs/en/platform-compatibility.md](./docs/en/platform-compatibility.md) | [docs/zh-CN/platform-compatibility.md](./docs/zh-CN/platform-compatibility.md) |

---

## License

[Apache-2.0](./LICENSE) © 2026 [TinyFizz](https://tinyfizz.com)
