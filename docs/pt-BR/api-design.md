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

- `fizzjs/host/web` → `createWebHost({ canvas })`
- `fizzjs/host/headless` → `createHeadlessHost({ width, height, dpr, safeArea })`
- `@tinyfizz/fizzjs-host-minigame` → `createMinigameHost({ api, canvas })`
- `@tinyfizz/fizzjs-host-minigame/douyin-station` → `createDouyinStationHost({ canvas, dy })`

[Seleção e reprodução](./architecture.md) · `createApp({ host: {}, renderer: 'none', fixedStepMs: 10 })` · `app.advanceTicks(count)` · `AppEvents`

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

## 6. Animação de personagens 2D

`@tinyfizz/fizzjs-rig` · [Animação de personagens 2D](./character-animation.md)

`createRigFromManifest(manifest, resolvePart?, options?)` retorna `rig` (`Rig2D`) e `poses` (`PosePlayer`). Vincule um nó a um `Bone2D` com `rig.attach(name, node)`. Use `poses.transitionTo(name, { durationMs })` para poses e `poses.play(name, { blendMs })` para clipes. Se `durationMs` ou `blendMs` não for finito, a chamada retorna `false` sem interromper a reprodução.

- `createWalkClip()` · `createRunClip()` · `createJumpClip()` · `createStrikeClip()`
- `SpringFollow` · `LookAt2D` · `BlinkController`


Os filhos de cel são compostos em ordem no alfa existente do preenchimento base; sem preenchimento ou com preenchimento transparente ficam invisíveis. Contorno e detalhes são separados. SVG usa filtros internos que devem ser verificados no destino; use máscara explícita para recorte geométrico. Largura de contorno zero omite os traços afetados. Flags de arco SVG devem ser 0 ou 1 e prefixos especiais de ID são codificados. Após o commit do rebake, falhas de limpeza chegam a onCleanupError como AggregateError com committed: true; sem callback ou se ele falhar, um erro confirmado é lançado. Se cópia e restauração falharem, os pixels podem ficar inválidos. Durante onCleanupError, rebake e dispose no mesmo identificador lançam uma exceção. Aguarde o fim da chamada. Os tipos ES2020 expõem errors e cause por estrutura. A execução usa AggregateError. O estouro no cálculo de arcos é rejeitado antes da alocação.


Canvas desenha arcos elípticos SVG com ellipse nativo ou com um arc transformado quando disponíveis; caso contrário mantém a aproximação cúbica anterior. Os pixels da borda e do traço podem mudar em relação à aproximação cúbica anterior; parseSvgPath continua retornando comandos cúbicos normalizados e SVG mantém o caminho original.
