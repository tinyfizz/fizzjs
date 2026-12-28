# Comparing 2D Game JS SDKs

Before writing code, use this matrix to decide whether **FizzJS** fits your project. FizzJS does not try to be a heavy 3D engine or a design-canvas editor — it focuses sharply on **AI-generated casual games** and **restricted multi-channel instant-game containers**.

> New to game development? Jump straight to [Quick Decision Guide](#2-quick-decision-guide). Building professionally for multiple platforms? Pay close attention to the **Renderer**, **Zero-DOM safety**, and **Bundle budget** columns.

---

## 1. Five-Engine Selection Matrix

| Engine | Typical Footprint | Renderer | Zero-DOM / Restricted Minigame Safe | Best Fit |
| :--- | :--- | :--- | :---: | :--- |
| **Kontra.js** | ~5–15 KB | Canvas 2D | ❌ Uses DOM nodes & `getComputedStyle` | js13kGames browser micro-games |
| **LeaferJS** | ~70 KB+ core | Canvas 2D | ⚠️ Offscreen hit canvases, `clip`, `ownerDocument` | Figma-grade editors, AI infinite canvas, million-shape UI |
| **LittleJS** | ~204 KB gzip (full) | WebGL2 + C2D + 3D | ❌ Browser DOM + ZzFX runtime Web Audio | Full-featured 2D/3D web games with built-in editors |
| **KAPLAY** | ~150–250 KB+ | WebGL required | ❌ Browser DOM + WebGL required | Rapid ECS-style web game prototyping |
| **FizzJS** | **9–35 KiB gzip** | **Contract-safe C2D** | ✅ **Native zero-DOM & redline-checked** | **AI-generated & multi-channel casual games (Web + Minigames + Station)** |

> If you need heavy 3D, custom WebGL shaders, or a full visual IDE (timeline editors, bone rigging GUIs, complex physics editors), traditional engines like **Cocos Creator, LayaAir, Phaser, or PixiJS** are a better fit. FizzJS owns the **pure-code, ultra-light, AI-friendly, write-once-ship-many** 2D casual game niche.

---

## 2. Quick Decision Guide

### Beginners & AI-Driven Creators
- **Want Claude / Cursor / ChatGPT to generate playable, safe-area-aware, juicy casual games without broken coordinates** → Choose **FizzJS** (declarative layouts, built-in `fizzjs/juice`, `REFERENCE.md`, and `SKILL.md`).
- **Building a browser-only prototype with ECS-style building blocks** → Consider **KAPLAY** or **Kontra.js**.
- **Want a visual drag-and-drop editor for larger commercial 2D/3D projects** → Look at **Cocos Creator**.

### Professional Developers & Publishing Teams
- **Shipping one codebase to Web H5, single-file HTML cards, Douyin Station (`dy`), and WeChat/Douyin/Kuaishou/Alipay Minigames** → Choose **FizzJS**. Zero runtime dependencies and automated zero-DOM + Canvas 2D contract checks via `npm run check`.
- **Need WebGL2 shaders, lighting, or heavy 2D/3D web rendering** → Choose **LittleJS** or a dedicated WebGL renderer.
- **Building a whiteboard, diagramming tool, or Figma-like editor** → Choose **LeaferJS**.

---

## 3. Verified FizzJS Footprint (gzip Budgets)

Enforced continuously by `node scripts/check-contracts.mjs` against **unminified source** (bundled + minified builds are even smaller):

| Tier | Budget (gzip) | Current Unminified Source |
| :--- | :---: | :---: |
| `fizzjs/core` | **≤ 9 KiB** | **~8.47 KiB** |
| `fizzjs/core` + `fizzjs/2d` (with Layout & CJK Text) | **≤ 26 KiB** | **~25.40 KiB** |
| Full `core` + `2d` + `juice` + `host/web` | **≤ 35 KiB** | **~30.97 KiB** |
| `fizzjs/input` (pure keyboard/gamepad, zero 2D dep) | **≤ 2 KiB** | **~1.31 KiB** |

---

## 4. Where to Go Next

- **Beginners / AI creators**: Jump to **[Getting Started](./getting-started.md)** to copy and run your first playable example.
- **Professional developers**: Read **[Architecture & Design](./architecture.md)** for module boundaries, or **[Platform Compatibility](./platform-compatibility.md)** for redlines and release checks.
