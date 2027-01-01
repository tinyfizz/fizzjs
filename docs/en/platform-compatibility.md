# Platform Compatibility & Container Contracts

FizzJS enforces strict Canvas 2D contract boundaries and explicit `HostAdapter` injection so one codebase runs reliably across browsers and strict zero-DOM minigame runtimes.

---

## 1. Platform Support Matrix

Maturity tiers: **Planned** → **Experimental** → **Verified** → **Stable**.

| Target Platform | Host Adapter | Status | Notes & Acceptance Target |
| :--- | :--- | :---: | :--- |
| **Headless Node.js** | `fizzjs/host/headless` | **Verified** | Deterministic `node --test` unit, layout, safe-area, and gameplay regression suite |
| **Web H5 / Modern Browsers** | `fizzjs/host/web` | **Experimental** | Portrait/landscape DPR 1x–2x rendering, pointer/touch normalization |
| Xiaohongshu mini tools (`xiaohongshu-minitool`) | `@tinyfizz/fizzjs-host-minigame/xiaohongshu` | Simulated | [WebHost 0.10.0](./api-design.md) · Test capsule avoidance and rotation on devices |
| **Douyin Station (`dy`)** | `@tinyfizz/fizzjs-host-minigame/douyin-station` | **Experimental** | `dy.watchSafeArea()` + `SafeBox2D` centeredBand; target 0 errors on `douyin-interact-bridge-cli check` |
| **WeChat / Douyin / TikTok / Kuaishou / Alipay Minigames** | `@tinyfizz/fizzjs-host-minigame` | **Experimental** | Unified zero-DOM adapter (`wx`/`tt`/`TTMinis.game`/`ks`/`my`) + `HostAudioAdapter` + capsule safe-area inset |
| **Single-File HTML Cards / Global H5 Portals** | `fizzjs/host/web` | **Planned** | Single-HTML inlining + itch.io / CrazyGames / Poki / YouTube / Yandex / Telegram / Discord |

---

## 2. Automated Canvas 2D & Zero-DOM Contract Redlines

Enforced on every commit by `node scripts/check-contracts.mjs` (`npm run check`):

| Restricted / High-Risk API | Observed Risk on Restricted Hosts | FizzJS Guarantee |
| :--- | :--- | :--- |
| `window` / `document` / `HTMLElement` / `Image` / `Audio` / `localStorage` | Missing or denied in zero-DOM minigame runtimes | Strictly banned in `src/core`, `src/2d`, `src/juice`; injected via `HostAdapter` |
| `ctx.lineDashOffset = ...` | Rejected (`Property is not writable in the SDK contract`) | Never written anywhere |
| `Path2D` / `ctx.roundRect` | Out of SDK contract or inconsistent on older WebViews | Pure `beginPath()` / `moveTo()` / `lineTo()` / `quadraticCurveTo()` / `arc()` |
| High-frequency `ctx.clip()` | Triggers strict container contract warnings | Prefer PNG alpha masks or source-rect `drawImage` |
| `canvas.ownerDocument` / `canvas.parentElement` | Out of SDK contract (no DOM tree) | Zero DOM traversal inside engine core |
| Mutating `CanvasRenderingContext2D.prototype` | Out of SDK contract | Pure utility functions only |
| Advanced `globalCompositeOperation` modes | Triggers unsupported blend-mode checks | Stick to `source-over` and `lighter` |
| Offscreen hit-test canvases | Triggers `container.offscreen-canvas-sustained-allocation` | 100% pure-math hit testing (`Node2D` & `Circle2D`) |
| Monolithic > 200 KB bundles | Triggers static analysis AST budget (`> 50,000` nodes) | Subpath exports guarded to `≤ 9 / 26 / 35 KiB` gzip |
| `event.canvasX` / `event.canvasY` | Runtime-filtered non-contract fields | Normalize from standard `clientX` / `clientY` |

---

## 3. Channel Compliance Isolation

Do not put channel policies (external links, QR overlays, compliance splash screens, ad SDKs) inside FizzJS core. Handle them in your application's platform layer and build pipeline (separate entry points / dead-code elimination per target).

---

## 4. Pre-Release Verification Checklist

1. `npm run check` (`node scripts/check-contracts.mjs`) — 0 zero-DOM violations and all tiered gzip budgets pass.
2. `npm run test:all` — 100% pass across core, layout, CJK text, World/HUD camera hit-testing, and race-safe scene switching.
3. Verify `examples/douyin-station-demo` with `douyin-interact-bridge-cli check` (0 errors).
4. Visual check on portrait & landscape viewports at DPR 1x / 2x, plus real-device verification.

[2D character animation](./character-animation.md) — Test character animation on the target device. Check image loading, joint alignment, tap positions after rotation and frame time with multiple characters.
