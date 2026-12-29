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

## 3. Douyin Station (`dy`)

Separa el feed y el detalle en dos escenas. Usa `switchToken` para descartar cargas obsoletas y llama a `ready()` una sola vez tras dibujar el primer fotograma.

```js
import { createApp } from 'fizzjs/core';
import { createDouyinStationHost } from '@tinyfizz/fizzjs-host-minigame/douyin-station';
import { createFeedScene } from './scenes/feed.js';

const ready = dy.deferFeedReady();
const app = createApp({
  host: createDouyinStationHost({ canvas, dy }),
  designWidth: 720,
  designHeight: 1560,
  maxDpr: 2,
});
app.start();

let currentSceneName = null;
let targetSceneName = null;
let switchToken = 0;
let readySent = false;

function signalReadyOnce() {
  if (readySent) return;
  readySent = true;
  app.afterNextRender(() => ready());
}

async function ensureScene(nextName) {
  targetSceneName = nextName;
  if (currentSceneName === nextName) return;
  const token = ++switchToken;

  try {
    const nextScene =
      nextName === 'detail'
        ? (await import('./scenes/detail.js')).createDetailScene(app)
        : createFeedScene(app);

    if (token !== switchToken || targetSceneName !== nextName) {
      nextScene.dispose?.();
      return;
    }

    currentSceneName = nextName;
    app.replaceScene(nextScene);
    signalReadyOnce();
  } catch {
    if (token === switchToken && nextName === 'detail') {
      currentSceneName = 'feed';
      app.replaceScene(createFeedScene(app));
      signalReadyOnce();
    }
  }
}

dy.onLifecycleChange(({ scene, visible }) => {
  if (visible === false) {
    app.pause();
    return;
  }
  app.resume();
  ensureScene(scene === 'detail' ? 'detail' : 'feed');
});
```

## 4. Recursos portátiles

Usa PNG a 2x o 3x para sprites, JPEG al 80–85 % para fondos, MP3 a 44,1 kHz y fuentes del sistema o subconjuntos TTF.

WebP, OGG y WOFF2 tienen compatibilidad limitada. En un iframe usa rutas relativas como `./assets/`.

[Compatibilidad con plataformas](./platform-compatibility.md)
