# Architecture & Design

FizzJS separates **runtime core**, **2D rendering**, **game juice**, **host adapters**, and **optional extensions** into clean, tree-shakeable subpaths.

---

## 1. Layered Architecture

```mermaid
flowchart TD
    subgraph App["Game & Business Layer"]
        Logic["Gameplay Core & State"]
        Theme["ThemeConfig\n(Brand / Colors / Textures / Strings)"]
        Platform["App Platform Layer (e.g. @tinyfizz/platform)\nAds · Saves · Share · Channel Build Policies"]
    end

    subgraph Fizz["FizzJS (Pure Open-Source Engine)"]
        Core["fizzjs/core\nApp · Clock · Loop · Lifecycle · Input · SafeLayout · Assets · TweenManager"]
        R2D["fizzjs/2d\nRenderer · Scene2D · Node2D · Sprite · CustomNode2D · NineSlice · Text2D · Camera2D"]
        Juice["fizzjs/juice\nParticlePool · Feedback Presets (pop/shake/burst/floatText)"]
        Host["fizzjs/host/*\nweb · douyin-station · douyin-minigame · wechat-minigame · headless"]
        Ext["fizzjs/extensions/* (Planned)\nposter · physics · three (Three.js r160+)"]
    end

    Logic --> Core
    Theme --> Core
    Logic --> Platform
    Core --> R2D --> Juice
    Host --> Core
    Core --> Ext
```

---

## 2. Responsibility Boundary (Engine vs. App Platform Layer)

To keep FizzJS reusable as an independent open-source engine, business and channel-specific features are intentionally kept **outside** FizzJS core:

| Layer | Responsibility |
| :--- | :--- |
| `fizzjs/core` | Clock, frame loop, lifecycle, input, scene-scoped tweens, assets/theme, coordinate & safe-area math |
| `fizzjs/2d` | Zero-DOM Canvas 2D rendering, scene graph, `Sprite`, `CustomNode2D`, `NineSlice`, `Text2D`, `Camera2D`, hit testing |
| `fizzjs/juice` | Pooled particles, hit-flash, floating text, high-level feedback presets |
| `fizzjs/host/*` | Bridging Canvas, `Image`, `requestAnimationFrame`, viewport, safe area, visibility, and pointer events |
| `fizzjs/extensions/*` | Optional add-ons: `poster`, `physics` (`matter-js` bridge), `three` (Three.js r160+ 3D adapter) |
| **App Platform Layer** *(e.g., `@tinyfizz/platform`)* | Ads (IAA), cloud storage, social sharing, i18n, analytics, and channel-specific build isolation (e.g. stripping external links/QR overlays on minigame builds) |

---

## 3. Explicit `HostAdapter` & Zero-DOM Core

Injecting only a `canvas` is not enough for real cross-platform portability — a runtime also needs image creation, frame scheduling, clocks, viewport metrics, safe-area snapshots, visibility hooks, and pointer streams.

FizzJS centralizes all host dependencies behind a single **`HostAdapter`** interface (`fizzjs/host/*`):
- **`fizzjs/host/web`**: Standard browser DOM & pointer/touch bridge.
- **`fizzjs/host/douyin-station`**: Bridges `dy` lifecycle, `dy.watchSafeArea()`, and normalized pointer coordinates.
- **`fizzjs/host/douyin-minigame`** / **`wechat-minigame`**: Bridges `tt` / `wx` canvas, image, and touch APIs.
- **`fizzjs/host/headless`**: Deterministic Node.js host for automated gameplay tests, simulated taps, and AI-driven regression verification.

Core TypeScript definitions use minimal structural interfaces (`CanvasLike`, `Context2DLike`, `ImageLike`) rather than `HTMLCanvasElement`, so strict zero-DOM TypeScript projects compile cleanly.

---

## 4. Coordinate Spaces

Rendering and hit testing share one explicit coordinate pipeline across five spaces:

1. **Screen Coordinates**: Host window / logical CSS pixels (used by raw pointer events and `SafeAreaSnapshot`).
2. **Canvas Logical Coordinates**: Canvas display bounds in CSS/logical pixels.
3. **Canvas Physical Pixels**: Backing buffer pixels (`logical * clampedDpr`).
4. **Design Coordinates**: Virtual resolution (`designWidth × designHeight`) mapped with uniform scale and centered origin.
5. **Node Local Coordinates**: Coordinates relative to a `Node2D`'s transform (`x`, `y`, `scale`, `rotation`, `anchor`).

---

## 5. Tiered Bundle Size Targets

Size targets are planning budgets to be verified with real builds from v0.0.1 onward (excluding optional extensions, physics, 3D, textures, and fonts):

| Profile | Target Budget (gzip) |
| :--- | :---: |
| Minimal runnable sample (`core` + basic `2d`) | **≤ 8 KB** |
| Standard `core` + `2d` | **≤ 20 KB** |
| Full `2d` + `juice` + 1 host adapter | **≤ 35 KB** |

> Note: Gzip size, JavaScript AST node count, runtime memory, and first-frame latency are tracked as separate metrics.

---

## 6. Future 3D Strategy (`fizzjs/extensions/three`)

FizzJS focuses on 2D first and will **not** write a custom WebGL 3D renderer from scratch. When 3D support is introduced, `fizzjs/extensions/three` will act as a thin adapter over **Three.js (r160+)**, reusing `fizzjs/core` (loop, lifecycle, tweens, `SafeLayout`, `ThemeConfig`) and `fizzjs/2d` for HUD overlays.
