# 2D 角色动画

> 角色验收使用 `fizzjs@0.10.0` 和 `@tinyfizz/fizzjs-rig@0.3.0`，通过 `PosePlayer.clipTimeMs` 读取播放时间。升级时请合并重复的弹簧配置，每根骨骼最多保留一个弹簧，否则会抛出错误。

[给小熊猫换表情和帽子](https://fizzjs.tinyfizz.com/character-slots/?lang=zh-CN) · [查看场景源码](../../skills/fizzjs/assets/character-slots/scene.mjs) · [美术资源清单](../../skills/fizzjs/assets/character-slots/character-art.json)

## 准备分层美术资源

正式角色和视觉演示优先预加载透明 PNG，用 `Sprite` 显示各层。几何占位图适合原型和测试。美术方案明确采用矢量风格时，可直接使用矢量原画。

- 确认素材授权，按设计尺寸保留统一母版，按槽位内的变体命名，例如 `smile.png`。导出 2 倍图时，104 × 68 像素的贴图对应 52 × 34 个设计单位。
- 旋转关节处留出重叠区域，避免动作拉开时出现缝隙。以导出图层的完整尺寸（含透明边距）记录关节位置，将 `pivotX`、`pivotY` 映射到归一化的 `anchor`。歪头时检查 `zIndex` 是否正确。
- 底图不要画入可替换的五官。各套嘴型使用相同画布和锚点。挂载前预加载所有变体，缺图时报告具体文件名。

## 播放中热切换表情和配件

从示例的 `scene.mjs` 导入 `preloadTextures` 和 `createCharacter`。先用 `const textures = await preloadTextures(app)` 一次加载各层，再执行 `const actor = createCharacter(textures)`。设置 `actor.rig` 的位置，调用一次 `scene.add(actor.rig)`，再用 `actor.poses.play('sway')` 让小熊猫摇摆。播放时可调用以下两个示例方法。

- **尺寸和锚点一致** — `actor.setExpression('laugh')` 直接替换已有嘴部节点的 `Sprite.texture`。可选 `smile`、`laugh`、`surprise`，未知值回退到 `smile`。
- **外形不同** — `actor.setAccessory('crown')` 切换已绑定子节点的 `visible`。`cap` 和 `crown` 同时最多显示一个，`none` 或未知值会隐藏两者。

让 `BlinkController` 单独控制眼睛。切换时复用节点和贴图，保留当前动作与播放进度。让角色在运动中逐一切换九种组合，对照 `actor.snapshot()` 检查状态，观察是否出现错位、裁切、帽子叠加或节点数量持续增长。

仓库内运行 `npm run check:character`。已安装 SDK 的项目可运行 `node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --json`。替换自己的原画后，还要在目标设备上检查视觉效果。

## 验收自己的角色

复制整个 `character-slots` 目录。在 `character-art.json` 修改角色 ID、文件名、尺寸、锚点和关节位置，在该目录运行 `node sync-art.mjs`，生成带静态 PNG 引用的 `art.mjs`。`source/` 中的可编辑图层采用 Apache-2.0 许可。受限容器可通过 `preloadTextures(app, urls)` 传入完整的本地路径表，或将已解码图片直接交给 `createCharacter(textures)`。

省略 `--entry` 只会检查内置小熊猫。项目沿用相同槽位、骨骼和摇摆动作时，可在项目根目录运行以下命令。只加载可信的项目代码，并核对报告中的 `scope`、`id` 和 `resources`。骨架结构改变后需同步调整验收脚本。

```bash
node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json
```

在仓库运行 `npm run test:character-browser`，对比九种暂停造型的视觉基准并注入图片与图层故障。暂停时停止主循环，换装和调整尺寸时按需重绘。白边可用深色背景排查，关节断裂时检查重叠区，换脸跳动时统一嘴型锚点，帽子穿插时检查层级。眼睛缩放只交给眨眼控制器。

### 角色验收配置

[character-check.json](../../skills/fizzjs/assets/character-slots/character-check.json)

场景使用重新生成的关节坐标。在 `character-check.json` 设置动作周期 `periodMs`、各轨道的最小运动幅度 `minRange`、眨眼次数范围、关节容差、槽位默认值和绘制顺序。槽位 ID 应与美术清单一致。脚本会逐次检查单独换脸与换帽的结果，覆盖八个动作周期。同一应用并发加载相同键和路径时共用一次请求。已缓存的资源换路径前先调用 `unload(key)`。

使用 `--json` 时，项目日志写入标准错误，标准输出只返回一份报告，默认超时 15 秒。桌面和手机分别使用自己的基准，每次故障注入前先通过正常对照。在 `dist/regression/character-slots/` 下查看 `expected.png`、`actual.png`、`diff.png` 和 `report.json`。`failures/` 保存意外差异，`faults/` 保存主动注入的样例。运行 `npm run test:consumer-browser` 验证打包后的 SDK 在 Vite 生产构建和子路径部署下的表现。

### 字段规范与错误诊断

[character-art.schema.json](https://fizzjs.tinyfizz.com/schemas/character-art.schema.json) · [character-check.schema.json](https://fizzjs.tinyfizz.com/schemas/character-check.schema.json)

下方两份 Schema 可用于编辑器提示，验收脚本会离线校验。整张 PNG 省略 `frame`，图集使用源图像素坐标 `x`、`y`、`w`、`h`。换贴图时同步更换裁剪区域。首屏按钮选中状态和无障碍标签应与默认造型一致。

将 `periodMs` 设为片段时长除以 `speed` 的绝对值。`PosePlayer.clipTimeMs` 是跨循环累积的播放时钟，单位为毫秒，反向播放时递减，未播放片段时返回 `null`。遇到 `CHARACTER_PERIOD_MISMATCH`，先比较 `issues[]` 中的 `expectedMs` 和 `actualMs`，再查看骨骼、采样轮次和 `hint` 提示。

`restRotation` 以弧度记录静止角度。需要平移的关节应声明运动轨道，`bounds` 表示相对静止位置的偏移范围。`maxClosedRatio` 限定闭眼高度相对睁眼高度的上限，`minClosedMs` 和 `maxClosedMs` 限定闭眼时长，频率只统计自然眨眼。命令行验收可配置单个手机或桌面视口，官方示例需要两者。每个视口有 9 种静态造型和 7 个定时动作帧，覆盖摇摆、眨眼和帽子跟随。回归前会核对基准 PNG、采样颜色、尺寸和配置。

## 不依赖图片的骨骼测试

点击角色让它跳起来，观察它如何自动眨眼。

把示例粘贴到 Vite 项目的空白入口文件中。角色由三个圆组成，无需图片素材。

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

每根骨骼只能配置一个弹簧。JSON 动画时长至少为 16 毫秒。非循环动画在首个关键帧之前保持首帧姿势，在最后一个关键帧之后保持末帧姿势。校验命令加上 `--json` 可获取结构化错误。

单次动画传入 `speed: -1` 可从末帧倒播。速度为零或非有限数时返回 `false`，保留当前播放状态。校验器的 JSON Pointer 路径保留空格，并转义 `/` 和 `~`。 空字符串 `""` 指向整个 JSON 文档。
