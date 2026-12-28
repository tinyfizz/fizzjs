# API 명세

[TypeScript](https://github.com/tinyfizz/fizzjs/blob/main/src) · [REFERENCE.md](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md)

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
  onKey?(callback: (event: HostKeyEvent) => void): () => void;
  getGamepad?(index?: number): HostGamepadState | null;
  dispose?(): void;
}
```

- `fizzjs/host/web` → `createWebHost({ canvas })`
- `fizzjs/host/headless` → `createHeadlessHost({ width, height, dpr, safeArea })`
- `@tinyfizz/fizzjs-host-minigame` → `createMinigameHost({ api, canvas })`
- `@tinyfizz/fizzjs-host-minigame/douyin-station` → `createDouyinStationHost({ canvas, dy })`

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
- `TimerManager` → `after(delayMs, fn)` / `every(intervalMs, fn, maxCount?)`
- `TweenManager` → `to(target, props, durationMs, ease)` / `fromTo` / `delay`
- `createRng(seed)` → `next` / `range` / `int`

장면을 분리하면 `scene.timers`와 `scene.tweens`가 자동으로 정리됩니다.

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

`clear()`는 자식 노드를 분리합니다. 효과만 초기화하려면 다음 메서드를 사용하세요.

- `SpriteParticlePool.clearParticles()`
- `Shockwave2D.clearRings()`
- `LightBurst2D.clearPulse()`
- `SpeedLines2D.clearLines()`

[아키텍처](./architecture.md)

## 6. 2D 캐릭터 애니메이션

`@tinyfizz/fizzjs-rig` · [2D 캐릭터 애니메이션](./character-animation.md)

`createRigFromManifest(manifest, resolvePart?, options?)`는 `rig`에 `Rig2D`를, `poses`에 `PosePlayer`를 반환합니다. `rig.attach(name, node)`로 `Bone2D`에 연결합니다. 자세는 `poses.transitionTo(name, { durationMs })`로 전환하고 클립은 `poses.play(name, { blendMs })`로 재생합니다.

- `createWalkClip()` · `createRunClip()` · `createJumpClip()` · `createStrikeClip()`
- `SpringFollow` · `LookAt2D` · `BlinkController`
