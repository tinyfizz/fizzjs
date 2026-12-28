---
name: fizzjs
description: Build contract-safe, zero-DOM 2D casual games with FizzJS using declarative safe-area layouts (SafeBox2D, Stack2D, Grid2D), World/HUD separation, built-in Game Juice, and deterministic headless verification.
---

# FizzJS Game Development Skill

Use this skill whenever creating, modifying, porting, or testing a 2D casual game built with **FizzJS**.

## 1. Core Mental Model (Follow Strictly)

1. **Zero DOM in Gameplay & UI**:
   - Never touch `window`, `document`, `HTMLElement`, `new Image()`, `new Audio()`, `localStorage`, `requestAnimationFrame`, or `setTimeout`/`setInterval` inside scenes.
   - Always go through `app.assets`, `scene.timers` (`scene.after` / `scene.every`), `scene.tweens`, `app.rng`, and `HostAdapter`.
   - Use **`app.replaceScene(next)`** (or `app.mount(next, { disposePrev: true })`) when discarding old scenes, **`node.track()` / `node.onDestroy()`** for node-owned cleanup, and **`scene.trackMount()`** for mount-scoped subscriptions so reusable scenes stay leak-free.
   - External RAF loops should call **`app.update(dtMs)`** and **`app.render()`** separately (avoiding double renders) and **`app.pause()`** on hide. Use **`app.cancelPointers(true)`** before replacing a board during a gesture.
2. **Separate World from Fixed HUD**:
   - Put gameplay objects (boards, characters, targets, world particles) on **`scene`** — they respond to `scene.camera.zoom`, `offset`, and `shake`.
   - Put scores, headers, modals, and action buttons on **`scene.hud`** inside a **`SafeBox2D`** — they stay rock-steady during screen shake and automatically clear notches, capsules, and Douyin Station `avoidAreas`.
3. **Layout First, Never Hardcode UI Pixel Coordinates**:
   - Use **`SafeBox2D`** (`mode: 'centeredBand'` for Douyin Station / portrait feeds, or `'safe'` for standard safe areas) as the HUD root.
   - Use **`Stack2D`** (`direction: 'column' | 'row' | 'overlay'`, `gap`, `padding`, `align`, `justify`) with `flex: 1` spacers for top/middle/bottom structure.
   - Use **`Grid2D`** (`columns`, `gap`) for card bars, level grids, skill decks, or shop shelves.
   - Layout containers are **hit-transparent** by default (empty space passes clicks to gameplay underneath) and **auto-collapse** `visible = false` children.
4. **Always Add Game Juice**:
   - Wire `const juice = createJuice(scene)` on every interactive scene.
   - On every meaningful tap/match/hit, combine at least 2 feedbacks: `juice.pop(node)`, `juice.burst(pt)`, `juice.floatText(pt, '+10')`, `juice.shake(scene.camera)`, or `juice.combo(count, pt)`.
   - Use `anchor: 'center'` on interactive buttons/targets so `juice.pop()` bounces symmetrically.
5. **CJK-Safe Multiline Text**:
   - Use `Text2D` with `wrap: true` (and optional `maxLines`) inside `Stack2D` / `SafeBox2D` — it automatically wraps Chinese by character and English by word to the container width.
   - For single-line HUD badges/buttons, use `autoFit: true` + `maxWidth` so long localized strings shrink proportionally instead of overflowing or squashing.
6. **Hardware-Adaptive Sizing (`dp`, `sizeClass`, `app.metrics`)**:
   - Never guess raw design pixels for typography or touch targets across different design widths (`390` vs `720`) or screen sizes (compact Douyin Feed vs full Detail vs Tablet).
   - Use **`app.dp(pt)`** (or `layout.dp(pt)`) to convert comfortable logical pt (e.g. `app.dp(16)` body text, `app.dp(52)` button height) into exact design coordinates regardless of `designWidth` or device DPR.
   - Read **`app.layout.sizeClass`** (`'compact' | 'regular' | 'wide'`) instead of hardcoding `isDetail` ternaries.
   - Use **`app.metrics`** (`titleSize`, `headingSize`, `bodySize`, `captionSize`, `minFontSize`, `buttonHeight`, `buttonFontSize`, `badgeFontSize`, `gap`, `padding`, `radius`, mutable `uiScale`) — `Text2D`, `Button2D`, `Badge2D`, and `Toast2D` automatically adopt `app.metrics` whenever `fontSize`/`height` is omitted.
7. **Visual Craft & Casual Game Copy Rules (Avoid "Generic Dark Box" AI UI)**:
   - **Theme-Matched Surfaces**: Never default to dark-navy translucent boxes for every game. Use `radial` gradient backdrops (e.g., velvet casino green for card games, warm cream paper for workplace sims), high-contrast solid white elevated cards (`fill: '#ffffff'`, dark ink `#0f172a`), dashed play mats (`dash: [10, 8]`), and 3D tactile buttons (`depth: 6, depthColor: '...'`).
   - **Compact Single-Row Top Bar**: Keep HUD headers compact (~44–50pt single row of pills/hearts/scores) so 80%+ of screen height belongs to gameplay.
   - **Rich Interactive Buttons**: Use `Button2D` with `subtitle`, `icon`, `trailingBadge`, and `depth` for dual-line action buttons and option cards instead of cramming title + description into one long string.
   - **Punchy Copy & Big Reading Type**: For text-driven casual games, keep prompts short (1–2 crisp lines, ≤ 24 CJK chars) and render primary copy generously (`app.metrics.headingSize` / `app.dp(20)`+) so players relax rather than squint.

---

## 2. Canonical Portrait Casual Game Template

```js
import { createApp } from 'fizzjs/core';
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

export function createGameScene(app) {
  const scene = new Scene2D({
    background: {
      type: 'linear',
      stops: [
        { offset: 0, color: '#14172b' },
        { offset: 1, color: '#0b0d18' },
      ],
    },
  });

  const juice = createJuice(scene);
  let score = 0;

  // 1. World layer (affected by camera shake/zoom)
  const target = new Circle2D({
    x: 360,
    y: 760,
    radius: 84,
    anchor: 'center',
    fill: '#34d399',
    stroke: '#a7f3d0',
    strokeWidth: 6,
  });
  scene.add(target);

  // 2. Fixed HUD layer (immune to camera shake, respects SafeArea + AvoidAreas)
  const hud = new SafeBox2D({
    mode: 'centeredBand',
    padding: [36, 24, 48, 24],
    gap: 16,
    align: 'stretch',
  });

  const topBar = new Stack2D({
    direction: 'row',
    justify: 'space-between',
    align: 'center',
    padding: [14, 20],
    fill: 'rgba(30, 41, 59, 0.85)',
    radius: 18,
  });

  const title = new Text2D({ text: 'Fizz Tap', fontSize: 30, fontWeight: 'bold' });
  const scoreText = new Text2D({ text: '0', fontSize: 34, fontWeight: 'bold', fill: '#fde047' });
  topBar.add(title, scoreText);

  const playWindowSpacer = new Rect2D({ flex: 1, fill: null });

  const actionGrid = new Grid2D({ columns: 2, gap: 14 });
  const boostBtn = new Button2D({
    text: 'Fever x2',
    height: 88,
    fill: '#f97316',
    pressedFill: '#ea580c',
    radius: 22,
    onTap: () => juice.pop(boostBtn),
  });
  const resetBtn = new Button2D({
    text: 'Reset',
    height: 88,
    fill: '#334155',
    pressedFill: '#1e293b',
    radius: 22,
    onTap: () => {
      score = 0;
      scoreText.text = '0';
      juice.pop(resetBtn);
    },
  });
  actionGrid.add(boostBtn, resetBtn);

  target.onTap((pt) => {
    score += 10;
    scoreText.text = String(score);
    juice.pop(target);
    juice.burst(pt);
    juice.floatText(pt, '+10');
    juice.shake(scene.camera, 6, 120);
  });

  hud.add(topBar, playWindowSpacer, actionGrid);
  scene.hud.add(hud);
  return scene;
}
```

---

## 3. Canvas 2D & Restricted Container Redlines (Never Violate)

- **No DOM/BOM** in game scenes: no `window`, `document`, `Image`, `Audio`, `localStorage`, `requestAnimationFrame`.
- **No forbidden Canvas APIs**: no `Path2D`, no `ctx.roundRect`, no `ctx.clip()`, no `ctx.lineDashOffset`, no `canvas.ownerDocument`, no advanced `globalCompositeOperation` blend modes, no per-frame offscreen canvases.
- **Portable asset formats** (intersection of Web + Douyin Station + WeChat/Douyin Minigames):
  - Images: `.png` / `.jpg` only (no `.webp`).
  - Audio: `44.1 kHz .mp3` only (no `.ogg`, no runtime Web Audio synthesis).
  - Fonts: system fonts or `.ttf` (no `.woff2`).
  - Paths: relative paths (`./assets/...`), never root-relative `/assets/...`.

---

## 4. Mandatory Headless Verification Workflow

Before considering any generated FizzJS game complete, verify it in Node.js with `createHeadlessHost`:

```js
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createGameScene } from './scene.js';

const host = createHeadlessHost({
  width: 390,
  height: 844,
  dpr: 2,
  safeArea: {
    safeArea: { left: 0, top: 44, right: 390, bottom: 810 },
    avoidAreas: [{ left: 320, top: 380, right: 390, bottom: 720 }],
  },
});

const app = createApp({ host, designWidth: 720, designHeight: 1560, seed: 1 });
app.mount(createGameScene(app));
app.start();

// 1. Confirm first frame renders draw commands without errors
host.advanceFrame(16.67);
assert.ok(host.ctx.ops.length > 0);

// 2. Simulate tap on gameplay target or HUD buttons via tapNode / swipeNode
import { tapNode, swipeNode } from 'fizzjs/host/headless';
tapNode(app, target);
host.advanceFrame(32);

// 3. Simulate 300 frames (~5s) to ensure zero crashes or runaway leaks
for (let i = 0; i < 300; i++) host.advanceFrame(16.67);

// 4. Confirm clean teardown
app.destroy();
```

---

## 5. On-Demand Subpaths (Import Only What Your Genre Needs)

Keep game bundles fast by importing optional zero-DOM subpaths only when needed:
- `fizzjs/ui`: `Badge2D`, `IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D` — zero-DOM casual UI kit (pill badges, icon+subtitle+badge buttons, click-blocking modals, inline multi-color text, auto-fading toasts).
- `fizzjs/grid`: `GridBoard` — 2D board model (`swap`, `neighbors4`/`neighbors8`, `findMatches`, `collapseGravity`, `cellToDesign`/`designToCell`) for match-3, Gomoku, 2048, Minesweeper, puzzles.
- `fizzjs/fsm`: `createStateMachine` — deterministic game-loop FSM (`title` → `playing` → `gameover`) with `allow` guards and `elapsedMs`.
- `fizzjs/input`: `createInput(app.host)` — pure keyboard (`WASD`/arrows) and W3C gamepad input (zero 2D dependency).
- `fizzjs/input/2d`: `VirtualJoystick2D`, `DPad2D` — zero-DOM virtual touch controls.
- `fizzjs/storage`: `createStorage(app.host, { namespace })` — cross-host persistence (`localStorage` / `*StorageSync` / memory).
- `fizzjs/dnd`: `createDropZone`, `makeDraggable` — drag lift, zone hover, center snap, tween return.
- `fizzjs/physics`: `aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`, `resolveCircleCollision`, `createObjectPool`.
- `fizzjs/audio-synth`: `createAudioSynth`, `createMetronome`, `noteToFreq` — Web Audio procedural synth & BPM clock (not for Douyin Station).
- `fizzjs/i18n`: `createI18n`, `SUPPORTED_LOCALES` — 7-language interpolation & fallback chain.
- `fizzjs/host/web` & `fizzjs/host/headless`: standard browser host & deterministic headless test host (`tapNode`, `swipeNode`, `getNodeCenterScreen`).
- Official host extension `@tinyfizz/fizzjs-host-minigame`: `createMinigameHost` (`wx`/`tt`/`TTMinis.game`/`ks`/`my`) and `@tinyfizz/fizzjs-host-minigame/douyin-station` (`createDouyinStationHost`, `createStationBridgeHost`).
- Built-in `fizzjs/2d` & `fizzjs/juice`: `ProgressBar2D` (gradient fill), `Node2D.onSwipe`, `Node2D.blendMode` (`'source-over' | 'lighter'`), `buildLinearGradient`, `drawRoundedRectPath`, `drawBoxSurface` (`gloss` + gradient `fill`), `Scene2D({ clear: false, background: 'transparent' | { type: 'image', image } })`, global `createApp({ fontFamily, renderer })`, plus `juice.confetti`, `juice.countUp`, `juice.pulse`.

---

## 6. Official Extensions & Third-Party SDK Selection (For AI & Humans)

FizzJS stays ultra-tiny by design. Follow this exact decision order when a game needs capabilities beyond built-in subpaths:
1. **Official zero-DOM extension packs** (all-channel safe, including Douyin Station & WeChat/Douyin Minigames):
   - `@tinyfizz/fizzjs-motion`: `SpringManager` / `createSpringManager()`, `squashStretch()`, `createMicroMotion()`, `SpriteAnimator`, `Paperdoll2D extends Node2D`.
   - Use `@tinyfizz/fizzjs-rig` for layered skeletal characters. Build a `Rig2D` with `Bone2D` attachments or use `createRigFromManifest(manifest, resolvePart)`. Add the rig to the scene once. Register controllers with `rig.use()` for automatic updates and disposal. `PosePlayer` runs before `SpringFollow`, `LookAt2D`, and `BlinkController`. Use `createWalkClip`, `createRunClip`, `createJumpClip`, or `createStrikeClip` for common actions.
   - `@tinyfizz/fizzjs-effects`: `createHitStop(app)` (auto-wired to unscaled `beforeTick`), zero-GC `Trail2D extends Node2D`, `ScreenFX2D extends Node2D`, `createOffscreenMask()`, `LiquidSurface2D`. Use `SpriteParticlePool.clearParticles()`, `Shockwave2D.clearRings()`, `LightBurst2D.clearPulse()`, and `SpeedLines2D.clearLines()` on the corresponding instances to reset effects. The inherited `clear()` detaches children.
2. **Pure-JS logic libraries (import directly — no bridge needed)**:
   - A* pathfinding, simplex noise, seeded math, puzzle solvers, deck/poker evaluators.
3. **Heavy third-party SDKs (connect via `app.on('beforeTick' | 'afterFixedUpdate' | 'afterUpdate' | 'afterRender')` + `app.track()` / `scene.track()` / `node.onDestroy()`)**:
   - **2D Rigid-Body Physics (`matter-js` / `planck`)**: Great for Web / Poki / CrazyGames with `fixedStepMs: 16.67` + `afterFixedUpdate`. **Warning**: full `matter-js` fails Douyin Station static checks (`oncontextmenu` / `onselectstart`); for strict zero-DOM targets prefer `fizzjs/physics` unless using a verified stripped subset.
   - **3D / WebGL (`three` / `pixi.js`)**: Use dual-canvas (WebGL world + transparent FizzJS safe-area HUD driven via `app.update(dtMs)` + `app.render()`). Suitable for Web / H5 portals, not strict C2D-only containers.
4. **Out of scope (do NOT force FizzJS here)**:
   - Heavy 3D open-world/FPS games (use Three.js / Godot / Unity) or million-shape infinite canvas editors (use LeaferJS).

---

## 7. How to Look Up APIs (Docs First, Types/Source Only on Edge Cases)

1. **Read `SKILL.md` and `REFERENCE.md` first** — they cover 95%+ of daily game authoring without loading engine internals into context.
2. **Never guess undocumented options or method names.** If you hit an edge case, subtle layout/physics behavior, or a runtime error, inspect the exact subpath's `src/<module>/index.d.ts` first, and only read the specific `.js` file if needed to verify behavior.
