# Animação de personagens 2D

Toque no personagem para fazê-lo pular e veja como ele pisca sozinho.

Cole o exemplo em um arquivo de entrada vazio do Vite. Três círculos formam o personagem sem usar imagens.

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

## Como os ossos se movem

O osso `eyes` herda o salto de `body`. Ao piscar, só muda a escala vertical dos olhos.

A cena atualiza `Rig2D` automaticamente. Chamar `rig.tick()` de novo faz a animação avançar duas vezes. Use `SpringFollow` na cauda, `LookAt2D` na cabeça e `BlinkController` nos olhos.

## De formas a sprites

Carregue os PNGs e retorne um `Sprite` em `resolvePart(def, bone)` para cada osso com `part` ou `image`. Compare as versões HD e vetorial na [demonstração](../demo/).

Para trocar roupas ou animar por quadros, use `Paperdoll2D` ou `SpriteAnimator` de `@tinyfizz/fizzjs-motion`. Adicione rastros e pausas de impacto com `@tinyfizz/fizzjs-effects`.

O limite de 35 KiB em gzip cobre `core + 2d + juice + host/web`. Meça os pacotes opcionais e as imagens separadamente.

## Validar arquivos JSON

[RigManifest](https://fizzjs.tinyfizz.com/schemas/rig-manifest.schema.json) · [PoseClipDef](https://fizzjs.tinyfizz.com/schemas/animation-clip.schema.json) · [AI Skill](https://fizzjs.tinyfizz.com/skills/fizzjs/references/character-animation.md)

Instale o Ajv como dependência de desenvolvimento no projeto com FizzJS e substitua os nomes dos arquivos. Inclua os clipes em `clips` para verificar as referências aos ossos.

```bash
npm install --save-dev ajv@8
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs manifest rig.json
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs clip action.json
```
