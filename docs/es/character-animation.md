# Animación de personajes 2D

> Para verificar personajes, usa `fizzjs@0.10.0` y `@tinyfizz/fizzjs-rig@0.3.0`. Las pruebas leen el tiempo de reproducción con `PosePlayer.clipTimeMs`. Al actualizar, deja como máximo un resorte por hueso. Los destinos duplicados provocan un error.

[Cambia la expresión y el sombrero del panda rojo](https://fizzjs.tinyfizz.com/character-slots/?lang=es) · [Código de la escena](../../skills/fizzjs/assets/character-slots/scene.mjs) · [Inventario de recursos](../../skills/fizzjs/assets/character-slots/character-art.json)

## Preparar las capas

Para personajes finales y demostraciones visuales, precarga PNG transparentes y muestra cada capa con un `Sprite`. Reserva las figuras provisionales para prototipos y pruebas. Usa ilustraciones vectoriales si ese es el estilo elegido.

- Comprueba los derechos de uso. Conserva el original en un lienzo común al tamaño de diseño. Nombra cada archivo por variante de la pieza, como `smile.png`. Una textura de 104 × 68 píxeles exportada a 2× ocupa 52 × 34 unidades de diseño.
- Superpón las piezas en las articulaciones para evitar huecos al girar. Calcula el pivote de cada capa exportada incluyendo los márgenes transparentes. Asigna `pivotX` y `pivotY` al `anchor` normalizado y comprueba `zIndex` al inclinar la cabeza.
- Deja fuera de la cara base los rasgos intercambiables. Exporta todas las bocas con el mismo lienzo y pivote. Precarga las variantes antes del montaje e indica por nombre los archivos que falten.

## Cambiar expresiones y accesorios durante la animación

Importa `preloadTextures` y `createCharacter` desde `scene.mjs` del ejemplo. Carga las capas una vez con `const textures = await preloadTextures(app)` y crea el personaje con `const actor = createCharacter(textures)`. Coloca `actor.rig`, llama una sola vez a `scene.add(actor.rig)` e inicia el balanceo con `actor.poses.play('sway')`. Prueba estos dos métodos del ejemplo mientras el panda se mueve.

- **Mismo tamaño y pivote** — `actor.setExpression('laugh')` sustituye la propiedad `Sprite.texture` de la boca existente. Admite `smile`, `laugh` y `surprise`. Si la clave es desconocida, vuelve a `smile`.
- **Formas distintas** — `actor.setAccessory('crown')` cambia la propiedad `visible` de los nodos ya unidos al esqueleto. Solo se muestra `cap` o `crown`. Con `none` o una clave desconocida, ambos se ocultan.

Deja que `BlinkController` controle los ojos. Reutiliza los nodos y las texturas para conservar la acción y su posición de reproducción. Prueba las nueve combinaciones en movimiento y compara `actor.snapshot()` con la imagen. Comprueba que no haya saltos, recortes, sombreros superpuestos ni un aumento del número de nodos.

Ejecuta `npm run check:character` en el repositorio o `node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --json` en un proyecto con el SDK instalado. Revisa también tus propias imágenes en el dispositivo de destino.

## Validar tu personaje

Copia la carpeta `character-slots` completa. Edita el ID, los archivos, las dimensiones, los anclajes y las articulaciones en `character-art.json`. Ejecuta allí `node sync-art.mjs` para generar `art.mjs` con referencias estáticas a los PNG. Las capas editables de `source/` tienen licencia Apache-2.0. En entornos restringidos, pasa todas las rutas a `preloadTextures(app, urls)` o usa imágenes decodificadas con `createCharacter(textures)`.

Sin `--entry` solo se comprueba el panda incluido. Para un proyecto de confianza con las mismas ranuras, huesos y animación de balanceo, ejecuta el siguiente comando desde la raíz. Comprueba `scope`, `id` y `resources` en el informe. Adapta la prueba si cambia el esqueleto.

```bash
node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json
```

En el repositorio, `npm run test:character-browser` compara las nueve combinaciones en pausa con la referencia visual e inyecta fallos de imágenes y capas. La pausa detiene el bucle. Los cambios de aspecto y tamaño actualizan la imagen. Busca halos blancos sobre fondo oscuro y revisa el solapamiento de articulaciones, los pivotes de la boca y el orden del sombrero. Deja la escala de los ojos al controlador de parpadeo.

### Configuración de las pruebas

[character-check.json](../../skills/fizzjs/assets/character-slots/character-check.json)

La escena utiliza las coordenadas regeneradas. En `character-check.json` define el período `periodMs`, el recorrido mínimo de cada pista `minRange`, el intervalo de recuentos de parpadeo, la tolerancia de las articulaciones, los valores iniciales y el orden de dibujo. Usa los mismos ID de ranura que en el inventario. Se comprueba cada acción por separado durante ocho ciclos. Las solicitudes simultáneas con la misma clave y URL comparten una carga. Llama a `unload(key)` antes de cambiar una URL en caché.

Con `--json`, los registros van a stderr y stdout contiene un solo informe. El límite predeterminado es de 15 segundos. Cada fallo requiere un control previo sin errores en el mismo tamaño de pantalla. En `dist/regression/character-slots/`, consulta `expected.png`, `actual.png`, `diff.png` y `report.json` en `failures/` para diferencias inesperadas y en `faults/` para fallos inyectados. Ejecuta `npm run test:consumer-browser` para validar el paquete compilado con Vite en una subruta.

### Esquemas y diagnóstico

[character-art.schema.json](https://fizzjs.tinyfizz.com/schemas/character-art.schema.json) · [character-check.schema.json](https://fizzjs.tinyfizz.com/schemas/character-check.schema.json)

Usa los esquemas en el editor. La CLI valida los archivos sin conexión. Omite `frame` para un PNG completo. Para un atlas, usa `x`, `y`, `w` y `h` en píxeles de origen y actualiza el recorte al cambiar de textura. Comprueba que los botones iniciales y las etiquetas accesibles coincidan con el aspecto predeterminado.

Divide la duración del clip por el valor absoluto de `speed` para obtener `periodMs`. `PosePlayer.clipTimeMs` acumula milisegundos entre ciclos, disminuye en reproducción inversa y devuelve `null` fuera del clip. Si aparece `CHARACTER_PERIOD_MISMATCH`, compara `expectedMs` y `actualMs` en `issues[]` y consulta el hueso, el paso y la sugerencia `hint`.

`restRotation` usa radianes. Declara las pistas de traslación con `bounds` relativos al reposo. `maxClosedRatio` limita la altura del ojo cerrado respecto al abierto. Usa `minClosedMs` y `maxClosedMs` para la duración. Solo se cuentan los parpadeos naturales para la frecuencia. La CLI acepta una vista móvil o de escritorio. El ejemplo oficial requiere ambas. Cada una incluye nueve combinaciones estáticas y siete fotogramas de balanceo, parpadeo y seguimiento del sombrero. Se contrastan los PNG, las muestras de color, las dimensiones y la configuración.

## Probar el esqueleto sin imágenes

Toca al personaje para que salte y observa cómo parpadea por sí solo.

Pega el ejemplo en un archivo de entrada vacío de Vite. Tres círculos forman el personaje sin usar imágenes.

```bash
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-rig@0.3.0
```

```js
import { createApp } from 'fizzjs/core';
import { Circle2D, Scene2D } from 'fizzjs/2d';
import { createWebHost } from 'fizzjs/host/web';
import { createRigFromManifest } from '@tinyfizz/fizzjs-rig';

const canvas = document.createElement('canvas');
canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;touch-action:none';
document.body.appendChild(canvas);
const app = createApp({ host: createWebHost({ canvas }), seed: 42 });
const scene = new Scene2D({ background: '#14172b' });

const { rig, poses } = createRigFromManifest({
  x: 360,
  y: 780,
  skeleton: [
    { name: 'body', children: [{ name: 'eyes', y: -18, zIndex: 1 }] },
  ],
  features: ['jump', 'blink'],
}, null, { rng: app.rng.fork('character') });

const body = new Circle2D({ radius: 96, anchor: 'center', fill: '#34d399' });
rig.attach('body', body);
for (const x of [-32, 32]) {
  rig.attach('eyes', new Circle2D({
    x, radius: 11, anchor: 'center', fill: '#14172b', interactive: false,
  }));
}
body.onTap(() => poses.play('jump', { blendMs: 60 }));
scene.add(rig);
app.mount(scene);
app.start();
```

## Cómo se mueven los huesos

El hueso `eyes` hereda el salto de `body`. Al parpadear, solo cambia la escala vertical de los ojos.

La escena actualiza `Rig2D` automáticamente. Si también llamas a `rig.tick()`, la animación avanza dos veces. Usa `SpringFollow` en la cola, `LookAt2D` en la cabeza y `BlinkController` en los ojos.

## De figuras a sprites

Precarga los PNG y devuelve un `Sprite` desde `resolvePart(def, bone)` para cada hueso con `part` o `image`. Compara los gráficos HD y vectoriales en la [demo](../demo/).

Para cambiar atuendos o animar por fotogramas, usa `Paperdoll2D` o `SpriteAnimator` de `@tinyfizz/fizzjs-motion`. Añade estelas y pausas de impacto con `@tinyfizz/fizzjs-effects`.

El límite de 35 KiB con gzip cubre `core + 2d + juice + host/web`. Mide por separado los paquetes opcionales y las imágenes.

## Validar archivos JSON

[RigManifest](https://fizzjs.tinyfizz.com/schemas/rig-manifest.schema.json) · [PoseClipDef](https://fizzjs.tinyfizz.com/schemas/animation-clip.schema.json) · [AI Skill](https://fizzjs.tinyfizz.com/skills/fizzjs/references/character-animation.md)

Instala Ajv como dependencia de desarrollo en el proyecto con FizzJS y sustituye los nombres de archivo. Incluye los clips en `clips` para comprobar las referencias a huesos.

```bash
npm install --save-dev ajv@8
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs manifest rig.json
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs clip action.json
```

Usa un resorte por hueso. Cada clip JSON debe durar al menos 16 ms. Sin bucle se conserva la pose del extremo más cercano fuera del intervalo de claves. Añade `--json` para obtener errores estructurados.

Usa `speed: -1` para reproducir una animación sin bucle desde el final hacia atrás. Con cero o valores no finitos, devuelve `false` sin interrumpir la reproducción. JSON Pointer conserva espacios y escapa `/` y `~`. La cadena vacía `""` señala la raíz del documento.
