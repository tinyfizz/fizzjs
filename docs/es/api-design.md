# Referencia de la API

[TypeScript](https://github.com/tinyfizz/fizzjs/blob/main/src) · [REFERENCE.md](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md)

## Comportamiento y tipos

Usa dimensiones de diseño positivas y finitas. Incluso `advanceTicks(0)` requiere un reloj manual inactivo. Una pausa durante un paso fijo conserva el tiempo pendiente.

`swipeThreshold` se mide en unidades de diseño. Reutilizar un identificador cancela la pulsación anterior. Solo los destinos visibles que siguen en la escena tras soltar reciben el toque. La superposición admite `justify: 'stretch'`. El texto flexible se ajusta al ancho asignado y las cuadrículas sin restricciones conservan el ancho natural de cada columna.

Sin valor predeterminado, `getJSON<T>(key)` devuelve `T | null`. Define `maxPoints` y `bubbleCount` al crear el objeto. Puedes cambiar `lineCount` después.

Para migrar partidas de v0.8, incluye en `legacyKeys` solo las claves del juego. Si omites `namespace`, `createStorage(host, { legacyKeys: ['score'] })` mueve la clave sin prefijo a `fizzjs:` y conserva el valor de destino si existe. Indica el espacio de nombres original para indexar las claves que usará `clear()` en entornos sin enumeración.

## 1. HostAdapter

Separa la entrada, el audio y la programación de fotogramas de la lógica del juego.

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

Usa `host.audio.setMuted()` para la preferencia del usuario durante la reproducción. Notifica a `onMuteChange` antes de aplicar la interrupción del sistema. La aplicación restaura la preferencia cuando vuelve a estar visible y no hay interrupciones.

- `fizzjs/host/web` → `createWebHost({ canvas })`
- `fizzjs/host/headless` → `createHeadlessHost({ width, height, dpr, safeArea })`
- `@tinyfizz/fizzjs-host-minigame` → `createMinigameHost({ api, canvas })`
- `@tinyfizz/fizzjs-host-minigame/douyin-station` → `createDouyinStationHost({ canvas, dy })`
- `@tinyfizz/fizzjs-host-minigame/xiaohongshu` → `createXiaohongshuHost({ canvas, xhs })`

[Selección y repetición](./architecture.md) · `createApp({ host: {}, renderer: 'none', fixedStepMs: 10 })` · `app.advanceTicks(count)` · `AppEvents`

### Área segura de WebHost

Con `fizzjs@0.10.0`, elige un solo adaptador por lienzo y pásalo a `createApp({ host })`. En `SafeAreaSnapshot`, usa píxeles CSS de la ventana para `safeArea` y cada rectángulo de `avoidAreas`. Indica las coordenadas de los bordes, sin multiplicar por el DPR ni usar márgenes como límites.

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

`safeArea` acepta una instantánea, `null` por defecto o una función. `getSafeArea()` evalúa la función al leer. Si cambia el tamaño o el DPR, se vuelve a evaluar después de notificar el cambio de tamaño. Para recibir datos externos, `onSafeAreaChange` recibe una función de envío y debe devolver la de cancelación para `app.dispose()`. Envía datos nuevos al cambiar el tamaño o `null` para borrarlos. Si también hay una función de cálculo, las notificaciones no sustituyen su resultado en lecturas posteriores.

### Miniherramientas de Xiaohongshu

Usa `@tinyfizz/fizzjs-host-minigame@0.4.0` con `fizzjs@0.10.0`. La creación rechaza versiones anteriores de WebHost. La cobertura es simulada. Comprueba el HUD en dispositivos.

El adaptador busca `xhs` en la ventana si se omite y consulta el sistema y el menú. Sin métricas, el ejemplo da bordes superior e inferior de 88 y 828 y una cápsula de 88 × 32 en (290, 44). `topInset` define el valor de reserva. `safeInsets.top` sustituye incluso la medida real. `capsuleAvoid: false` solo desactiva la cápsula de reserva. Un `safeArea` explícito, incluso `null`, sustituye el cálculo automático.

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

Monta la escena con `app.mount(scene)` e inicia con `start()`. `pause()` cancela las pulsaciones activas y `resume()` reanuda la ejecución. Usa `app.on` para observar cambios de tamaño y área segura.

- `EventBus` → `on` / `once` / `off` / `emit` / `clear`
- `TimerManager` → `after(delayMs, fn)` / `every(intervalMs, fn, maxCount?)` Si el retraso o el intervalo no es finito, se devuelve un identificador inactivo.
- `TweenManager` → `to(target, props, durationMs, ease)` / `fromTo` / `delay`
- `createRng(seed)` → `next` / `range` / `int`

Al desmontar la escena se limpian automáticamente `scene.timers` y `scene.tweens`.

### `fizzjs/extensions`

Asigna `createSimulationStep` de `fizzjs/extensions` a `SceneLike.update` o `Scene2D.onUpdate`. Las fases elegidas se ejecutan de forma síncrona en el orden indicado. Convierte los milisegundos una sola vez al llamar a la biblioteca. Registra el resultado en `afterFixedUpdate`. Una excepción detiene las fases restantes. Evita cambiar de proveedor a mitad de un paso.

`input → decide → physics → resolve → present`

Con `renderer: 'none'`, la simulación manual conserva el tipo del host. El bucle automático requiere un reloj y la carga de imágenes requiere una fábrica de imágenes. Solo las pulsaciones del área segura que no consumen el HUD ni el mundo llegan a `unhandledPointerDown(designX, designY, id)`. En tiempo real, `tickEnd` permite limpiar incluso tras un error. La reproducción estricta omite los eventos de fotograma. Station admite `inputMode: 'native'` para entrada táctil nativa y `'dom'` para el navegador. Separa las coordenadas lógicas del DPR y restablece las teclas al perder el foco.

## 3. fizzjs/2d

### Node2D / Scene2D

Usa `anchor` como pivote de rotación y escala. Amplía el área táctil con `hitPadding` y registra la acción con `onTap`. Usa `track` para liberar recursos al destruir el nodo y `trackMount` al desmontar la escena.

- `SafeBox2D` → `safe` / `centeredBand` / `viewport` / `design`
- `Stack2D` → `column` / `row` / `overlay`, `gap`, `padding`, `flex`
- `Grid2D` → `columns`, `colGap`, `rowGap`, `cellWidth`
- `Scene2D` → `camera.shake(intensity, durationMs)`, `hud`, `designToWorld(x, y)`

Usa `Rect2D` y `Circle2D` para figuras y `Button2D` para acciones. Con `wrap: true`, `Text2D` divide por caracteres CJK o palabras latinas. `Sprite` y `NineSlice` aceptan una imagen o su clave. Para dibujo personalizado usa `CustomNode2D`.

## 4. fizzjs/juice

Añade un rebote, partículas y puntos flotantes al tocar la pantalla.

```ts
const juice = createJuice(scene, { maxParticles: 120, maxTexts: 24, layer: 'world' });
juice.pop(node, { scale: 1.14, durationMs: 240 });
juice.shake(scene.camera, 8, 140);
juice.burst({ x, y }, { count: 14, colors: ['#fde047', '#34d399'] });
juice.floatText({ x, y }, '+100');
juice.combo(count, { x, y });
```

Al reiniciar, usa `juice.particles.clearEffects()` para borrar partículas y textos flotantes. Puedes arrastrar entre el mundo y el HUD de la misma escena con zoom, desplazamiento y sacudidas de cámara. Se evalúa la posición al soltar y una entrega válida consume el toque. Las pulsaciones breves de confirmar y cancelar se conservan hasta la siguiente llamada a `input.read()`.

`ParticlePool` reutiliza una cantidad fija de partículas con `app.rng` y amortiguación según el tiempo transcurrido.

## 5. Módulos opcionales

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
  - Para el cabello reproducible, usa `hairBangs` / `hairFlow` (`{ variation: 0.8, splitTips: 0.6, flyaways: 4, seed: 31 }`). La variación y la profundidad de las puntas abiertas van de 0 a 1. Los mechones adicionales se redondean y limitan a 0–12, independientemente de `wisps`. Los tres valores predeterminados son cero para conservar el dibujo. La semilla local admite números o cadenas y vale 9 por defecto.

`clear()` separa los hijos. Para reiniciar solo los efectos, usa estos métodos.

- `SpriteParticlePool.clearParticles()`
- `Shockwave2D.clearRings()`
- `LightBurst2D.clearPulse()`
- `SpeedLines2D.clearLines()`

[Arquitectura](./architecture.md)

### Rasterización con Vector

El sombreado cel, el diseño plano y el dibujo lineal pueden compartir la disposición de VectorDoc. La opacidad se aplica una vez al grupo completo. Cada grupo translúcido, máscara, cel o trama activo necesita una superficie temporal. Pasa base a celShape, points a inkStroke y shape a hatchRegion y screentoneRegion. Las rutas y paradas de degradado inválidas se rechazan antes de dibujar.

Se comprobaron los píxeles en Chrome y la estructura en headless. Verifica la composición fuera de pantalla, los degradados y la copia en cada destino. El proceso puede borrar el contenido del targetCanvas prestado. El control del sprite es el único propietario de la textura. Libéralo al terminar. Al mantener el tamaño se conserva el lienzo y se requiere una copia y restauración fiables. Un control liberado rechaza nuevas operaciones.

Los hijos de cel se componen dentro del alfa existente del relleno base; sin relleno o con relleno transparente quedan invisibles. El contorno y los acentos se dibujan aparte. SVG usa filtros internos que deben verificarse en el destino; use una máscara explícita para recorte geométrico. El ancho de contorno cero omite los trazos afectados. Los indicadores de arco SVG deben ser 0 o 1 y los prefijos ID especiales se codifican. Tras confirmar el rebake, los fallos de limpieza llegan a onCleanupError como AggregateError con committed: true; sin callback o si este falla se lanza un error confirmado. Si fallan copia y reversión, los píxeles pueden quedar inválidos. En onCleanupError, rebake y dispose del mismo manejador lanzan una excepción. Espera a que termine la llamada. Los tipos ES2020 exponen errors y cause por estructura. En ejecución se usa AggregateError. El desbordamiento de arcos se rechaza antes de reservar memoria.

Canvas dibuja arcos elípticos SVG con ellipse nativo o con un arc transformado cuando están disponibles; de lo contrario conserva la aproximación cúbica anterior. Los píxeles del borde y del trazo pueden cambiar frente a la aproximación cúbica anterior; parseSvgPath sigue devolviendo comandos cúbicos normalizados y SVG conserva la ruta original.

### Vector 0.2.0 y `fizzjs/geometry` (`fizzjs@0.10.0`)

Usa coordenadas finitas. `resamplePolyline` lanza `RangeError` si la longitud no es finita o la salida supera los 65 536 puntos. La profundidad máxima de subdivisión de curvas es 16.


- `fizzjs/geometry` ofrece geometría 2D matemática pura sin DOM ni dependencias (`+0 B` si no se usa): vectores 2D, matrices afines, límites rotados exactos (`transformRectBounds`, `transformEllipseBounds`), anillos con huecos y `pointInRegion`, intersección de segmentos, Bézier y división por esquinas.
- `@tinyfizz/fizzjs-vector@0.2.0` consume `fizzjs/geometry` y resuelve las cuatro limitaciones de 0.1.0: validación estricta de espacios SVG (`U+00A0` rechazado), escalado SVG F.6.6 para radios positivos `< 1e-6`, conservación del error principal con `AggregateError` cuando `restore()` también falla y límites exactos de elipses giradas en `screentoneRegion`.

## 6. Animación de personajes 2D

`@tinyfizz/fizzjs-rig` · [Animación de personajes 2D](./character-animation.md)

`createRigFromManifest(manifest, resolvePart?, options?)` devuelve `rig` (`Rig2D`) y `poses` (`PosePlayer`). Vincula un nodo a un `Bone2D` con `rig.attach(name, node)`. Usa `poses.transitionTo(name, { durationMs })` para poses y `poses.play(name, { blendMs })` para clips. Si `durationMs` o `blendMs` no es finito, la llamada devuelve `false` sin interrumpir la reproducción.

- `createWalkClip()` · `createRunClip()` · `createJumpClip()` · `createStrikeClip()`
- `SpringFollow` · `LookAt2D` · `BlinkController`
