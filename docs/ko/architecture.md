# 아키텍처

## 1. 핵심 가이드

입력, 오디오, 프레임 예약을 게임 로직과 분리하세요.

```mermaid
flowchart TD
    subgraph App["Game & Business Platform Layer"]
        Logic["Gameplay Rules & State"]
        Theme["ThemeConfig\n(Colors / Textures / Strings)"]
        Platform["Business Platform Layer (e.g. @tinyfizz/platform)\nAds · Cloud Save · Share · Brand · Channel Rules"]
    end

    subgraph Official["Official Optional Packages (@tinyfizz/*)"]
        Motion["@tinyfizz/fizzjs-motion\nSpringManager · Paperdoll2D · SpriteAnimator"]
        Rig["@tinyfizz/fizzjs-rig\nRig2D · Bone2D · PosePlayer"]
        Effects["@tinyfizz/fizzjs-effects\nHitStop · Trail2D · ScreenFX2D · OffscreenMask"]
        MiniHost["@tinyfizz/fizzjs-host-minigame\nwx · tt · TTMinis · ks · my · ./douyin-station"]
    end

    subgraph Fizz["FizzJS Core Package (fizzjs — Zero Deps)"]
        Toolkit["On-Demand Toolkits\nui · input · input/2d · dnd · grid · fsm · physics · storage · i18n · audio-synth"]
        Juice["fizzjs/juice\nDeterministic ParticlePool · pop / shake / burst / floatText / combo"]
        R2D["fizzjs/2d\nScene2D (World + HUD) · Node2D · SafeBox2D · Stack2D · Grid2D\nRect2D · Circle2D · Button2D · ProgressBar2D · Text2D (CJK) · Sprite · NineSlice"]
        Core["fizzjs/core\nApp · EventBus · Rng · TimerManager · TweenManager · SafeLayout · AssetLoader · Scope"]
        Host["fizzjs/host/*\nweb · headless"]
    end

    Logic --> Toolkit
    Logic --> Platform
    Theme --> Core
    Motion --> R2D
    Rig --> R2D
    Effects --> R2D
    MiniHost --> Core
    Toolkit --> R2D
    Juice --> R2D
    R2D --> Core
    Host --> Core
```

### @tinyfizz/fizzjs-rig

`Rig2D`를 직접 만들거나 `createRigFromManifest(manifest, resolvePart)`로 각 부품을 `Bone2D`에 연결하세요. 리그는 장면에 한 번만 추가합니다. 매 프레임 `PosePlayer` 다음에 `SpringFollow`, `LookAt2D`, `BlinkController`를 적용하므로 전환 중에도 효과가 유지됩니다.

의상 교체와 프레임 애니메이션에는 `@tinyfizz/fizzjs-motion`의 `Paperdoll2D`와 `SpriteAnimator`를 사용하세요. 잔상과 타격 정지는 `@tinyfizz/fizzjs-effects`에서 제공합니다.

[2D 캐릭터 애니메이션](./character-animation.md)

## 2. 의존성

외부 런타임 의존성이 없습니다. `core`는 독립적이고 `2d`와 `host/*`는 `core`에만 의존합니다. `juice`는 `core`와 `2d`를 사용합니다. 광고, 결제, 공유, 클라우드 저장은 앱에서 처리하세요.

## 3. Scene2D / HUD

`scene.add(node)`로 추가한 노드는 카메라 이동, 확대, 흔들림을 따릅니다. `scene.hud.add(node)`는 디자인 좌표로 맨 위에 그려지며 입력을 먼저 받습니다.

## 4. SafeBox2D / Stack2D / Grid2D

`markLayoutDirty()` → `_measure(ctx, maxWidth)` → `_layout(ctx, safeLayout)`

텍스트나 표시 상태를 바꾸면 부모까지 다시 계산합니다. 화면이나 안전 영역이 바뀌면 `SafeBox2D`가 조정됩니다. `Stack2D`는 행, 열, 겹치기를 지원하고 `Grid2D`는 균등 너비나 고정 너비 열을 만듭니다. 숨긴 항목의 간격도 사라집니다. 여백은 입력을 통과시키고 배치는 `anchor`를 반영합니다.

## 5. 좌표 및 프레임

웹에서는 CSS로 표시 크기를 지정하세요. 화면 입력은 캔버스 경계를 기준으로 논리 좌표로 변환되고 버퍼는 DPR에 따라 확대됩니다. 디자인 좌표를 `designToWorld`로 월드 좌표로 변환한 뒤 노드별 로컬 변환을 고려하세요.

고정 스텝에서는 `afterFixedUpdate` 직후 마지막 장면 변경 요청을 적용합니다. 렌더링 중 등록한 `afterNextRender`는 다음 렌더링을 기다립니다.

## 6. 크기

`node scripts/check-contracts.mjs`로 최소화 전 소스의 gzip 크기 상한을 검사합니다.

| FizzJS | gzip |
| --- | --- |
| `fizzjs/core` | ≤ 9 KiB |
| + `fizzjs/2d` | ≤ 26 KiB |
| + `fizzjs/juice` + `fizzjs/host/web` | ≤ 35 KiB |
| `fizzjs/input` | ≤ 2 KiB |

gzip 35 KiB 한도는 `core + 2d + juice + host/web`에 적용됩니다. 선택 패키지와 이미지는 별도로 측정하세요.
