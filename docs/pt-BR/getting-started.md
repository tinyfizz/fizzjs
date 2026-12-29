# Primeiros passos

## 1. Instalação e importações

```bash
npm install fizzjs
```

Importe apenas os módulos necessários pelos subcaminhos.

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

## 2. Crie seu primeiro jogo com IA

Cole este código no arquivo de entrada de um projeto web com Vite ou similar. Toque no círculo para marcar pontos. O HUD permanece fixo quando a câmera treme.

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

[Animação de personagens 2D](./character-animation.md) — Toque no personagem para fazê-lo pular e veja como ele pisca sozinho.

## 3. Verificação sem navegador no Node.js (`fizzjs/host/headless`)

Como `fizzjs/core` e `fizzjs/2d` não dependem do DOM do navegador, você ou seu assistente de IA podem rodar a mesma cena no Node.js, simular toques e validar a lógica em milissegundos sem abrir um navegador.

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

Para publicar o mesmo jogo em WebViews móveis, iframes ou runtimes restritos de minijogos como TikTok Minis (`@tinyfizz/fizzjs-host-minigame`), troque apenas o adaptador `host`. Veja [Compatibilidade com plataformas](./platform-compatibility.md).

## 4. Recursos portáteis

Use PNG em 2x ou 3x para sprites, JPEG com qualidade de 80 a 85% para fundos, MP3 a 44,1 kHz e fontes do sistema ou subconjuntos TTF.

O suporte a WebP, OGG e WOFF2 varia. Dentro de um iframe, use caminhos relativos como `./assets/`.

[Compatibilidade com plataformas](./platform-compatibility.md)
