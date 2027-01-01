# 엔진 비교

크기는 참고용이며 빌드 방식과 포함된 기능에 따라 달라집니다.

| 엔진 | 크기 | 렌더러 | Zero-DOM | 주요 용도 |
| --- | --- | --- | --- | --- |
| **FizzJS** | ≤ 28 KiB min+gzip | Canvas 2D | ✅ | 멀티플랫폼 캐주얼 게임 |
| KAPLAY | ~60–80 KB min+gzip | WebGL | ❌ DOM | ECS 프로토타입 |
| Kontra.js | ~5–10 KB min+gzip | Canvas 2D | ❌ DOM | 소형 웹 게임 |
| LeaferJS | ~70 KB+ min+gzip | Canvas 2D | ⚠️ `clip` | 편집기 및 무한 캔버스 |
| LittleJS | ~26–29 KB (2D) / ~165 KB+ (full) min+gzip | WebGL2 + C2D + 3D | ❌ DOM | 3D 효과가 있는 웹 게임 |

28 KiB min+gzip 한도(최소화 전 소스 gzip 한도 35 KiB)는 `core + 2d + juice + host/web`에 적용됩니다. 선택 패키지와 이미지는 별도로 측정하세요.

## 주요 용도

선택 패키지 `@tinyfizz/fizzjs-rig`로 스프라이트나 Canvas 2D 도형을 움직일 수 있습니다. 뼈대와 동작은 JavaScript 또는 FizzJS 매니페스트로 정의합니다. 시각적 리깅과 타임라인 편집, 3D 렌더링에는 별도 도구가 필요합니다. [2D 캐릭터 애니메이션](./character-animation.md)

의상 교체와 프레임 애니메이션에는 `@tinyfizz/fizzjs-motion`의 `Paperdoll2D`와 `SpriteAnimator`를 사용하세요. 잔상과 타격 정지는 `@tinyfizz/fizzjs-effects`에서 제공합니다.

## 크기

`node scripts/check-contracts.mjs`로 최소화 전 소스의 gzip 크기 상한을 검사합니다.

<!-- fizzjs:budgets -->

| FizzJS | 한도 gzip (KiB) | 소스 (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.24 | 8.99 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.69 | 25.95 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.50 | 32.65 |
| `fizzjs/geometry` | 4 | 12.17 | 3.86 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

[빠른 시작](./getting-started.md) · [아키텍처](./architecture.md)
