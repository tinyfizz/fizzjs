# Referência da API

[TypeScript](https://github.com/tinyfizz/fizzjs/blob/main/src) · [REFERENCE.md](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md)

## Comportamento e tipos

Use dimensões de projeto positivas e finitas. Até `advanceTicks(0)` exige um relógio manual ocioso. Uma pausa durante um passo fixo preserva o tempo pendente.

`swipeThreshold` usa unidades de projeto. Reutilizar um identificador cancela o pressionamento anterior. Apenas alvos visíveis que continuam na cena após a liberação recebem o toque. A sobreposição aceita `justify: 'stretch'`. O texto flexível se ajusta à largura atribuída e grades sem restrições preservam a largura natural de cada coluna.

Sem valor padrão, `getJSON<T>(key)` retorna `T | null`. Defina `maxPoints` e `bubbleCount` na criação. É possível alterar `lineCount` depois.

Para migrar dados da v0.8, inclua em `legacyKeys` apenas as chaves do jogo. Sem `namespace`, `createStorage(host, { legacyKeys: ['score'] })` move a chave sem prefixo para `fizzjs:` e preserva o valor de destino se já existir. Informe o espaço de nomes original para indexar as chaves usadas por `clear()` em ambientes sem enumeração.

## 1. HostAdapter

Separe a entrada, o áudio e o agendamento de quadros da lógica do jogo.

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

Use `host.audio.setMuted()` para definir a preferência do usuário durante a reprodução. Notifique `onMuteChange` antes de aplicar uma interrupção do sistema. O aplicativo restaura a preferência quando está visível e sem interrupções.

- `fizzjs/host/web` → `createWebHost({ canvas })`
- `fizzjs/host/headless` → `createHeadlessHost({ width, height, dpr, safeArea })`
- `@tinyfizz/fizzjs-host-minigame` → `createMinigameHost({ api, canvas })`
- `@tinyfizz/fizzjs-host-minigame/douyin-station` → `createDouyinStationHost({ canvas, dy })`
- `@tinyfizz/fizzjs-host-minigame/xiaohongshu` → `createXiaohongshuHost({ canvas, xhs })`

[Seleção e reprodução](./architecture.md) · `createApp({ host: {}, renderer: 'none', fixedStepMs: 10 })` · `app.advanceTicks(count)` · `AppEvents`

### Área segura do WebHost

Com `fizzjs@0.10.0`, escolha um host por canvas e passe-o a `createApp({ host })`. Em `SafeAreaSnapshot`, indique as coordenadas das bordas de `safeArea` e de cada retângulo de `avoidAreas` em pixels CSS da janela. Não multiplique pelo DPR nem use margens como coordenadas.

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

`safeArea` aceita um instantâneo, `null` (padrão) ou uma função. `getSafeArea()` chama a função a cada leitura. Mudanças no tamanho ou DPR também provocam um novo cálculo após os eventos de resize. Para atualizações externas, use a função recebida por `onSafeAreaChange` e retorne uma função de cancelamento para `app.dispose()`. Envie novos dados ao redimensionar ou `null` para limpar. Se houver uma função de cálculo, as leituras continuam a usá-la após cada notificação.

### Miniferramentas do Xiaohongshu

Use `@tinyfizz/fizzjs-host-minigame@0.4.0` com `fizzjs@0.10.0`. A criação rejeita versões anteriores do WebHost. A cobertura é simulada. Confira o HUD em dispositivos reais.

Sem `xhs` explícito, o adaptador procura a ponte na janela do host. Sem métricas do sistema ou do menu, o exemplo usa topo 88, base 828 e cápsula de 88 × 32 em (290, 44). `topInset` define o valor de reserva. `safeInsets.top` substitui até o topo medido. `capsuleAvoid: false` desativa apenas a cápsula simulada. Um valor explícito de `safeArea`, inclusive `null`, substitui o cálculo automático.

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

Monte a cena com `app.mount(scene)` e inicie com `start()`. `pause()` cancela os toques ativos e `resume()` retoma a execução. Use `app.on` para observar mudanças de tamanho e área segura.

- `EventBus` → `on` / `once` / `off` / `emit` / `clear`
- `TimerManager` → `after(delayMs, fn)` / `every(intervalMs, fn, maxCount?)` Se o atraso ou o intervalo não for finito, o método retorna um identificador inativo.
- `TweenManager` → `to(target, props, durationMs, ease)` / `fromTo` / `delay`
- `createRng(seed)` → `next` / `range` / `int`

Ao desmontar a cena, `scene.timers` e `scene.tweens` são limpos automaticamente.

### `fizzjs/extensions`

Atribua `createSimulationStep` de `fizzjs/extensions` a `SceneLike.update` ou `Scene2D.onUpdate`. As fases escolhidas são síncronas e seguem a ordem abaixo. Converta os milissegundos apenas uma vez ao chamar a biblioteca. Registre o resultado em `afterFixedUpdate`. Uma exceção interrompe as fases seguintes. Evite trocar de provedor no meio da etapa.

`input → decide → physics → resolve → present`

Com `renderer: 'none'`, a simulação manual preserva o tipo do host. A execução automática exige um relógio e o carregamento de imagens exige uma fábrica de imagens. Apenas os toques na área segura que o HUD e o mundo não consomem chegam a `unhandledPointerDown(designX, designY, id)`. Em tempo real, `tickEnd` permite a limpeza mesmo após uma falha. A reprodução estrita ignora eventos de quadro. Station aceita `inputMode: 'native'` para toque nativo e `'dom'` para o navegador. Separe coordenadas lógicas do DPR e limpe as teclas pressionadas ao perder o foco.

## 3. fizzjs/2d

### Node2D / Scene2D

Use `anchor` como pivô de rotação e escala. Amplie a área de toque com `hitPadding` e registre a ação com `onTap`. Use `track` para liberar recursos ao destruir o nó e `trackMount` ao desmontar a cena.

- `SafeBox2D` → `safe` / `centeredBand` / `viewport` / `design`
- `Stack2D` → `column` / `row` / `overlay`, `gap`, `padding`, `flex`
- `Grid2D` → `columns`, `colGap`, `rowGap`, `cellWidth`
- `Scene2D` → `camera.shake(intensity, durationMs)`, `hud`, `designToWorld(x, y)`

Use `Rect2D` e `Circle2D` para formas e `Button2D` para ações. Com `wrap: true`, `Text2D` quebra linhas por caracteres CJK ou palavras latinas. `Sprite` e `NineSlice` aceitam uma imagem ou sua chave. Para desenho personalizado use `CustomNode2D`.

## 4. fizzjs/juice

Adicione um salto, partículas e pontos flutuantes ao toque.

```ts
const juice = createJuice(scene, { maxParticles: 120, maxTexts: 24, layer: 'world' });
juice.pop(node, { scale: 1.14, durationMs: 240 });
juice.shake(scene.camera, 8, 140);
juice.burst({ x, y }, { count: 14, colors: ['#fde047', '#34d399'] });
juice.floatText({ x, y }, '+100');
juice.combo(count, { x, y });
```

Use `juice.particles.clearEffects()` ao reiniciar para limpar partículas e textos flutuantes. Arraste entre o mundo e o HUD da mesma cena com zoom, deslocamento e tremor da câmera. A posição final conta e um encaixe válido consome o toque. Toques rápidos de confirmação e cancelamento ficam registrados até a próxima chamada a `input.read()`.

`ParticlePool` reutiliza uma quantidade fixa de partículas com `app.rng` e amortecimento pelo tempo decorrido.

## 5. Módulos opcionais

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
  - Para reproduzir o cabelo, use `hairBangs` / `hairFlow` (`{ variation: 0.8, splitTips: 0.6, flyaways: 4, seed: 31 }`). A variação e a profundidade das pontas divididas vão de 0 a 1. A quantidade de fios extras é arredondada e limitada a 0–12, independentemente de `wisps`. Os três valores começam em zero para preservar a arte anterior. A semente local aceita números ou texto e o padrão é 9.

`clear()` desvincula os filhos. Para reiniciar apenas os efeitos, use estes métodos.

- `SpriteParticlePool.clearParticles()`
- `Shockwave2D.clearRings()`
- `LightBurst2D.clearPulse()`
- `SpeedLines2D.clearLines()`

[Arquitetura](./architecture.md)

### Rasterização com Vector

A arte com sombreamento cel, cores chapadas ou traços pode compartilhar o mesmo layout de VectorDoc. A opacidade é aplicada uma vez ao grupo completo. Cada grupo translúcido, máscara, cel ou retícula em uso requer uma superfície temporária. Passe base para celShape, points para inkStroke e shape para hatchRegion e screentoneRegion. Caminhos e paradas de gradiente inválidos são rejeitados antes do desenho.

Os pixels foram verificados no Chrome e a estrutura em headless. Teste composição fora da tela, gradientes e cópia em cada destino. O conteúdo de um targetCanvas emprestado pode ser apagado durante a rasterização. Somente o handle é dono da textura do sprite. Libere o handle ao terminar. Atualizações do mesmo tamanho mantêm o canvas e exigem cópia e restauração confiáveis. Um handle liberado rejeita atualizações.

Os filhos de cel são compostos em ordem no alfa existente do preenchimento base; sem preenchimento ou com preenchimento transparente ficam invisíveis. Contorno e detalhes são separados. SVG usa filtros internos que devem ser verificados no destino; use máscara explícita para recorte geométrico. Largura de contorno zero omite os traços afetados. Flags de arco SVG devem ser 0 ou 1 e prefixos especiais de ID são codificados. Após o commit do rebake, falhas de limpeza chegam a onCleanupError como AggregateError com committed: true; sem callback ou se ele falhar, um erro confirmado é lançado. Se cópia e restauração falharem, os pixels podem ficar inválidos. Durante onCleanupError, rebake e dispose no mesmo identificador lançam uma exceção. Aguarde o fim da chamada. Os tipos ES2020 expõem errors e cause por estrutura. A execução usa AggregateError. O estouro no cálculo de arcos é rejeitado antes da alocação.

Canvas desenha arcos elípticos SVG com ellipse nativo ou com um arc transformado quando disponíveis; caso contrário mantém a aproximação cúbica anterior. Os pixels da borda e do traço podem mudar em relação à aproximação cúbica anterior; parseSvgPath continua retornando comandos cúbicos normalizados e SVG mantém o caminho original.

### Vector 0.2.0 e `fizzjs/geometry` (`fizzjs@0.10.0`)

Use coordenadas finitas. `resamplePolyline` lança `RangeError` se o comprimento não for finito ou a saída exceder 65.536 pontos. A profundidade máxima de subdivisão de curvas é 16.


- `fizzjs/geometry` fornece geometria 2D pura sem DOM nem dependências (`+0 B` quando não usado): vetores 2D, matrizes afins, limites rotacionados exatos (`transformRectBounds`, `transformEllipseBounds`), anéis com furos e `pointInRegion`, interseção de segmentos, curvas Bézier e divisão por cantos.
- `@tinyfizz/fizzjs-vector@0.2.0` consome `fizzjs/geometry` e resolve as quatro limitações da 0.1.0: validação estrita de espaços SVG (`U+00A0` rejeitado), escala SVG F.6.6 para raios positivos `< 1e-6`, preservação do erro principal via `AggregateError` quando `restore()` também falha e limites exatos de elipses giradas em `screentoneRegion`.

## 6. Animação de personagens 2D

`@tinyfizz/fizzjs-rig` · [Animação de personagens 2D](./character-animation.md)

`createRigFromManifest(manifest, resolvePart?, options?)` retorna `rig` (`Rig2D`) e `poses` (`PosePlayer`). Vincule um nó a um `Bone2D` com `rig.attach(name, node)`. Use `poses.transitionTo(name, { durationMs })` para poses e `poses.play(name, { blendMs })` para clipes. Se `durationMs` ou `blendMs` não for finito, a chamada retorna `false` sem interromper a reprodução.

- `createWalkClip()` · `createRunClip()` · `createJumpClip()` · `createStrikeClip()`
- `SpringFollow` · `LookAt2D` · `BlinkController`
