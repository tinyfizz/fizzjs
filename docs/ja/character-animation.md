# 2D キャラクターアニメーション

タップでジャンプし、自動でまばたきするキャラクターを作ります。

Vite の空のエントリーファイルに貼り付けます。画像を使わず、3 つの円で描きます。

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

## ボーンの動き

`eyes` は `body` の子ボーンです。ジャンプすると両目も体に追従し、まばたきでは目の縦倍率だけが変わります。

シーンが `Rig2D` を更新するので、`rig.tick()` を重ねて呼ぶと二重に進みます。尾には `SpringFollow`、頭には `LookAt2D`、目には `BlinkController` を使えます。

## 図形からスプライトへ

PNG を読み込み、`part` や `image` を持つボーンに `resolvePart(def, bone)` で `Sprite` を返します。[デモ](../demo/)で高画質版とベクター版を比較できます。

着せ替えやコマアニメには `@tinyfizz/fizzjs-motion` の `Paperdoll2D` や `SpriteAnimator`、軌跡やヒットストップには `@tinyfizz/fizzjs-effects` を使います。

gzip で 35 KiB の上限は `core + 2d + juice + host/web` が対象です。追加パッケージと画像は別途計測してください。

## JSON の検証

[RigManifest](https://fizzjs.tinyfizz.com/schemas/rig-manifest.schema.json) · [PoseClipDef](https://fizzjs.tinyfizz.com/schemas/animation-clip.schema.json) · [AI Skill](https://fizzjs.tinyfizz.com/skills/fizzjs/references/character-animation.md)

FizzJS を導入したプロジェクトに Ajv を開発依存として追加し、ファイル名を置き換えます。ボーン参照の検証にはクリップを `clips` に含めます。

```bash
npm install --save-dev ajv@8
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs manifest rig.json
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs clip action.json
```
