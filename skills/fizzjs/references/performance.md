# Measure FizzJS performance

Use a source checkout with the workspace packages linked. A template installed from npm can still use the [browser sampler](https://fizzjs.tinyfizz.com/starters/?game=virtual-pet&lang=en&perf=1). The CLI and CI budgets live in the repository.

## Repeatable Node workloads

```sh
npm run link:local
npm run benchmark -- --output before.json
# Repeat after the change on the same machine.
npm run benchmark -- --compare before.json --output after.json
npm run check:perf
npm run perf:trend -- before.json after.json
```

- The full run measures all ten [games](templates.md) with scripted input, plus 1,000 rectangles under a moving camera, a 100-label grid with a changing cell, 500 particles, 20 animated rigs and 100 animated rigs. Each game starts in English and repeats a 120-frame round. These paths sample typical work. Use [game acceptance](testing.md) for win, loss, reset and locale coverage.
- Each trial uses a new headless app, seed 42, a 390 × 844 viewport at DPR 2, a 720 × 1560 design and 16 ms simulation steps. The initial frame includes scene construction, mounting and one step. Imports and app creation are outside the timer. The report uses the median initial frame from five trials.
- Each trial then discards 120 warmup frames and measures 480 frames. Each round visits every workload once. Protocol 3 computes nearest-rank P50, P95 and P99 per trial and reports the median of each metric across the five trials. Each duration includes input, update and mock Canvas logging. Timing excludes clearing the log. The simulation step is independent of elapsed time.
- `peakOps` counts the busiest frame's logged Canvas operations. `totalOps` covers 480 measured frames. The full run checks operation counts across trials. The counts include transforms and path construction. They do not measure GPU calls, paint time or device FPS.
- `npm run verify` includes `check:perf`. This single-trial check uses `scripts/benchmark-budgets.json`, initially rounded up 10% above observed counts. It rejects excessive peak or total operations and totals below 70% of budget to catch missing work. Inspect the scene and call counts before changing a budget. CI also saves the five-trial report as `headless-benchmark` on Node 24.
- `--compare` checks Node version, OS, architecture, CPU model, workload set and settings. It fails when a workload's P95 increases by **both** more than 25% and more than 0.1 ms. The first frame has a separate threshold of more than 25% and more than 0.5 ms. Repeat in a quiet environment before attributing a timing change to code. Compare on the same physical device and power profile.

## Verifying the workload

An untimed replay with the same seed and frame sequence must produce the same total Canvas operation count as the timed trials. The `activity` object records peak visible nodes including scene and HUD roots, peak active particles, bone and controller update calls, and changes in the rig body’s vertical position. These counters apply to the replay only. `effectiveInputs` counts input steps that changed the game snapshot, excluding resets. The runner counts starts and jumps. `scores` counts score increases, `matches` counts successful swaps, and `merges` counts accepted drops. A separate score assertion prevents empty play from looking fast.

## Retained memory and history

The npm scripts enable `--expose-gc`. After the timing trials, each workload warms up for eight create/play/dispose cycles. Each cycle draws a first frame and 24 input/update frames. Six more batches of eight cycles are separated by forced collections. The report stores seven V8 heap samples, net bytes and bytes per cycle. The initial budget is 2 MiB net growth per workload across 48 measured cycles. A second series runs 48 unmount and remount cycles on one scene, with a step before and after input and a separate 2 MiB budget. Negative growth is normal. These samples exclude GPU allocations and do not prove the absence of leaks.

Pass two or more JSON reports in time order to `npm run perf:trend -- before.json middle.json after.json`. Add `--gate` to check the last pair against both timing thresholds and both latest memory budgets. An independent CI job runs the base and candidate on the same runner, writes a Markdown summary and saves the reports. CI records the candidate alone if no base benchmark exists. For an intentional version increase use `--gate --migrate` with two reports. This starts a new timing baseline and still checks candidate memory. Downgrades, changed environments and unversioned settings changes fail. Use matching environments and protocol versions when comparing saved reports.

## Browser regression

Install Chromium with `npx --no-install playwright-core install chromium` or set `CHROMIUM_PATH` to an existing browser executable. Run `npm run test:browser` from a checkout. CI runs this separately from `npm run verify`. The suite checks all 60 localized starts on phone, tablet and landscape viewports, plus 60 true landscape cases and 54 localized end states, 294 total. The wide fixture uses an 844 × 310 canvas, safe insets and a 96 px exclusion on the right. It checks HUD bounds and touch mapping. It checks game outcomes, button text, overlapping labels, CJK glyphs and live language switching. A fourfold CPU slowdown samples 300 callback intervals each for tapping, character animation, matching and repeated particle bursts. Each run must deliver the expected inputs and show actual scoring, board changes, bone motion or sustained live particles. The browser counters include warmup. The interval series excludes it. `over50ms` counts intervals above 50 ms. `longestOver33msRun` records the longest run above 1000/30 ms. Install CJK fonts such as Noto CJK on Linux. Inspect PNGs and the sampled report under `dist/regression`. The compact luminance baselines tolerate font rasterization differences. After reviewing intentional visual changes, regenerate with `npm run test:browser -- --update` and rerun without the flag.

## Browser frame pacing

Open [a measured pet session](https://fizzjs.tinyfizz.com/starters/?game=virtual-pet&lang=en&perf=1) or append `&perf=1` to a game URL. Perform the same actions on each run. The sampler skips 60 callback intervals and records 300. Switching locale, resizing or hiding the page starts a fresh sample. Save JSON for the interval series, percentiles, count above 33⅓ ms, locale, canvas size, DPR and user agent.

Compare like displays and refresh rates. Callback intervals include browser scheduling and other page activity. Use real target hardware to evaluate input latency, image quality and thermal throttling. The optional sampler runs in the web entry point only.

## Initial reference run

Apple M4 Pro, macOS arm64, Node v26.13.1. Times are milliseconds from a single full run of protocol version 2. Use fresh local JSON for comparisons.

| Workload | First frame | P50 | P95 | P99 | Peak ops |
| --- | --- | --- | --- | --- | --- |
| nodes-1000 | 1.172 | 0.081 | 0.204 | 0.298 | 10010 |
| layout-100 | 0.322 | 0.017 | 0.027 | 0.040 | 413 |
| particles-500 | 0.334 | 0.019 | 0.024 | 0.038 | 1512 |
| rig-20 | 0.763 | 0.065 | 0.088 | 0.214 | 2196 |
| rig-100 | 1.771 | 0.302 | 0.464 | 0.585 | 10921 |
| tap-game | 0.300 | 0.005 | 0.023 | 0.035 | 171 |
| match-3 | 0.304 | 0.018 | 0.038 | 0.069 | 839 |
| merge | 0.183 | 0.009 | 0.015 | 0.037 | 467 |
| idle | 0.179 | 0.003 | 0.013 | 0.019 | 111 |
| runner | 0.123 | 0.005 | 0.008 | 0.017 | 142 |
| virtual-pet | 0.300 | 0.006 | 0.015 | 0.021 | 232 |
| dress-up | 0.098 | 0.005 | 0.020 | 0.026 | 228 |
| cards | 0.106 | 0.005 | 0.014 | 0.021 | 244 |
| interest-card | 0.071 | 0.004 | 0.010 | 0.017 | 158 |
| character | 0.119 | 0.007 | 0.016 | 0.021 | 267 |
