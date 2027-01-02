# API 명세

전체 TypeScript 선언은 `src/**/*.d.ts` 및 `packages/*/src/*.d.ts`에 있습니다. 단일 페이지 요약은 [`REFERENCE.md`](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md), 공식 확장 패키지(`@tinyfizz/fizzjs-*`)는 **[공식 확장 패키지 가이드](./extensions.md)** 를 참고하세요.

---

## 코어 패키지 공개 서브패스 목록 (`fizzjs@0.10.0`)

| 서브패스 | 용도 | 주요 내보내기 |
| :--- | :--- | :--- |
| `fizzjs` | 루트 통합 진입점 | `fizzjs/core`, `fizzjs/2d`, `fizzjs/juice` 재내보내기 |
| `fizzjs/core` | 루프, 클록, RNG, 타이머, 트윈, 레이아웃, 에셋 | `createApp`, `SafeLayout`, `createResponsiveMetrics`, `AssetLoader`, `TimerManager`, `TweenManager`, `Ease`, `createRng`, `EventBus` |
| `fizzjs/2d` | 제로 DOM 씬 그래프, HUD, 선언형 레이아웃, UI 노드 | `Scene2D`, `Node2D`, `Camera2D`, `SafeBox2D`, `Stack2D`, `Grid2D`, `LayoutNode`, `Rect2D`, `Circle2D`, `Text2D`, `Button2D`, `ProgressBar2D`, `Sprite`, `NineSlice`, `CustomNode2D`, 그리기 헬퍼 |
| `fizzjs/juice` | 결정론적 파티클 및 손맛 피드백 | `createJuice`, `ParticlePool` |
| `fizzjs/ui` | 제로 DOM 캐주얼 게임 UI 키트 | `Badge2D`, `IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D` |
| `fizzjs/input` | 키보드/게임패드 입력 (2D 의존성 없음) | `createInput` |
| `fizzjs/input/2d` | 제로 DOM 가상 터치 컨트롤 | `VirtualJoystick2D`, `DPad2D` |
| `fizzjs/storage` | 네임스페이스 기반 크로스 호스트 저장소 | `createStorage`, `createMemoryStorage` |
| `fizzjs/dnd` | 드래그 앤 드롭 및 스냅 존 | `makeDraggable`, `createDropZone`, `getNodeGlobalBounds` |
| `fizzjs/grid` | 2D 보드, 매치-3 및 중력 그리드 | `GridBoard` |
| `fizzjs/fsm` | 결정론적 상태 머신 | `createStateMachine` |
| `fizzjs/physics` | 경량 2D 아케이드 물리 및 오브젝트 풀 | `aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`, `resolveCircleCollision`, `createObjectPool` |
| `fizzjs/geometry` | 순수 수학 2D 벡터, 아핀 행렬, 영역 및 곡선 | 41개 순수 수학 함수 (미사용 시 `+0 B`) |
| `fizzjs/audio-synth` | Web Audio 절차적 신스 및 메트로놈 | `createAudioSynth`, `createMetronome`, `noteToFreq` |
| `fizzjs/i18n` | 7개 언어 보간 및 폴백 체인 | `createI18n`, `SUPPORTED_LOCALES` |
| `fizzjs/extensions` | 순서형 시뮬레이션 및 마운트 소유권 | `createSimulationStep`, `createMountScope` |
| `fizzjs/host/web` | 표준 W3C Web H5 호스트 어댑터 | `createWebHost` |
| `fizzjs/host/headless` | 결정론적 Node.js 헤드리스 호스트 및 테스트 도구 | `createHeadlessHost`, `tapNode`, `swipeNode`, `getNodeCenterScreen` |

---

## 1. 호스트 어댑터 (`HostAdapter`) 및 기본 호스트

코어 타입은 최소 구조 인터페이스(`CanvasLike`, `Context2DLike`, `ImageLike`, `HostAudioAdapter`, `HostStorageAdapter`)만 사용하며 브라우저 DOM 타입에 의존하지 않습니다.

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

### `fizzjs/host/web` (`createWebHost`)

- 옵션: `{ canvas, safeArea?, onSafeAreaChange?, audioMap?, pointerInput?, keyboardInput?, maxSfxCache?, maxConcurrentAudio? }`.
- `safeArea`는 뷰포트 CSS 픽셀 경계 좌표를 사용합니다(DPR을 곱하지 않음). 외부 렌더러가 입력을 제어할 경우 `pointerInput: false` / `keyboardInput: false`를 지정하세요.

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

### `fizzjs/host/headless` (`createHeadlessHost`)

- `createHeadlessHost({ width?, height?, dpr?, safeArea? })`, `advanceFrame`, `setViewport`, `setSafeArea`, `setVisible`, `setMuted`, `simulatePointer`, `simulateTap`, `simulateKey`, `setGamepad`, `tapNode`, `swipeNode`, `getNodeCenterScreen`.

미니게임·Douyin Station(`inputMode: 'native' | 'dom'`)·Xiaohongshu 호스트는 [`@tinyfizz/fizzjs-host-minigame`](./extensions.md#5-tinyfizzfizzjs-host-minigame)을 참고하세요.

---

## 2. 코어 런타임 (`fizzjs/core`)

### `createApp(options)`

```ts
export interface AppOptions {
  host: HostAdapter;
  designWidth?: number;  // default 720 (must be positive finite)
  designHeight?: number; // default 1560 (must be positive finite)
  maxDpr?: number;       // default 2
  fontFamily?: string;   // default 'sans-serif'
  uiScale?: number;      // default 1 (global typography & hit-target multiplier)
  fixedStepMs?: number;  // optional fixed step (e.g. 16.6667); 0 = clamped variable dt
  timeScale?: number;    // default 1 (supports HitStop / slow motion)
  renderer?: '2d' | 'none'; // default '2d' ('none' skips canvas access for external renderers)
  seed?: number | string;
  theme?: ThemeConfig;
}
```

- **라이프사이클**: `start()`, `stop()`, `pause()`, `resume()`, `mount()`, `replaceScene()`, `update(dtMs)`, `render()`, `step(dtMs)`, `advanceTicks(count)`, `setTimeScaleLimit(limit)`, `cancelPointers()`, `afterNextRender()`, `track()` / `untrack()`, `destroy()`. 실시간 업데이트는 시뮬레이션 오류 시에도 `tickEnd`를 호출합니다. `unhandledPointerDown(designX, designY, id)`는 안전 영역 내 미소비 포인터 다운에서만 발생합니다.
- **이벤트**: `'resize'`, `'safeAreaChange'`, `'metricsChange'`, `'firstRender'`, `'pause'`, `'resume'`, `'sceneChange'`, `'muteChange'`, `'beforeTick'`, `'afterFixedUpdate'`, `'afterUpdate'`, `'afterRender'`, `'tickEnd'`, `'unhandledPointerDown'`.
- **서브시스템**: `SafeLayout`, `createResponsiveMetrics`, `AssetLoader`, `TimerManager`, `TweenManager`, `Ease`, `createRng`, `EventBus`.

---

## 3. 2D 씬 그래프, 레이아웃 및 UI (`fizzjs/2d`)

- **`Node2D`**: 변환, 인터랙션(`onTap`, `onPointerDown`, `onPointerUp`, `onDrag`, `onSwipe`), 레이아웃 힌트, `getRenderChildren()`, `track`/`onDestroy`, `destroy()`.
- **`Scene2D extends Node2D`**: `background`, `clearBeforeRender`, `camera: Camera2D`, `hud: Node2D`, `tweens`, `timers`, `after()`, `every()`, `trackMount()`, `designToWorld()`, `cancelPointers()`, `dispose()`.
- **선언형 레이아웃(`LayoutNode`)**: `SafeBox2D`, `Stack2D`(`overlay`에서 `justify: 'stretch'` 지원), `Grid2D`.
- **시각·UI 노드**: `Rect2D`, `Circle2D`, `Text2D`, `Button2D`, `ProgressBar2D`, `Sprite`, `NineSlice`, `CustomNode2D`, 그리기 헬퍼(`drawRoundedRectPath`, `drawBoxSurface`, `buildFill`, `buildLinearGradient`).

---

## 4. 게임 필 및 파티클 (`fizzjs/juice`)

```js
import { createJuice } from 'fizzjs/juice';

const juice = createJuice(scene, { maxParticles: 120, maxTexts: 24, layer: 'world' });
juice.pop(node, { scale: 1.14, durationMs: 240 });
juice.shake(scene.camera, 8, 140);
juice.burst({ x, y }, { count: 14, colors: ['#fde047', '#34d399'] });
juice.floatText({ x, y }, '+100');
juice.combo(count, { x, y });
```

추가 헬퍼: `juice.confetti`, `juice.countUp`, `juice.pulse`. 리셋 시 `juice.particles.clearEffects()`를 호출하세요.

---

## 5. 온디맨드 코어 서브패스

### `fizzjs/ui` — 캐주얼 게임 UI 키트

```js
import { Badge2D, IconButton2D, Modal2D, RichText2D, Toast2D } from 'fizzjs/ui';

const badge = new Badge2D({ text: 'Stage 1', gloss: 0.16 });
const skillBtn = new IconButton2D({ title: 'Shuffle', subtitle: 'Reorder', badge: 2, icon: drawIcon, onTap });
const modal = new Modal2D({ closeOnBackdrop: true }).addContent(titleNode, retryBtn);
const rich = new RichText2D({ segments: [{ text: 'Score ', color: '#fff' }, { text: '+120', color: '#fde047', bold: true }] });
const toast = new Toast2D({ x: 360, y: 600 });
toast.show('Saved!', 1400);
scene.hud.add(badge, skillBtn, modal, rich, toast);
```

### `fizzjs/input` & `fizzjs/input/2d` — 키보드, 게임패드 및 가상 터치

```js
import { createInput } from 'fizzjs/input';
import { VirtualJoystick2D, DPad2D } from 'fizzjs/input/2d';

const input = createInput(app.host, { deadZone: 0.15 });
const stick = new VirtualJoystick2D({ x: 140, y: 1280, radius: 64 });
const dpad = new DPad2D({ x: 580, y: 1280, size: 120 });
scene.hud.add(stick, dpad);
const state = input.read();
if (state.confirmJustPressed) input.dispose();
```

### `fizzjs/storage` — 크로스 호스트 저장소

```js
import { createStorage } from 'fizzjs/storage';

const storage = createStorage(app.host, { namespace: 'my-game' });
storage.set('best', 120);
storage.setJSON('unlocks', ['cat']);
const best = storage.get('best', '0');
const unlocks = storage.getJSON('unlocks', []);
```

### `fizzjs/dnd` — 드래그 앤 드롭

```js
import { createDropZone, makeDraggable } from 'fizzjs/dnd';

const zone = createDropZone(slotNode, { id: 'cup', accept: (d) => d.kind === 'tea', onDrop });
makeDraggable(itemNode, { data: { kind: 'tea' }, zones: [zone], tweens: scene.tweens });
```

### `fizzjs/grid` — 2D 보드 그리드

```js
import { GridBoard } from 'fizzjs/grid';

const board = new GridBoard(6, 6, (r, c) => randomTile(r, c));
const matches = board.findMatches(3);
board.collapseGravity((v) => v == null, (r, c) => randomTile(r, c));
const cell = board.designToCell(pt.x, pt.y, boardRect);
```

### `fizzjs/fsm` — 상태 머신

```js
import { createStateMachine } from 'fizzjs/fsm';

const fsm = createStateMachine({
  initial: 'title',
  states: {
    title: { allow: ['playing'], onEnter: () => {} },
    playing: { allow: ['gameover'], onUpdate: (dtMs, elapsedMs) => {} },
    gameover: { allow: ['title'] },
  },
});
fsm.transition('playing');
```

### `fizzjs/physics` — 경량 2D 물리

```js
import { aabbOverlap, stepBody, predictTrajectory, createObjectPool } from 'fizzjs/physics';

const body = { x: 100, y: 200, vx: 120, vy: -300 };
stepBody(body, 16, { gravity: 980, bounds: { bottom: 600 }, bounce: 0.6 });
const dots = predictTrajectory(body, { gravity: 980, steps: 8 });
const hit = aabbOverlap({ x: 0, y: 0, w: 32, h: 32 }, { x: 16, y: 16, w: 32, h: 32 });
const pool = createObjectPool(() => ({ x: 0, y: 0 }), (p) => { p.x = 0; p.y = 0; }, 16);
```

### `fizzjs/geometry` — 순수 수학 2D 지오메트리

41개 순수 수학 함수(미사용 시 `+0 B`). 유한 좌표만 허용하며 `resamplePolyline`은 비유한 길이 또는 65,536점 초과 시 `RangeError`를 발생시킵니다.

| 분류 | 내보내기 |
| :--- | :--- |
| **벡터·거리** | `vecAdd`, `vecSub`, `vecScale`, `vecLen`, `vecDot`, `vecCross`, `vecNorm`, `distSq`, `dist` |
| **아핀 행렬** | `matIdentity`, `matTranslate`, `matScale`, `matRotate`, `matMultiply`, `matInvert` |
| **변환·경계 상자** | `transformPoint`, `transformVector`, `transformRectBounds`, `transformEllipseBounds`, `transformRing`, `ringBounds`, `boundsIntersects`, `pointInBounds`, `circleIntersectsBounds` |
| **다각형·선분** | `signedArea`, `normalizeWinding`, `pointOnSegment`, `pointInRing`, `pointInRegion`, `segmentsIntersect` |
| **베지에·폴리라인** | `evalQuadBezier`, `evalCubicBezier`, `cubicTangent`, `cubicNormal`, `flattenQuadBezier`, `flattenCubicBezier`, `polylineLength`, `resamplePolyline`, `splitPolylineCorners` |

```js
import {
  matRotate, transformEllipseBounds, pointInRegion, flattenCubicBezier,
} from 'fizzjs/geometry';

const rotatedBounds = transformEllipseBounds(100, 100, 40, 20, Math.PI / 4, matRotate(Math.PI / 6));
const status = pointInRegion([10, 10], { outer: [[0, 0], [40, 0], [40, 40], [0, 40]] });
const poly = flattenCubicBezier([0, 0], [20, -30], [60, -30], [80, 0], 0.5);
```

### `fizzjs/audio-synth` — 절차적 Web Audio 및 메트로놈

```js
import { createAudioSynth, createMetronome, noteToFreq } from 'fizzjs/audio-synth';

const synth = createAudioSynth();
synth.playEffect('coin');
synth.tone('A4', { type: 'triangle', durationMs: 180 });
const hz = noteToFreq('C5');
const metro = createMetronome(120, (beat) => { if (beat % 4 === 0) synth.playEffect('click'); });
```

### `fizzjs/i18n` — 7개 언어 보간

```js
import { SUPPORTED_LOCALES, createI18n } from 'fizzjs/i18n';

const i18n = createI18n({
  locale: 'en',
  messages: { en: { score: 'Score {n}' }, 'zh-CN': { score: '得分 {n}' } },
});
const label = i18n.t('score', { n: 100 });
const count = SUPPORTED_LOCALES.length;
```

### `fizzjs/extensions` — 순서형 시뮬레이션 및 마운트 스코프

`createSimulationStep`은 `input → decide → physics → resolve → present` 순으로 동기 실행되며, `createMountScope`는 오래된 비동기 결과를 즉시 해제합니다.

```js
import { createMountScope, createSimulationStep } from 'fizzjs/extensions';

const step = createSimulationStep({
  input: (dtMs) => {},
  physics: (dtMs) => {},
  present: (dtMs) => {},
});
scene.onUpdate = step;

const scope = createMountScope(scene);
if (scope.isCurrent()) {
  scope.own({ id: 'lease' }, () => {});
}
```

---

## 6. 공식 확장 패키지 (`@tinyfizz/fizzjs-*`)

5개 공식 확장 패키지의 전체 API와 예제는 **[공식 확장 패키지 가이드](./extensions.md)** 를 참고하세요: `@tinyfizz/fizzjs-motion`, `@tinyfizz/fizzjs-effects`, `@tinyfizz/fizzjs-rig`([2D 캐릭터 애니메이션](./character-animation.md)), `@tinyfizz/fizzjs-vector`, `@tinyfizz/fizzjs-host-minigame`.
