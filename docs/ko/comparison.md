# 엔진 비교

크기는 참고용이며 빌드 방식과 포함된 기능에 따라 달라집니다.

| 엔진 | 크기 | 렌더러 | Zero-DOM | 주요 용도 |
| --- | --- | --- | --- | --- |
| Kontra.js | ~5–15 KB | Canvas 2D | ❌ DOM | 소형 웹 게임 |
| LeaferJS | ~70 KB+ | Canvas 2D | ⚠️ `clip` | 편집기 및 무한 캔버스 |
| LittleJS | ~204 KB gzip | WebGL2 + C2D + 3D | ❌ DOM | 3D 효과가 있는 웹 게임 |
| KAPLAY | ~150–250 KB+ | WebGL | ❌ DOM | ECS 프로토타입 |
| **FizzJS** | ≤ 35 KiB gzip | Canvas 2D | ✅ | 멀티플랫폼 캐주얼 게임 |

## 주요 용도

AI로 시제품을 만들고 웹과 미니게임에서 코드를 공유하려면 FizzJS가 적합합니다. 셰이더가 필요하면 LittleJS나 Three.js를, 시각적 편집이 중요하면 Godot을 검토하세요.

## 크기

`node scripts/check-contracts.mjs`로 최소화 전 소스의 gzip 크기 상한을 검사합니다.

| FizzJS | gzip |
| --- | --- |
| `fizzjs/core` | ≤ 9 KiB |
| + `fizzjs/2d` | ≤ 26 KiB |
| + `fizzjs/juice` + `fizzjs/host/web` | ≤ 35 KiB |
| `fizzjs/input` | ≤ 2 KiB |

[빠른 시작](./getting-started.md) · [아키텍처](./architecture.md)
