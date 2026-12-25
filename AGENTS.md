# AGENTS.md — FizzJS Engineering Guide

This file defines the architecture, coding standards, formatting rules, and verification requirements for human contributors and AI agents working on **FizzJS**.

---

## 1. Project Mission & Scope

**FizzJS** is a tiny, zero-DOM, AI-friendly 2D game engine (Apache-2.0) designed for instant casual games across **Web H5**, **Douyin Station (`dy`)**, **Douyin & WeChat Minigames (`tt` / `wx`)**, **single-file HTML cards**, and **HTML5 portals** *(with 3D planned as a future Three.js extension)*.

### Four Core Pillars (Non-Negotiable)
1. **Host-Abstracted Zero-DOM Core**: Clock, frame scheduling, image creation, viewport metrics, safe area, visibility changes, and pointer events MUST be injected through `HostAdapter`. `fizzjs/core` and `fizzjs/2d` remain completely independent of browsers and specific minigame SDKs.
2. **Built-in "Game Juice" (`fizzjs/juice`)**: Nine-slice PNG UI, scene-scoped elastic/spring tweens, object-pooled particles, camera shake, floating text, and high-level feedback presets (`juice.pop`, `juice.shake`, `juice.burst`, `juice.floatText`).
3. **Ultra-Light & Tree-Shakeable**: Subpath exports (`fizzjs/core`, `fizzjs/2d`, `fizzjs/juice`, `fizzjs/host/*`) adhering to tiered gzip budgets (minimal sample `≤ 8 KB`, standard Core + 2D `≤ 20 KB`, full 2D + Juice + 1 host `≤ 35 KB`).
4. **AI-Friendly & Theme-Ready**: Pure declarative JS/TS code with a built-in `headless` host for automated Node.js gameplay regression tests, plus a standard `ThemeConfig` protocol for rapid reskinning.

### Strict Scope Boundaries
- **In Scope**: Game loop, clock, lifecycle, scoped tweens, input normalization, safe-area layout math, asset/theme loading, zero-DOM Canvas 2D scene graph, `NineSlice`, `Sprite`, `CustomNode2D`, `Text2D`, `Camera2D`, `fizzjs/juice`, and thin `HostAdapter` bridges.
- **Out of Scope**: Business monetization (ads/IAA/IAP), cloud saves, social sharing, analytics, i18n dictionaries, and channel-specific compliance flags (`channelMode`). Those belong in the consuming application's platform and build layers.

---

## 2. Repository & Module Architecture

```text
fizzjs/
├── AGENTS.md                   # Engineering guide (this file)
├── LICENSE                     # Apache-2.0
├── README.md / README.zh-CN.md # Bilingual overview
├── package.json                # Subpath exports & scripts
├── docs/
│   ├── en/                     # English documentation (source of truth)
│   └── zh-CN/                  # Simplified Chinese mirror
├── src/
│   ├── core/                   # Host-agnostic runtime (app, loop, tween, safe-layout, assets)
│   ├── 2d/                     # Zero-DOM Canvas 2D renderer & display nodes
│   ├── juice/                  # ParticlePool & high-level tactile feedback presets
│   └── host/                   # Platform adapters: web, douyin-station, headless (future: tt, wx)
├── examples/                   # Runnable multi-host demos (Web + Douyin Station)
└── tests/                      # Automated Node.js tests via fizzjs/host/headless
```

### Dependency Direction (Enforced)
- `src/core` MUST NOT import from `src/2d`, `src/juice`, or `src/host`.
- `src/2d` MAY import from `src/core` only.
- `src/juice` MAY import from `src/core` and `src/2d` only.
- `src/host/*` MAY import types/helpers from `src/core` only.
- **Zero external runtime dependencies** in `core`, `2d`, `juice`, and `host/*`.

---

## 3. Language & Documentation Rules

- **All source code MUST be written in English**: identifiers, file names, inline comments, JSDoc, error messages, test descriptions, and commit messages.
- **Documentation**: `docs/en/` is the canonical English reference. When changing public APIs or architecture, update `docs/en/` first and keep `docs/zh-CN/` synchronized.
- **License Header**: Public entry files should retain a concise Apache-2.0 notice (`// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.`).

---

## 4. Coding Standards & Formatting

- **Module System**: Pure standard ES Modules (`"type": "module"`), explicit `.js` extensions on all relative imports (so files run directly in browsers, Douyin Station, and Node.js without mandatory bundling).
- **Formatting**:
  - 2-space indentation, LF line endings, trailing newline at EOF.
  - Single quotes for strings (`'...'`), semicolons required, trailing commas in multiline objects/arrays.
  - Prefer `const` over `let`; never use `var`.
  - Keep functions small, cohesive, and free of hidden global mutable state.
- **Naming Conventions**:
  - Files: `kebab-case.js` (e.g., `nine-slice.js`, `safe-layout.js`, `douyin-station.js`).
  - Classes & Interfaces: `PascalCase` (e.g., `Scene2D`, `TweenManager`, `HostAdapter`).
  - Functions, methods, variables: `camelCase`.
  - Constants: `UPPER_SNAKE_CASE`.
- **Lifecycle & Memory Hygiene**:
  - Every `App`, `Scene2D`, `Node2D`, `TweenManager`, and `HostAdapter` MUST support clean teardown (`destroy()` / `dispose()` / `unsubscribe()`).
  - Never create global singleton tween/timer lists that leak across scenes or multiple `App` instances.
  - Minimize temporary object allocations inside per-frame `update()` and `render()` hot paths.

---

## 5. Zero-DOM & Canvas 2D Contract Rules (Mandatory)

To pass restricted minigame hosts (including `douyin-interact-bridge-cli check` with Node container probe), code inside `src/core`, `src/2d`, and `src/juice` **MUST NEVER**:

1. Access `window`, `document`, `HTMLElement`, `Image`, or `requestAnimationFrame` directly — always go through `HostAdapter`.
2. Write to `ctx.lineDashOffset` (denied by Douyin SDK contract).
3. Use `Path2D` or mutate `CanvasRenderingContext2D.prototype`.
4. Read `canvas.ownerDocument` or `canvas.parentElement`.
5. Use non-contract pointer properties such as `event.canvasX` or `event.canvasY`.
6. Use unsupported advanced `globalCompositeOperation` blend modes (stick to `source-over` and `lighter`).
7. Allocate offscreen canvases continuously across frames (never use offscreen hit-test canvases; use math-based hit testing).

---

## 6. Bundle Budgets & Verification Checklist

### Tiered Gzip Budgets (Target)
- Minimal runnable sample (`core` + basic `2d`): **≤ 8 KB** gzip
- Standard `core` + `2d`: **≤ 20 KB** gzip
- Full `2d` + `juice` + 1 host adapter: **≤ 35 KB** gzip

### Required Checks Before Finishing Any Change
1. Run `npm test` (`node --test`) and ensure all unit + headless gameplay tests pass.
2. Verify bundle gzip sizes remain within budget.
3. For changes touching `core`, `2d`, `juice`, or `host/douyin-station`, run `douyin-interact-bridge-cli check examples/douyin-station-demo --json` (with Node in `PATH` so the container probe runs) and confirm **0 errors**.
4. Keep `src/*.d.ts` type definitions and `docs/` in sync with any public API change.
