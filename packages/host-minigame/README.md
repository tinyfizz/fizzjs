# @tinyfizz/fizzjs-host-minigame

`HostAdapter` implementations for minigames, instant games and embedded WebViews:

- **Default export (`@tinyfizz/fizzjs-host-minigame`)**: `createMinigameHost` supporting WeChat (`wx`), Douyin (`tt`), TikTok Mini Games (`TTMinis.game`), Kuaishou (`ks`), and Alipay (`my`), with capsule safe-area insets, multi-touch `changedTouches`, and audio cache + concurrency governance.
- **Douyin Station (`@tinyfizz/fizzjs-host-minigame/douyin-station`)**: `createDouyinStationHost` and `createStationBridgeHost` for Douyin Station (`dy`) dual-scene Feed/Detail containers.

## Install

```bash
npm install fizzjs @tinyfizz/fizzjs-host-minigame
```

## Xiaohongshu mini tools (`xiaohongshu-minitool`)

Use the workspace adapter with WebHost 0.9.1. The published `@tinyfizz/fizzjs-host-minigame@0.2.0` lacks this entry. Verify the export before using an installed package. This is a WebView canvas with simulated coverage. Check the HUD on devices.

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

## Station integration

Use `createDouyinStationHost({ dy })` when FizzJS owns the frame loop. Only DOM canvas event targets use browser input automatically. Native canvas shims use platform touch. For a custom surface, select `inputMode: 'native'` to use the platform touch API or `inputMode: 'dom'` to use a DOM-compatible preview. Only one path handles each gesture.

Use `createStationBridgeHost(stationApp)` for an existing Station loop. Supply logical dimensions in `logicalW` and `logicalH` (or `w` and `h`) and the device pixel ratio in `dpr`. Update these fields before each resize and call `host.syncLayout()`. Missing dimensions use the initial backing buffer and DPR once. The render DPR cap can resize that buffer later without changing the viewport. Forward design coordinates with `host.forwardPointer(type, point, event, app.layout)` and call `host.flushFrame()` once per Station frame.

Use `createStorage(host, { namespace: 'my-game' })` from `fizzjs/storage` to isolate saves. Native adapters store empty strings with a typed marker so missing keys remain distinguishable. Leading tildes are literal. Use the adapter for both reads and writes.

## License

Apache-2.0 © TinyFizz
