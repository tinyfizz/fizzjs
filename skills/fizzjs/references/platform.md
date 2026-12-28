# Host boundaries

| Target | Entry point |
| --- | --- |
| Web | `createWebHost({ canvas })` from `fizzjs/host/web` |
| Tests | `createHeadlessHost` from `fizzjs/host/headless` |
| WeChat, Douyin, TikTok, Kuaishou, Alipay | `createMinigameHost` from `@tinyfizz/fizzjs-host-minigame` |
| Douyin Station | `createDouyinStationHost` from `@tinyfizz/fizzjs-host-minigame/douyin-station` |

For host-owned loops, call `app.update(dtMs)` then `app.render()` once per frame and pause on hide. Avoid starting a second loop with `app.start()`. For async scene imports, discard stale loads and notify readiness with `app.afterNextRender`. See [the dual-scene example](https://fizzjs.tinyfizz.com/en/getting-started.html).

Keep direct access to `document`, `window`, native image/audio constructors, browser storage, RAF and wall-clock timers outside game logic. Avoid `Path2D`, `roundRect`, `clip`, `lineDashOffset` writes, canvas DOM traversal, context prototype edits, raw `canvasX`/`canvasY` and offscreen hit canvases. Use geometry for hit tests. Limit blend modes to `source-over` and `lighter`.

For portable assets start with relative PNG/JPEG, MP3 and system or subset TTF fonts. Verify platform formats, audio unlock and offscreen support before depending on them. Keep platform policies, ads and storage credentials in the application layer.

Prefer built-in subpaths, then official extensions. For third-party physics, advance with `fixedStepMs` and `afterFixedUpdate`. Dispose listeners with `app.track` or `scene.trackMount`. Audit dependencies for host globals and bundle limits. GPU renderers need an appropriate host. Check [platform maturity](https://fizzjs.tinyfizz.com/en/platform-compatibility.html) and run the target container checks before claiming compatibility.
