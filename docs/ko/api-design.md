# API 명세

[TypeScript](https://github.com/tinyfizz/fizzjs/blob/main/src) · [REFERENCE.md](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md)

## 런타임 동작과 타입

디자인 너비와 높이는 유한한 양수여야 합니다. `advanceTicks(0)`도 유휴 상태의 수동 시계가 필요합니다. 고정 업데이트 도중 일시 정지하면 남은 시간이 유지됩니다.

`swipeThreshold`는 디자인 좌표 단위입니다. 포인터 ID를 재사용하면 이전 누름이 취소됩니다. 해제 후에도 장면에 연결되어 보이는 대상만 탭을 받습니다. 오버레이는 `justify: 'stretch'`를 지원합니다. 텍스트는 할당된 너비로 줄을 바꾸고 너비 제한이 없는 그리드는 열별 자연 너비를 유지합니다.

기본값이 없으면 `getJSON<T>(key)`는 `T | null`을 반환합니다. `maxPoints`와 `bubbleCount`는 생성 시 지정하고 `lineCount`는 나중에도 변경할 수 있습니다.

v0.8 저장 데이터를 이전하려면 이 게임이 소유한 키만 `legacyKeys`에 지정하세요. `namespace`를 생략하면 `createStorage(host, { legacyKeys: ['score'] })`가 접두사 없는 키를 `fizzjs:`로 옮기며 대상에 이미 있는 값은 유지합니다. 키를 열거할 수 없는 호스트에서는 원래 네임스페이스를 지정해 `clear()`용 인덱스에 기존 키를 추가하세요.

## 1. HostAdapter

입력, 오디오, 프레임 예약을 게임 로직과 분리하세요.

```ts
export interface HostAudioAdapter {
  playSfx(keyOrUrl: string, options?: { volume?: number }): void;
  playBgm(keyOrUrl: string, options?: { volume?: number; loop?: boolean }): void;
  stopBgm(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
}

export interface HostStorageAdapter {
  readonly temporary?: boolean;
  readonly length?: number;
  key?(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
}

export interface HostAdapter {
  canvas?: CanvasLike;
  getCanvas?(): CanvasLike;
  audio?: HostAudioAdapter;
  storage?: HostStorageAdapter;
  now(): number;
  requestFrame(callback: (timeMs: number) => void): number;
  cancelFrame(id: number): void;
  createImage(): ImageLike;
  createOffscreenCanvas?(width: number, height: number): CanvasLike | null;
  getViewport(): Viewport;
  getSafeArea(): SafeAreaSnapshot | null;
  exportImage?(options?: { type?: string; quality?: number }): Promise<string | null> | string | null;
  onResize(callback: (viewport: Viewport) => void): () => void;
  onSafeAreaChange?(callback: (snapshot: SafeAreaSnapshot | null) => void): () => void;
  onVisibilityChange(callback: (visible: boolean) => void): () => void;
  onMuteChange?(callback: (muted: boolean) => void): () => void;
  onPointer(callback: (event: HostPointerEvent) => void): () => void;
  onFocus?(callback: () => void): () => void;
  onBlur?(callback: () => void): () => void;
  onKey?(callback: (event: HostKeyEvent) => void): () => void;
  getGamepad?(index?: number): HostGamepadState | null;
  dispose?(): void;
}
```

재생 중에는 `host.audio.setMuted()`으로 사용자의 음소거 설정을 변경합니다. 시스템 오디오 중단을 적용하기 전에 `onMuteChange`에 알리세요. 화면이 보이고 중단이 끝나면 앱이 저장한 설정을 복원합니다.

- `fizzjs/host/web` → `createWebHost({ canvas })`
- `fizzjs/host/headless` → `createHeadlessHost({ width, height, dpr, safeArea })`
- `@tinyfizz/fizzjs-host-minigame` → `createMinigameHost({ api, canvas })`
- `@tinyfizz/fizzjs-host-minigame/douyin-station` → `createDouyinStationHost({ canvas, dy })`
- `@tinyfizz/fizzjs-host-minigame/xiaohongshu` → `createXiaohongshuHost({ canvas, xhs })`

[구성 선택과 리플레이](./architecture.md) · `createApp({ host: {}, renderer: 'none', fixedStepMs: 10 })` · `app.advanceTicks(count)` · `AppEvents`

### WebHost 안전 영역

`fizzjs@0.10.0`에서는 캔버스당 호스트 하나를 골라 `createApp({ host })`에 전달합니다. `SafeAreaSnapshot`의 `safeArea`와 `avoidAreas`의 각 사각형에는 뷰포트 CSS 픽셀 단위로 네 변의 좌표를 입력합니다. DPR을 곱하거나 오른쪽과 아래쪽 좌표에 여백 크기를 넣지 마세요.

```ts
import { createWebHost } from 'fizzjs/host/web';
import type * as Core from 'fizzjs/core';

export function embeddedHost(canvas: Core.CanvasLike) {
  return createWebHost({
    canvas,
    safeArea: ({ width, height }) => ({
      safeArea: { left: 0, top: Math.min(44, height), right: width, bottom: height },
      avoidAreas: [],
    }),
  });
}

export function subscribedHost(
  canvas: Core.CanvasLike,
  initial: Core.SafeAreaSnapshot | null,
  subscribe: (push: (value: Core.SafeAreaSnapshot | null) => void) => () => void,
) {
  return createWebHost({ canvas, safeArea: initial, onSafeAreaChange: subscribe });
}
```

`safeArea`는 스냅샷, `null`(기본값) 또는 함수를 받습니다. `getSafeArea()`는 읽을 때마다 함수를 호출합니다. 크기나 DPR이 바뀌면 resize 알림 후에도 다시 계산합니다. 외부에서 갱신하려면 `onSafeAreaChange`가 받는 알림 함수에 새 스냅샷을 전달하고 `app.dispose()`가 호출할 구독 해제 함수를 반환하세요. `null`을 보내면 값이 지워집니다. 계산 함수도 지정하면 알림 이후에도 이 함수로 값을 읽습니다.

### 샤오훙수 미니 도구

`@tinyfizz/fizzjs-host-minigame@0.4.0`은 `fizzjs@0.10.0`과 함께 사용합니다. 이전 WebHost에서는 생성 시 오류가 발생합니다. WebView는 시뮬레이션으로 검증했으므로 실제 기기에서 HUD를 확인하세요.

`xhs`를 생략하면 호스트 창에서 찾습니다. 시스템 정보와 메뉴 위치가 없으면 아래 예제의 위쪽 좌표는 88, 아래쪽은 828이며 캡슐은 (290, 44)에 크기 88 × 32로 배치됩니다. `topInset`은 대체 값이고 `safeInsets.top`은 실측값도 덮어씁니다. `capsuleAvoid: false`는 대체 캡슐만 끕니다. `safeArea`를 명시하면 `null`도 자동 계산을 대체합니다.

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

---

## 2. fizzjs/core

### createApp(options)

```ts
export interface AppOptions {
  host: HostAdapter;
  designWidth?: number;  // default: 720
  designHeight?: number; // default: 1560
  maxDpr?: number;       // default: 2
  fontFamily?: string;   // default: 'sans-serif'
  uiScale?: number;      // default: 1 (global multiplier for responsive metrics)
  fixedStepMs?: number;  // optional fixed timestep (e.g. 16.6667); 0 = clamped variable step
  timeScale?: number;    // default: 1 (supports slow-motion / hit-stop)
  renderer?: '2d' | 'none'; // default: '2d' ('none' is @experimental for external renderers)
  seed?: number | string;
  theme?: ThemeConfig;
}
```

`app.mount(scene)`으로 장면을 설정하고 `start()`로 시작하세요. `pause()`는 누름 상태를 취소하고 `resume()`은 실행을 재개합니다. `app.on`으로 화면과 안전 영역 변화를 감지하세요.

- `EventBus` → `on` / `once` / `off` / `emit` / `clear`
- `TimerManager` → `after(delayMs, fn)` / `every(intervalMs, fn, maxCount?)` 지연 시간이나 간격이 유한한 수가 아니면 비활성 핸들을 반환합니다.
- `TweenManager` → `to(target, props, durationMs, ease)` / `fromTo` / `delay`
- `createRng(seed)` → `next` / `range` / `int`

장면을 분리하면 `scene.timers`와 `scene.tweens`가 자동으로 정리됩니다.

### `fizzjs/extensions`

`fizzjs/extensions`의 `createSimulationStep`을 `SceneLike.update` 또는 `Scene2D.onUpdate`에 연결합니다. 선택한 단계를 아래 순서대로 동기 실행하며 외부 라이브러리 경계에서만 밀리초 단위를 한 번 변환합니다. 결과는 `afterFixedUpdate`에서 기록합니다. 예외 발생 시 이후 단계를 중단하고 스텝 도중에 구현을 바꾸지 않습니다.

`input → decide → physics → resolve → present`

`renderer: 'none'` 수동 실행은 호스트 타입을 유지합니다. 자동 시작에는 시계가, 이미지 로딩에는 이미지 팩토리가 필요합니다. 안전 영역 안에서 HUD와 월드가 소비하지 않은 누름만 `unhandledPointerDown(designX, designY, id)`에 전달됩니다. 실시간 업데이트는 예외 발생 시에도 `tickEnd`로 정리합니다. 엄격한 리플레이는 프레임 이벤트를 건너뜁니다. Station은 네이티브 터치에 `inputMode: 'native'`, 브라우저에 `'dom'`을 사용합니다. 논리 좌표와 DPR을 분리하고 포커스를 잃으면 키 상태를 지웁니다.

## 3. fizzjs/2d

### Node2D / Scene2D

`anchor`를 기준으로 회전하고 확대합니다. `hitPadding`으로 터치 영역을 넓히고 `onTap`으로 반응을 등록하세요. 노드가 제거될 때는 `track`, 장면이 분리될 때는 `trackMount`로 리소스를 정리하세요.

- `SafeBox2D` → `safe` / `centeredBand` / `viewport` / `design`
- `Stack2D` → `column` / `row` / `overlay`, `gap`, `padding`, `flex`
- `Grid2D` → `columns`, `colGap`, `rowGap`, `cellWidth`
- `Scene2D` → `camera.shake(intensity, durationMs)`, `hud`, `designToWorld(x, y)`

도형에는 `Rect2D`와 `Circle2D`, 조작에는 `Button2D`를 사용하세요. `Text2D`의 `wrap: true`는 한중일 문자는 글자 단위로, 라틴 문자는 단어 단위로 줄을 바꿉니다. `Sprite`와 `NineSlice`는 이미지나 리소스 키를 받습니다. 직접 그릴 때는 `CustomNode2D`를 사용하세요.

## 4. fizzjs/juice

탭할 때 튀어 오르는 효과와 입자, 점수 표시를 더하세요.

```ts
const juice = createJuice(scene, { maxParticles: 120, maxTexts: 24, layer: 'world' });
juice.pop(node, { scale: 1.14, durationMs: 240 });
juice.shake(scene.camera, 8, 140);
juice.burst({ x, y }, { count: 14, colors: ['#fde047', '#34d399'] });
juice.floatText({ x, y }, '+100');
juice.combo(count, { x, y });
```

초기화할 때 `juice.particles.clearEffects()`로 입자와 떠오르는 글자를 지웁니다. 같은 장면의 월드와 HUD 사이에서 카메라 확대, 이동, 흔들림을 반영해 드래그할 수 있습니다. 놓는 위치로 판정하고 성공한 드롭은 탭을 발생시키지 않습니다. 짧은 확인 및 취소 입력은 다음 `input.read()`까지 유지됩니다.

`ParticlePool`은 고정된 수의 입자를 재사용하며 `app.rng`와 경과 시간에 따른 감쇠를 사용합니다.

## 5. 선택 모듈

- `fizzjs/ui` → `Badge2D`, `IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D`
- `fizzjs/grid` → `GridBoard`, `neighbors4`, `neighbors8`, `findMatches`, `collapseGravity`
- `fizzjs/fsm` → `createStateMachine`, `allow`, `elapsedMs`, `reset()`
- `fizzjs/physics` → `aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`, `resolveCircleCollision`, `createObjectPool`
- `fizzjs/juice` → `confetti`, `countUp`, `pulse`
- `fizzjs/host/headless` → `tapNode`, `swipeNode`, `getNodeCenterScreen`
- `fizzjs/input`, `fizzjs/input/2d`, `fizzjs/storage`, `fizzjs/dnd`, `fizzjs/audio-synth`, `fizzjs/i18n`
- `@tinyfizz/fizzjs-motion` → `SpringManager`, `Paperdoll2D`
- `@tinyfizz/fizzjs-effects` → `HitStop`, `Trail2D`, `ScreenFX2D`, `LiquidSurface2D`
- `@tinyfizz/fizzjs-vector` → `bakeVectorDoc`, `createVectorSprite`, `compileVectorDocToSvg` (`./organic`, `./anime`, `./nature`, `./props`, `./fx`)
  - 같은 머리 모양을 재현하려면 `hairBangs` / `hairFlow` (`{ variation: 0.8, splitTips: 0.6, flyaways: 4, seed: 31 }`) 를 사용하세요. 모발 변화와 갈라지는 깊이는 0–1이며 추가 잔머리 수는 반올림하여 0–12로 제한합니다. `wisps`와 독립적이며 기존 그림을 유지하기 위해 세 값 모두 기본값은 0입니다. 로컬 시드는 숫자 또는 문자열이며 기본값은 9입니다.

`clear()`는 자식 노드를 분리합니다. 효과만 초기화하려면 다음 메서드를 사용하세요.

- `SpriteParticlePool.clearParticles()`
- `Shockwave2D.clearRings()`
- `LightBurst2D.clearPulse()`
- `SpeedLines2D.clearLines()`

[아키텍처](./architecture.md)

### Vector 베이킹

셀 채색, 플랫 디자인, 선화는 같은 VectorDoc 배치를 사용할 수 있습니다. 그룹 전체를 그린 뒤 불투명도를 한 번 적용합니다. 반투명 그룹, 마스크, cel, 망점은 활성 단계마다 임시 표면이 필요합니다. celShape에는 base, inkStroke에는 points, hatchRegion과 screentoneRegion에는 shape를 전달합니다. 잘못된 경로와 그라디언트 색상 정지점은 그리기 전에 거부됩니다.

Chrome에서는 픽셀을, headless에서는 구조를 확인했습니다. 대상별로 오프스크린 합성, 그라디언트, 복사를 검증하세요. 빌린 targetCanvas는 베이킹 중에 지워질 수 있습니다. 핸들만 스프라이트 텍스처를 소유합니다. 사용 후 핸들을 해제하세요. 같은 크기로 다시 구우면 캔버스가 유지되므로 안정적인 복사와 복원이 필요합니다. 해제 후에는 갱신할 수 없습니다.

cel 자식은 기본 채우기의 기존 alpha 안에서 순서대로 합성되며 채우기가 없거나 투명하면 보이지 않습니다. 윤곽과 강조 요소는 별도로 그립니다. SVG 내부 필터는 대상에서 확인하고 기하학적 자르기에는 명시적 mask를 사용합니다. 윤곽 너비가 0이면 해당 선을 생략합니다. SVG 호 플래그는 0 또는 1이어야 하며 특수 ID 접두사는 인코딩됩니다. rebake 커밋 후 정리 실패는 committed: true인 AggregateError로 onCleanupError에 전달되며 콜백이 없거나 실패하면 예외가 발생합니다. 복사와 복원이 모두 실패하면 픽셀이 유효하지 않을 수 있습니다. onCleanupError 안에서 같은 핸들의 rebake 또는 dispose를 호출하면 예외가 발생합니다. 호출이 끝날 때까지 기다리세요. ES2020 선언은 errors와 cause를 구조적으로 제공하며 런타임은 AggregateError를 사용합니다. 원호 연산 오버플로는 할당 전에 거부됩니다.

Canvas는 SVG 타원 호를 사용 가능한 기본 ellipse 또는 변환된 arc로 그리며 둘 다 없으면 기존 3차 곡선 근사를 유지합니다. 이전 3차 곡선 근사와 비교해 가장자리와 획 픽셀이 달라질 수 있습니다. parseSvgPath는 계속 정규화된 3차 곡선 명령을 반환하며 SVG는 원래 경로를 유지합니다.

### Vector 0.2.0 및 `fizzjs/geometry`(`fizzjs@0.10.0`)

유한한 좌표를 사용하세요. 길이가 유한하지 않거나 출력이 65,536점을 초과하면 `resamplePolyline`이 `RangeError`를 던집니다. 곡선 분할 깊이는 최대 16입니다.


- `fizzjs/geometry`는 제로 DOM·무의존성 순수 2D 기하 서브패스(미사용 시 `+0 B`)로, 2D 벡터, 아핀 변환, 정확한 회전 경계(`transformRectBounds`, `transformEllipseBounds`), 구멍 포함 다각형 `pointInRegion`, 선분 교차, 베지에 평가·평탄화, 모서리 보존 분할을 제공합니다.
- `@tinyfizz/fizzjs-vector@0.2.0`은 `fizzjs/geometry`를 사용하며 0.1.0의 4가지 제한을 모두 해결했습니다(표준 SVG 공백 엄격 검증, `< 1e-6` 양수 호 반지름의 SVG F.6.6 스케일링, `restore()` 동시 실패 시 `AggregateError`로 주 오류 보존, 회전 타원 `screentoneRegion` 정확 경계 계산).

## 6. 2D 캐릭터 애니메이션

`@tinyfizz/fizzjs-rig` · [2D 캐릭터 애니메이션](./character-animation.md)

`createRigFromManifest(manifest, resolvePart?, options?)`는 `rig`에 `Rig2D`를, `poses`에 `PosePlayer`를 반환합니다. `rig.attach(name, node)`로 `Bone2D`에 연결합니다. 자세는 `poses.transitionTo(name, { durationMs })`로 전환하고 클립은 `poses.play(name, { blendMs })`로 재생합니다. `durationMs` 또는 `blendMs`가 유한한 수가 아니면 재생을 중단하지 않고 `false`를 반환합니다.

- `createWalkClip()` · `createRunClip()` · `createJumpClip()` · `createStrikeClip()`
- `SpringFollow` · `LookAt2D` · `BlinkController`
