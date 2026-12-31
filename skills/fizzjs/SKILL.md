---
name: fizzjs
description: Build, port, debug or test FizzJS 2D games for web and minigame hosts. Use for FizzJS scene layout, input, effects, Rig animation, layered PNG artwork, expression and accessory slots, JSON manifests and deterministic gameplay verification.
---

# FizzJS game development

Identify the target host, existing entry point, installed package versions and the interaction the player should see. Preserve the project's structure. For a new game, start from the smallest playable loop and verify it before adding effects.

For architecture and library selection start with [Compose a game from capabilities](references/extensions.md). Use the [planner](scripts/select-modules.mjs) to identify missing capabilities. Confirm an actual playable loop, visual quality, ownership and measured cost before delivery.

## Choose a runtime per target

Start lightweight 2D projects with FizzJS alone. For an existing full engine with no specific reuse benefit, accept `keep-engine`. Use only the `verified` plan’s imports. Supply observed features via `--evidence=probe.json` for `review` and resolve `blocked` conflicts first. Validate devices separately. Keep third-party imports confined to the target entry and pass its `hostOptions` to WebHost. Avoid switching libraries during a tick.

Give each app its own host, scene and clock. Assign one writer per input channel and controller. Use public `SceneLike` methods for a custom scene and `AppEvents` for observation. Use `app.rng.fork('visual')` once for presentation. Compare per-tick state with `app.advanceTicks(count)` and a positive fixed step under manual control. Check `app.droppedMs` during live play. Scope saves to a game namespace, report write failures and check `storage.temporary`. For v0.8 saves, list owned keys in `legacyKeys`. Omit `namespace` to move bare keys into `fizzjs:` while keeping existing destination values, or supply the original namespace to index old saves for `clear()`.

## Standalone installation

Target `fizzjs@0.9.1` for these examples. Rig is optional. Character playback checks require `@tinyfizz/fizzjs-rig` 0.2.0 or later for `PosePlayer.clipTimeMs`. Merge duplicate spring targets before loading older manifests.

Run `node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs` from the consumer project to install into `.agents/skills/fizzjs` (for Codex, Gemini CLI, Antigravity, and Cursor), or pass `--target .claude/skills/fizzjs` for Claude Code. Install per project rather than globally so games on different SDK versions stay isolated. The [installer](scripts/install.mjs) records the SDK version in `.fizzjs-version` and refuses to overwrite an existing skill unless `--update` is passed after upgrading `fizzjs`; run `--check` to detect version drift. Project-local placement lets the examples resolve the project's SDK, and installed `node_modules/fizzjs` `.d.ts` declarations remain the runtime source of truth. Rig and motion are optional except for their templates. The bundled schemas work offline. Install `ajv@8` and `typescript@^5.6` as project dev dependencies for the two authoring checks. Include `@types/node@22` for type-checking Node-based acceptance scripts.

Use the [API checker](scripts/check-api.mjs) on the edited game file with `node .agents/skills/fizzjs/scripts/check-api.mjs scene.mjs --json`. Annotate the app parameter as `import('fizzjs/core').FizzApp` in JSDoc. Rig, API and game checks support `--json` and exit nonzero on failure.

From 0.9.1, `--update` requires the FizzJS owner and version markers and a matching skill name. Move an unmarked installation (including 0.9.0) aside and run the installer without flags. Updates verify a staged copy and print the backup path. Recover local edits from that backup. Use real directory paths without symbolic links.

## Interaction and reset

Use finite delays and intervals for scene timers. Invalid timing returns an inactive handle. Check the boolean result of `PosePlayer.play()` and `transitionTo()`. Non-finite clip, transition or blend durations leave the current playback intact.

Call `juice.particles.clearEffects()` on reset to clear particles and floating text. Drag between world and HUD nodes in the same scene, even during camera zoom, movement or shake. The release position counts even without a final move event. A successful drop consumes the tap. Short confirm and cancel presses are retained until the next `input.read()`.

## Choose the relevant resource

- New game — choose one of [ten playable templates](references/templates.md) and its [input assertions](scripts/check-games.mjs). For a minimal tap loop adapt [scene.mjs](assets/tap-game/scene.mjs) and [verify.mjs](assets/tap-game/verify.mjs) together. The factory returns an object. Mount its `scene` and keep the other handles for tests.
- Localized templates — pass a locale to `createGameScene(app, locale)` and use `game.setLocale(locale)` for live changes. Translate visible cues and preserve command IDs. Use `game.reset()` to cancel pending input and restart. Check the same scene after unmount and remount.
- Performance — follow the [benchmark protocol](references/performance.md) to reproduce a workload, check operation budgets and compare timing on the same machine.
- Layout, safe areas, localized text or visual feedback — [Layout and feedback](references/layout.md).
- Platform integration, lifecycle, Canvas restrictions or third-party SDKs — [Host boundaries](references/platform.md).
- Boards, drag and drop, input, physics, storage, audio or UI — [Module selection](references/modules.md).
- Finished characters and visual demos — default to [preloaded transparent PNG sprites](references/character-art.md). Keep geometric stand-ins for tests and prototypes. Honor deliberately vector-based art direction.
- `@tinyfizz/fizzjs-vector` — Canvas SVG arcs use native ellipse or a transformed arc when available; Cel children use existing base alpha; handle committed cleanup errors and verify SVG filter support on each target. Choose Vector for authored layers and palette changes. Flat, line and cel artwork can share the same part coordinates. Select a compatible target before mounting. Bake on change, animate the Sprite and track the owning handle. Check real pixels separately from headless structure. See [vector art](references/vector-art.md). During onCleanupError, rebake and dispose on the same handle throw. Defer them until the call returns. ES2020 declarations expose errors and cause structurally. Runtime cleanup reporting still uses AggregateError. Arc arithmetic overflow fails validation before allocation.
  - For seeded hair, use `hairBangs` / `hairFlow` (`{ variation: 0.8, splitTips: 0.6, flyaways: 4, seed: 31 }`). Variation and split depth range from 0 to 1. Extra strands round to 0–12 independently of `wisps`. All three default to zero to preserve existing art. The local seed accepts numbers or strings and defaults to 9.
- Expressions and accessories — use the [slot recipe](references/character-slots.md) and [working character](assets/character-slots/scene.mjs). Swap the texture for aligned variants or toggle preattached children for different silhouettes. Preserve playback and blink ownership. Validate the [art schema](assets/schemas/character-art.schema.json) and [check schema](assets/schemas/character-check.schema.json). Set [motion, slot and viewport expectations](assets/character-slots/character-check.json) next to the scene. For a trusted copy run [character acceptance](scripts/check-character.mjs) with `--entry ./character-slots/scene.mjs --json`. Confirm `scope: project`, ID and resolved image paths. Without an entry only the bundled sample runs. Read `issues[].code` and `hint` before changing artwork. Check `PosePlayer.clipTimeMs` for unexpected speed or direction. See [character repairs](references/troubleshooting.md#character-art-and-motion).
- Skeletal characters — [Rig authoring](references/character-animation.md). Use `@tinyfizz/fizzjs-rig` for a `Rig2D` with `Bone2D` attachments or `createRigFromManifest`. The scene samples `PosePlayer` before `SpringFollow`, `LookAt2D` and `BlinkController`.
- Automated acceptance — [Verification](references/testing.md). Use the [headless harness](scripts/acceptance.mjs) with your edited scene. Run `npm run check:games -- <id>` in a checkout to reproduce a stock template.
- For drag and drop, use transformed bounds and test rotated or scaled targets. For Rig, declare at most one spring per bone and use clips of at least 16 ms.
- Broken input, layout, game state or animation — [Common errors and fixes](references/troubleshooting.md). Capture the failing seed, viewport and action before editing.

Look up unfamiliar calls in the [quick reference](https://fizzjs.tinyfizz.com/REFERENCE.md), then check the installed subpath's declarations. Use the package export map for paths such as `fizzjs/input/2d`. Avoid guessing option names. The [AI index](https://fizzjs.tinyfizz.com/llms.txt) links to longer guides.

Use `createWebHost({ canvas, safeArea, onSafeAreaChange })` with viewport CSS pixel edges. For Xiaohongshu mini tools, use `createXiaohongshuHost` from `@tinyfizz/fizzjs-host-minigame/xiaohongshu` with fizzjs 0.9.1. Check the export first (workspace only, absent in published host-minigame 0.2.0). Verify the simulated layout on devices. See [host examples](references/platform.md).

### Vector 0.1.0 limitations tracked for 0.1.1

- Use standard SVG whitespace. Other separators such as U+00A0 can pass validation while SVG drops the path.
- A positive radius below `1e-6` can become a line on Canvas.
- If drawing or copying and `restore` both fail, the second error can hide the first.
- `screentoneRegion` can lose dots at both ends of a rotated ellipse on either backend. For a quarter turn, swap the radii and omit the rotation.

## Extension selection

Use [module selection](references/modules.md) per target. A verified plan checks static requirements only. Report measured artifact size and runtime and device evidence separately. For third-party peers follow [bridge delivery](references/bridge-delivery.md). Assign one owner for each clock, input stream, renderer and owned resource. Use `createSimulationStep` from `fizzjs/extensions` inside the scene update for ordered input, decisions, physics, resolution and presentation. Record results with `afterFixedUpdate`. Route gameplay presses through `unhandledPointerDown` after HUD and world hit testing.

Preserve a compatible project integration. Otherwise start with the built-in subpath. Add a specialist package only for a required capability, after checking its peer range and host support. Choose one implementation per responsibility at setup. Never patch shared prototypes or select by import order. See [module selection and the tested override recipe](references/modules.md).

## Runtime invariants

- Use finite positive design dimensions. Check `getJSON<T>(key)` for `null` or supply a fallback. Set `swipeThreshold` in design units and handle cancelled presses when a host reuses a pointer ID.
- Use `justify: 'stretch'` for overlay height. Check wrapped text at its allocated width. Set effect capacities `maxPoints` and `bubbleCount` at construction. Only `SpeedLines2D.lineCount` can be resized among these three.
- Import only required public subpaths. Keep DOM, device APIs and frame scheduling in the host or browser entry point. Use `app.assets`, `app.rng`, `scene.timers` and `scene.tweens` in scenes.
- Put gameplay on `scene` and fixed overlays on `scene.hud`. Start HUD layout with `SafeBox2D`. Verify hit priority and coordinates while the camera moves.
- Prefer `app.replaceScene(next)` when discarding a scene. Use `scene.trackMount()` for mount lifetime and `node.track()` or `node.onDestroy()` for node lifetime.
- Exercise the requested interaction using real input and assert an observable state change. Check reset and teardown. For visual changes, inspect the rendered game on the target viewport. Report any unverified host behavior.
