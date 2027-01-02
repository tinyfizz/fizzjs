# Referência da API

As declarações TypeScript completas estão em `src/**/*.d.ts` e `packages/*/src/*.d.ts`. Consulte [`REFERENCE.md`](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md) para consulta rápida e **[Extensões oficiais](./extensions.md)** para os pacotes `@tinyfizz/fizzjs-*`.

---

## Mapa de subcaminhos do núcleo (`fizzjs@0.10.0`)

| Subcaminho | Finalidade | Principais exportações |
| :--- | :--- | :--- |
| `fizzjs` | Entrada raiz de conveniência | Reexporta `fizzjs/core`, `fizzjs/2d` e `fizzjs/juice` |
| `fizzjs/core` | Loop, relógio, RNG, timers, tweens, layout e assets | `createApp`, `SafeLayout`, `createResponsiveMetrics`, `AssetLoader`, `TimerManager`, `TweenManager`, `Ease`, `createRng`, `EventBus` |
| `fizzjs/2d` | Grafo de cena sem DOM, HUD, layouts e nós de UI | `Scene2D`, `Node2D`, `Camera2D`, `SafeBox2D`, `Stack2D`, `Grid2D`, `LayoutNode`, `Rect2D`, `Circle2D`, `Text2D`, `Button2D`, `ProgressBar2D`, `Sprite`, `NineSlice`, `CustomNode2D`, auxiliares de desenho |
| `fizzjs/juice` | Partículas determinísticas e feedback tátil | `createJuice`, `ParticlePool` |
| `fizzjs/ui` | Kit UI sem DOM para jogos casuais | `Badge2D`, `IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D` |
| `fizzjs/input` | Teclado e gamepad (zero dependência 2D) | `createInput` |
| `fizzjs/input/2d` | Controles virtuais táteis sem DOM | `VirtualJoystick2D`, `DPad2D` |
| `fizzjs/storage` | Persistência com namespace entre hosts | `createStorage`, `createMemoryStorage` |
| `fizzjs/dnd` | Arrastar, soltar e zonas de encaixe | `makeDraggable`, `createDropZone`, `getNodeGlobalBounds` |
| `fizzjs/grid` | Tabuleiro 2D, match-3 e gravidade | `GridBoard` |
| `fizzjs/fsm` | Máquina de estados determinística | `createStateMachine` |
| `fizzjs/physics` | Física arcade 2D leve e pool de objetos | `aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`, `resolveCircleCollision`, `createObjectPool` |
| `fizzjs/geometry` | Geometria 2D puramente matemática | 41 funções matemáticas puras (`+0 B` sem uso) |
| `fizzjs/audio-synth` | Sintetizador Web Audio e metrônomo BPM | `createAudioSynth`, `createMetronome`, `noteToFreq` |
| `fizzjs/i18n` | Interpolação em 7 idiomas | `createI18n`, `SUPPORTED_LOCALES` |
| `fizzjs/extensions` | Etapas de simulação ordenadas e escopo de montagem | `createSimulationStep`, `createMountScope` |
| `fizzjs/host/web` | Adaptador padrão Web H5 | `createWebHost` |
| `fizzjs/host/headless` | Host determinístico Node.js e auxiliares de teste | `createHeadlessHost`, `tapNode`, `swipeNode`, `getNodeCenterScreen` |

---

## 1. Adaptador de host (`HostAdapter`) e hosts integrados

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

Opções: `{ canvas, safeArea?, onSafeAreaChange?, audioMap?, pointerInput?, keyboardInput?, maxSfxCache?, maxConcurrentAudio? }`. `safeArea` usa pixels CSS do viewport (sem multiplicar por DPR).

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

`createHeadlessHost({ width?, height?, dpr?, safeArea? })`, `advanceFrame`, `setViewport`, `setSafeArea`, `setVisible`, `setMuted`, `simulatePointer`, `simulateTap`, `simulateKey`, `setGamepad`, `tapNode`, `swipeNode`, `getNodeCenterScreen`.

Para minijogos, Douyin Station (`inputMode: 'native' | 'dom'`) e Xiaohongshu, consulte [`@tinyfizz/fizzjs-host-minigame`](./extensions.md#5-tinyfizzfizzjs-host-minigame).

---

## 2. Núcleo de execução (`fizzjs/core`)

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

- **Ciclo de vida**: `start()`, `stop()`, `pause()`, `resume()`, `mount()`, `replaceScene()`, `update()`, `render()`, `step()`, `advanceTicks()`, `setTimeScaleLimit()`, `cancelPointers()`, `afterNextRender()`, `track()` / `untrack()`, `destroy()`. Em tempo real `tickEnd` roda mesmo após erro de simulação; `unhandledPointerDown` só dispara para toques na área segura não consumidos pelo HUD ou mundo.
- **Eventos**: `'resize'`, `'safeAreaChange'`, `'metricsChange'`, `'firstRender'`, `'pause'`, `'resume'`, `'sceneChange'`, `'muteChange'`, `'beforeTick'`, `'afterFixedUpdate'`, `'afterUpdate'`, `'afterRender'`, `'tickEnd'`, `'unhandledPointerDown'`.
- **Subsistemas**: `SafeLayout`, `createResponsiveMetrics`, `AssetLoader`, `TimerManager`, `TweenManager`, `Ease`, `createRng`, `EventBus`.

---

## 3. Grafo 2D, layouts e UI (`fizzjs/2d`)

- **`Node2D`**: transformação, interação (`onTap`, `onPointerDown`, `onPointerUp`, `onDrag`, `onSwipe`), dicas de layout, `getRenderChildren()`, `track`/`onDestroy`, `destroy()`.
- **`Scene2D extends Node2D`**: `background`, `clearBeforeRender`, `camera: Camera2D`, `hud: Node2D`, `tweens`, `timers`, `after()`, `every()`, `trackMount()`, `designToWorld()`, `cancelPointers()`, `dispose()`.
- **Contêineres (`LayoutNode`)**: `SafeBox2D`, `Stack2D` (`justify: 'stretch'` em `overlay`), `Grid2D`.
- **Nós visuais e de UI**: `Rect2D`, `Circle2D`, `Text2D`, `Button2D`, `ProgressBar2D`, `Sprite`, `NineSlice`, `CustomNode2D` e auxiliares de desenho (`drawRoundedRectPath`, `drawBoxSurface`, `buildFill`, `buildLinearGradient`).

---

## 4. Game Feel e partículas (`fizzjs/juice`)

```js
import { createJuice } from 'fizzjs/juice';

const juice = createJuice(scene, { maxParticles: 120, maxTexts: 24, layer: 'world' });
juice.pop(node, { scale: 1.14, durationMs: 240 });
juice.shake(scene.camera, 8, 140);
juice.burst({ x, y }, { count: 14, colors: ['#fde047', '#34d399'] });
juice.floatText({ x, y }, '+100');
juice.combo(count, { x, y });
```

Também inclui `juice.confetti`, `juice.countUp`, `juice.pulse` e `juice.particles.clearEffects()`.

---

## 5. Subcaminhos modulares sob demanda

### `fizzjs/ui`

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

### `fizzjs/input` e `fizzjs/input/2d`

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

### `fizzjs/storage`

```js
import { createStorage } from 'fizzjs/storage';

const storage = createStorage(app.host, { namespace: 'my-game' });
storage.set('best', 120);
storage.setJSON('unlocks', ['cat']);
const best = storage.get('best', '0');
const unlocks = storage.getJSON('unlocks', []);
```

### `fizzjs/dnd`

```js
import { createDropZone, makeDraggable } from 'fizzjs/dnd';

const zone = createDropZone(slotNode, { id: 'cup', accept: (d) => d.kind === 'tea', onDrop });
makeDraggable(itemNode, { data: { kind: 'tea' }, zones: [zone], tweens: scene.tweens });
```

### `fizzjs/grid`

```js
import { GridBoard } from 'fizzjs/grid';

const board = new GridBoard(6, 6, (r, c) => randomTile(r, c));
const matches = board.findMatches(3);
board.collapseGravity((v) => v == null, (r, c) => randomTile(r, c));
const cell = board.designToCell(pt.x, pt.y, boardRect);
```

### `fizzjs/fsm`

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

### `fizzjs/physics`

```js
import { aabbOverlap, stepBody, predictTrajectory, createObjectPool } from 'fizzjs/physics';

const body = { x: 100, y: 200, vx: 120, vy: -300 };
stepBody(body, 16, { gravity: 980, bounds: { bottom: 600 }, bounce: 0.6 });
const dots = predictTrajectory(body, { gravity: 980, steps: 8 });
const hit = aabbOverlap({ x: 0, y: 0, w: 32, h: 32 }, { x: 16, y: 16, w: 32, h: 32 });
const pool = createObjectPool(() => ({ x: 0, y: 0 }), (p) => { p.x = 0; p.y = 0; }, 16);
```

### `fizzjs/geometry`

41 funções matemáticas puras (`+0 B` sem uso). Exige coordenadas finitas (`resamplePolyline` lança `RangeError` para comprimento não finito ou mais de 65.536 pontos).

| Categoria | Exportações |
| :--- | :--- |
| **Vetores e distância** | `vecAdd`, `vecSub`, `vecScale`, `vecLen`, `vecDot`, `vecCross`, `vecNorm`, `distSq`, `dist` |
| **Matrizes afins** | `matIdentity`, `matTranslate`, `matScale`, `matRotate`, `matMultiply`, `matInvert` |
| **Transformações e limites** | `transformPoint`, `transformVector`, `transformRectBounds`, `transformEllipseBounds`, `transformRing`, `ringBounds`, `boundsIntersects`, `pointInBounds`, `circleIntersectsBounds` |
| **Polígonos e segmentos** | `signedArea`, `normalizeWinding`, `pointOnSegment`, `pointInRing`, `pointInRegion`, `segmentsIntersect` |
| **Bézier e polilinhas** | `evalQuadBezier`, `evalCubicBezier`, `cubicTangent`, `cubicNormal`, `flattenQuadBezier`, `flattenCubicBezier`, `polylineLength`, `resamplePolyline`, `splitPolylineCorners` |

```js
import {
  matRotate, transformEllipseBounds, pointInRegion, flattenCubicBezier,
} from 'fizzjs/geometry';

const rotatedBounds = transformEllipseBounds(100, 100, 40, 20, Math.PI / 4, matRotate(Math.PI / 6));
const status = pointInRegion([10, 10], { outer: [[0, 0], [40, 0], [40, 40], [0, 40]] });
const poly = flattenCubicBezier([0, 0], [20, -30], [60, -30], [80, 0], 0.5);
```

### `fizzjs/audio-synth`

```js
import { createAudioSynth, createMetronome, noteToFreq } from 'fizzjs/audio-synth';

const synth = createAudioSynth();
synth.playEffect('coin');
synth.tone('A4', { type: 'triangle', durationMs: 180 });
const hz = noteToFreq('C5');
const metro = createMetronome(120, (beat) => { if (beat % 4 === 0) synth.playEffect('click'); });
```

### `fizzjs/i18n`

```js
import { SUPPORTED_LOCALES, createI18n } from 'fizzjs/i18n';

const i18n = createI18n({
  locale: 'en',
  messages: { en: { score: 'Score {n}' }, 'zh-CN': { score: '得分 {n}' } },
});
const label = i18n.t('score', { n: 100 });
const count = SUPPORTED_LOCALES.length;
```

### `fizzjs/extensions`

`createSimulationStep` executa de forma síncrona `input → decide → physics → resolve → present`. `createMountScope` libera imediatamente resultados assíncronos obsoletos.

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

## 6. Extensões oficiais (`@tinyfizz/fizzjs-*`)

Consulte **[Extensões oficiais](./extensions.md)** para a referência completa de `@tinyfizz/fizzjs-motion`, `@tinyfizz/fizzjs-effects`, `@tinyfizz/fizzjs-rig` ([Animação de personagens 2D](./character-animation.md)), `@tinyfizz/fizzjs-vector` e `@tinyfizz/fizzjs-host-minigame`.
