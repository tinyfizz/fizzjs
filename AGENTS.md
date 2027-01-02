# AGENTS.md — FizzJS Engineering Guide

These rules define the current implementation baseline for FizzJS contributors and coding agents.

## Architecture review and evolution

During an explicitly requested architecture review, evaluate existing rules, package boundaries, budgets and extension policies. For each proposed change identify its original purpose, concrete evidence, alternatives, migration and compatibility costs, affected code, checks and CI. Distinguish proposals from approved decisions. Existing implementation and release rules remain in force until a change is explicitly approved.

Use the [HQ index](../tinyfizz-hq/README.md) for strategy and research when available. Historical experiments, commercial priorities, game templates and channel-specific requirements apply within their documented scope. They do not define the SDK's supported genres or authorize publishing.

---

## 1. Sharpened Positioning & Ecosystem Wedge

**FizzJS** is an **ultra-light, modular, contract-safe, zero-DOM, AI-native 2D game engine and development ecosystem** (Apache-2.0). Support diverse 2D genres through opt-in capabilities. Optimize the default stack for AI-assisted creation, casual games and constrained instant-game runtimes.
- **Web H5 and single-file HTML** are delivery formats. Treat hosted card projects, including Douyin Interest Card projects, as distinct targets with their own build and validation requirements.
- **Restricted Zero-DOM Containers** (Douyin Station `dy`, WeChat/Douyin/Kuaishou/Alipay Minigames `wx`/`tt`/`ks`/`my`)

### Target Audience Priority
1. **P0 — AI Coding Agents & AI-Driven Game Creators** (Claude, Cursor, Antigravity, ChatGPT): Need concise, declarative JS APIs, safe-area layout containers (no fragile absolute-pixel math), built-in game feel (`fizzjs/juice`), scoped automatic cleanup, and deterministic Node.js headless testing.
2. **P1 — Multi-Platform 2D Game Teams**: Need a single zero-DOM Canvas 2D codebase that clears strict minigame static/container probes with 0 errors and supports fast reskinning via `ThemeConfig`.

### Anti-Positioning (What FizzJS Deliberately Does NOT Try to Be)
- Keep the focus on game creation. General-purpose infinite-canvas editing and million-shape vector rendering are outside the default stack.
- Keep WebGL and large rendering or simulation stacks optional. Budget the default SDK, selected extensions, actual game code, assets and channel artifact separately. Development tool size is independent of runtime budgets.
- **Not a monetization, ad-network, or social-SDK wrapper** (ads/IAA/IAP, cloud saves, sharing, i18n dictionaries, and channel compliance switches belong in the consuming application's platform layer, e.g., `@tinyfizz/platform`).

---

## 2. Five Non-Negotiable Architecture Pillars

1. **Contract-Safe Zero-DOM Core (`HostAdapter`)**:
   Clock, frame scheduling, image creation, optional audio, viewport metrics, safe area, visibility, mute changes, and pointer events MUST enter via `HostAdapter`. `src/core`, `src/2d`, and `src/juice` MUST NEVER touch browser DOM/BOM or restricted Canvas 2D APIs. This applies to shared runtime services. Optional `fizzjs/audio-synth` may use its existing file-scoped Web Audio exception. Prefer explicit context injection and preserve borrowed contexts. Offline audio generation belongs in isolated tooling.
2. **World vs. Fixed HUD Separation (`Scene2D` + `scene.hud`)**:
   World nodes live on `Scene2D` and follow `camera.zoom` / `offset` / `shake`. Fixed UI/HUD nodes live on `scene.hud`, render above world without camera transform, and receive hit-testing first in design coordinates.
3. **Safe-Area-First Declarative Layout (`SafeBox2D`, `Stack2D`, `Grid2D`)**:
   All nodes implement the uniform dirty-layout & measure protocol (`markLayoutDirty()` → `_measure(ctx, maxWidth)` → `_layout(ctx, safeLayout)`). Layout containers MUST:
   - Collapse `visible === false` children (zero size, zero gap);
   - Pass pointer events through empty gaps/padding by default (`interactive = false`);
   - Position children respecting each child's `anchor` (so `anchor: 'center'` buttons animate symmetrically with `juice.pop` inside layouts);
   - Re-layout automatically on `app` `resize` and `safeAreaChange` events.
4. **Scoped Automatic Lifecycle & Determinism**:
   In gameplay, scene logic and shared runtime modules, never use raw `setTimeout`/`setInterval` or global mutable tween/timer lists. Use `scene.tweens` and `scene.timers` (`scene.after` / `scene.every`), which auto-clear on `onUnmount()`/`dispose()`. Support deterministic `createRng(seed)`, optional `fixedStepMs`, `app.timeScale`, and `fizzjs/host/headless` for zero-browser automated tests. Host frame scheduling may use documented file-scoped fallbacks. Tool and test timeouts must stay outside the simulation.
5. **Strict Package Footprint & Tree-Shaking**:
   Keep the SDK and native/host extensions free of external runtime dependencies. Use public subpaths and enforce import boundaries via `scripts/check-contracts.mjs`. Only explicit bridges may declare bounded third-party runtime peers. Games may select direct libraries. Isolate tool and experiment dependencies from published runtime graphs.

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
│   ├── zh-CN/                  # Simplified Chinese
│   └── es/ ja/ ko/ pt-BR/      # Other localized documentation
├── src/
│   ├── core/                   # App, EventBus, Rng, Ease, TimerManager, TweenManager, SafeLayout, AssetLoader, Scope
│   ├── 2d/                     # Scene2D (world+hud), Node2D, Layout (SafeBox2D/Stack2D/Grid2D), Rect2D, Circle2D, Button2D, ProgressBar2D, Text2D, Sprite, NineSlice, CustomNode2D, Camera2D
│   ├── juice/                  # ParticlePool (deterministic, dt-independent) & createJuice feedback presets
│   ├── extensions/             # createMountScope and createSimulationStep (fizzjs/extensions)
│   ├── input/                  # Pure keyboard/gamepad (index.js) + 2D touch controls (controls.js -> fizzjs/input/2d)
│   ├── ui/ dnd/ grid/ fsm/ physics/ storage/ i18n/ audio-synth/  # On-demand zero-DOM toolkits
│   └── host/                   # Standard platform adapters: web, headless
├── packages/                   # Official optional workspace packages (@tinyfizz/fizzjs-*)
│   ├── rig/                    # @tinyfizz/fizzjs-rig (Rig2D, Bone2D, PosePlayer)
│   ├── motion/                 # @tinyfizz/fizzjs-motion (SpringManager, squashStretch, Paperdoll2D)
│   ├── effects/                # @tinyfizz/fizzjs-effects (HitStop, Trail2D, ScreenFX2D, OffscreenMask)
│   ├── vector/                 # @tinyfizz/fizzjs-vector (VectorDoc, baking and art generators)
│   ├── map/                    # @tinyfizz/fizzjs-map (TileMap2D, viewport culling, dynamic tiles & AABB tile collision)
│   ├── navigation/             # @tinyfizz/fizzjs-navigation (Grid A*, NavMesh A* + Funnel smoothing & Graph A*)
│   └── host-minigame/          # @tinyfizz/fizzjs-host-minigame (wx/tt/TTMinis/ks/my + ./douyin-station)
├── bridges/<slug>/             # Reserved for isolated third-party bridges when present
├── scripts/
│   ├── link-local.mjs          # Offline local workspace linker
│   ├── check-contracts.mjs     # Recursive zero-DOM scan, import graph, .d.ts & gzip budget gate
│   ├── check-production-size.mjs # Minified import budgets
│   ├── catalog.mjs             # Extension catalog and documentation tables
│   ├── browser-visual.mjs      # Browser layout checks
│   ├── character-visual.mjs    # Character preview and baseline checks
│   ├── verify-tarballs.mjs     # All-workspace npm pack isolated consumer verification
│   └── build-site.mjs          # Six-language docs site builder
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

### Extension and override contract

- Keep the root entry limited to core, 2D and juice. Keep existing lightweight tools, including `fizzjs/physics` and `fizzjs/audio-synth`, on stable opt-in subpaths. New genre-specific systems belong in optional packages by default. Keep gameplay policies and provider selection in the game.
- Compose at application or scene creation. Preserve an existing compatible integration. For a new project, use the built-in path until the requested feature needs an extension. Prefer a new factory or node for additive features. Use a small typed callback or adapter for equivalent behavior. Promote a shared interface into the SDK only when concrete implementations demonstrate common semantics.
- Resolve one implementation per instance and responsibility. Explicit selection wins over the default. Reject invalid or conflicting choices before registering resources. Do not auto-discover runtime plugins, patch prototypes, mutate shared exports, rely on import order or silently fall back after a provider error. Override only documented extension methods and preserve superclass lifecycle obligations.
- Define units, coordinate space, phase, inputs, mutations, results, failure behavior and ownership. Use one simulation clock. Recreate mount-owned resources on remount and release them with `scene.trackMount()`. Leave borrowed services to their owner. Do not register the same step through both scene updates and app events.
- Official extensions use ESM with `sideEffects: false`, `./src/*.js` entries with matching declarations, a tested `fizzjs` peer range, and local modules or exported `fizzjs/*` subpaths. Only explicit bridges may also import declared third-party peers. Compose sibling packages at the app boundary. Keep host exceptions explicit and file-scoped.
- For each new package add headless behavior tests, a strict consumer example and a host compatibility note. Verify default behavior, explicit replacement, invalid selection, isolation, remount and cleanup where applicable. `npm run check` uses the development TypeScript parser. `npm run verify:pack` discovers workspace entries offline. Publishing stays explicitly configured.

### Selection, verification and package metadata

- Use `createSimulationStep` for synchronous ordered gameplay systems. Observe completed ticks with `afterFixedUpdate`. Test input ownership, failure rollback, remount and replay across separate target builds. Distinguish static selection, bundle measurements, runtime and device evidence.
- Treat the app as the composition root. Prefer compatible project code, then built-ins, official extensions, direct pure libraries and finally a bridge. Use [the extension guide](skills/fizzjs/references/extensions.md). Keep external renderers in charge of their own surfaces and never start two simulation clocks.
- Declare `fizzjsExtension` with kind (native, host or bridge), hosts, phase, capabilities and optional demo inclusion. Only bridges may add bounded third-party peers. Use `npm run catalog` to refresh the skill. Require strict consumer types and runtime tests in each declared verification environment. Keep bridges under `bridges/<slug>` outside the npm workspaces with isolated peers. Follow [bridge delivery](skills/fizzjs/references/bridge-delivery.md). Externalize every SDK and peer subpath in library builds. Verify production size, generated scaffolds and the current SDK peer bounds before release.
- Choose independently per target. Keep an existing complete engine when reuse adds no value. Start lightweight 2D games with the main package. An external renderer owns its surface. Assign one writer per input and simulation channel. Never replace a provider during a partial tick.
- Use `fizzjsExtension.entries` for per-export requirements, ownership, phase, units, disposal and verification. Regenerate all six architecture and comparison tables with `npm run catalog`. Keep peer consumers isolated.
- Reserve app.rng for rules. Derive named presentation streams once. Replay fixed ticks with app.advanceTicks and compare authoritative state across builds. Device checks are separate from static planning and simulated hosts.
- Use lowerCamelCase verbs for methods and descriptive parameters. Use `options`, `callback`, `dtMs`, `durationMs`, `rawDtMs` and explicit coordinate spaces. Use `createX` factories and paired lifecycle verbs. Keep documented overrides and existing public names stable.

## 4. Coding, Language & Extension Rules

- **Source code language**: All identifiers, file names, inline comments, error messages, test descriptions, and commit messages MUST be in English.
- **Documentation sync**: Update all six locales under `docs/`, `REFERENCE.md`, `skills/fizzjs/SKILL.md`, and `src/**/*.d.ts` together whenever public APIs change.
- **Module format**: Pure ES Modules (`"type": "module"`) with explicit `.js` extensions on all relative imports (runs directly in browsers, Douyin Station, and Node.js without mandatory bundling).
- **Formatting**: 2-space indent, LF endings, single quotes, semicolons, trailing commas in multiline literals, `const` over `let`, never `var`.
- **Naming**: `kebab-case.js` files, `PascalCase` classes/interfaces, `camelCase` methods/vars, `UPPER_SNAKE_CASE` constants.
- **Extension Norms (Future Growth)**:
  - New 2D display nodes MUST extend `Node2D`, rely only on public/protected extension hooks (`_measure`, `_layout`, `_update`, `_drawSelf`, `_setLayoutSize`, `destroyed`), respect `anchor` & `hitPadding`, and avoid per-frame allocations.
  - New layout containers MUST extend `LayoutNode`, collapse invisible children, stay hit-transparent by default, and respect child `margin` / `anchor`.
  - New host adapters MUST implement `HostAdapter` without leaking host globals or commercial/ad SDK fields into `core` or `2d`.
  - Official native and host extension packages live under `packages/*` (`@tinyfizz/fizzjs-*`), use only public `fizzjs/*` paths to access the SDK, and MUST NEVER increase core bundle size when unused. Bridges follow the isolated delivery contract above. Keep dependency-heavy developer tools outside runtime extension discovery.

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

The core compositing allowlist above applies to the three named directories. Extension checks still apply across the runtime catalog. Optional offscreen paths (e.g. Effects or Vector using `source-in`, `source-atop` or `destination-in`) must document their capabilities and verify actual output on claimed targets. Select compatible prebuilt resources before initialization where appropriate, or report unsupported capabilities explicitly. A static scan alone cannot establish pixel correctness.

---

## 6. Bundle Budgets & Mandatory Verification Checklist

### Tiered Gzip Budgets (Enforced by `scripts/check-contracts.mjs` on unminified source)
- `fizzjs/core`: **≤ 9 KiB** gzip
- `fizzjs/core` + `fizzjs/2d`: **≤ 26 KiB** gzip
- Full `core` + `2d` + `juice` + `host/web`: **≤ 35 KiB** gzip
- `fizzjs/input` (pure keyboard/gamepad, zero 2D dep): **≤ 2 KiB** gzip

### Production import budgets

`npm run check:size` measures minified ESM with gzip. Core and simulation-only each have a 7 KiB limit, input 2 KiB, core plus 2D 22 KiB, and the base stack with Juice and WebHost 28 KiB. Check the actual application separately including its renderer, target host and assets.

### Required Checks Before Finishing Any Change
1. Run `node scripts/link-local.mjs` and `npm run check` (includes `node scripts/check-contracts.mjs`, catalog verification and contract tests). Confirm zero violations and passing source gzip budgets.
2. Run `npm run test:all` (root + workspace package tests) — confirm 100% pass.
3. Run `node scripts/verify-tarballs.mjs` (`npm run verify:pack`) — confirm all packed workspace and root tarballs pass isolated consumer verification.
4. Keep `src/**/*.d.ts`, `packages/*/src/*.d.ts`, `REFERENCE.md`, `skills/fizzjs/SKILL.md`, and `docs/` in sync.
5. For changes affecting `examples/douyin-station-demo`, sync `vendor/fizzjs` and verify with `douyin-interact-bridge-cli check` when available.

---

## 7. Release & Code Review Redlines (Mandatory)

1. **NEVER tag, push a release tag, or run `npm run release` / `npm publish` without an explicit release instruction from the user.**
2. **Updating version numbers (`package.json`) or `CHANGELOG.md` is NOT permission to publish.** Even if the user discusses a version number or asks to update `CHANGELOG.md` / bump `package.json`, you MUST NOT tag or publish unless the user explicitly says to release/publish.
3. **Mandatory Code Review before any release:** Before requesting or executing a release, perform a thorough line-by-line review of the full diff (edge cases, `.d.ts` sync, host contracts, and real interactive regression tests), report any findings to the user, and wait for explicit release approval.

### Publishing official extensions

For an approved release, publish the SDK first if npm lacks the version in the root manifest. Pushing the matching `vX.Y.Z` tag triggers the SDK job in [Publish to npm](.github/workflows/publish.yml). Wait until npm lists that version. For stable extensions, confirm that `fizzjs@latest` resolves to it.

Run **Publish to npm** manually from `main` or the matching SDK tag. Choose one approved package per run. The workflow checks the version and runs `npm run verify` before publishing stable extensions directly to `latest` and prereleases to `beta`. When the SDK peer range changes, publish the updated extensions promptly to limit the time when default installs can conflict. Check the resulting tags and test a fresh install with strict peer dependencies.
