# Compose a game from capabilities

## Choose the smallest working combination

1. Record the target host, device class, input, safe area, visual style, gameplay loop, asset format and performance budget. Inspect installed packages, versions and existing renderer first.
2. Pick one owner per responsibility. Reuse a compatible implementation, then try a built-in subpath, then an official extension, then a direct third-party import. Add a small bridge when units, timing, input, rendering or ownership differ. Keep business rules and network protocols in the game.
3. Build one plan per target. A complete existing engine usually needs no second engine. Prefer sharing pure rules. Use `--engine=kaplay`, for example, to record that decision. Start new lightweight 2D projects with the FizzJS stack.
4. Measure the imports used by the shipping game. Prefer `fizzjs/core` for an external renderer, add `fizzjs/2d` only for Canvas scenes or a separate HUD. Browser ESM without a bundler still loads a barrel's re-exports.

## Plan and validate imports

Run [select-modules](../scripts/select-modules.mjs) from the project root after inspecting its installed dependencies. Consult [extension entries](../assets/extensions.json) and [example combinations](../assets/module-routes.json). Each run chooses a host entry automatically. The script reads package manifests and host probe results without executing providers or installing software.

```sh
node node_modules/fizzjs/skills/fizzjs/scripts/select-modules.mjs headless animated-character
node node_modules/fizzjs/skills/fizzjs/scripts/select-modules.mjs xiaohongshu tap-game
node node_modules/fizzjs/skills/fizzjs/scripts/select-modules.mjs web merge --evidence=probe.json
node node_modules/fizzjs/skills/fizzjs/scripts/select-modules.mjs web platformer --engine=kaplay
```

Record only observed features in `probe.json`. A Web drag game may require `{"host":"web","features":["canvas2d","pointer"]}`. Probe `web-canvas` on `xiaohongshu`, `minigame-api` on wx/tt/ttminis/ks/my, and `station-api` on douyin-station. For an optional project implementation include a provider per capability. Specify an exact installed package version or a project-local `./` file. List exclusive resources in `owns` and additional feature probes in `requires`. For example, a tested WebGL target can run `web web-3d --evidence=web.json` with the following file.

```json
{
  "host": "web",
  "features": ["webgl2"],
  "providers": [
    { "capability": "webgl-renderer", "entry": "three", "version": "0.188.0", "owns": ["world-surface"] }
  ]
}
```

- `verified` means the static plan matches the project and supplied evidence. Use the deduplicated `imports` for this target and confirm its production bundle, runtime and devices separately. Only headless has built-in simulation evidence. The planner lists project npm scripts under `commands`, preferring target-specific builds and tests. A null entry means no matching script. Inspect the scripts and use the project toolchain for acceptance. The planner never executes them.
- `review` means more evidence is required. `imports` stays empty until verified, while `suggestedImports` lists the planned unverified entries so you can inspect candidate subpaths (including all ten starter template IDs) without guessing. A bare `--provided=paperdoll` is only a claim. Check missing features, unresolved dependencies and unusual exports using the target's actual toolchain.
- `blocked` indicates a conflict such as an incompatible host, a missing installed export, an out-of-range peer or competing owners of one surface. Resolve the listed reasons before building.
- `keep-engine` preserves the existing complete engine. Plan FizzJS separately only for an established reuse case.

The planner checks direct dependencies in the project’s `node_modules` with explicit ESM exports. Use an independent probe per host and device class. Provide different named surfaces only when the application actually separates them and specifies compositing and input priority. Recheck versions and regenerate evidence after dependency changes.

## Integration boundaries

| Requirement | First choice | Contract |
| --- | --- | --- |
| Stateless pathfinding or scoring | Call the existing pure library directly | Transform board coordinates at the boundary |
| Sprite, shape or overlay | Extend Node2D or compose CustomNode2D | Use public/protected hooks, balance canvas saves even on failure, treat getRenderChildren() as borrowed read-only order |
| Rigid world, replay or AI | Inject a synchronous service into one scene | Convert milliseconds once. Give every body one writer |
| Platform services | HostAdapter | Host owns device input, visibility, clocks and supported APIs |
| External 2D/3D | External canvas and simulation-only app | Choose one clock and one input owner |

For a fixed step, the app emits `beforeTick` once per frame before scaling time. Each simulation step updates timers and tweens, then the scene and its children, then `afterFixedUpdate`, then pending mounts. `afterUpdate` runs once per frame, including frames with zero fixed steps. The design limit is five catch-up steps. Do not use frame delta to replay missed steps. With variable time there is no `afterFixedUpdate`. If order matters, run input → decisions → physics → collision resolution → animation → feedback inside one game-controlled update. The scene already ticks attached rigs. Rig controllers can declare `phase: 'pose'` or `'constraint'` before registration. Changes during a tick apply to additions next tick and removals immediately. `unuse` detaches without disposal. The caller then owns disposal.

Give each live app its own host and scene. A custom `SceneLike` implements public `update(dtMs)`, `render(ctx, layout)` and `handlePointer(...)` as needed. Use typed `AppEvents` for observation. Keep the one writer of each gameplay system in the intended simulation phase. For time-critical physics, step the world before reading its results. Use `createSimulationStep` from `fizzjs/extensions` for the ordered subset of `input`, `decide`, `physics`, `resolve` and `present`. Each handler receives milliseconds. It is synchronous. Bind the result once to `SceneLike.update` or `Scene2D.onUpdate`. The last phase writes presentation state. Draw once per frame. Record completed ticks in `afterFixedUpdate`. The live frame closes with `tickEnd` even on step failure, while strict `advanceTicks` skips frame hooks.

Input goes through the safe area, HUD and world. Only an unconsumed down reaches `app.on('unhandledPointerDown', (designX, designY, id) => ...)`. Do not subscribe a second time to the raw host. If the renderer owns interaction, disable WebHost capture and map logical coordinates exactly once. Keep logical viewport dimensions separate from the DPR-scaled backing buffer. On Douyin Station prefer native touch. Set `inputMode: 'dom'` only for a compatible preview. Pair `onBlur` with `onFocus` and clear held keys on suspension.

Register an app-wide service with `app.track`, a node resource with `node.track`, or a per-mount listener with `scene.trackMount`. Direct tracking accepts functions or objects with dispose, destroy or cancel. Wrap close, unsubscribe, free, release and terminate explicitly. Borrowed contexts, worlds and shared caches stay with the caller. Capture a scope before awaiting initialization. Register cancellation immediately when available. A late result must be released even when the same scene is mounted again.

```ts
import { createMountScope, createSimulationStep } from 'fizzjs/extensions';

async function attachWorld(
  mounted: import('fizzjs/2d').Scene2D,
  load: () => Promise<{ step(seconds: number): void; close(): void }>,
) {
  const scope = createMountScope(mounted);
  try {
    const world = scope.own(await load(), (value) => value.close());
    if (!world) return;
    if (mounted.onUpdate) throw new Error('Compose physics inside the existing update');
    const update = createSimulationStep({ physics: (dtMs) => world.step(dtMs / 1000) });
    mounted.onUpdate = update;
    scope.own(update, (owned) => {
      if (mounted.onUpdate === owned) mounted.onUpdate = null;
    });
    return scope;
  } catch (error) {
    scope.dispose();
    throw error;
  }
}
```

Call after mount with positive `fixedStepMs`. Wait for the world before starting gameplay. During initialization, register each acquired resource immediately. Use `scope.own(worker, w => w.terminate())` and `scope.own(handle, h => h.free())` for owned Worker and WASM handles. Ignore stale responses. A shared cache should transfer a separate lease per borrower. Release the lease, never the underlying shared device. A resource identity is registered once per scope. On transfer, remove it from the old tracker first or use an explicit lease. A failed mount detaches the new scene. Disposal of the previous scene is final. Dispose the returned scope before replacing the world in a live scene. For user-defined callbacks validate inputs, synchronous return shape and error behavior. Propagate failures. Never fall back after a partial update. A thrown fixed step consumes its time. Persist authoritative state or perform rollback at the game layer if required.

## External rendering

Use `createApp({ host, renderer: 'none' })` for simulation, timers and events. The app skips canvas acquisition, resizing and render callbacks. A WebHost still takes a canvas for dimensions. Set `pointerInput: false` if the other renderer owns pointer events. Use `keyboardInput: false` for external keyboard ownership. Map coordinates through the correct camera, reset controls on blur and give each input a single owner. For a FizzJS HUD over WebGL use a second transparent 2D canvas, synchronize dimensions and DPR, and route each gesture once.

- [Three.js](https://threejs.org/docs/pages/WebGLRenderer) can own the loop. Call `app.update(dtMs)` from `renderer.setAnimationLoop`, then render. Reset the previous timestamp after suspension. Stop the loop and release owned geometry, textures, materials and renderer.
- [Leafer](https://www.leaferjs.com/ui/en/reference/display/Leafer.html) can own layout, interaction and redraw. Map simulation state to its elements, or drive simulation from one existing frame callback. Remove listeners and destroy only owned views.

Do not start the app loop as well. Check context availability, resize, pause/resume, input and teardown on each target. Pass each entry’s `hostOptions` to `createWebHost`. The Chromium matrix checks the lane game at two pixel ratios, resize, input ownership, WebGL context loss and recovery, and remounts. LittleJS runs in a fresh document. Run `node scripts/check-platforms.mjs` for the minigame adapter with simulated APIs and headless tick comparisons. Check restricted devices and performance separately.

## Create an extension

Follow [bridge delivery](bridge-delivery.md) for third-party peers. Keep each bridge in `bridges/<slug>` with its own test dependencies. Leave `fizzjs`, `fizzjs/*` and peers external in library builds. Test actual results in the declared environment. A successful import alone proves only resolution.

Run the [generator](../scripts/create-extension.mjs) in a checkout with `npm run new:extension -- simulation @tinyfizz/fizzjs-example packages/example`. For an external project use your own npm scope and run the installed script with Node. Choose `node`, `simulation`, `bridge` or `host`. A bridge takes two more arguments, the peer name and a quoted bounded range such as `'>=1.0.0 <2.0.0'`. Generated packages are private and include declarations, a consumer, tests and metadata. Replace placeholders with tested capabilities. Run `npm run catalog` after changing workspace manifests. Refresh the workspace lockfile for workspace packages only.

Declare one `fizzjsExtension.entries` record for every exported subpath, with supported `hosts`, `capabilities`, required host features (`requires`), exclusive resources (`owns`), update `phase`, `timeUnit`, `disposal` and `verification` environments. Record actual test environments separately from declared host support. Use `simulated` for API doubles. The host starter borrows its platform. It leaves canvas access lazy, preserves the receiver of optional methods, and leaves disposal of the platform to its owner. For a bridge, pin tested peers in `tests/peers.json` and adapt `tests/peer-consumer.mjs` to run the real library API.

- Native and host packages declare only the FizzJS peer. Bridges declare additional tested third-party peers. Compose siblings in the app. External projects may directly import pure libraries. Keep optional providers out of the main package and avoid global registration, prototype patches and import-time work.
- Use PascalCase types/classes, lowerCamelCase methods/parameters, createX factories, pairs such as use/unuse or on/off, and explicit options, callback, dtMs, durationMs, seconds and coordinate spaces. Protected overrides call the required superclass hooks. Avoid allocations in frame code.
- In the SDK checkout run `npm run check`, `npm run check:extensions`, `npm run check:compat` and `npm run verify:pack`. For Web integration tests install `three@0.188.0 leafer-ui@2.3.6 littlejsengine@1.31.6` in a separate directory and run `npm run check:renderers -- /absolute/path/to/node_modules` with Playwright Chromium available.
- Use LittleJS only as an engine isolation test. In the repository test, LittleJS owns the document, input and manual stepping. Its update callback converts seconds to milliseconds once for the FizzJS simulation. Disable WebHost pointer capture and never call `app.start()` in this setup. Restart in a fresh document because LittleJS initializes once and binds document listeners. This test covers Chromium with Canvas 2D. Verify other hosts separately.

## Acceptance before delivery

Demonstrate one complete playable loop with production assets, responsive layout and readable localized text. Verify tap, drag, keyboard where supported, success, failure, restart and repeated transitions. Compare two instances side by side. Exercise slow initialization, cancellation, invalid overrides, duplicate events, failed rendering, cleanup failures and remounts against passing controls. Record screenshots at meaningful motion phases, host and device, exact versions, frame timings, memory growth, build bytes and any untested features. Distinguish a working prototype from a device-verified release.

## One game, several platforms

Reserve `app.rng` for gameplay. Create a named stream once per visual or audio system with `app.rng.fork('effects')` or another stable name. Never consume a gameplay roll to seed a renderer. Compare per-tick state with animation and particles enabled and disabled. Live updates may drop catch-up time. Inspect `app.tickCount` and `app.droppedMs`, and use fixed `app.advanceTicks(count)` under manual control for replay without the live frame clamp. Never call it from an update or alongside the app loop.

Build separate entry graphs. See the [lane game](../assets/platform-game/game.mjs) and the [Canvas](../assets/platform-game/canvas.mjs), [Leafer](../assets/platform-game/leafer.mjs) and [Three](../assets/platform-game/three.mjs) targets. Compile exactly one entry. Only its renderer peer is required. The design surface is 96 × 96 with responsive scaling. On Web, import `createGame` and `hostOptions` from the same target and call `createGame(createWebHost({ canvas, ...hostOptions }))`. Leafer handles interaction. Canvas and Three route pointers through WebHost. Send `game.choose(0 | 1 | 2)` as a command and call `game.frame(dtMs)` once per live frame. For deterministic playback use `game.app.advanceTicks(count)` with tick-indexed commands. The first valid choice per 50 simulation ticks counts. In the repository, run `node scripts/check-platforms.mjs` for simulated minigame and headless comparison, then verify real platform devices separately. Dispose the game when leaving. The fixture uses simple colored targets to make pixel checks deterministic.

Keep save data, command schemas, simulation and replay checksums independent of renderer objects. Convert touch, keyboard and platform actions into the same commands. Each target chooses its own asset loader, renderer, audio, storage and platform services. Keep physics identical for deterministic replays and multiplayer unless equivalence has been measured. When outcomes differ, version the simulation and route replays to their original version. Use an explicit load failure screen or a prevalidated fallback at startup. Never switch providers midway through a simulation step.

## Genre planning

- Board, card, idle and merge games can start with grid, input and feedback. Check restart and save migration.
- Runners and shooters can add broad-phase collision or pooling when profiling justifies it. Test high velocity and held inputs.
- Tactics, RPGs and tower defense can reuse external pathfinding, tile importers or spatial indexes. Keep camera and world coordinates distinct.
- Rhythm games need a measured audio clock and latency policy. Network games need authoritative state, recovery and replay protocols. Keep these in the game or specialist packages.
- Use an external renderer for GPU worlds or a vector workspace. Keep a 2D fallback only if the design and host support it. These are integration directions, not bundled genre engines.
