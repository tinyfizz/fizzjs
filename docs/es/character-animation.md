# Animación de personajes 2D

Toca al personaje para que salte y observa cómo parpadea por sí solo.

Pega el ejemplo en un archivo de entrada vacío de Vite. Tres círculos forman el personaje sin usar imágenes.

```bash
npm install fizzjs @tinyfizz/fizzjs-rig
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
}, null, { rng: app.rng });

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
