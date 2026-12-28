# Game templates and testing

Choose a game below to play it. Open Code to see its factory. Copy the scene and `stage.mjs` + `messages.mjs` together, except for the standalone tap game. Both character games use `buddy.mjs` and `@tinyfizz/fizzjs-rig`. Dress up uses `@tinyfizz/fizzjs-motion`. The interactive character accepts local or AI-generated action lists through `setSequence`. No model is connected by default.

Switch languages without restarting. The ten templates support English, Simplified Chinese, Japanese, Korean, Spanish and Brazilian Portuguese.

`createGameScene(app, 'en')` · `game.setLocale('en')`

| Play 10 games | ID |
| --- | --- |
| [Tap](../starters/?game=tap-game) | `tap-game` |
| [Match three](../starters/?game=match-3) | `match-3` |
| [Merge](../starters/?game=merge) | `merge` |
| [Idle](../starters/?game=idle) | `idle` |
| [Runner](../starters/?game=runner) | `runner` |
| [Virtual pet](../starters/?game=virtual-pet) | `virtual-pet` |
| [Dress up](../starters/?game=dress-up) | `dress-up` |
| [Memory cards](../starters/?game=cards) | `cards` |
| [Interest card](../starters/?game=interest-card) | `interest-card` |
| [Interactive character](../starters/?game=character) | `character` |

Use `game.reset()` to cancel held gestures. After `app.mount(null)`, mount the same scene to resume its timers and layout. Test a pending turn and check the HUD after each input.

## Automated acceptance

Run these commands in the checkout after installing dependencies. They test one game, all ten games and the AI resources respectively. To test your changes, pass your own factory to `acceptGame`. Assert actual changes to the score or board after input.

```sh
npm run check:games -- merge
npm run check:games
npm run check:ai
npm run --silent check:games -- merge --json
```

Tap within 750 ms to keep a combo. Every third tap adds 10 bonus points after the multiplier. Dragging and snapping respect nested scale and rotation. Reset cancels pending touches. The harness checks 50 restarts, five scene recreations and subscription cleanup.

## Fix a failed check

- Tap has no effect — check the target center and whether a HUD decoration intercepts it.
- HUD overlaps — use `SafeBox2D` on `scene.hud` and test again on a narrow screen.
- Restart triggers an old action — cancel the pending timer, restart during a card mismatch and wait 700 ms.
- Replay differs — use `app.rng`, isolate saved data and compare the first differing action.

[Play 10 games](../starters/) · [Template sources](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [Automated acceptance](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [Troubleshooting](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md)

## Performance benchmarks

Measure the ten games, 1,000 nodes, 100 layout cells, 500 particles and groups of 20 and 100 rigs. The Node suite reports first frame, P50, P95, P99 and Canvas operation counts. Compare timings on the same machine.

```sh
npm run benchmark -- --output before.json
npm run benchmark -- --compare before.json --output after.json
npm run check:perf
npm run perf:trend -- before.json after.json
npx --no-install playwright-core install chromium
npm run test:browser
npm run test:consumer-browser
```

Before each of 50 stress resets, change the game state. Verify a single button hit and restored progress. Run `npm run test:acceptance-faults` after installing Chromium. The suite rejects blocked input, missing particles and frozen animation. A separate 844 × 310 landscape canvas checks safe areas and HUD touch targets.

Compare five-trial medians on one machine. After forced GC, both recreation and remounting the same scene have a 2 MiB growth budget per 48 cycles. Chromium checks six languages, tablet and landscape layouts, final states and four workloads at 4× CPU slowdown. Export a separate sample on a real phone.

[Measure browser frame intervals](../starters/?perf=1&game=virtual-pet&lang=en)

Skip 60 warmup intervals, record 300 and save JSON. Resizing, hiding the tab or switching languages restarts sampling. [Method and reference results](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
