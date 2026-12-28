# Architecture & Design

FizzJS decouples the **host-agnostic runtime**, **zero-DOM 2D scene graph & layout engine**, **tactile feedback (`juice`)**, **platform host adapters**, and **optional extensions** behind strict unidirectional dependency rules and subpath exports.

> Still evaluating options? Check the **[5-Engine SDK Comparison](./comparison.md)** (Kontra.js / LeaferJS / LittleJS / KAPLAY / FizzJS).

---

## 1. Layered Architecture Overview

```mermaid
flowchart TD
    subgraph App["Game & Business Platform Layer"]
        Logic["Gameplay Rules & State"]
        Theme["ThemeConfig\n(Colors / Textures / Strings)"]
        Platform["Business Platform Layer (e.g. @tinyfizz/platform)\nAds · Cloud Save · Share · Brand · Channel Rules"]
    end

    subgraph Official["Official Optional Packages (@tinyfizz/*)"]
        Motion["@tinyfizz/fizzjs-motion\nSpringManager · Paperdoll2D · SpriteAnimator"]
        Rig["@tinyfizz/fizzjs-rig\nRig2D · Bone2D · PosePlayer"]
        Effects["@tinyfizz/fizzjs-effects\nHitStop · Trail2D · ScreenFX2D · OffscreenMask"]
        MiniHost["@tinyfizz/fizzjs-host-minigame\nwx · tt · TTMinis · ks · my · ./douyin-station"]
    end

    subgraph Fizz["FizzJS Core Package (fizzjs — Zero Deps)"]
        Toolkit["On-Demand Toolkits\nui · input · input/2d · dnd · grid · fsm · physics · storage · i18n · audio-synth"]
        Juice["fizzjs/juice\nDeterministic ParticlePool · pop / shake / burst / floatText / combo"]
        R2D["fizzjs/2d\nScene2D (World + HUD) · Node2D · SafeBox2D · Stack2D · Grid2D\nRect2D · Circle2D · Button2D · ProgressBar2D · Text2D (CJK) · Sprite · NineSlice"]
        Core["fizzjs/core\nApp · EventBus · Rng · TimerManager · TweenManager · SafeLayout · AssetLoader · Scope"]
        Host["fizzjs/host/*\nweb · headless"]
    end

    Logic --> Toolkit
    Logic --> Platform
    Theme --> Core
    Motion --> R2D
    Rig --> R2D
    Effects --> R2D
    MiniHost --> Core
    Toolkit --> R2D
    Juice --> R2D
    R2D --> Core
    Host --> Core
```

### Layered character animation

Use `@tinyfizz/fizzjs-rig` to attach visual nodes to a `Bone2D` hierarchy. Build a `Rig2D` directly or call `createRigFromManifest(manifest, resolvePart)` to map each part to a visual node. Add the rig to the scene once. Each update samples `PosePlayer` before applying `SpringFollow`, `LookAt2D`, and `BlinkController`. These effects remain live during clips and transitions.

For interchangeable outfits or frame animation, use `Paperdoll2D` or `SpriteAnimator` from `@tinyfizz/fizzjs-motion`. Add trails and hit stops with `@tinyfizz/fizzjs-effects`.

[2D character animation](./character-animation.md)

---

## 2. Responsibility Boundaries (Engine vs. Platform Layer)

| Layer | Responsibility |
| :--- | :--- |
| `fizzjs/core` | Game loop (`fixedStepMs` / `timeScale`), `EventBus`, deterministic `createRng`, scoped `TimerManager` & `TweenManager`, `SafeLayout`, `AssetLoader` / `ThemeConfig` |
| `fizzjs/2d` | Zero-DOM Canvas 2D scene graph, World/HUD layer separation, declarative layout containers (`SafeBox2D`, `Stack2D`, `Grid2D`), content nodes (`Rect2D`, `Circle2D`, `Button2D`, multiline CJK `Text2D`, `Sprite`, `NineSlice`, `CustomNode2D`), pure-math hit testing |
| `fizzjs/juice` | Fixed-capacity `ParticlePool` (dt-independent damping, deterministic RNG) and high-level feedback presets |
| `fizzjs/host/*` | Bridges Canvas, `Image`, optional audio, frame scheduling, viewport, safe area, visibility, mute changes, and pointer events |
| **Business Platform Layer** | Ads (IAA/IAP), cloud save, social sharing, multi-language i18n, analytics, and build-time channel compliance stripping |

### Enforced Dependency Direction
- `src/core` imports nothing from `2d`, `juice`, or `host`.
- `src/2d` imports from `core` only.
- `src/juice` imports from `core` and `2d` only.
- `src/host/*` imports from `core` only.
- Zero external runtime dependencies.

---

## 3. World vs. Fixed HUD Layers (`Scene2D`)

Every `Scene2D` explicitly separates two spaces:
1. **World (`scene.add(...)`)**: Rendered under `scene.camera` (`zoom`, `offsetX`, `offsetY`, `shake`). Pointer hits automatically apply the exact inverse of camera zoom and translation (`scene.designToWorld()`).
2. **Fixed HUD (`scene.hud.add(...)`)**: Rendered above the world directly in design coordinates — immune to camera shake or zoom — and **hit-tested first** so UI controls always win over gameplay underneath.

---

## 4. Declarative Safe-Area Layout Pipeline

To prevent hardcoded-coordinate UI failures (especially in AI-generated games and irregular mobile screens), every `Node2D` participates in a uniform two-phase dirty-layout pipeline before rendering:

1. **Dirty propagation**: Mutating `width`, `height`, `visible`, `text`, `padding`, `gap`, or tree structure calls `markLayoutDirty()` up to ancestor containers.
2. **Measure & Layout (`_measure(ctx, maxWidth)` → `_layout(ctx, safeLayout)`)**:
   - `SafeBox2D` syncs its bounds from `app.layout` (`'safe'`, `'centeredBand'`, `'viewport'`, or `'design'`) automatically on `app` `'resize'` and `'safeAreaChange'` events.
   - `Stack2D` (`column` / `row` / `overlay`) distributes `flex` space, stretches cross-axis children, and propagates width constraints down into wrapped CJK `Text2D` nodes.
   - `Grid2D` arranges items into equal or fixed-size columns.
   - **Three layout invariants**: invisible (`visible = false`) children collapse with zero gap; layout containers are hit-transparent by default so clicks pass through empty gaps to gameplay; placement respects each child's `anchor` (e.g. `anchor: 'center'` buttons animate cleanly with `juice.pop`).

---

## 5. Five-Layer Coordinate System

1. **Screen**: Host logical pixels (raw pointer events and `SafeAreaSnapshot`).
2. **Canvas Logical**: CSS / logical display area of the canvas.
3. **Canvas Physical**: Backing pixel buffer (`logical * clampedDpr`).
4. **Design**: Uniformly scaled & centered virtual resolution (`designWidth × designHeight`).
5. **World & Node Local**: Camera-transformed world coordinates and per-node local transforms (`x`, `y`, `rotation`, `scaleX`, `scaleY`, `anchor`).

Set the display size of the canvas with CSS. The Web host maps input through the canvas bounds and scales the backing buffer by the device pixel ratio.

In fixed-step mode, pending scene changes commit after each `afterFixedUpdate`. Subsequent steps use the new scene. The most recent pending request from lifecycle callbacks wins. Pausing cancels active presses immediately. An `afterNextRender` callback registered while drawing waits until the next actual draw.

---

## 6. Verified Tiered Bundle Budgets

Enforced automatically by `node scripts/check-contracts.mjs` on unminified source:

| Tier | Budget (gzip) | Current Unminified Source |
| :--- | :---: | :---: |
| `fizzjs/core` | **≤ 9 KiB** | **~8.47 KiB** |
| `fizzjs/core` + `fizzjs/2d` (with Layout & CJK Text) | **≤ 26 KiB** | **~25.63 KiB** |
| Full `core` + `2d` + `juice` + `host/web` | **≤ 35 KiB** | **~31.28 KiB** |
| `fizzjs/input` (pure keyboard/gamepad, zero 2D dep) | **≤ 2 KiB** | **~1.31 KiB** |

The 35 KiB gzip limit covers `core + 2d + juice + host/web`. Measure optional packages and artwork separately.
