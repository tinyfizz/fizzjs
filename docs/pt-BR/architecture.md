# Arquitetura

## 1. Guias principais

Separe a entrada, o áudio e o agendamento de quadros da lógica do jogo.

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

Crie um `Rig2D` diretamente ou use `createRigFromManifest(manifest, resolvePart)` para associar as partes à hierarquia de `Bone2D`. Adicione o rig à cena uma única vez. Cada atualização avalia `PosePlayer` antes de aplicar `SpringFollow`, `LookAt2D` e `BlinkController`, inclusive nas transições.

Para trocar roupas ou animar por quadros, use `Paperdoll2D` ou `SpriteAnimator` de `@tinyfizz/fizzjs-motion`. Adicione rastros e pausas de impacto com `@tinyfizz/fizzjs-effects`.

[Animação de personagens 2D](./character-animation.md)

## 2. Dependências

Não há dependências externas em tempo de execução. `core` é independente. `2d` e `host/*` dependem apenas de `core`. `juice` usa `core` e `2d`. Gerencie anúncios, pagamentos, compartilhamento e salvamento na nuvem no aplicativo.

## 3. Scene2D / HUD

Os nós de `scene.add(node)` acompanham o deslocamento, o zoom e a vibração da câmera. `scene.hud.add(node)` desenha por cima em coordenadas de projeto e tem prioridade na detecção de toques.

## 4. SafeBox2D / Stack2D / Grid2D

`markLayoutDirty()` → `_measure(ctx, maxWidth)` → `_layout(ctx, safeLayout)`

Alterar o texto ou a visibilidade invalida o layout dos pais. `SafeBox2D` acompanha a área segura e a tela. `Stack2D` organiza linhas, colunas ou camadas. `Grid2D` usa colunas iguais ou fixas. Filhos ocultos não deixam lacunas. Os espaços deixam passar os toques e a posição respeita `anchor`.

## 5. Coordenadas e quadros

Na web, defina o tamanho de exibição com CSS. Os limites do canvas convertem a entrada da tela em coordenadas lógicas. O buffer físico é dimensionado pelo DPR. Converta as coordenadas de projeto em coordenadas do mundo com `designToWorld` e considere a transformação local de cada nó.

Com passo fixo, a última solicitação de troca de cena é aplicada após `afterFixedUpdate`. Se registrar `afterNextRender` durante o desenho, a função aguarda a próxima renderização.

## 6. Tamanho

Execute `node scripts/check-contracts.mjs` para conferir os limites de gzip do código sem minificação.

<!-- fizzjs:budgets -->

| FizzJS | Limite gzip (KiB) | Código (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.24 | 8.99 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.69 | 25.95 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.50 | 32.65 |
| `fizzjs/geometry` | 4 | 12.17 | 3.86 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

O limite de 35 KiB em gzip cobre `core + 2d + juice + host/web`. Meça os pacotes opcionais e as imagens separadamente.

## 7. Pacotes opcionais e substituição por instância

Use `fizzjs/physics` para movimentos simples, `fizzjs/audio-synth` para sintetizar efeitos com Web Audio e `host.audio?.playSfx(key)` para arquivos de som cadastrados. Sistemas especializados, como os que resolvem restrições entre articulações, ficam em pacotes opcionais. As extensões nativas declaram a faixa de versões compatíveis do `fizzjs` em `peerDependencies` e importam apenas módulos próprios e caminhos públicos de `fizzjs/*`.

Preserve a integração existente se for compatível. Na ausência dela, use a implementação padrão. Escolha uma implementação por responsabilidade ao criar o aplicativo ou a cena. Combine nós ou funções de fábrica para adicionar recursos e passe uma função para substituir um comportamento. Rejeite configurações conflitantes ou funções de tipo incorreto na inicialização. Evite registros globais e alterações em protótipos compartilhados.

O [exemplo da bola](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/bounce-scene.mjs) define suas próprias opções. Por padrão, `advance` usa `stepBody`. A cada passo da simulação, atualiza o corpo uma vez em coordenadas do mundo com `dtMs` em milissegundos e retorna `{ grounded, bounced }`. `playBounce` substitui o som apenas nessa cena. Registre os recursos de cada montagem com `scene.trackMount()` e recrie-os ao montar novamente. O proprietário libera os serviços compartilhados. Teste juntas as instâncias padrão e personalizada.

## 8. Composição por recurso e plataforma

O núcleo gerencia tempo, eventos, temporizadores, interpolações, recursos e o ciclo de vida das cenas. Use os contratos públicos de host e cena. Escolha Canvas 2D, HUD, entrada e ferramentas por subcaminho. Sistemas especializados e renderizadores externos são opcionais. Para cada função, avalie a integração existente, a opção integrada, a extensão oficial, a biblioteca direta e por último uma ponte.

Compartilhe regras, comandos, jogos salvos e replays. Separe as entradas de renderização, controles, áudio e armazenamento por plataforma. O exemplo gera três versões do mesmo jogo. Cada uma inclui apenas o renderizador escolhido. Ao trocar o motor de física, teste novamente colisões e replays.

Com `renderer: 'none'` o núcleo não solicita um canvas. Chame `app.update(dtMs)` uma vez por quadro no loop externo. Use `pointerInput: false` no WebHost quando outra interface controlar o ponteiro. Three.js usa WebGL e LeaferJS gerencia o layout e o redesenho. Confira dimensões, densidade, pausa, entrada e descarte em cada plataforma. Chromium não garante compatibilidade com minijogos em aparelhos reais.

Depois da montagem e antes das tarefas assíncronas, chame `createMountScope(scene)` de `fizzjs/extensions`. `scope.own(resource, release)` libera resultados vencidos e retorna null. Recursos emprestados ficam sob responsabilidade do proprietário. Use `getRenderChildren()` apenas para leitura. Rig executa `pose` antes de `constraint`. Adições entram no passo seguinte e `unuse` só desvincula.

Gere modelos privados para nós, simulações, pontes e hosts. Apenas as pontes declaram peers externos com limites de versão. Use lowerCamelCase e unidades explícitas nos métodos e parâmetros. Confira o catálogo, duas instâncias, o pacote final, os recursos visuais, os controles, o reinício e a limpeza.

[Catálogo](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/extensions.json) · [Guia de integração](https://fizzjs.tinyfizz.com/skills/fizzjs/references/extensions.md) · [Jogo compartilhado](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/game.mjs) · [Canvas 2D](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/canvas.mjs) · [LeaferJS](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/leafer.mjs) · [Three.js](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/three.mjs)

### Verificação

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

## 9. Seleção e reprodução

1. Comece jogos 2D leves com o pacote principal do FizzJS. Mantenha o motor existente a menos que valha a pena reutilizar uma simulação testada. LittleJS testa apenas o isolamento de páginas. KAPLAY e Kontra são referências de projeto.
2. Escolha a configuração por destino e passe `hostOptions` para WebHost. Defina um único responsável por relógio, superfície e canal de entrada. Use `keyboardInput: false` quando a visualização controlar o teclado. Evite reenviar ao mundo gestos já consumidos pelo HUD.
3. Reserve um ambiente e uma cena por aplicativo. Implemente `SceneLike.update`, `render` e `handlePointer` conforme necessário. Observe `AppEvents`. Execute entrada, decisões, física, resolução e apresentação nessa ordem. Cada controlador pertence a um único Rig. Mudar o nó pai não duplica a atualização no mesmo passo.
4. Crie `app.rng.fork('visual')` uma vez para os efeitos. Em tempo real o limite por quadro é de 100 ms e cinco passos fixos. Consulte `app.tickCount` e `app.droppedMs`. A pausa de impacto preserva `app.baseTimeScale`. Para reproduzir, pare o laço automático e use `app.advanceTicks(count)` com passo fixo positivo, sem escala nem eventos de quadro. Versione mudanças de física e compare o estado a cada passo.
5. Dê a `createStorage` um espaço de nomes exclusivo por jogo sem dois-pontos. Verifique `temporary` e trate erros de gravação. A limpeza se limita a esse espaço. Inclua apenas a implementação escolhida e mude para uma alternativa testada somente na inicialização.
6. Registre os recursos observados em `probe.json`. Apenas `verified` fornece importações. Para `review` reúna evidências, para `blocked` resolva conflitos e para `keep-engine` preserve o motor atual. Valide separadamente a compilação final e os aparelhos reais. Na tabela, `simulated` indica uma API simulada.

Revise os scripts de `commands` antes de executar. Um valor nulo indica que falta o comando.

`probe.json`

```json
{ "host": "web", "features": ["canvas2d", "pointer"] }
```

`@tinyfizz/fizzjs-vector` · `vector-baking` → `canvas2d` + `offscreen-canvas` · `vector-svg` → SVG · [Vector](./api-design.md)

<!-- fizzjs:entries -->

| Entrada | Ambientes compatíveis | Requisitos | Ambientes de teste |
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

## 10. Ordem das etapas, propriedade e validação

O núcleo gerencia o relógio, os eventos, o ciclo de vida das cenas e a aleatoriedade com semente. Escolha a renderização, a entrada e os sistemas de gênero por plataforma. Se já houver um motor, compartilhe primeiro as regras puras e mantenha um único relógio de simulação.

Atribua `createSimulationStep` de `fizzjs/extensions` a `SceneLike.update` ou `Scene2D.onUpdate`. As fases escolhidas são síncronas e seguem a ordem abaixo. Converta os milissegundos apenas uma vez ao chamar a biblioteca. Registre o resultado em `afterFixedUpdate`. Uma exceção interrompe as fases seguintes. Evite trocar de provedor no meio da etapa.

`input → decide → physics → resolve → present`

Com `renderer: 'none'`, a simulação manual preserva o tipo do host. A execução automática exige um relógio e o carregamento de imagens exige uma fábrica de imagens. Apenas os toques na área segura que o HUD e o mundo não consomem chegam a `unhandledPointerDown(designX, designY, id)`. Em tempo real, `tickEnd` permite a limpeza mesmo após uma falha. A reprodução estrita ignora eventos de quadro. Station aceita `inputMode: 'native'` para toque nativo e `'dom'` para o navegador. Separe coordenadas lógicas do DPR e limpe as teclas pressionadas ao perder o foco.

Use `createMountScope` em cada montagem. Registre cada recurso assim que o adquirir e libere os recursos na ordem inversa. Resultados atrasados são liberados imediatamente. Objetos emprestados continuam sob responsabilidade do proprietário. Para recursos compartilhados, devolva apenas sua permissão de uso. Uma falha de montagem deixa o aplicativo sem cena. Use `replaceScene` apenas para descartar a cena anterior.

Mantenha as pontes em `bridges/<slug>` com testes isolados das dependências peer. Deixe `fizzjs`, `fizzjs/*` e os peers como dependências externas da biblioteca. Chame métodos reais no ambiente de destino. Reproduza os mesmos comandos e compare o estado de cada etapa, os pixels, o reinício e a limpeza após uma falha de inicialização.

`verified` confirma a seleção estática. Vincule a compilação a `planId`, meça o tamanho gzip e associe os relatórios de execução e de dispositivo a `artifactId`. Sem evidências, o estado permanece `unknown`. Um ambiente simulado não comprova a compatibilidade com dispositivos reais.

[bridges](https://fizzjs.tinyfizz.com/skills/fizzjs/references/bridge-delivery.md) · [select-modules.mjs](https://fizzjs.tinyfizz.com/skills/fizzjs/references/modules.md)
