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

<!-- fizzjs:budgets -->

| FizzJS | Límite gzip (KiB) | Fuente (KiB) | gzip (KiB) |
| --- | --- | --- | --- |
| `fizzjs/core` | 9 | 33.24 | 8.99 |
| `fizzjs/core` + `fizzjs/2d` | 26 | 113.69 | 25.95 |
| `fizzjs/core` + `fizzjs/2d` + `fizzjs/juice` + `fizzjs/host/web` | 35 | 140.50 | 32.65 |
| `fizzjs/geometry` | 4 | 12.17 | 3.86 |
| `fizzjs/input` | 2 | 5.37 | 1.70 |

<!-- /fizzjs:budgets -->

El límite de 35 KiB con gzip cubre `core + 2d + juice + host/web`. Mide por separado los paquetes opcionales y las imágenes.

## 7. Paquetes opcionales y sustitución por instancia

Usa `fizzjs/physics` para el movimiento sencillo, `fizzjs/audio-synth` para sintetizar efectos con Web Audio y `host.audio?.playSfx(key)` para archivos de sonido registrados. Los sistemas especializados, como los de restricciones articulares, van en paquetes opcionales. Las extensiones nativas declaran el rango compatible de `fizzjs` en `peerDependencies` y solo importan módulos propios y rutas públicas de `fizzjs/*`.

Conserva la integración del proyecto si es compatible. En su ausencia, usa la opción integrada. Elige una implementación por responsabilidad al crear la aplicación o la escena. Combina nodos o funciones de fábrica para añadir capacidades y pasa una función para sustituir un comportamiento. Rechaza opciones incompatibles o funciones de tipo incorrecto al iniciar. Evita los registros globales y los cambios en prototipos compartidos.

El [ejemplo de la pelota](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/bounce-scene.mjs) define sus propias opciones. Por defecto, `advance` usa `stepBody`. Actualiza el cuerpo en coordenadas del mundo una vez por paso con `dtMs` en milisegundos y devuelve `{ grounded, bounced }`. `playBounce` sustituye el sonido solo en esa escena. Registra los recursos de cada montaje con `scene.trackMount()` y vuelve a crearlos al montar de nuevo. El propietario libera los servicios compartidos. Prueba juntas las instancias predeterminada y personalizada.

## 8. Composición por capacidad y plataforma

El núcleo gestiona el tiempo, los eventos, los temporizadores, las interpolaciones, los recursos y el ciclo de vida de las escenas. Usa los contratos públicos de host y escena. Elige Canvas 2D, HUD, entrada y herramientas por subruta. Los sistemas especializados y los renderizadores externos son opcionales. Para cada función, evalúa la integración existente, la opción integrada, una extensión oficial, una biblioteca directa y por último un puente.

Comparte reglas, comandos, partidas guardadas y repeticiones. Separa las entradas de renderizado, controles, audio y almacenamiento por plataforma. El ejemplo genera tres versiones del mismo juego. Cada una incluye solo el renderizador elegido. Si cambias el motor de física, vuelve a probar las colisiones y las repeticiones.

Con `renderer: 'none'` el núcleo no solicita un lienzo. Llama a `app.update(dtMs)` una vez por fotograma desde el bucle externo. Configura `pointerInput: false` en WebHost si otra vista controla el puntero. Three.js usa WebGL y LeaferJS gestiona el diseño y el redibujado. Comprueba tamaño, densidad, pausa, entrada y liberación de recursos en cada plataforma. Chromium no garantiza la compatibilidad con minijuegos en dispositivos reales.

Tras el montaje y antes de iniciar tareas asíncronas, llama a `createMountScope(scene)` de `fizzjs/extensions`. `scope.own(resource, release)` libera los resultados caducados y devuelve null. El dueño conserva los recursos prestados. Trata `getRenderChildren()` como una vista de solo lectura. Rig aplica `pose` antes de `constraint`. Las altas se activan en el siguiente paso y `unuse` solo desvincula.

Crea plantillas privadas de nodos, simulaciones, puentes y hosts. Solo los puentes declaran dependencias externas de tipo peer con límites de versión. Usa lowerCamelCase y unidades explícitas para métodos y parámetros. Verifica el catálogo, dos instancias, la compilación final, los recursos gráficos, la interacción, el reinicio y la limpieza.

[Catálogo](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/extensions.json) · [Guía de integración](https://fizzjs.tinyfizz.com/skills/fizzjs/references/extensions.md) · [Juego compartido](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/game.mjs) · [Canvas 2D](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/canvas.mjs) · [LeaferJS](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/leafer.mjs) · [Three.js](https://fizzjs.tinyfizz.com/skills/fizzjs/assets/platform-game/three.mjs)

### Verificación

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

## 9. Selección y repetición

1. Empieza los juegos 2D ligeros con FizzJS. Conserva el motor existente salvo que compense reutilizar una simulación probada. LittleJS solo prueba el aislamiento de páginas. KAPLAY y Kontra sirven de referencia de diseño.
2. Elige una configuración por destino y pasa `hostOptions` a WebHost. Asigna un único responsable a cada reloj, superficie y canal de entrada. Usa `keyboardInput: false` si la vista controla el teclado. Evita enviar al mundo gestos ya procesados por el HUD.
3. Reserva un entorno y una escena por aplicación. Implementa `SceneLike.update`, `render` y `handlePointer` según corresponda. Observa `AppEvents`. Procesa entrada, decisiones, física, resolución y presentación en ese orden. Cada controlador pertenece a un solo Rig. Cambiar de padre no duplica la actualización del paso.
4. Crea una vez `app.rng.fork('visual')` para los efectos. En tiempo real el límite por fotograma es de 100 ms y cinco pasos fijos. Consulta `app.tickCount` y `app.droppedMs`. La pausa de impacto conserva `app.baseTimeScale`. Para repetir, detén el bucle y usa `app.advanceTicks(count)` con paso fijo positivo, sin escalado ni eventos de fotograma. Versiona los cambios de física y compara los estados en cada paso.
5. Asigna a `createStorage` un espacio de nombres por juego sin dos puntos. Comprueba `temporary` y gestiona errores de escritura. El borrado se limita a ese espacio. Empaqueta solo la implementación elegida y cambia a una alternativa probada únicamente al iniciar.
6. Registra las funciones observadas en `probe.json`. Solo `verified` propone importaciones. Para `review` aporta pruebas, para `blocked` resuelve conflictos y para `keep-engine` conserva el motor. Valida aparte la compilación final y los dispositivos reales. En la tabla, `simulated` indica una API simulada.

Revisa los scripts de `commands` antes de ejecutarlos. Un valor nulo indica que falta el comando.

`probe.json`

```json
{ "host": "web", "features": ["canvas2d", "pointer"] }
```

`@tinyfizz/fizzjs-vector` · `vector-baking` → `canvas2d` + `offscreen-canvas` · `vector-svg` → SVG · [Vector](./api-design.md)

<!-- fizzjs:entries -->

| Entrada | Entornos admitidos | Requisitos | Entornos de prueba |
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

## 10. Orden de ejecución, propiedad y validación

El núcleo gestiona el reloj, los eventos, el ciclo de vida de las escenas y el azar con semilla. Elige el renderizado, la entrada y los sistemas de género por plataforma. Si ya hay un motor, comparte primero las reglas puras y mantén un único reloj de simulación.

Asigna `createSimulationStep` de `fizzjs/extensions` a `SceneLike.update` o `Scene2D.onUpdate`. Las fases elegidas se ejecutan de forma síncrona en el orden indicado. Convierte los milisegundos una sola vez al llamar a la biblioteca. Registra el resultado en `afterFixedUpdate`. Una excepción detiene las fases restantes. Evita cambiar de proveedor a mitad de un paso.

`input → decide → physics → resolve → present`

Con `renderer: 'none'`, la simulación manual conserva el tipo del host. El bucle automático requiere un reloj y la carga de imágenes requiere una fábrica de imágenes. Solo las pulsaciones del área segura que no consumen el HUD ni el mundo llegan a `unhandledPointerDown(designX, designY, id)`. En tiempo real, `tickEnd` permite limpiar incluso tras un error. La reproducción estricta omite los eventos de fotograma. Station admite `inputMode: 'native'` para entrada táctil nativa y `'dom'` para el navegador. Separa las coordenadas lógicas del DPR y restablece las teclas al perder el foco.

Crea un `createMountScope` por montaje. Registra los recursos al adquirirlos y libéralos en orden inverso. Los resultados tardíos se liberan de inmediato. El propietario conserva los objetos prestados. Para recursos compartidos, devuelve solo tu permiso de uso. Un montaje fallido deja la aplicación sin escena. Usa `replaceScene` solo si quieres destruir la escena anterior.

Guarda los puentes en `bridges/<slug>` con pruebas aisladas de sus dependencias peer. Deja `fizzjs`, `fizzjs/*` y los peers fuera del paquete de la biblioteca. Invoca métodos reales en cada entorno. Reproduce los mismos comandos y compara los estados de cada paso, los píxeles, el reinicio y la limpieza tras fallos de inicio.

`verified` confirma la selección estática. Vincula la compilación a `planId`, mide el tamaño gzip y asocia los informes de ejecución y dispositivo a `artifactId`. Sin evidencia se mantiene `unknown`. Un entorno simulado no acredita la compatibilidad con dispositivos reales.

[bridges](https://fizzjs.tinyfizz.com/skills/fizzjs/references/bridge-delivery.md) · [select-modules.mjs](https://fizzjs.tinyfizz.com/skills/fizzjs/references/modules.md)
