# 2D 角色动画

点击角色让它跳起来，观察它如何自动眨眼。

把示例粘贴到 Vite 项目的空白入口文件中。角色由三个圆组成，无需图片素材。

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

## 骨骼如何带动角色

`eyes` 是 `body` 的子骨骼。跳跃时，双眼随身体一起移动。眨眼时，只有双眼的纵向缩放发生变化。

场景自动更新 `Rig2D`，手动再调用 `rig.tick()` 会让动画多走一步。可为尾巴添加 `SpringFollow`，为头部添加 `LookAt2D`，为双眼添加 `BlinkController`。

## 从几何图形到分层精灵

先加载各层 PNG，再让 `resolvePart(def, bone)` 为每个带 `part` 或 `image` 的骨骼返回 `Sprite`。在[互动演示](../demo/)的「2D 骨骼动画」中切换原画和矢量角色，观察关节位置和图层顺序。

只需要换装或序列帧动画时，可选用 `@tinyfizz/fizzjs-motion` 的 `Paperdoll2D` 或 `SpriteAnimator`。拖尾和打击停顿由 `@tinyfizz/fizzjs-effects` 提供。

35 KiB 的 gzip 上限适用于 `core + 2d + juice + host/web`。可选扩展包和美术资源需另行计量。

## 验证 JSON 资源

[RigManifest](https://fizzjs.tinyfizz.com/schemas/rig-manifest.schema.json) · [PoseClipDef](https://fizzjs.tinyfizz.com/schemas/animation-clip.schema.json) · [AI Skill](https://fizzjs.tinyfizz.com/skills/fizzjs/references/character-animation.md)

在已安装 FizzJS 的游戏项目中，将 Ajv 安装为开发依赖。替换下方文件名。要检查动作里的骨骼引用，请把动作放入清单的 `clips` 再验证。

```bash
npm install --save-dev ajv@8
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs manifest rig.json
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs clip action.json
```
