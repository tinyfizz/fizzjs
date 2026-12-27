# AGENTS.md — FizzJS Engineering Guide & Positioning Law

This file defines the sharpened positioning, non-negotiable architectural pillars, extension contracts, coding standards, and verification gates for human contributors and AI agents working on **FizzJS**.

---

## 1. Sharpened Positioning & Ecosystem Wedge

**FizzJS** is an **ultra-light, contract-safe zero-DOM, AI-native 2D casual game engine** (Apache-2.0) built specifically for **AI-assisted game creation** and **multi-channel restricted instant-game runtimes**:
- **Web H5 & Single-File HTML Cards** (Douyin AI Workshop, itch.io, CrazyGames, Poki, YouTube Playables, Yandex, Telegram Mini Apps, Discord Activities)
- **Restricted Zero-DOM Containers** (Douyin Station `dy`, WeChat/Douyin/Kuaishou/Alipay Minigames `wx`/`tt`/`ks`/`my`)

### Target Audience Priority
1. **P0 — AI Coding Agents & AI-Driven Game Creators** (Claude, Cursor, Antigravity, ChatGPT): Need concise, declarative JS APIs, safe-area layout containers (no fragile absolute-pixel math), built-in game feel (`fizzjs/juice`), scoped automatic cleanup, and deterministic Node.js headless testing.
2. **P1 — Multi-Platform Casual Game Teams**: Need a single zero-DOM Canvas 2D codebase that clears strict minigame static/container probes with 0 errors and supports fast reskinning via `ThemeConfig`.

### Anti-Positioning (What FizzJS Deliberately Does NOT Try to Be)
- **Not a Figma-grade infinite-canvas editor or million-shape vector renderer** (use LeaferJS for that).
- **Not a WebGL-mandatory or 200 KB+ 2D/3D all-in-one engine** (use LittleJS, KAPLAY, PixiJS, or Three.js directly for those).
- **Not a monetization, ad-network, or social-SDK wrapper** (ads/IAA/IAP, cloud saves, sharing, i18n dictionaries, and channel compliance switches belong in the consuming application's platform layer, e.g., `@tinyfizz/platform`).

---

## 2. Five Non-Negotiable Architecture Pillars

1. **Contract-Safe Zero-DOM Core (`HostAdapter`)**:
   Clock, frame scheduling, image creation, optional audio, viewport metrics, safe area, visibility, mute changes, and pointer events MUST enter via `HostAdapter`. `src/core`, `src/2d`, and `src/juice` MUST NEVER touch browser DOM/BOM or restricted Canvas 2D APIs.
2. **World vs. Fixed HUD Separation (`Scene2D` + `scene.hud`)**:
   World nodes live on `Scene2D` and follow `camera.zoom` / `offset` / `shake`. Fixed UI/HUD nodes live on `scene.hud`, render above world without camera transform, and receive hit-testing first in design coordinates.
3. **Safe-Area-First Declarative Layout (`SafeBox2D`, `Stack2D`, `Grid2D`)**:
   All nodes implement the uniform dirty-layout & measure protocol (`markLayoutDirty()` → `_measure(ctx, maxWidth)` → `_layout(ctx, safeLayout)`). Layout containers MUST:
   - Collapse `visible === false` children (zero size, zero gap);
   - Pass pointer events through empty gaps/padding by default (`interactive = false`);
   - Position children respecting each child's `anchor` (so `anchor: 'center'` buttons animate symmetrically with `juice.pop` inside layouts);
   - Re-layout automatically on `app` `resize` and `safeAreaChange` events.
4. **Scoped Automatic Lifecycle & Determinism**:
   Never use raw `setTimeout`/`setInterval` or global mutable tween/timer lists. Use `scene.tweens` and `scene.timers` (`scene.after` / `scene.every`), which auto-clear on `onUnmount()`/`dispose()`. Support deterministic `createRng(seed)`, optional `fixedStepMs`, `app.timeScale`, and `fizzjs/host/headless` for zero-browser automated tests.
5. **Strict Package Footprint & Tree-Shaking**:
   Zero external runtime dependencies. Subpath exports (`fizzjs/core`, `fizzjs/2d`, `fizzjs/juice`, `fizzjs/host/*`) enforced by `scripts/check-contracts.mjs`.

---

## 3. Repository & Dependency Architecture

```text
fizzjs/
├── AGENTS.md                   # Engineering guide & positioning law (this file)
├── REFERENCE.md                # Single-file API & contract cheat sheet for humans & LLMs
├── llms.txt                    # Standard LLM discovery index
├── skills/fizzjs/SKILL.md      # Official AI Agent skill for building FizzJS games
├── docs/
│   ├── en/                     # Canonical English documentation
│   └── zh-CN/                  # Simplified Chinese mirror
├── src/
│   ├── core/                   # App, EventBus, Rng, Ease, TimerManager, TweenManager, SafeLayout, AssetLoader, Scope
│   ├── 2d/                     # Scene2D (world+hud), Node2D, Layout (SafeBox2D/Stack2D/Grid2D), Rect2D, Circle2D, Button2D, ProgressBar2D, Text2D, Sprite, NineSlice, CustomNode2D, Camera2D
│   ├── juice/                  # ParticlePool (deterministic, dt-independent) & createJuice feedback presets
│   ├── input/                  # Pure keyboard/gamepad (index.js) + 2D touch controls (controls.js -> fizzjs/input/2d)
│   ├── ui/ dnd/ grid/ fsm/ physics/ storage/ i18n/ audio-synth/  # On-demand zero-DOM toolkits
│   └── host/                   # Standard platform adapters: web, headless
├── packages/                   # Official optional workspace packages (@tinyfizz/fizzjs-*)
│   ├── motion/                 # @tinyfizz/fizzjs-motion (SpringManager, squashStretch, Paperdoll2D)
│   ├── effects/                # @tinyfizz/fizzjs-effects (HitStop, Trail2D, ScreenFX2D, OffscreenMask)
│   └── host-minigame/          # @tinyfizz/fizzjs-host-minigame (wx/tt/TTMinis/ks/my + ./douyin-station)
├── scripts/
│   ├── link-local.mjs          # Offline local workspace linker
│   ├── check-contracts.mjs     # Recursive zero-DOM scan, import graph, .d.ts & gzip budget gate
│   ├── verify-tarballs.mjs     # 4-package npm pack isolated consumer verification
│   └── build-site.mjs          # Bilingual docs site builder
├── examples/                   # Runnable multi-host demos
└── tests/                      # Deterministic Node.js tests via fizzjs/host/headless
```

### Enforced Dependency Direction
- `src/core` MUST NOT import from `src/2d`, `src/juice`, or `src/host`.
- `src/2d` MAY import from `src/core` only.
- `src/juice` MAY import from `src/core` and `src/2d` only.
- `src/host/*` MAY import from `src/core` only.
- **Zero external runtime dependencies** across `core`, `2d`, `juice`, and `host/*`.

---

## 4. Coding, Language & Extension Rules

- **Source code language**: All identifiers, file names, inline comments, error messages, test descriptions, and commit messages MUST be in English.
- **Documentation sync**: Update `docs/en/`, `docs/zh-CN/`, `REFERENCE.md`, `skills/fizzjs/SKILL.md`, and `src/**/*.d.ts` together whenever public APIs change.
- **Module format**: Pure ES Modules (`"type": "module"`) with explicit `.js` extensions on all relative imports (runs directly in browsers, Douyin Station, and Node.js without mandatory bundling).
- **Formatting**: 2-space indent, LF endings, single quotes, semicolons, trailing commas in multiline literals, `const` over `let`, never `var`.
- **Naming**: `kebab-case.js` files, `PascalCase` classes/interfaces, `camelCase` methods/vars, `UPPER_SNAKE_CASE` constants.
- **Extension Norms (Future Growth)**:
  - New 2D display nodes MUST extend `Node2D`, rely only on public/protected extension hooks (`_measure`, `_layout`, `_update`, `_drawSelf`, `_setLayoutSize`, `destroyed`), respect `anchor` & `hitPadding`, and avoid per-frame allocations.
  - New layout containers MUST extend `LayoutNode`, collapse invisible children, stay hit-transparent by default, and respect child `margin` / `anchor`.
  - New host adapters MUST implement `HostAdapter` without leaking host globals or commercial/ad SDK fields into `core` or `2d`.
  - Official optional packages live under `packages/*` (`@tinyfizz/fizzjs-*`), import only public `fizzjs/*` subpaths, and MUST NEVER increase core bundle size when unused.

---

## 5. Zero-DOM & Canvas 2D Contract Redlines (Mandatory)

Code inside `src/core`, `src/2d`, and `src/juice` **MUST NEVER**:
1. Access `window`, `document`, `HTMLElement`, `new Image()`, `new Audio()`, `localStorage`, or `requestAnimationFrame` directly.
2. Write to `ctx.lineDashOffset`.
3. Use `Path2D`, `ctx.roundRect`, `ctx.clip()`, or mutate `CanvasRenderingContext2D.prototype`.
4. Read `canvas.ownerDocument`, `canvas.parentElement`, or `canvas.parentNode`.
5. Read non-contract pointer properties such as `event.canvasX` or `event.canvasY`.
6. Use unsupported advanced `globalCompositeOperation` blend modes (stick to `source-over` and `lighter`).
7. Allocate offscreen hit-test canvases (all hit testing MUST be pure math).

---

## 6. Bundle Budgets & Mandatory Verification Checklist

### Tiered Gzip Budgets (Enforced by `scripts/check-contracts.mjs` on unminified source)
- `fizzjs/core`: **≤ 9 KB** gzip
- `fizzjs/core` + `fizzjs/2d`: **≤ 26 KB** gzip
- Full `core` + `2d` + `juice` + `host/web`: **≤ 35 KB** gzip
- `fizzjs/input` (pure keyboard/gamepad, zero 2D dep): **≤ 2 KB** gzip

### Required Checks Before Finishing Any Change
1. Run `node scripts/link-local.mjs` and `node scripts/check-contracts.mjs` (`npm run check`) — confirm 0 contract violations and all gzip budgets pass.
2. Run `npm run test:all` (root + workspace package tests) — confirm 100% pass.
3. Run `node scripts/verify-tarballs.mjs` (`npm run verify:pack`) — confirm all 4 packed tarballs pass isolated consumer verification.
4. Keep `src/**/*.d.ts`, `packages/*/src/*.d.ts`, `REFERENCE.md`, `skills/fizzjs/SKILL.md`, and `docs/` in sync.
5. For changes affecting `examples/douyin-station-demo`, sync `vendor/fizzjs` and verify with `douyin-interact-bridge-cli check` when available.

---

## 7. Release & Code Review Redlines (Mandatory)

1. **NEVER tag, push a release tag, or run `npm run release` / `npm publish` without an explicit release instruction from the user.**
2. **Updating version numbers (`package.json`) or `CHANGELOG.md` is NOT permission to publish.** Even if the user discusses a version number or asks to update `CHANGELOG.md` / bump `package.json`, you MUST NOT tag or publish unless the user explicitly says to release/publish.
3. **Mandatory Code Review before any release:** Before requesting or executing a release, perform a thorough line-by-line review of the full diff (edge cases, `.d.ts` sync, host contracts, and real interactive regression tests), report any findings to the user, and wait for explicit release approval.
