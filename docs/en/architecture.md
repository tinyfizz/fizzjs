# Architecture & Design

FizzJS decouples the **host-agnostic runtime**, **zero-DOM 2D scene graph & layout engine**, **tactile feedback (`juice`)**, **platform host adapters**, and **optional extensions** behind strict unidirectional dependency rules and subpath exports.

> Still evaluating options? Check the **[5-Engine SDK Comparison](./comparison.md)** (FizzJS / KAPLAY / Kontra.js / LeaferJS / LittleJS).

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
        Effects["@tinyfizz/fizzjs-effects\nHitStop · Trail2D · ScreenFX2D · OffscreenMask\nSpriteParticlePool · Shockwave2D · LiquidSurface2D · LightBurst2D · SpeedLines2D"]
        Vector["@tinyfizz/fizzjs-vector\nCore · organic · anime · nature · props · fx"]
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
    Vector --> R2D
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

<!-- fizzjs:budgets -->

| FizzJS | Limit gzip (KiB) | Source (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.24 | 8.99 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.69 | 25.95 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.50 | 32.65 |
| `fizzjs/geometry` | 4 | 12.17 | 3.86 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

The 35 KiB gzip limit covers `core + 2d + juice + host/web`. Measure optional packages and artwork separately.

## 7. Optional packages and instance overrides

Keep simple motion in `fizzjs/physics` and Web Audio effects in `fizzjs/audio-synth`. Use `host.audio?.playSfx(key)` for mapped files. Put specialized systems such as joint solvers in optional packages. Native extensions declare a `fizzjs` peer range and use only public `fizzjs/*` subpaths and their own modules.

Preserve a compatible project integration. Otherwise use the built-in default. Choose one implementation per responsibility when creating the app or scene. Add new capabilities by composing nodes or factories. Replace equivalent behavior with an explicit callback. Reject conflicting choices or invalid callback types at setup. Avoid global registration and prototype patches.

The [bounce scene](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/bounce-scene.mjs) defines its own options. `advance` defaults to `stepBody`, updates a world-space body once per simulation step using `dtMs` and returns `{ grounded, bounced }`. `playBounce` replaces the sound for this scene alone. Use `scene.trackMount()` for mount-owned resources, recreate them on remount and leave shared services to their owner. Test the default and custom instances together.

## 8. Build by capability and target

Core owns time, events, timers, tweens, resources and scene lifetime. Use the public host and scene contracts for integration. Choose Canvas 2D, HUD, input and gameplay tools by subpath. Keep genre systems and external renderers optional. The app selects one provider per job at build time. Prefer an existing compatible integration, a built-in, an official extension, a direct library, then a bridge.

Share rules, commands, saves and replay data. Give each target a separate entry for rendering, controls, audio and storage. The lane game below shares one simulation across three builds. Only the selected entry belongs in a shipment. Changing physics requires new collision and replay tests.

With `renderer: 'none'` core never requests a canvas. Call `app.update(dtMs)` once per external frame without starting another loop. Set `pointerInput: false` on WebHost if another view owns input. Three.js uses a WebGL canvas. LeaferJS manages its own layout and redraw. Verify size, DPR, pause, input and disposal per host. The Chromium tests do not establish minigame compatibility.

Use `fizzjs/extensions` to call `createMountScope(scene)` after mounting and before awaiting. `scope.own(resource, release)` releases late results and returns null. Leave borrowed resources to the caller. Read `getRenderChildren()` without mutation. In Rig, `pose` runs before `constraint`. Additions wait one tick and `unuse` detaches without disposal.

Generate private starters for nodes, simulations, bridges and hosts. Only bridges add bounded third-party peers. Keep methods and parameters in lowerCamelCase with explicit units. Check the catalog, compare two instances and verify the final build, assets, inputs, restart and cleanup.

[Capability catalog](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/extensions.json) · [Integration guide](https://fizzjs.tinyfizz.com/skills/fizzjs/references/extensions.md) · [Shared game](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/game.mjs) · [Canvas 2D](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/canvas.mjs) · [LeaferJS](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/leafer.mjs) · [Three.js](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/three.mjs)

### Target checks

```sh
node skills/fizzjs/scripts/select-modules.mjs headless animated-character
node skills/fizzjs/scripts/select-modules.mjs web dress-up --evidence=probe.json
node skills/fizzjs/scripts/select-modules.mjs web platformer --engine=kaplay
npm run new:extension -- simulation @tinyfizz/fizzjs-example packages/example
npm run catalog
npm run check:extensions
npm run check:compat
npm run check:size
```

## 9. Selection and replay contracts

1. Start lightweight 2D games with FizzJS alone. Keep a complete existing engine unless sharing a proven simulation saves work. LittleJS tests page isolation only. KAPLAY and Kontra are design references.
2. Plan each build separately. Pass the entry’s `hostOptions` to WebHost. One owner drives each clock, surface and input channel. Set `keyboardInput: false` when the view handles keys. Consume HUD input before world commands.
3. Give each app its own host and scene. Implement `SceneLike.update`, `render` and `handlePointer` as needed. Observe `AppEvents`. Within a tick run input, decisions, physics, resolution and presentation in order. Each controller belongs to one Rig. Reparenting cannot update a node twice in a tick.
4. Use `app.rng.fork('visual')` once for presentation. Live frames accept up to 100 ms and five fixed steps. Inspect `app.tickCount` and `app.droppedMs`. Hit stop limits the effective rate while retaining `app.baseTimeScale`. Replay with `app.advanceTicks(count)` at a positive fixed step without the live loop, scaling or frame events. Version physics changes and compare authoritative state every tick.
5. Give `createStorage` a unique game namespace without colons. Check `temporary` and handle write errors. Clearing affects only that namespace. Build only the chosen implementation. Switch to a tested fallback at startup. Never change providers halfway through a tick.
6. Record observed features in `probe.json`. Only `verified` supplies imports. Gather evidence for `review`, resolve conflicts for `blocked`, and retain the existing engine for `keep-engine`. Validate the final bundle and real devices separately. The table records declared support and test environments. `simulated` uses a platform API double.

Review the project scripts in `commands` before use. A null value indicates a missing command.

`probe.json`

```json
{ "host": "web", "features": ["canvas2d", "pointer"] }
```

`@tinyfizz/fizzjs-vector` · `vector-baking` → `canvas2d` + `offscreen-canvas` · `vector-svg` → SVG · [Vector](./api-design.md)

<!-- fizzjs:entries -->

| Entry | Declared hosts | Required features | Test environments |
| --- | --- | --- | --- |
| `@tinyfizz/fizzjs-effects` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-host-minigame` | wx, tt, ks, my, ttminis | minigame-api | simulated |
| `@tinyfizz/fizzjs-host-minigame/douyin-station` | douyin-station | station-api | simulated |
| `@tinyfizz/fizzjs-host-minigame/xiaohongshu` | web | web-canvas | simulated |
| `@tinyfizz/fizzjs-map` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-motion` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-navigation` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-rig` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-vector` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/organic` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/anime` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/nature` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/props` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/fx` | web, headless | — | headless |

<!-- /fizzjs:entries -->

## 10. Tick order, ownership and acceptance

Keep clocks, events, scene lifetime and seeded randomness in the core. Choose rendering, input and genre systems per target. For a game with an existing engine, share pure rules first. Keep a single simulation clock.

Install `createSimulationStep` from `fizzjs/extensions` on `SceneLike.update` or `Scene2D.onUpdate`. Selected phases run synchronously in the order below. Convert milliseconds once at the provider boundary. Record results in `afterFixedUpdate`. If a phase throws, later phases stop. Never switch providers halfway through a tick.

`input → decide → physics → resolve → present`

Manual simulation with `renderer: 'none'` preserves the supplied host type. Starting the loop requires a clock. Loading images requires an image factory. A press reaches `unhandledPointerDown(designX, designY, id)` only after safe-area, HUD and world checks. Live updates emit `tickEnd` for cleanup even on simulation failure. Strict replay skips frame events. Station uses `inputMode: 'native'` for native touch or `'dom'` for a browser canvas. Keep logical coordinates independent of DPR and clear held input on blur.

A mount owns its resources until teardown. Register each allocation immediately with `createMountScope`. Release in reverse order. Late results are released immediately. Borrowed objects stay with the caller. Release only your lease on shared resources. A failed mount leaves the app without a scene. Dispose the previous scene only when replacement is intended.

Keep bridges in `bridges/<slug>` with isolated peer tests. Externalize `fizzjs`, `fizzjs/*` and peers. Exercise real methods in the target environment. Replay identical commands against each build and compare per-tick state, pixels, restart and failed initialization.

A `verified` plan confirms static selection. Bind the build to `planId`, measure its gzip size and attach runtime and device reports to `artifactId`. Missing evidence stays `unknown`. A simulated host cannot establish device compatibility.

[bridges](https://fizzjs.tinyfizz.com/skills/fizzjs/references/bridge-delivery.md) · [select-modules.mjs](https://fizzjs.tinyfizz.com/skills/fizzjs/references/modules.md)
