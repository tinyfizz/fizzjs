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

| FizzJS | gzip |
| --- | --- |
| `fizzjs/core` | ≤ 9 KiB |
| + `fizzjs/2d` | ≤ 26 KiB |
| + `fizzjs/juice` + `fizzjs/host/web` | ≤ 35 KiB |
| `fizzjs/input` | ≤ 2 KiB |

O limite de 35 KiB em gzip cobre `core + 2d + juice + host/web`. Meça os pacotes opcionais e as imagens separadamente.
