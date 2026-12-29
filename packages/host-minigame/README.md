# @tinyfizz/fizzjs-host-minigame

Zero-DOM `HostAdapter` implementations for restricted minigame and instant-game containers:

- **Default export (`@tinyfizz/fizzjs-host-minigame`)**: `createMinigameHost` supporting WeChat (`wx`), Douyin (`tt`), TikTok Mini Games (`TTMinis.game`), Kuaishou (`ks`), and Alipay (`my`), with capsule safe-area insets, multi-touch `changedTouches`, and audio cache + concurrency governance.
- **Douyin Station (`@tinyfizz/fizzjs-host-minigame/douyin-station`)**: `createDouyinStationHost` and `createStationBridgeHost` for Douyin Station (`dy`) dual-scene Feed/Detail containers.

## Install

```bash
npm install fizzjs @tinyfizz/fizzjs-host-minigame
```

## Station integration

Use `createDouyinStationHost({ dy })` when FizzJS owns the frame loop. Only DOM canvas event targets use browser input automatically. Native canvas shims use platform touch. For a custom surface, select `inputMode: 'native'` to use the platform touch API or `inputMode: 'dom'` to use a DOM-compatible preview. Only one path handles each gesture.

Use `createStationBridgeHost(stationApp)` for an existing Station loop. Supply logical dimensions in `logicalW` and `logicalH` (or `w` and `h`) and the device pixel ratio in `dpr`. Update these fields before each resize and call `host.syncLayout()`. Missing dimensions use the initial backing buffer and DPR once. The render DPR cap can resize that buffer later without changing the viewport. Forward design coordinates with `host.forwardPointer(type, point, event, app.layout)` and call `host.flushFrame()` once per Station frame.

Use `createStorage(host, { namespace: 'my-game' })` from `fizzjs/storage` to isolate saves. Native adapters store empty strings with a typed marker so missing keys remain distinguishable. Leading tildes are literal. Use the adapter for both reads and writes.

## License

Apache-2.0 © TinyFizz
