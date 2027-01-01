# Changelog

All notable changes to **FizzJS** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.10.0] - 2027-01-01

### Added
- Added pure-math zero-DOM `fizzjs/geometry` subpath (`src/geometry/index.js`, ≤ 3 KiB minified gzip, `+0 B` when unused): 2D vectors, affine transforms, exact rotated rectangle & ellipse bounds (`transformRectBounds`, `transformEllipseBounds`), y-down ring/hole winding & `pointInRegion` (`inside`/`boundary`/`outside`), segment intersection, Bezier evaluation/adaptive flattening, and corner-preserving polyline splitting.
- Added `xiaohongshu` target host, `geometry` built-in capability, all 10 starter template IDs, and `suggestedImports` to `skills/fizzjs/assets/module-routes.json` and `select-modules.mjs`.

### Changed
- Upgraded `@tinyfizz/fizzjs-vector` to `0.2.0` consuming `fizzjs/geometry`, and aligned all official extension peer ranges to `>=0.10.0 <0.11.0`.
- Reduced the Skill entry from 11.8 KiB to 3.3 KiB (about 72%). The SDK workflow runs independently. Optional FizzDev commands live in a separate reference.

### Fixed
- Preserved direct `host.audio.setMuted(true)` state across background/foreground visibility transitions in `src/core/app.js` without regressing system audio interruptions.
- Closed all four tracked Vector 0.1.0 limitations in `@tinyfizz/fizzjs-vector@0.2.0` (rotated ellipse `screentoneRegion` bounds, non-standard SVG whitespace rejection, `< 1e-6` positive arc radius scaling, and primary error preservation on simultaneous draw/copy + `restore()` failures).
- Improved `skills/fizzjs/scripts/install.mjs` stale lock (`EEXIST`) recovery guidance and accurate `Installed` vs `Updated` output on fresh targets.

## [0.9.1] - 2026-12-31

### Added
- `createWebHost` accepts a `safeArea` snapshot, resolver or `null` and an `onSafeAreaChange` subscription. Supply viewport CSS pixel edges. Resolvers run again on size or DPR changes.
- Six-language examples cover embedded WebHost layout and the workspace Xiaohongshu adapter. The latter requires a separate host package with the `./xiaohongshu` export.

### Changed
- Updated the AI skill, API reference and package catalog for optional Vector 0.1.0. Its known limitations are tracked for 0.1.1.
- The skill installer supports `--check` and an explicit `--target`. `--update` verifies ownership and a staged copy, keeps a backup and attempts rollback on failure. Move unmarked 0.9.0 installations aside before installing afresh.

## [0.9.0] - 2026-12-29

### Changed
- Add ordered simulation phases in `fizzjs/extensions`, unconsumed pointer events, live tick cleanup and capability-aware manual app types.
- Isolate bridge peer installs, test actual consumer behavior and track plan, artifact, runtime and device evidence separately.
- Use public SceneLike methods and typed AppEvents. Require exclusive live hosts, scenes, clocks and Rig controllers. Roll back failed registrations and mounts.
- Scope save clearing to the game namespace and report storage failures. Reset held inputs on focus loss. Reject cycles and stale presses during scene mutations.
- Select providers by target entry, installed versions and probe evidence. Generate six-language budget and compatibility tables from the checked sources.

### Added
- Added named RNG streams, strict fixed-tick replay, live time accounting, temporary time scale limits and opt-out keyboard capture.
- Added `fizzjs/extensions` for mount-scoped ownership, `Node2D.getRenderChildren()` for ordered traversal, and `pointerInput: false` for WebHost integrations. Core can run without a canvas with `renderer: 'none'`.
- Added a capability catalog, a module planner, four private extension starters, isolated peer and entry checks and separate Canvas, Leafer and Three game entries. External renderers remain application dependencies.
- Documented how to select optional extensions and replace behavior per scene. Added a tested bounce example, workspace import checks and automatic ESM and TypeScript checks for packaged entry points.
- Reset particles and floating text with `juice.particles.clearEffects()`.
- Start from ten playable templates with localized game text. The docs, home page and demos support English, Simplified Chinese, Japanese, Korean, Spanish and Brazilian Portuguese.
- The bundled FizzJS skill includes offline JSON schemas for rig manifests, character artwork and acceptance checks, structured diagnostics and headless gameplay tests. Character playback checks require `@tinyfizz/fizzjs-rig` 0.2.0 or later.
- Added performance benchmarks, fault injection with passing controls, browser tests for packed consumers and visual regression checks across animation frames.

### Fixed
- Invalidate layouts when grid cell sizes change, keep Unicode code points intact during wrapping and truncation, and ignore invalid gamepad dead zones.
- Remeasure constrained rows and grids before placing siblings, resize icon buttons after content edits and suppress taps on targets disabled during release.
- Keep pop, shake and independent movement tweens from cancelling one another. Finish pointer cleanup when a host listener throws.
- Bind build evidence to installed entry files, check peer resolution from those files and distinguish template type imports from dynamic imports. Reject invalid SDK versions and multiline advanced blend assignments.
- Reflow explicit text on stretch, refresh unversioned safe areas and reject non-finite timer delays and intervals.
- Reuse idle native sound effects, forward Station audio interruptions and cancel bridge frames individually.
- Stabilize intrinsic canvas sizes across DPR changes and restore interrupted drags before scene teardown. Isolate delayed native audio stops.
- Defer queued fixed steps during a freeze, remeasure stretched columns and invalidate button metrics after font loads.
- Support explicit v0.8 save migration with `legacyKeys`, preserve literal tilde prefixes and keep idle game feedback current on storage failures.
- Protect reassigned visuals, roll back failed rig creation, exclude constraint offsets from blends and honor run head tilt. Preserve fractional frame timing over long loops.
- Check dependencies from their importing files, reject empty bridge peer ranges and allow only the exact candidate prerelease alongside the stable SDK range.
- Preserve flex text constraints, auto grid columns and pending fixed steps during pause. Cancel stale pointer ownership and handle listener changes during dispatch.
- Correct transformed controls, audio scheduling and host playback rollback. Keep UI text metrics and storage types consistent with runtime behavior.
- Verify extension peers and the generated catalog against the candidate SDK before publishing.
- Consume interrupted fixed steps once and unwind Canvas state when a draw hook fails.
- Share concurrent asset loads and allow retries after failure without stale cleanup removing a newer request.
- Preserve short confirm and cancel presses between input reads. Process the final pointer displacement on release and stop dispatch after a gesture handler cancels the pointer.
- Correct drag bounds, snapping and cancellation across transformed world and HUD nodes. Clean up web pointer state on interruption.

## [@tinyfizz/fizzjs-rig 0.1.0] - 2026-12-28

### Added
- **`@tinyfizz/fizzjs-rig` 0.1.0**: Added an optional zero-DOM 2D rigging package with `Bone2D` and `Rig2D` hierarchies, visual attachments, rest poses, and unified outlines.
- Added `PosePlayer` for pose transitions and keyframe clips, `SpringFollow`, `LookAt2D`, and `BlinkController` for layered character animation, and walk, run, jump, and strike clip presets.
- Added `createRigFromManifest` for building rigs and controllers from a manifest, plus TypeScript declarations, headless tests, and isolated package verification.
- Extended the FizzJS Showcase with HD and vector rig demonstrations, expressions, skins, and interactive animation controls.

## [@tinyfizz/fizzjs-effects 0.2.0] - 2026-12-27

### Added
- **`@tinyfizz/fizzjs-effects`**:
  - **`SpriteParticlePool extends Node2D`**: Zero-GC fixed-capacity textured/glowing particle pool with deterministic `rng`, `app.timeScale` / `HitStop` sync, `'source-over' | 'lighter'` blend modes, positive/negative `gravity`, `drag`, `startScale -> endScale`, `startAlpha -> endAlpha` (`fadeIn`), rotation/angular velocity, fake-3D `flip3d` tumbling, soft radial-dot fallback, and `emit()`, `burst()`, `splash()`, `steam()`, `sparkle()` presets.
  - **`Shockwave2D extends Node2D`**: Zero-GC expanding ring pool with 3-pass outer-bloom/inner-core glow (`glow`), `linear` / `quadOut` / `cubicOut` / `expoOut` easings, width & alpha decay, and `'lighter'` blend support.
  - **`LiquidSurface2D extends Node2D`**: Multi-layer cup/vessel liquid surface masked via `createOffscreenMask` (`destination-in`, zero `ctx.clip()`), featuring cylindrical 3D `volumeShade`, `meniscusDepth` rim sheen, rising micro-bubbles, multi-frequency sine waves, smooth `setFill(ratio)`, damped `splash(impulse)` & `tilt(angle)` slosh physics, and `setLayers(layers)`.
  - **`LightBurst2D extends Node2D`**: Counter-rotating dual-layer radial starburst glow with overexposed core (`pulse(strength, decay)`).
  - **`SpeedLines2D extends Node2D`**: Full-viewport comic impact speed lines overlay for `HitStop` / fever bursts (`trigger(durationMs, strength, color)`).
  - **`Trail2D` Enhancement**: Added dual-pass glowing energy ribbon rendering (`glow` + `coreColor`).
- **Examples (`examples/fizz-runway/`)**: Added the official **FizzJS Showcase** interactive feature explorer featuring the **Fizzy** mascot on a 3D floating island stage, a responsive desktop sidebar + mobile catalog drawer covering all 11 engine capabilities, `fizzjs/i18n` (`zh-CN` / `en`) switching, and step-by-step Auto Tour.
- **Tests & Docs**: Added `packages/effects/tests/vfx-primitives.test.js` and synced `packages/effects/src/index.d.ts`, `packages/effects/README.md`, `REFERENCE.md`, and `llms.txt`.

## [0.8.0] - 2026-12-27

### Added
- **3-Tier Scoped Cleanup (`fizzjs/core`, `fizzjs/2d`)**: Added `app.track()` / `app.untrack()`, `scene.trackMount()` / `scene.untrackMount()`, and `node.track()` / `node.untrack()` / `node.onDestroy()` for leak-free LIFO teardown.
- **Scene & Frame Loop Control**: Added `app.replaceScene(nextScene)` (auto-disposes previous scene), decoupled `app.update(dtMs)` + `app.render()` + `app.cancelPointers(immediate?)`, frame events (`beforeTick`, `afterFixedUpdate`, `afterUpdate`, `afterRender`), experimental `createApp({ renderer: 'none' })`, `Node2D.blendMode` (`'source-over' | 'lighter'`), `Node2D.destroyed`, `Node2D.off*` listeners, and protected TypeScript subclass hooks.
- **Official Optional Workspace Packages (`@tinyfizz/fizzjs-*`)**:
  - `@tinyfizz/fizzjs-host-minigame`: unified zero-DOM `createMinigameHost` (`wx`/`tt`/`TTMinis.game`/`ks`/`my`) and `./douyin-station` (`createDouyinStationHost`, `createStationBridgeHost`), all with `exportImage()`.
  - `@tinyfizz/fizzjs-motion`: analytical `SpringManager`, `squashStretch`, `createMicroMotion`, `SpriteAnimator`, and `Paperdoll2D`.
  - `@tinyfizz/fizzjs-effects`: arbitrated `createHitStop(app)`, zero-GC `Trail2D`, `ScreenFX2D`, and `createOffscreenMask`.
- **Packaging & Verification**: Added `scripts/link-local.mjs`, `scripts/verify-tarballs.mjs` (4-package offline `npm pack` + isolated runtime & strict TypeScript consumer verification), and recursive zero-DOM / unidirectional import-graph / `.d.ts` checks in `scripts/check-contracts.mjs`.

### Changed (Breaking)
- **Virtual Touch Controls Moved**: `VirtualJoystick2D` and `DPad2D` moved from `fizzjs/2d` to `fizzjs/input/2d` (keeping `fizzjs/input` pure keyboard/gamepad with zero 2D dependency).
- **Regional Hosts Extracted**: `fizzjs/host/minigame` → `@tinyfizz/fizzjs-host-minigame`; `fizzjs/host/douyin-station` → `@tinyfizz/fizzjs-host-minigame/douyin-station`.

### Removed (Breaking)
- Removed app/commercial modules from the open-source core: `fizzjs/monetize`, `fizzjs/poster` (use `host.exportImage()` and custom `Node2D` subclasses), `drawBrandFooter`, and `host.ads` / `headless.setRewardedAdResult`.

### Fixed
- **Runtime & Lifecycle**: Scene switches commit between fixed steps and after update/input/render passes; `app.pause()` cancels active pointers immediately; `afterNextRender` waits for a new draw; disabling, hiding, or removing a pressed node cancels active pointers and suppresses stale taps; cancelled `makeDraggable` gestures never fire `onDrop` and snap back cleanly on unmount.
- **Multi-Touch, Web & Audio**: Forward all `changedTouches` with single-target pointer exclusivity; map Web input using embedded CSS canvas bounds with loop-safe `ResizeObserver`; enforce separate `maxSfxCache` and `maxConcurrentAudio` (reserving 1 slot for BGM) and reclaim slots on natural end or playback failure.

## [0.7.0] - 2026-12-26

### Added
- **`fizzjs/2d` (`draw-utils.js`, `Scene2D`, `LayoutNode`, `Rect2D`, `ProgressBar2D`)**:
  - Added `buildFill()` with **`radial` gradient** support (`{ type: 'radial', cx?, cy?, r?, stops }`) across `Scene2D.background`, `drawBoxSurface`, and `ProgressBar2D`.
  - Added **`dash`** (contract-safe dashed strokes with `try/finally` reset and finite non-negative validation) and **`depth` / `depthColor`** (3D tactile bottom ledge with shadow ordering) to `drawBoxSurface`, `LayoutNode`, `Rect2D`, and `Button2D`.
- **`fizzjs/2d` (`Button2D`)**:
  - Added **`subtitle`** (with `subtitleColor`, `subtitleFontSize`, `subtitleFontWeight`, auto-sizing via `app.metrics`), **`icon`** (`ImageLike | string | (ctx, cx, cy, r) => void`, `iconSize`, `ctx.save/restore` isolated), **`trailingBadge`** (`string | { text, fill?, textColor?, fontSize? }`), **`align`** (`'center' | 'left'`), and tactile **`depth`** press depression.
- **Skill & Typography Comfort**: Raised default `headingPt`/`bodyPt` in `metrics.js` for effortless mobile readability and added Section 7 visual craft & concise copy rules to `skills/fizzjs/SKILL.md`.

### Fixed
- **`fizzjs/2d` (`Scene2D`)**: Include exact `localX` / `localY` on `onTap` and `onPointerUp` payloads by walking the ancestor `parentToLocal()` chain (matches `onPointerDown` under nested scale and rotation).
- **Review Hardening**: Guarded `Infinity`/non-finite values in `depth`, `dash`, `radial`, `iconSize`, and `trailingBadge.fontSize`; handled `subtitle: null`; accounted for `trailingBadge` height in `Button2D._measure()`; synced `src/2d/index.d.ts` (`59/59` tests passing).

## [0.6.0] - 2026-12-26

### Added
- **`fizzjs/core` (`SafeLayout`, `createResponsiveMetrics`, `createApp`)**:
  - Added hardware-independent logical sizing `layout.dp(pt)` & `app.dp(pt)` so typography, touch targets, and spacing render at consistent physical comfort across any `designWidth` (`390` vs `720`) and device DPR (`1×`/`2×`/`3×`).
  - Added `layout.sizeClass` (`'compact' | 'regular' | 'wide'`), `logicalWidth`, `logicalHeight`, and `designScale` computed from active safe area / viewport dimensions.
  - Added `createResponsiveMetrics(layout, overrides, onChange)` exposed as `app.metrics` (`titleSize`, `headingSize`, `bodySize`, `captionSize`, `minFontSize`, `buttonHeight`, `buttonFontSize`, `badgeFontSize`, `gap`, `padding`, `radius`, plus mutable `uiScale` emitting `'metricsChange'` for automatic scene relayout).
- **`fizzjs/2d` & `fizzjs/ui` (`Text2D`, `Button2D`, `Badge2D`, `Toast2D`)**:
  - Components now automatically adopt `app.metrics` defaults when `fontSize` / `height` are omitted, while strictly preserving explicit constructor props or post-construction mutations (including same-value pins via `Text2D._fontSizeVersion`).
  - Added `Text2D` `minFontSize` floor for `autoFit` and `Toast2D` `fontSize` getter/setter.

### Fixed
- **`fizzjs/host/douyin-station` (`createStationBridgeHost`)**: Derive logical viewport dimensions and `dpr` from `stationApp.dpr` / `stationApp.w` instead of reporting physical canvas size at `dpr: 1`, ensuring accurate `sizeClass` and `dp()` on 2×/3× devices.
- **Validation & Docs**: Guarded non-finite/`Infinity` viewport, `dp`, and `fontSize` inputs; synced `README.md`, `README.zh-CN.md`, `REFERENCE.md`, `skills/fizzjs/SKILL.md`, and `docs/*/api-design.md` (`54/54` tests passing).

## [0.5.1] - 2026-12-26

### Fixed
- **`fizzjs/2d` (`Scene2D`)**: Store the render-clear flag on `clearBeforeRender` instead of shadowing inherited `Node2D.clear()` (fixes runtime `scene.clear()` crash and TypeScript `TS2416`), while preserving backward-compatible `new Scene2D({ clear: false })`.
- **`fizzjs/2d` & `fizzjs/ui` (`Text2D`, `Button2D`, `Badge2D`)**: Stop `_lastConstraintW` from latching `maxWidth`, and reset `label.maxWidth` in `Button2D`/`Badge2D` `_measure()` so dynamic text growth widens cleanly.
- **`fizzjs/ui` (`IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D`)**: Added `IconButton2D._measure()`, proportional text auto-fit, and pill-width badges; made `Modal2D.card` interactive with viewport-clamped width so taps inside the card never close the modal; cached `RichText2D` segment widths to eliminate per-frame allocations; added `Toast2D._measure()` + anchor support; respected explicit `null` fill/stroke props.
- **`fizzjs/core` (`createApp`)**: Only auto-resume on `onVisibilityChange(true)` when paused by visibility loss (prevents unpausing user-paused games or prematurely starting unstarted apps).
- **`fizzjs/host/*` (`douyin-station`, `web`, `minigame`, `headless`)**: Track `bgmPlaying` across all 3 hosts so `setMuted(false)` never resurrects stopped BGM; destroy previous native `InnerAudioContext` on `playBgm` track switch; support `{ unsubscribe() }` handle from `dy.watchSafeArea`; bridge `createStationBridgeHost.storage` to `dy.getStorageSync/setStorageSync`; guard `null` storage values and flat safe-area snapshots; use `node.localToGlobal` + world camera transform in `getNodeCenterScreen` / `tapNode`.
- **`fizzjs/fsm`, `fizzjs/juice`, `fizzjs/physics`**: Guard re-entrant `transition()`/`reset()` inside `onExit`; preserve resting `originX` across overlapping `juice.shake(node)` calls; deduplicate `juice.countUp` updates; fix `confetti` `0`-coord and `floatText` nullable `stroke` defaults; separate concentric circles in `resolveCircleCollision`; scale `stepBody` bottom settle threshold for 30fps/high-gravity and clamp negative `dtMs` in drag.
- **Contracts & Types**: Added `ctx.clip()` check to `scripts/check-contracts.mjs`, synced `.d.ts` declarations across `core`, `2d`, `ui`, `juice`, and `host/douyin-station`, and added `AGENTS.md` Section 7 release/code-review redlines (`47/47` tests passing).

## [0.5.0] - 2026-12-26

### Added
- **`fizzjs/ui`** (new on-demand zero-DOM UI subpath):
  - `Badge2D` (pill status badge with gloss/gradient), `IconButton2D` (icon + title/subtitle + badge counter), `Modal2D` (backdrop click blocker + pop-in dialog card), `RichText2D` (inline multi-color/weight segments), and `Toast2D` (auto-fading banner).
- **`fizzjs/grid`** (new on-demand board/puzzle subpath):
  - `GridBoard` (`get`, `set`, `swap`, `neighbors4`, `neighbors8`, `findMatches`, `collapseGravity`, `cellToDesign`, `designToCell`, `clone`, `forEach`).
- **`fizzjs/fsm`** (new on-demand game state machine subpath):
  - `createStateMachine` with `allow` transition guards, `onEnter` / `onExit` / `onUpdate`, `elapsedMs`, and `reset`.
- **`fizzjs/host/douyin-station`**:
  - `createStationBridgeHost(stationApp)` official dual-scene bridge with design↔screen coordinate mapping, pooled audio (`seek(0)`), `forwardPointer`, and `syncLayout`.
  - `drawBrandFooter(ctx, opts)` dynamic `ctx.measureText` centered brand footer (prevents i18n text overlap).
- **`fizzjs/host/headless`**:
  - Interactive smoke-test helpers `getNodeCenterScreen(app, node)`, `tapNode(app, node)`, and `swipeNode(app, node, dir)` to catch real click/layout/avoidArea failures in CI.
- **`fizzjs/juice`**: Added `confetti`, `countUp`, and cancellable `pulse` helpers.
- **`fizzjs/physics`**: Added `resolveCircleCollision` (elastic separation + impulse) and `createObjectPool` (zero-GC object pooling).
- **`fizzjs/core` & `fizzjs/2d`**: Added global `createApp({ fontFamily })` inheritance in `Text2D`/`Button2D` and linear gradient `fill` support in `ProgressBar2D`.

## [0.4.1] - 2026-12-26

### Fixed
- **`fizzjs/core` (`createApp`)**: Accept `x`/`y` fallback on `HostPointerEvent` when `clientX`/`clientY` are omitted, guard non-finite coordinates, and subscribe to `host.onSafeAreaChange` so safe-area-only updates (without resize) relayout and emit `safeAreaChange`.
- **`fizzjs/core` (`TweenManager`)**: Snapshot active items during `update()` so chained tweens spawned inside `onComplete` are not prematurely advanced in the same frame; exclude cancelled tweens from `count`.
- **`fizzjs/host/douyin-station`**: Prefer `PointerEvent` when available (fixes mouse clicks on touch-capable desktop simulators where `'ontouchstart' in window`), bind native `dy.onShow`/`dy.onHide` for visibility pause/resume when `document` is absent, and call `seek(0)` when replaying pooled native audio.
- **`fizzjs/host/minigame`**: Call `seek(0)` alongside `stop()` when replaying pooled native `InnerAudioContext`.
- **`fizzjs/juice` (`ParticlePool`)**: Preserve inherited `ctx.globalAlpha` instead of clobbering it to `1`.
- **Exports & Types**: Re-export `buildLinearGradient` from `fizzjs/2d` and sync `src/core/index.d.ts` and `src/2d/index.d.ts` with all `0.4.0`/`0.4.1` APIs (`gloss`, `BoxFill`, `Scene2D` `clear`/`image` background, `getCanvas`, `onSafeAreaChange`, `HostPointerEvent.x/y`).

## [0.4.0] - 2026-12-26

### Added
- **`fizzjs/2d` (`draw-utils.js`)**: `buildLinearGradient(ctx, spec, x, y, w, h)` helper and support for linear gradient `fill` objects (`{ type: 'linear', horizontal?, stops }`) in `drawBoxSurface`.
- **`fizzjs/2d` (`Button2D`, `LayoutNode`, `Rect2D`)**: Optional `gloss` top specular highlight (`boolean | number`) rendered with a pure rounded-rect gradient strip and **zero `ctx.clip()`** (safe for Douyin Station native SDK contracts).
- **`fizzjs/2d` (`Scene2D`)**: Added `clear: false` / `background: 'transparent'` (to preserve host-drawn backdrop images) and cover-fit `background: { type: 'image', image }`.

### Fixed
- **`fizzjs/core` (`createApp`)**: Fallback to `host.getCanvas()` when a host adapter does not expose a direct `host.canvas` property.
- **Tests & Budgets**: Added `tests/station-sdk-fixes.test.js` (`33/33` passing) and updated the `core + 2d` unminified source gzip budget to `21 KB` (`20.41 KB` actual).

## [0.3.0] - 2026-12-26

### Added
- **`fizzjs/i18n`**: On-demand zero-DOM 7-language helper (`SUPPORTED_LOCALES = ['zh-CN', 'en', 'ja', 'ko', 'es', 'pt-BR', 'tr']`, `createI18n` with `{var}` interpolation, locale fallback chains, and runtime `setLocale()`).
- **`fizzjs/monetize`**: On-demand channel compliance guard (`resolveChannelConfig`, `isPartnerCtaAllowed` — strictly force-disables `partnerCTA` on `douyin-minigame`, `wechat-minigame`, and `web-arcade`, enabling it only on `web-h5-partner`) and unified `createAdsClient` rewarded-video wrapper with busy lock.
- Added `ads.showRewardedVideo` bridge to `fizzjs/host/minigame` (`createRewardedVideoAd` with single-settlement guard, listener cleanup, and `load()` retry) and `setRewardedAdResult` test helper to `fizzjs/host/headless`.

### Docs & AI Tooling
- Synced `README.md`, `README.zh-CN.md`, `REFERENCE.md`, and `skills/fizzjs/SKILL.md` with all 8 on-demand subpaths and added the Docs-First → `.d.ts` → Source lookup guideline to `SKILL.md`.

## [0.2.0] - 2026-12-26

### Added
- **On-demand zero-DOM subpaths** (keep `core + 2d` at `19.86 KB` gzip with zero bloat):
  - **`fizzjs/storage`**: Namespaced cross-host persistence (`get`, `set`, `remove`, `getJSON`, `setJSON`, `clear`) backed by `localStorage` (Web), `*StorageSync` (WeChat / Douyin / Kuaishou / Alipay / Douyin Station), and in-memory `Map` (Headless). Supports clearing pre-existing namespaced keys when `length`/`key(i)` is available.
  - **`fizzjs/dnd`**: `getNodeGlobalBounds`, `createDropZone`, and `makeDraggable` with drag lift (`dragZIndex`), hover enter/leave hooks, type filtering, center snap, and tween return on invalid drop (preserving home origin if re-dragged mid-return).
  - **`fizzjs/physics`**: Zero-dependency arcade physics (`aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`).
  - **`fizzjs/poster`**: `RadarChart2D` multi-axis polygon chart and cross-host `exportCanvasImage` (`toDataURL` on Web, `canvasToTempFilePath` on minigames).
  - **`fizzjs/audio-synth`**: Zero-copyright procedural Web Audio synth (`createAudioSynth`, `noteToFreq`, presets `'pop' | 'click' | 'coin' | 'jump' | 'hit' | 'win'`) and deterministic `dtMs`-driven `createMetronome`.
- Added optional `storage` adapters to `web`, `minigame`, `douyin-station`, and `headless` hosts, plus optional `exportImage` to `web` and `minigame` hosts and `HostAdapter` types.

### Fixed
- **CI**: Aligned `.github/workflows/ci.yml` to run `npm run check` and trimmed `src/2d/controls.js` so `core + 2d` passes both gzip level 6 (`20417 B <= 20480 B`) and level 9 (`19.86 KB`).

## [0.1.0] - 2026-12-25

### Positioning & AI Tooling
- Sharpened positioning around **AI-assisted creation** and **contract-safe zero-DOM restricted instant-game runtimes** (Douyin Station `dy`, WeChat/Douyin/Kuaishou/Alipay Minigames, single-file HTML cards, and H5 portals).
- Rewrote [AGENTS.md](./AGENTS.md), bilingual `README.md` / `README.zh-CN.md`, and `docs/{en,zh-CN}/` with a 5-engine selection matrix (Kontra.js, LeaferJS, LittleJS, KAPLAY, FizzJS).
- Added official AI delivery kit: [`skills/fizzjs/SKILL.md`](./skills/fizzjs/SKILL.md), single-file [`REFERENCE.md`](./REFERENCE.md), and [`llms.txt`](./llms.txt).

### Added
- **`fizzjs/core`**:
  - `EventBus` and `app.on` / `once` / `off` lifecycle events (`resize`, `safeAreaChange`, `firstRender`, `pause`, `resume`, `sceneChange`, `muteChange`).
  - Deterministic SplitMix32 PRNG `createRng(seed)` wired into `app.rng`.
  - Scoped `TimerManager` (`scene.after` / `scene.every`) with automatic cleanup on unmount/dispose.
  - Optional fixed timestep (`fixedStepMs`) and `app.timeScale` (slow-motion / hit-stop).
  - Formal `HostAudioAdapter` and `onMuteChange` host contracts.
- **`fizzjs/2d`**:
  - World vs. fixed HUD separation via `scene.hud` (immune to camera zoom/shake, hit-tested first).
  - Declarative safe-area layout containers: `SafeBox2D` (`safe` / `centeredBand` / `viewport` / `design`), `Stack2D` (`column` / `row` / `overlay` + `flex`), and `Grid2D`.
  - Content & UI nodes: `Rect2D`, `Circle2D`, and `Button2D` (isolated visual press scale, `pressedFill`, `disabled`, `hitPadding`).
  - Multiline CJK character-wrap + Latin word-wrap `Text2D` with `maxLines` ellipsis, reactive `maxWidth` setter, and intrinsic layout measurement.
  - `Node2D.localToGlobal()` / `getGlobalPosition()`, `Node2D.onSwipe(fn, threshold?)`, semantic anchor presets (`'center'`, etc.), and dirty-cached `zIndex` sorting.
  - Exported contract-safe drawing helpers `drawRoundedRectPath` and `drawBoxSurface`.
  - Built-in controls & feedback widgets: `ProgressBar2D`, `VirtualJoystick2D`, and `DPad2D`.
- **`fizzjs/input`**:
  - Optional zero-DOM `createInput(host, options)` unifying keyboard (`WASD` / `Arrow*` / `Enter` / `Space` / `Esc`) and W3C standard gamepad (left stick, D-pad, A/B buttons) into the same `{ x, y, direction }` shape as `VirtualJoystick2D` / `DPad2D`, with `confirmJustPressed` / `cancelJustPressed` edge detection.
- **`fizzjs/host/minigame`**:
  - Unified zero-DOM adapter covering `wx` / `tt` / `ks` / `my` with menu-capsule safe-area inset and `createInnerAudioContext` MP3 playback.
- **Verification & Tooling**:
  - `scripts/check-contracts.mjs` (`npm run check`): zero-DOM static redline scan (`window`, `document`, `Path2D`, `roundRect`, `lineDashOffset`, `setTimeout`, `setInterval`, etc.) and tiered gzip bundle budget gates.
  - Expanded headless tests (`tests/layout-architecture.test.js`, `tests/hosts.test.js`).

### Changed
- Decoupled `fizzjs/host/douyin-station` from `createWebHost` so it runs in both WebView and zero-DOM native containers with `dy.watchSafeArea()` and audio support.
- Added standard `HostAudioAdapter` (MP3 `Audio`), `onKey`, and `getGamepad` to `fizzjs/host/web`, and preferred `PointerEvent` over `ontouchstart` so touch laptops support mouse and touch together.
- Added `simulateKey` and `setGamepad` test helpers to `fizzjs/host/headless`.
- Upgraded `Sprite` and `NineSlice` to accept either `ImageLike` objects or string asset keys resolved via `app.assets`.
- Updated `ParticlePool` to use frame-rate-independent damping (`Math.pow(0.94, dtMs / 16.67)`) and deterministic `app.rng`.
- Updated `examples/douyin-station-demo` to use `SafeBox2D`, `Button2D`, and `scene.hud`.

### Fixed
- Fixed `Scene2D._handlePointer` inverse transform for `camera.zoom`.
- Fixed `Button2D` rapid-tap / `juice.pop()` scale drift by isolating press scale inside `_renderNode`.
- Fixed `SafeLayout.isPointInteractive()` rejecting clicks outside design bounds when no safe-area snapshot is provided.
- Fixed background audio suspension on `visibilitychange` while preserving explicit user mute state.
- Fixed nested layout containers skipping dirty updates in `_syncLayout`.
- Fixed `handlePointer` re-entrancy by scoping `inFrame` around pointer dispatch before `flushPendingMount()`.
- Avoided full-tree layout sync on high-frequency `pointermove` events.

## [0.0.1] - 2026-12-25

### Added
- Initial prototype with `fizzjs/core` (`createApp`, `Ease`, `TweenManager`, `SafeLayout`, `AssetLoader`), `fizzjs/2d` (`Node2D`, `Scene2D`, `Sprite`, `NineSlice`, `Text2D`, `CustomNode2D`, `Camera2D`), `fizzjs/juice` (`ParticlePool`, `createJuice`), and `host/{web,douyin-station,headless}`.
- Bilingual documentation site generator (`scripts/build-site.mjs`) and Douyin Station dual-scene demo.
