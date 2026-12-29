# Primeros pasos

## 1. Instalación e importaciones

```bash
npm install fizzjs
```

Importa solo los módulos necesarios desde sus subrutas.

```js
import { createApp, Ease } from 'fizzjs/core';
import {
  Button2D,
  Circle2D,
  Grid2D,
  Rect2D,
  SafeBox2D,
  Scene2D,
  Stack2D,
  Text2D,
} from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';
```

## 2. Crea tu primer juego con IA

Pega este código en el archivo de entrada de un proyecto web con Vite o similar. Toca el círculo para sumar puntos. El HUD permanece fijo cuando vibra la cámara.

```js
import { createApp } from 'fizzjs/core';
import {
  Button2D,
  Circle2D,
  Rect2D,
  SafeBox2D,
  Scene2D,
  Stack2D,
  Text2D,
} from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';

const canvas = document.createElement('canvas');
canvas.style.cssText = 'display:block;position:fixed;inset:0;width:100%;height:100%;touch-action:none';
document.body.appendChild(canvas);

const app = createApp({
  host: createWebHost({ canvas }),
  designWidth: 720,
  designHeight: 1560,
  maxDpr: 2,
});

const scene = new Scene2D({ background: '#14172b' });
const juice = createJuice(scene);
let score = 0;

// 1. Gameplay target in World layer (moves with camera shake)
const mascot = new Circle2D({
  x: 360,
  y: 760,
  radius: 86,
  anchor: 'center',
  fill: '#34d399',
});
scene.add(mascot);

// 2. Declarative Safe-Area HUD (immune to camera shake, clears avoidAreas)
const hud = new SafeBox2D({
  mode: 'centeredBand',
  padding: [40, 24, 56, 24],
  gap: 16,
});

const header = new Stack2D({
  direction: 'row',
  justify: 'space-between',
  padding: [14, 20],
  fill: '#1e293b',
  radius: 18,
});
const scoreText = new Text2D({ text: 'Score: 0', fontSize: 32, fontWeight: 'bold', fill: '#fde047' });
header.add(new Text2D({ text: 'Fizz Tap', fontSize: 32, fontWeight: 'bold' }), scoreText);

const spacer = new Rect2D({ flex: 1, fill: null }); // transparent gap passes clicks to mascot

const resetBtn = new Button2D({
  text: 'Reset',
  height: 92,
  fill: '#f97316',
  pressedFill: '#ea580c',
  radius: 24,
  onTap: () => {
    score = 0;
    scoreText.text = 'Score: 0';
    juice.pop(resetBtn);
  },
});

mascot.onTap((pt) => {
  score += 1;
  scoreText.text = `Score: ${score}`;
  juice.pop(mascot);
  juice.burst(pt);
  juice.floatText(pt, '+1');
  juice.shake(scene.camera, 6, 120);
});

hud.add(header, spacer, resetBtn);
scene.hud.add(hud);
app.mount(scene);
app.start();
```

[Animación de personajes 2D](./character-animation.md) — Toca al personaje para que salte y observa cómo parpadea por sí solo.

## 3. Verificación sin navegador en Node.js (`fizzjs/host/headless`)

Como `fizzjs/core` y `fizzjs/2d` no dependen del DOM del navegador, tú o tu asistente de IA podéis ejecutar la misma escena en Node.js, simular toques y comprobar la lógica en milisegundos sin abrir un navegador.

```js
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { Circle2D, Scene2D } from 'fizzjs/2d';
import { createHeadlessHost, tapNode } from 'fizzjs/host/headless';

const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
const app = createApp({ host, designWidth: 720, designHeight: 1560 });

let score = 0;
const scene = new Scene2D({ background: '#14172b' });
const target = new Circle2D({ x: 360, y: 760, radius: 86, anchor: 'center', fill: '#34d399' });
target.onTap(() => { score += 1; });
scene.add(target);

app.mount(scene);
app.start();
host.advanceFrame(16);

assert.equal(tapNode(app, target), true);
assert.equal(score, 1);
```

Para publicar el mismo juego en WebViews móviles, iframes o entornos de minijuegos restringidos como TikTok Minis (`@tinyfizz/fizzjs-host-minigame`), cambia únicamente el adaptador `host`. Consulta [Compatibilidad con plataformas](./platform-compatibility.md).

## 4. Recursos portátiles

Usa PNG a 2x o 3x para sprites, JPEG al 80–85 % para fondos, MP3 a 44,1 kHz y fuentes del sistema o subconjuntos TTF.

WebP, OGG y WOFF2 tienen compatibilidad limitada. En un iframe usa rutas relativas como `./assets/`.

[Compatibilidad con plataformas](./platform-compatibility.md)
