# 플랫폼 호환성

## 1. 여러 플랫폼에 배포하기

| 환경 | 어댑터 | 상태 | 확인 항목 |
| --- | --- | --- | --- |
| Node.js | `fizzjs/host/headless` | 검증됨 | 시드를 고정하고 Node.js에서 입력을 재현하세요. |
| Web H5 | `fizzjs/host/web` | 실험적 | DPR 1× / 2× |
| 샤오훙수 미니 도구 (`xiaohongshu-minitool`) | `@tinyfizz/fizzjs-host-minigame/xiaohongshu` | 시뮬레이션 | [WebHost 0.10.0](./api-design.md) · 실제 기기에서 캡슐 회피 및 화면 회전 확인 |
| Douyin Station | `@tinyfizz/fizzjs-host-minigame/douyin-station` | 실험적 | `dy.watchSafeArea()`, `centeredBand` |
| WeChat / Douyin / TikTok / Kuaishou / Alipay | `@tinyfizz/fizzjs-host-minigame` | 실험적 | `wx` / `tt` / `TTMinis.game` / `ks` / `my` |
| HTML / itch.io / CrazyGames / Poki / YouTube / Yandex / Telegram / Discord | `fizzjs/host/web` | 예정 | HTML + JS + CSS |

## 2. Zero-DOM / Canvas 2D

`core`, `2d`, `juice`에서 `window`, `document`, `localStorage`에 직접 접근하지 마세요. 이미지, 오디오, 입력은 `HostAdapter`를 거칩니다. 터치 판정은 수학적으로 계산하며 오프스크린 캔버스를 할당하지 않습니다.

다음 작업을 피하세요.

- `ctx.lineDashOffset = …`, `Path2D`, `ctx.roundRect()`, `ctx.clip()`
- `canvas.ownerDocument`, `canvas.parentElement`, `canvas.parentNode`
- `event.canvasX`, `event.canvasY`
- `CanvasRenderingContext2D.prototype.* = …`

합성 모드는 `source-over`와 `lighter`만 사용하세요.

## 3. 채널별 정책

외부 링크, QR 코드, 광고, 시작 화면은 앱의 플랫폼 계층에서 관리하세요.

## 4. 배포 전 점검

1. `node scripts/link-local.mjs` → `npm run check`
2. `npm run test:all` → `npm run verify:pack`
3. `examples/douyin-station-demo` → `douyin-interact-bridge-cli check`
4. 실제 기기에서 세로 및 가로 화면, DPR 1배와 2배, 안전 영역, 터치 입력을 확인하세요.

[빠른 시작](./getting-started.md)

[2D 캐릭터 애니메이션](./character-animation.md) — 실제 기기에서 이미지 로딩, 관절 정렬, 화면 회전 후 터치 위치, 여러 캐릭터 표시 시 프레임 시간을 확인하세요.
