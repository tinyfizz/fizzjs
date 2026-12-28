# Arquitectura

## 1. Guías principales

Separa la entrada, el audio y la programación de fotogramas de la lógica del juego.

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

Crea un `Rig2D` directamente o usa `createRigFromManifest(manifest, resolvePart)` para vincular las piezas a la jerarquía de `Bone2D`. Añádelo una sola vez a la escena. Cada actualización evalúa `PosePlayer` antes de aplicar `SpringFollow`, `LookAt2D` y `BlinkController`, incluso durante las transiciones.

Para cambiar atuendos o animar por fotogramas, usa `Paperdoll2D` o `SpriteAnimator` de `@tinyfizz/fizzjs-motion`. Añade estelas y pausas de impacto con `@tinyfizz/fizzjs-effects`.

[Animación de personajes 2D](./character-animation.md)

## 2. Dependencias

No hay dependencias externas en tiempo de ejecución. `core` es independiente. `2d` y `host/*` solo dependen de `core`. `juice` usa `core` y `2d`. Gestiona anuncios, pagos, funciones sociales y guardado en la nube en la aplicación.

## 3. Scene2D / HUD

Los nodos de `scene.add(node)` siguen el desplazamiento, el zoom y la vibración de la cámara. `scene.hud.add(node)` dibuja encima en coordenadas de diseño y tiene prioridad al detectar toques.

## 4. SafeBox2D / Stack2D / Grid2D

`markLayoutDirty()` → `_measure(ctx, maxWidth)` → `_layout(ctx, safeLayout)`

Cambiar el texto o la visibilidad invalida el diseño de los padres. `SafeBox2D` se adapta al área segura y a la pantalla. `Stack2D` organiza filas, columnas o capas. `Grid2D` usa columnas iguales o fijas. Los hijos ocultos no dejan huecos. Los espacios dejan pasar los toques y la posición respeta `anchor`.

## 5. Coordenadas y fotogramas

En la web define el tamaño visual con CSS. Los límites del lienzo convierten la entrada de pantalla en coordenadas lógicas. El búfer físico se escala según el DPR. Pasa del diseño al mundo con `designToWorld` y ten en cuenta la transformación local de cada nodo.

Con paso fijo, la última solicitud de cambio de escena se aplica tras `afterFixedUpdate`. Si registras `afterNextRender` durante el dibujo, se ejecuta en el siguiente renderizado.

## 6. Tamaño

Ejecuta `node scripts/check-contracts.mjs` para comprobar los límites de gzip del código sin minificar.

| FizzJS | gzip |
| --- | --- |
| `fizzjs/core` | ≤ 9 KiB |
| + `fizzjs/2d` | ≤ 26 KiB |
| + `fizzjs/juice` + `fizzjs/host/web` | ≤ 35 KiB |
| `fizzjs/input` | ≤ 2 KiB |

El límite de 35 KiB con gzip cubre `core + 2d + juice + host/web`. Mide por separado los paquetes opcionales y las imágenes.
