# 2D character animation

Tap the character to make it jump and watch it blink on its own.

Paste this into a fresh Vite entry file. Three circles form the character, so there are no assets to download.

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

## How the bones move

The `eyes` bone inherits the jump from `body`. Blinking changes only the vertical scale of the eyes.

The scene updates `Rig2D` automatically. Calling `rig.tick()` again advances playback twice. Add `SpringFollow` to a tail, `LookAt2D` to the head or `BlinkController` to the eyes.

## From shapes to sprites

Preload the PNG layers and have `resolvePart(def, bone)` return a `Sprite` for each `part` or `image`. Compare HD and vector art in the [demo](../demo/).

For interchangeable outfits or frame animation, use `Paperdoll2D` or `SpriteAnimator` from `@tinyfizz/fizzjs-motion`. Add trails and hit stops with `@tinyfizz/fizzjs-effects`.

The 35 KiB gzip limit covers `core + 2d + juice + host/web`. Measure optional packages and artwork separately.

## Validate JSON assets

[RigManifest](https://fizzjs.tinyfizz.com/schemas/rig-manifest.schema.json) · [PoseClipDef](https://fizzjs.tinyfizz.com/schemas/animation-clip.schema.json) · [AI Skill](https://fizzjs.tinyfizz.com/skills/fizzjs/references/character-animation.md)

In a game project with FizzJS installed, add Ajv as a development dependency. Replace the filenames below. Embed clips under `clips` to check bone references.

```bash
npm install --save-dev ajv@8
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs manifest rig.json
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs clip action.json
```
