# Optional modules

## Choose one implementation

| Requirement | Default for a new game | When to extend |
| --- | --- | --- |
| Gravity, bounds, simple contacts | `stepBody` from `fizzjs/physics` | Use a separate world for joints or constraints. Give each body one simulation owner. |
| Recorded sound | `app.host.audio?.playSfx(key)` with a mapped key | Supply a compatible host audio adapter when integrating a platform service. |
| Procedural effect | `createAudioSynth({ audioContext })` on Web Audio hosts | Inject a game callback for a different sound system. A borrowed context stays open on disposal. |
| Layered animation | Sprites for simple swaps | Use motion for paperdolls and frame animation, rig for bones and pose clips. |
| Tile maps & tile collision | `GridBoard` from `fizzjs/grid` for board puzzles | Use `@tinyfizz/fizzjs-map` (`TileMap2D`, `resolveTileCollision`) for scrolling multi-layer Tiled maps, viewport culling, dynamic tile mutation, and AABB tile collision. |
| Pathfinding & navigation | Direct steering for simple patrol | Use `@tinyfizz/fizzjs-navigation` for zero-GC grid A*, NavMesh A* + Funnel smoothing, or weighted graph search. |

The [bounce scene](../assets/bounce-scene.mjs) is a game factory, not an SDK export. Its `advance` callback follows `typeof stepBody`. It mutates one world-space body in design units once per simulation step, accepts elapsed milliseconds and returns `{ grounded, bounced }`. The optional `playBounce()` replaces the host sound for that scene only. Map the host key `bounce` to a sound file if using the default. Without host audio the game runs silently. Invalid callback types throw during setup. Propagate errors from a selected implementation to avoid double updates.

Pass callbacks at construction. For existing scenes preserve their update handlers. In a single simulation update read commands, make decisions, step physics, resolve the outcome and update visuals in that order. Use `afterFixedUpdate` to observe completed steps with a positive `fixedStepMs`. Never drive the same body a second time. Track mount-owned listeners and disposables with `scene.trackMount()` and recreate them on each mount. The caller owns shared callbacks and services. Verify two instances side by side, detach and remount one, and check that the other continues unchanged.

## Choose the host before the implementation

Run [the module planner](extensions.md#plan-and-validate-imports) once for each deployment target. Keep the host, rendering surface, clock and input owners explicit. Only the chosen entry should appear in that target’s build. A supported host does not imply optional keyboard, gamepad, persistent storage or offscreen drawing capability. Use a real probe before enabling each. A complete existing game engine can stay in place with shared JavaScript rules.

## Read the selection evidence

Use the [planner](../scripts/select-modules.mjs) from the consuming project. It lists each selected entry, the reason for the choice, dependencies and versions, required host features, exclusive resources and disposal responsibilities. A local implementation can add requirements and owners. It cannot remove a reserved surface or choose an incompatible host. Mark resources as `disposal: "owner"` if the integration must release them. Project providers default to borrowed. Keep shared caches with their original owner.

- Only `verified` returns `imports` and project commands. During `review`, `imports` stays empty while `suggestedImports` exposes the planned candidate entries pending probe evidence; `blocked` and `keep-engine` return empty lists for both. This status covers the static plan and any evidence supplied so far. Check `verification` and `unknowns` before claiming a working build, runtime or device.
- `declared` checks target and feature compatibility. Interactive match-3, dress-up and animated-character templates require pointer evidence. Official visual capabilities such as paperdoll and skeletal animation require Canvas 2D evidence even outside templates. Pure steps, pose playback and hit stop can run without a drawing surface. Request `simulation-step` for ordered simulation hooks. A WebGL view needs a concrete renderer. Expose one owner for each surface and input channel.
- `dependencies` checks package manifests, ESM export paths and compatible peers. For a local JS or MJS provider, the [ESM parser](../scripts/inspect-local.mjs) follows static imports and re-exports inside the project, checking referenced packages without linking or executing code. A missing package needs review. Dynamic imports, alternative resolvers and assets require the actual build toolchain. The planner does not evaluate third-party package internals.
- `build` is `measured` when the supplied project artifact exists and matches the plan ID. The plan ID covers local source files and resolved package entry files. Rebuild after changing transitive package code. The planner records the selected artifact’s gzip size at level 9. Measure the full game including split chunks and artwork separately. An optional `estimatedGzipBytes` is a project estimate. Missing sizes stay null.
- `runtime` and `device` are `reported` only for matching caller-supplied results. Record actual environments and include failures. A simulated API or browser test is insufficient for a real device claim. A changed artifact or stale plan needs new evidence. Failed reports block selection.

### Reproduce a target plan

Run `node node_modules/fizzjs/skills/fizzjs/scripts/select-modules.mjs web web-3d --evidence=probe.json` in the project. Start with observed features and a provider, such as the project’s own `./views/three.mjs`. Build only that entry using the reviewed project scripts. Add `checks.planId` from the first result and the path of the compiled file. Rerun to get `artifactId`. After running each separate check use that ID in the matching report. The following values illustrate the data shape. Omit untested reports.

```json
{
  "host": "web",
  "features": ["webgl2"],
  "estimatedGzipBytes": 145000,
  "providers": [
    { "capability": "webgl-renderer", "entry": "./views/three.mjs", "owns": ["world-surface"], "disposal": "owner" }
  ],
  "checks": {
    "planId": "<planId>",
    "artifact": "./dist/web/game.js",
    "runtime": { "artifactId": "<artifactId>", "environment": "<browser and version>", "passed": true },
    "device": { "artifactId": "<artifactId>", "environment": "<device and OS>", "passed": true }
  }
}
```

Check `alternatives` when a target cannot satisfy a requirement. A fallback needs its own plan and acceptance run before startup. Keep simulation rules, input commands and save schemas consistent across builds. Version any changes to gameplay physics and compare state at each tick before sharing replays.

## Input and saved state

- Set `swipeThreshold` in design units. Test cancellation when a pointer ID is reused. Short confirm and cancel presses are retained until `input.read()`.
- Test drag across world and HUD under zoom and shake. Release over a rotated or scaled target without a final move event. Check the transformed bounds and confirm a successful drop consumes the tap.
- Handle a missing `getJSON<T>(key)` result (`null`) or pass a fallback.

## Public imports

Import only the subpaths used by the game.
- `fizzjs/ui`: `Badge2D`, `IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D` — zero-DOM casual UI kit (pill badges, icon+subtitle+badge buttons, click-blocking modals, inline multi-color text, auto-fading toasts).
- `fizzjs/grid`: `GridBoard` — 2D board model (`swap`, `neighbors4`/`neighbors8`, `findMatches`, `collapseGravity`, `cellToDesign`/`designToCell`) for match-3, Gomoku, 2048, Minesweeper, puzzles.
- `fizzjs/fsm`: `createStateMachine` — deterministic game-loop FSM (`title` → `playing` → `gameover`) with `allow` guards and `elapsedMs`.
- `fizzjs/input`: `createInput(app.host)` — pure keyboard (`WASD`/arrows) and W3C gamepad input (zero 2D dependency).
- `fizzjs/input/2d`: `VirtualJoystick2D`, `DPad2D` — zero-DOM virtual touch controls.
- `fizzjs/storage`: `createStorage(app.host, { namespace })` scopes saves and clearing to a game. Choose a unique nonempty name without colons. Check `temporary` before promising persistence and handle write errors. For v0.8 saves, list owned keys in `legacyKeys`. Omit `namespace` to move bare keys into `fizzjs:` while keeping existing destination values, or supply the original namespace to index old saves for `clear()`.
- `fizzjs/dnd`: `createDropZone`, `makeDraggable` — drag lift, zone hover, center snap, tween return.
- Use finite coordinates. `resamplePolyline` throws `RangeError` for a non-finite length or more than 65,536 output points. Curve subdivision stops at depth 16 at most.
- `fizzjs/geometry`: pure-math 2D vectors, affine matrices (`matMultiply`, `matInvert`), exact rotated bounds (`transformRectBounds`, `transformEllipseBounds`), y-down ring/hole winding & `pointInRegion`, segment intersection, Bezier evaluation/flattening, and corner-preserving polyline splitting (zero DOM, zero deps, `+0 B` when unused).
- `fizzjs/physics`: `aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`, `resolveCircleCollision`, `createObjectPool`.
- `fizzjs/audio-synth`: `createAudioSynth`, `createMetronome`, `noteToFreq` — Web Audio procedural synth & BPM clock (not for Douyin Station).
- `fizzjs/i18n`: `createI18n`, `SUPPORTED_LOCALES` — Interpolation with seven preset locale codes & fallback chain.
- `fizzjs/host/web` & `fizzjs/host/headless`: standard browser host & deterministic headless test host (`tapNode`, `swipeNode`, `getNodeCenterScreen`).
- Use `createWebHost({ canvas, safeArea, onSafeAreaChange })` with viewport CSS pixel edges. For Xiaohongshu mini tools, use `createXiaohongshuHost` from `@tinyfizz/fizzjs-host-minigame/xiaohongshu` (package 0.4.0) with `fizzjs@0.10.0` (or `0.3.0` on `0.9.1+`). Verify the simulated layout on devices.
- Official host extension `@tinyfizz/fizzjs-host-minigame`: `createMinigameHost` (`wx`/`tt`/`TTMinis.game`/`ks`/`my`) and `@tinyfizz/fizzjs-host-minigame/douyin-station` (`createDouyinStationHost`, `createStationBridgeHost`).
- Official vector art extension `@tinyfizz/fizzjs-vector`: zero-DOM offscreen Canvas 2D baking (`bakeVectorDoc`, `createVectorSprite`), SVG compiler (`compileVectorDocToSvg`), and five domain subpaths (`./organic`, `./anime`, `./nature`, `./props`, `./fx`).
- Official tile map extension `@tinyfizz/fizzjs-map`: zero-DOM orthogonal tilemap runtime (`parseTileMap`, `createTileMapData`, `loadTileMapSheets`, `TileMap2D` with `Camera2D` viewport culling and 16 GID transforms, dynamic `setTile`/`clearTile`, marker queries, and `resolveTileCollision` with optional one-way platforms).
- Official navigation extension `@tinyfizz/fizzjs-navigation`: zero-DOM pathfinding (`createAStarWorkspace`, `buildGridCostsFromMap`, `createGridNavigator`, `parseNavMesh`, `createNavMeshNavigator` with Funnel smoothing, and `createGraphNavigator`).
- Built-in `fizzjs/2d` & `fizzjs/juice`: `ProgressBar2D` (gradient fill), `Node2D.onSwipe`, `Node2D.blendMode` (`'source-over' | 'lighter'`), `buildLinearGradient`, `drawRoundedRectPath`, `drawBoxSurface` (`gloss` + gradient `fill`), `Scene2D({ clear: false, background: 'transparent' | { type: 'image', image } })`, global `createApp({ fontFamily, renderer })`, plus `juice.confetti`, `juice.countUp`, `juice.pulse`.
