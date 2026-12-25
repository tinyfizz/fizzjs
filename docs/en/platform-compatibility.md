# Platform Compatibility & Container Contracts

FizzJS is designed to minimize compatibility and review risks across browsers and restricted minigame runtimes by enforcing a strict Canvas 2D contract from day one.

---

## 1. Platform Support Matrix (Status Tracking)

Maturity levels: **Planned** → **Experimental** → **Verified** → **Stable**.

| Target Platform | Host Adapter | Current Status | Notes & Target Verification |
| :--- | :--- | :---: | :--- |
| **Headless Node.js** | `fizzjs/host/headless` | Planned (v0.0.1) | Automated unit, input & regression testing |
| **Web H5 / Modern Browsers** | `fizzjs/host/web` | Planned (v0.0.1) | DPR 1x/2x portrait & landscape verification |
| **Douyin Station (`dy`)** | `fizzjs/host/douyin-station` | Planned (v0.0.1) | Target: 0 errors on `douyin-interact-bridge-cli check` (v1.3.0 / SDK 3.0.0+) with Node container probe |
| **Douyin Minigame (`tt`)** | `fizzjs/host/douyin-minigame` | Planned (v0.3) | Real-device verification; keep engine well below 4 MB main bundle |
| **WeChat Minigame (`wx`)** | `fizzjs/host/wechat-minigame` | Planned (v0.3) | Real-device verification via WeChat DevTools & mobile |
| **Single-File HTML / Global H5 Portals** | `fizzjs/host/web` | Planned (v0.4) | Inline HTML build & Poki / CrazyGames / itch.io checks |

---

## 2. Canvas 2D Contract Rules

Container probe tests against `douyin-interact-bridge-cli check` (v1.3.0) identified specific APIs that cause third-party libraries to fail or warn. **`fizzjs/core` and `fizzjs/2d` follow these strict rules:**

| Restricted / Risky API | Observed Risk in Restricted Hosts | FizzJS Design Approach |
| :--- | :--- | :--- |
| `ctx.lineDashOffset = ...` | Denied (`Property is not writable in the SDK contract`) | Never write `lineDashOffset` |
| `Path2D` / `Path2D.prototype` | Flagged outside SDK contract | Use standard `beginPath()` / `moveTo()` / `lineTo()` / `arc()` |
| Heavy `ctx.clip()` usage | Flagged outside strict SDK contract | Prefer pre-baked transparent PNGs or source-rect `drawImage` |
| `canvas.ownerDocument` / `canvas.parentElement` | Outside SDK contract (no DOM tree) | Pass `HostAdapter` explicitly; zero DOM traversal |
| `CanvasRenderingContext2D.prototype` mutation | Outside SDK contract | Pure helper functions only |
| 15 advanced `globalCompositeOperation` blend modes | Rejected by `canvas2d.unsupported-advanced-blend-mode` | Restrict built-ins to verified safe modes (`source-over`, `lighter`) |
| Continuous offscreen canvas creation (30+ frames) | Rejected by `container.offscreen-canvas-sustained-allocation` | Fixed reusable layer/poster cache; math-based hit testing |
| Monolithic > 200 KB bundles | Triggers `api.budget` (> 50,000 AST nodes) | Modular subpath exports within tiered size budgets |
| Reading non-contract `event.canvasX` / `event.canvasY` | Rejected by `api.runtime-filtered` | Normalize standard `clientX` / `clientY` against canvas bounds |

---

## 3. Channel Compliance Isolation (Build-Time, Not Core Runtime)

Channel policies (such as prohibiting external links, personal/group QR codes, or lead-capture forms inside Douyin/WeChat Minigames while enabling them on independent Web H5 campaigns) belong to your **application platform layer and build system**, not inside FizzJS core:

- Use **separate build entry points** (e.g., `entry-minigame.js` vs. `entry-web-partner.js`) so partner DOM overlays, QR assets, and external URLs are physically excluded from minigame bundles rather than merely hidden by a runtime flag.
- Verify final built outputs with platform CLI checks before submission.

---

## 4. Release Verification Checklist

Every FizzJS release must verify:
1. Unit & headless gameplay tests (`TweenManager`, `SafeLayout`, `NineSlice`, `ParticlePool`, hit testing, scene lifecycle/disposal).
2. Bundle size & AST budget checks across minimal / standard / full profiles.
3. Automated `douyin-interact-bridge-cli check` (with Node container probe enabled) returning **0 errors** on the reference dual-scene demo.
4. Browser DPR 1x / 2x visual verification across portrait and landscape viewports, plus real-device checks for minigame milestones (v0.3+).
