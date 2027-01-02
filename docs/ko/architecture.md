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
        Effects["@tinyfizz/fizzjs-effects\nHitStop · Trail2D · ScreenFX2D · OffscreenMask\nSpriteParticlePool · Shockwave2D · LiquidSurface2D · LightBurst2D · SpeedLines2D"]
        Vector["@tinyfizz/fizzjs-vector\nCore · organic · anime · nature · props · fx"]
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
    Vector --> R2D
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

<!-- fizzjs:budgets -->

| FizzJS | 한도 gzip (KiB) | 소스 (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.24 | 8.99 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.69 | 25.95 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.50 | 32.65 |
| `fizzjs/geometry` | 4 | 12.17 | 3.86 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

gzip 35 KiB 한도는 `core + 2d + juice + host/web`에 적용됩니다. 선택 패키지와 이미지는 별도로 측정하세요.

## 7. 확장 패키지와 인스턴스별 동작 교체

간단한 움직임에는 `fizzjs/physics`, Web Audio 합성 효과음에는 `fizzjs/audio-synth`, 등록된 음원 파일에는 `host.audio?.playSfx(key)`를 사용합니다. 관절 제약 계산 같은 전문 기능은 확장 패키지로 분리합니다. 공식 네이티브 확장은 `peerDependencies`에 지원하는 `fizzjs` 버전 범위를 선언하고 공개된 `fizzjs/*` 하위 경로와 패키지 내부 모듈만 참조합니다.

호환되는 기존 구현을 우선 사용하고 지정하지 않으면 기본 구현을 사용합니다. 앱이나 장면을 만들 때 역할마다 구현 하나를 선택하세요. 새 기능은 노드나 팩토리를 조합해 추가하고 같은 동작은 명시적인 콜백으로 교체합니다. 설정 충돌이나 잘못된 콜백 유형은 초기화할 때 오류로 처리합니다. 전역 등록과 공유 프로토타입 변경은 피하세요.

[공 튀기기 예제](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/bounce-scene.mjs)의 옵션은 게임에서 정의합니다. `advance`의 기본값은 `stepBody`입니다. 시뮬레이션 단계마다 `dtMs`(밀리초)로 월드 좌표의 물체를 한 번 갱신하고 `{ grounded, bounced }`를 반환합니다. `playBounce`는 해당 장면의 효과음만 교체합니다. 마운트할 때 만든 리소스는 `scene.trackMount()`에 등록하고 다시 마운트할 때 새로 만드세요. 공유 서비스는 소유자가 해제합니다. 기본 인스턴스와 사용자 지정 인스턴스를 동시에 실행해 서로 영향을 주지 않는지 확인하세요.

## 8. 기능과 배포 대상에 맞춰 구성하기

코어는 시간, 이벤트, 타이머, 트윈, 리소스와 장면 수명을 관리합니다. 호스트와 장면은 공개 계약으로 연결합니다. Canvas 2D, HUD, 입력과 게임 도구는 하위 경로에서 선택합니다. 장르 전용 시스템과 외부 렌더러는 선택 사항입니다. 역할별로 기존 호환 구현, 내장 기능, 공식 확장, 직접 사용하는 라이브러리, 브리지 순으로 검토합니다.

규칙, 입력 명령, 저장 데이터와 리플레이를 공유하고 렌더링, 조작, 오디오, 저장소의 진입점은 플랫폼별로 나눕니다. 아래 게임은 같은 로직으로 세 가지 빌드를 만들고 선택한 렌더러만 포함합니다. 물리 엔진을 교체하면 충돌과 리플레이를 다시 검증합니다.

`renderer: 'none'`에서는 코어가 캔버스를 요청하지 않습니다. 외부 루프에서 프레임마다 `app.update(dtMs)`를 한 번만 호출하세요. 다른 뷰가 입력을 처리하면 WebHost에 `pointerInput: false`를 지정합니다. Three.js는 WebGL을 사용하고 LeaferJS는 레이아웃과 다시 그리기를 관리합니다. 크기, 픽셀 비율, 일시 정지, 입력 및 해제를 플랫폼별로 확인하세요. Chromium 테스트만으로 미니게임 기기 호환성을 보장할 수 없습니다.

마운트 후 비동기 작업 전에 `fizzjs/extensions`의 `createMountScope(scene)`을 호출하세요. `scope.own(resource, release)`는 만료된 결과를 해제하고 null을 반환합니다. 빌린 리소스는 소유자에게 맡깁니다. `getRenderChildren()`은 읽기 전용입니다. Rig는 `pose` 다음에 `constraint`를 실행합니다. 추가한 항목은 다음 단계에 적용되며 `unuse`는 등록만 해제합니다.

노드, 시뮬레이션, 브리지, 호스트용 비공개 프로젝트를 생성할 수 있습니다. 외부 peer 버전 범위는 브리지에만 선언합니다. 메서드와 매개변수는 lowerCamelCase로 쓰고 단위를 표시하세요. 기능 목록, 두 인스턴스, 빌드 결과, 에셋, 조작, 재시작과 정리를 검증하세요.

[기능 목록](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/extensions.json) · [통합 가이드](https://fizzjs.tinyfizz.com/skills/fizzjs/references/extensions.md) · [공유 로직](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/game.mjs) · [Canvas 2D](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/canvas.mjs) · [LeaferJS](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/leafer.mjs) · [Three.js](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/three.mjs)

### 플랫폼 검증

```sh
node skills/fizzjs/scripts/select-modules.mjs headless animated-character
node skills/fizzjs/scripts/select-modules.mjs web dress-up --evidence=probe.json
node skills/fizzjs/scripts/select-modules.mjs web platformer --engine=kaplay
npm run new:extension -- simulation @tinyfizz/fizzjs-example packages/example
npm run catalog
npm run check:extensions
npm run check:compat
npm run check:size
```

## 9. 구성 선택과 리플레이

1. 가벼운 2D 게임은 FizzJS 기본 패키지로 시작합니다. 검증된 시뮬레이션을 재사용할 이점이 없다면 기존 엔진을 유지합니다. LittleJS는 페이지 격리 시험에만 사용하며 KAPLAY와 Kontra는 설계 비교 대상입니다.
2. 대상별로 구성하고 진입점의 `hostOptions`를 WebHost에 전달합니다. 시계, 화면, 입력 경로마다 담당자를 하나만 둡니다. 뷰가 키를 처리하면 `keyboardInput: false`를 지정합니다. HUD가 처리한 입력은 월드로 보내지 않습니다.
3. 앱마다 별도의 호스트와 장면을 사용합니다. 필요에 따라 `SceneLike.update`, `render`, `handlePointer`를 구현하고 `AppEvents`로 관찰합니다. 입력, 판단, 물리, 판정, 연출 순으로 실행합니다. 컨트롤러는 하나의 Rig에만 속하며 부모가 바뀌어도 한 틱에 두 번 갱신하지 않습니다.
4. 초기화할 때 `app.rng.fork('visual')`로 연출용 난수를 분리합니다. 실시간 프레임당 최대 100 ms와 고정 5단계를 허용합니다. `app.tickCount`와 `app.droppedMs`를 확인합니다. 타격 정지 중에도 `app.baseTimeScale`은 유지됩니다. 리플레이에서는 자동 루프를 멈추고 양수 고정 간격으로 `app.advanceTicks(count)`를 호출하여 배속과 프레임 이벤트를 제외합니다. 물리 변경은 버전으로 구분하고 틱마다 상태를 비교합니다.
5. `createStorage`에 콜론 없는 게임별 이름 공간을 지정하고 `temporary`와 쓰기 오류를 확인합니다. 해당 범위만 삭제됩니다. 선택한 구현만 포함하고 시작 시에만 검증된 대안으로 전환합니다.
6. 실측 기능을 `probe.json`에 기록합니다. `verified`일 때만 가져오기 목록을 사용합니다. `review`는 근거 보완, `blocked`는 충돌 해결, `keep-engine`은 기존 엔진 유지를 뜻합니다. 최종 빌드와 실기기는 별도로 검사합니다. 표의 `simulated`는 모의 플랫폼 API를 사용합니다.

실행 전에 `commands`의 스크립트를 확인하세요. null은 일치하는 명령이 없다는 뜻입니다.

`probe.json`

```json
{ "host": "web", "features": ["canvas2d", "pointer"] }
```

`@tinyfizz/fizzjs-vector` · `vector-baking` → `canvas2d` + `offscreen-canvas` · `vector-svg` → SVG · [Vector](./api-design.md)

<!-- fizzjs:entries -->

| 진입점 | 지원 대상 호스트 | 필수 기능 | 검증 환경 |
| --- | --- | --- | --- |
| `@tinyfizz/fizzjs-effects` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-host-minigame` | wx, tt, ks, my, ttminis | minigame-api | simulated |
| `@tinyfizz/fizzjs-host-minigame/douyin-station` | douyin-station | station-api | simulated |
| `@tinyfizz/fizzjs-host-minigame/xiaohongshu` | web | web-canvas | simulated |
| `@tinyfizz/fizzjs-map` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-motion` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-navigation` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-rig` | web, headless, minigame | — | headless |
| `@tinyfizz/fizzjs-vector` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/organic` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/anime` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/nature` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/props` | web, headless | — | headless |
| `@tinyfizz/fizzjs-vector/fx` | web, headless | — | headless |

<!-- /fizzjs:entries -->

## 10. 스텝 순서, 소유권과 검증

코어는 시계, 이벤트, 장면 수명과 시드 기반 난수를 관리합니다. 렌더링, 입력, 장르별 시스템은 대상별로 선택합니다. 이미 엔진이 있다면 순수 게임 규칙부터 공유하고 시뮬레이션 시계는 하나만 유지합니다.

`fizzjs/extensions`의 `createSimulationStep`을 `SceneLike.update` 또는 `Scene2D.onUpdate`에 연결합니다. 선택한 단계를 아래 순서대로 동기 실행하며 외부 라이브러리 경계에서만 밀리초 단위를 한 번 변환합니다. 결과는 `afterFixedUpdate`에서 기록합니다. 예외 발생 시 이후 단계를 중단하고 스텝 도중에 구현을 바꾸지 않습니다.

`input → decide → physics → resolve → present`

`renderer: 'none'` 수동 실행은 호스트 타입을 유지합니다. 자동 시작에는 시계가, 이미지 로딩에는 이미지 팩토리가 필요합니다. 안전 영역 안에서 HUD와 월드가 소비하지 않은 누름만 `unhandledPointerDown(designX, designY, id)`에 전달됩니다. 실시간 업데이트는 예외 발생 시에도 `tickEnd`로 정리합니다. 엄격한 리플레이는 프레임 이벤트를 건너뜁니다. Station은 네이티브 터치에 `inputMode: 'native'`, 브라우저에 `'dom'`을 사용합니다. 논리 좌표와 DPR을 분리하고 포커스를 잃으면 키 상태를 지웁니다.

마운트마다 `createMountScope`를 만들고 자원을 얻는 즉시 등록합니다. 해제는 역순으로 하며 늦게 도착한 결과는 즉시 폐기합니다. 빌린 객체는 호출자가 관리하고 공유 자원은 자신의 사용권만 반환합니다. 마운트 실패 시 장면은 비어 있습니다. 이전 장면을 폐기할 때만 `replaceScene`을 사용합니다.

브리지는 `bridges/<slug>`에 두고 각 peer 의존성을 격리해 테스트합니다. 라이브러리 빌드에서는 `fizzjs`, `fizzjs/*`와 peer를 외부 의존성으로 유지합니다. 대상 환경에서 실제 메서드를 호출합니다. 같은 명령을 재생해 각 스텝의 상태, 픽셀, 재시작과 초기화 실패 후 정리를 검증합니다.

`verified`는 정적 선택을 확인합니다. 빌드를 `planId`에 연결하고 gzip 크기를 측정한 후 실행 및 실기기 보고서를 `artifactId`에 연결합니다. 증거가 없으면 `unknown`입니다. 모의 호스트만으로 실기기 호환성을 확인할 수 없습니다.

[bridges](https://fizzjs.tinyfizz.com/skills/fizzjs/references/bridge-delivery.md) · [select-modules.mjs](https://fizzjs.tinyfizz.com/skills/fizzjs/references/modules.md)
