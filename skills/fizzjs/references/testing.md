# Verify an interaction

Run `node skills/fizzjs/assets/tap-game/verify.mjs` from a checkout, or `node node_modules/fizzjs/skills/fizzjs/assets/tap-game/verify.mjs` from an installed project. Copy both [scene](../assets/tap-game/scene.mjs) and [test](../assets/tap-game/verify.mjs) when adapting the starter. Use `app.mount(game.scene)` after `const game = createGameScene(app)`.

- Seed the app and drive `host.advanceFrame(dtMs)` after `app.start()`. Use `app.step(dtMs)` for manual stepping. Run one loop at a time.
- After the first draw, use `tapNode(app, game.target)` or `swipeNode`. A true result only means dispatch succeeded. Assert score, board or state. Repeat after reset, resize and safe area changes.
- On a missed tap check visibility, `interactive`, parent transforms, HUD interception and `getNodeCenterScreen`. Call `app.cancelPointers(true)` before replacing a board mid-gesture.
- On clipped labels test a narrow phone, a tablet and long translations. If HUD buttons shake, move them to `scene.hud`.
- For retained state, switch scenes and check old callbacks, then call `app.destroy()`. Advance another frame and verify drawing stopped. A long run alone cannot establish absence of leaks.
- For animation, sample rest, peak and completion. Verify one-shot completion and check the actual target device for image pivots, clipping and frame pacing. Headless draw logs cannot prove visual quality.

Use finite positive design dimensions and finite scene timer delays and intervals. Invalid timing yields an inactive handle. Monitor `app.droppedMs` during live play. For ordered simulation phases and completed tick events, see [extension timing](extensions.md).

## Run gameplay acceptance

From a checkout use `npm run check:games` for all ten across six languages or `npm run check:games -- merge` for one. From an installed project use `node node_modules/fizzjs/skills/fizzjs/scripts/check-games.mjs merge`. Omit the ID for the complete suite with both optional packages. A failed assertion or unknown ID exits nonzero. The full checkout gates are `npm run check:ai` and `npm run verify`. The latter also exercises the installed tarballs.

## Test an adapted game

Copy [acceptance.mjs](../scripts/acceptance.mjs) beside your scene, `stage.mjs` and `messages.mjs`, then save this example as `verify.mjs` next to a copied idle template. Run `node verify.mjs`. Running the packaged suite alone only verifies the original templates.

```js
import assert from 'node:assert/strict';
import { acceptGame } from './acceptance.mjs';
import { createGameScene } from './idle.mjs';

acceptGame(createGameScene, ({ game, tap, advance, snapshot }) => {
  tap(game.sun, game.sun, game.sun, game.buy);
  advance(1100);
  assert.deepEqual(snapshot(), { suns: 1, trees: 1 });
});
```

- Return `scene`, `resetBtn`, `hudNodes` (distinct visible HUD leaves), `snapshot()` (cloneable gameplay data) and input handles. For shuffled games supply a third argument `(state, initial) => { ... }` asserting restart invariants. The optional fourth argument is a seed, default 1. The fifth argument, `prepareRestart(controls)`, defaults to `play`. Supply a shorter action such as `({ game, tap }) => tap(game.sun)` for repeated resets. Both paths must leave observable progress in `snapshot()`.
- The synchronous play callback receives `app`, `host`, `game`, `snapshot`, `tap(...nodes)`, `drag(from, to)`, `swipe(node, direction)` and `advance(ms)`. Always assert a gameplay outcome. See [the ten cases](../scripts/check-games.mjs).
- Two fresh sessions compare the first phone input trace. The longer session repeats play and restart after resizing to 320 × 568, 768 × 1024 and 844 × 390. The 390 × 844 phone includes an inset and an exclusion zone. The harness checks HUD rectangles after interaction and reset, camera independence, first draw, replacement and teardown.
- After 50 consecutive restarts, 2,000 additional 16 ms frames probe transforms, node and timer growth and lingering tweens every 100 frames. Adjust those budgets for intentionally persistent effects. The first rendered frame supplies the resource budget. The harness checks scene and app timers, tweens, node input handlers and app and host subscriptions. It discards the old scene, checks for callbacks after 4.2 seconds and creates and discards five fresh scenes. Each one is unmounted and remounted before disposal. The first and second mounts must have equal resource counts. Register timers and listeners on each mount. For heap growth and target hardware see [performance checks](performance.md). Inspect text fit, frame pacing and touch targets on the target host.

Use `--json` with [check-games.mjs](../scripts/check-games.mjs) to collect the ID, locale, seed, error and expected and actual values when provided by the assertion. Run [check-api.mjs](../scripts/check-api.mjs) with the actual project files to check imports, method names and argument types. Install TypeScript 5.6 or newer in the project and `@types/node@22` when checking Node tests. In JavaScript, annotate untyped boundaries such as `@param {import('fizzjs/core').FizzApp} app` in JSDoc. The CLI checks side-effect imports without running game code. For non-JavaScript imports, pass your asset declaration file alongside the scene, e.g. `node .agents/skills/fizzjs/scripts/check-api.mjs scene.mjs assets.d.ts --json`.

To test a multi-touch restart, hold a pointer on the target, tap reset with a different pointer, then release the held one. Check both the score and the active drag position. Use `app.cancelPointers(true)` before clearing state. A HUD probe must have visible ancestors, positive opacity and nonzero scale.

## Install and update the skill

Install per project rather than globally so games on different SDK versions stay isolated. From the consuming project run `node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs` (installs to `.agents/skills/fizzjs` for Codex, Gemini CLI, Antigravity and Cursor) or pass `--target .claude/skills/fizzjs` for Claude Code. The [installer](../scripts/install.mjs) writes `.fizzjs-version` and `.fizzjs-owner`, refuses to overwrite an existing directory without `--update`, and checks version drift with `--check`.

- From 0.9.1, `--update` requires both FizzJS markers and a matching skill name. Move an unmarked installation (including 0.9.0) aside and run the installer without flags.
- Updates verify a staged copy and retain the prior directory in a sibling `.fizzjs-*/previous` backup path printed to stdout. Add `.fizzjs-*` (or `.agents/skills/.fizzjs-*`) to `.gitignore` so local update backups are not committed.
- Use real directory paths without symbolic links. If a previous run was interrupted and left a `.fizzjs.install-lock` directory behind, confirm no installer is active, inspect any `.fizzjs-*/previous` backups, and remove the stale lock directory before retrying.
- The bundled schemas work offline. Install `ajv@8` and `typescript@^5.6` as project dev dependencies for schema and API authoring checks, plus `@types/node@22` when type-checking Node-based acceptance scripts.

## Check the installed workflow

Run `npm run test:consumer-browser` from a checkout with Chromium installed. It packs the SDK, installs the project Skill, copies the idle template, checks that the original fails a double-harvest specification, and verifies diagnosis and repair of a type error. It then tests the changed rules headlessly and in Chromium. The headless part also runs in `npm run verify`.

When testing a drag, send the last move over an accepted tile and release over a rejected tile. Check the board and the return position. Also release outside the canvas and return with no buttons held. The tile must remain at its origin.

## Verify the acceptance checks

Run `npm run test:acceptance-faults` from a linked checkout with Chromium installed. `npm run test:faults:node` runs the Node portion only. Each stress round must start with a change, register exactly one reset tap and restore the expected state. The harness also tests all five remounted instances. A custom restart assertion should check each invariant explicitly, especially after a shuffle. Use a game-specific score or board assertion alongside these checks.

The negative cases include disabled, inert and unbound reset buttons, duplicate settlement, stale input, zero scoring, hidden HUD, missing timers and malformed diagnostics. Chromium intercepts pointer input, disables bursts and freezes the actor in separate test pages. A fault that goes undetected fails the suite.

For Rig2D expression changes use [character acceptance](character-slots.md#verify) with a trusted `--entry`. Record the character ID, actual PNG paths, blink cycles and tested scope. [Repair art and motion](troubleshooting.md#character-art-and-motion) before updating the visual baseline.
