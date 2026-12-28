# Comparing 2D Game JS SDKs

Use this matrix to compare rendering requirements, host compatibility and package size for AI-assisted 2D game development.

> New to game development? Jump straight to [Quick Decision Guide](#2-quick-decision-guide). Building professionally for multiple platforms? Pay close attention to the **Renderer**, **Zero-DOM safety**, and **Bundle budget** columns.

---

## 1. Five-Engine Selection Matrix

| Engine | Typical Footprint | Renderer | Zero-DOM / Restricted Minigame Safe | Best Fit |
| :--- | :--- | :--- | :---: | :--- |
| **Kontra.js** | ~5–15 KB | Canvas 2D | ❌ Uses DOM nodes & `getComputedStyle` | js13kGames browser micro-games |
| **LeaferJS** | ~70 KB+ core | Canvas 2D | ⚠️ Offscreen hit canvases, `clip`, `ownerDocument` | Figma-grade editors, AI infinite canvas, million-shape UI |
| **LittleJS** | ~204 KB gzip (full) | WebGL2 + C2D + 3D | ❌ Browser DOM + ZzFX runtime Web Audio | Full-featured 2D/3D web games with built-in editors |
| **KAPLAY** | ~150–250 KB+ | WebGL required | ❌ Browser DOM + WebGL required | Rapid ECS-style web game prototyping |
| **FizzJS** | **≤ 35 KiB gzip** | **Contract-safe C2D** | ✅ **Native zero-DOM & redline-checked** | **Cross-platform 2D games with interactive characters** |

The 35 KiB gzip limit covers `core + 2d + juice + host/web`. Measure optional packages and artwork separately.

### Choosing an animation workflow

Animate layered sprites or Canvas 2D shapes with the optional `@tinyfizz/fizzjs-rig` runtime. Define bones and clips in JavaScript or a FizzJS manifest. For example, a running pet can blink while its tail follows the motion of its body. See [2D character animation](./character-animation.md).

Visual rigging and timeline editing require separate authoring tools. For projects centered on 3D scenes, choose an engine with a 3D renderer.

---

## 2. Quick Decision Guide

### Beginners & AI-Driven Creators
- For AI-assisted prototypes, start with `SafeBox2D` for HUD layout and `fizzjs/juice` for tap feedback. Share `REFERENCE.md` with your coding assistant.
- **Building a browser-only prototype with ECS-style building blocks** → Consider **KAPLAY** or **Kontra.js**.
- For interchangeable outfits or frame animation, use `Paperdoll2D` or `SpriteAnimator` from `@tinyfizz/fizzjs-motion`. Add trails and hit stops with `@tinyfizz/fizzjs-effects`.

### Professional Developers & Publishing Teams
- For shared gameplay across Web and minigame hosts, check the [platform matrix](./platform-compatibility.md) and test each adapter on its target device.
- **Need WebGL2 shaders, lighting, or heavy 2D/3D web rendering** → Choose **LittleJS** or a dedicated WebGL renderer.
- **Building a whiteboard, diagramming tool, or Figma-like editor** → Choose **LeaferJS**.

---

## 3. Verified FizzJS Footprint (gzip Budgets)

Enforced continuously by `node scripts/check-contracts.mjs` against **unminified source**.

| Tier | Budget (gzip) | Current Unminified Source |
| :--- | :---: | :---: |
| `fizzjs/core` | **≤ 9 KiB** | **~8.47 KiB** |
| `fizzjs/core` + `fizzjs/2d` (with Layout & CJK Text) | **≤ 26 KiB** | **~25.63 KiB** |
| Full `core` + `2d` + `juice` + `host/web` | **≤ 35 KiB** | **~31.28 KiB** |
| `fizzjs/input` (pure keyboard/gamepad, zero 2D dep) | **≤ 2 KiB** | **~1.31 KiB** |

---

## 4. Where to Go Next

- **Beginners / AI creators**: Jump to **[Getting Started](./getting-started.md)** to copy and run your first playable example.
- **Professional developers**: Read **[Architecture & Design](./architecture.md)** for module boundaries, or **[Platform Compatibility](./platform-compatibility.md)** for redlines and release checks.
