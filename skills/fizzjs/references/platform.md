# Host boundaries

| Target | Entry point |
| --- | --- |
| Web | `createWebHost({ canvas })` from `fizzjs/host/web` |
| Tests | `createHeadlessHost` from `fizzjs/host/headless` |
| WeChat, Douyin, TikTok, Kuaishou, Alipay | `createMinigameHost` from `@tinyfizz/fizzjs-host-minigame` |
| Xiaohongshu mini tools | `createXiaohongshuHost` from `@tinyfizz/fizzjs-host-minigame/xiaohongshu` (0.4.0, simulated) |
| Douyin Station | `createDouyinStationHost` from `@tinyfizz/fizzjs-host-minigame/douyin-station` |

For host-owned loops, call `app.update(dtMs)` then `app.render()` once per frame and pause on hide. Avoid starting a second loop with `app.start()`. For async scene imports, discard stale loads and notify readiness with `app.afterNextRender`. See [the dual-scene example](https://fizzjs.tinyfizz.com/en/getting-started.html).

Keep direct access to `document`, `window`, native image/audio constructors, browser storage, RAF and wall-clock timers outside game logic. Avoid `Path2D`, `roundRect`, `clip`, `lineDashOffset` writes, canvas DOM traversal, context prototype edits, raw `canvasX`/`canvasY` and offscreen hit canvases. Use geometry for hit tests. Limit blend modes to `source-over` and `lighter`.

For portable assets start with relative PNG/JPEG, MP3 and system or subset TTF fonts. Verify platform formats, audio unlock and offscreen support before depending on them. Keep platform policies, ads and storage credentials in the application layer.

Prefer built-in subpaths, then official extensions. For third-party physics, advance with `fixedStepMs` and `afterFixedUpdate`. Dispose listeners with `app.track` or `scene.trackMount`. Audit dependencies for host globals and bundle limits. GPU renderers need an appropriate host. Check [platform maturity](https://fizzjs.tinyfizz.com/en/platform-compatibility.html) and run the target container checks before claiming compatibility.

### WebHost safe areas

With `fizzjs@0.10.0` (introduced in `0.9.1`), choose one host per canvas and pass it to `createApp({ host })`. Use viewport CSS pixels for `SafeAreaSnapshot`. Both `safeArea` and each rectangle in `avoidAreas` use edge coordinates. Do not multiply by DPR or pass inset widths as right and bottom.

```ts
import { createWebHost } from 'fizzjs/host/web';
import type * as Core from 'fizzjs/core';

export function embeddedHost(canvas: Core.CanvasLike) {
  return createWebHost({
    canvas,
    safeArea: ({ width, height }) => ({
      safeArea: { left: 0, top: Math.min(44, height), right: width, bottom: height },
      avoidAreas: [],
    }),
  });
}

export function subscribedHost(
  canvas: Core.CanvasLike,
  initial: Core.SafeAreaSnapshot | null,
  subscribe: (push: (value: Core.SafeAreaSnapshot | null) => void) => () => void,
) {
  return createWebHost({ canvas, safeArea: initial, onSafeAreaChange: subscribe });
}
```

`safeArea` accepts a snapshot, `null` (the default) or a resolver. `getSafeArea()` reads the resolver on demand. A viewport size or DPR change also recomputes it after resize listeners run. For external updates, `onSafeAreaChange` receives a push function. Return an unsubscribe function for `app.dispose()`. Push a fresh snapshot when the viewport changes, or `null` to clear it. With a resolver, pushes notify listeners but subsequent reads still call the resolver.

### Xiaohongshu mini tools

Use `@tinyfizz/fizzjs-host-minigame@0.4.0` with `fizzjs@0.10.0` (or `0.3.0` on `0.9.1+` in the 0.9.x line). Host creation rejects older WebHost versions. This is a WebView canvas with simulated coverage. Check the HUD on devices.

The adapter looks for `xhs` on the host window unless supplied. It reads system and menu metrics. With no metrics, the preview below has top 88, bottom 828 and an 88 × 32 capsule at (290, 44). `topInset` sets the fallback. `safeInsets.top` overrides even the measured top. `capsuleAvoid: false` disables only the fallback capsule. An explicit `safeArea`, including `null`, replaces automatic resolution.

```ts
import type * as Core from 'fizzjs/core';
import {
  createXiaohongshuHost,
  resolveXiaohongshuSafeArea,
} from '@tinyfizz/fizzjs-host-minigame/xiaohongshu';

export function miniToolHost(canvas: Core.CanvasLike, xhs: unknown) {
  return createXiaohongshuHost({ canvas, xhs, safeInsets: { bottom: 16 } });
}

export const preview = resolveXiaohongshuSafeArea(
  { width: 390, height: 844 },
  { xhs: null, safeInsets: { bottom: 16 } },
);
```
