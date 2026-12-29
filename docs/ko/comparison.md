# 엔진 비교

크기는 참고용이며 빌드 방식과 포함된 기능에 따라 달라집니다.

| 엔진 | 크기 | 렌더러 | Zero-DOM | 주요 용도 |
| --- | --- | --- | --- | --- |
| Kontra.js | ~5–15 KB | Canvas 2D | ❌ DOM | 소형 웹 게임 |
| LeaferJS | ~70 KB+ | Canvas 2D | ⚠️ `clip` | 편집기 및 무한 캔버스 |
| LittleJS | ~204 KB gzip | WebGL2 + C2D + 3D | ❌ DOM | 3D 효과가 있는 웹 게임 |
| KAPLAY | ~150–250 KB+ | WebGL | ❌ DOM | ECS 프로토타입 |
| **FizzJS** | ≤ 35 KiB gzip | Canvas 2D | ✅ | 멀티플랫폼 캐주얼 게임 |

gzip 35 KiB 한도는 `core + 2d + juice + host/web`에 적용됩니다. 선택 패키지와 이미지는 별도로 측정하세요.

## 주요 용도

선택 패키지 `@tinyfizz/fizzjs-rig`로 스프라이트나 Canvas 2D 도형을 움직일 수 있습니다. 뼈대와 동작은 JavaScript 또는 FizzJS 매니페스트로 정의합니다. 시각적 리깅과 타임라인 편집, 3D 렌더링에는 별도 도구가 필요합니다. [2D 캐릭터 애니메이션](./character-animation.md)

의상 교체와 프레임 애니메이션에는 `@tinyfizz/fizzjs-motion`의 `Paperdoll2D`와 `SpriteAnimator`를 사용하세요. 잔상과 타격 정지는 `@tinyfizz/fizzjs-effects`에서 제공합니다.

## 크기

`node scripts/check-contracts.mjs`로 최소화 전 소스의 gzip 크기 상한을 검사합니다.

<!-- fizzjs:budgets -->

| FizzJS | 한도 gzip (KiB) | 소스 (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.32 | 8.95 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 114.63 | 25.91 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.43 | 32.30 |
| `fizzjs/input` | 2 | 5.34 | 1.69 |

<!-- /fizzjs:budgets -->

[빠른 시작](./getting-started.md) · [아키텍처](./architecture.md)
