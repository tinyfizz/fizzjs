# 官方扩展包指南（`@tinyfizz/fizzjs-*`）

FizzJS 将品类专属能力与区域化宿主适配器拆分为独立的可选官方扩展包（`@tinyfizz/fizzjs-*`），未引入时对核心包体增量严格为 **0 B**。当前七个官方扩展包均要求 `fizzjs >=0.10.0 <0.11.0`，升级 SDK 时请一并升级项目已使用的官方扩展。

| 扩展包 | 版本 | 公开子路径 | 核心能力 |
| :--- | :--- | :--- | :--- |
| **`@tinyfizz/fizzjs-motion`** | `0.3.0` | `.` | 解析解弹簧、挤压拉伸、程序化微动画、序列帧播放与 `Paperdoll2D` 换装槽位 |
| **`@tinyfizz/fizzjs-effects`** | `0.4.0` | `.` | 多实例仲裁顿帧 `HitStop`、拖尾 `Trail2D`、全屏特效 `ScreenFX2D`、安全离屏遮罩、精灵粒子池、冲击波、液面物理、光爆与速度线 |
| **`@tinyfizz/fizzjs-rig`** | `0.3.0` | `.` | 2D 骨骼动画（`Rig2D`、`Bone2D`、`PosePlayer`、`createRigFromManifest`）、内置动作片段、`SpringFollow`、`LookAt2D`、`BlinkController` |
| **`@tinyfizz/fizzjs-vector`** | `0.2.0` | `.`, `/organic`, `/anime`, `/nature`, `/props`, `/fx` | 零 DOM 2D 矢量 IR、Canvas 2D 离屏烘焙、独立 SVG 编译与五大领域程序化美术生成器 |
| **`@tinyfizz/fizzjs-map`** | `0.1.0` | `.` | 零 DOM 正交瓦片地图 `TileMap2D`、`Camera2D` 视口裁剪、16 种 Tiled GID 变换、动态改格、标记点与 AABB 瓦片碰撞 |
| **`@tinyfizz/fizzjs-navigation`** | `0.1.0` | `.` | 零 GC 格网 A*（`createGridNavigator`）、NavMesh A* + Funnel 路径平滑（`createNavMeshNavigator`）与通用加权图寻路 |
| **`@tinyfizz/fizzjs-host-minigame`** | `0.4.0` | `.`, `/douyin-station`, `/xiaohongshu` | 微信（`wx`）、抖音（`tt`）、TikTok（`TTMinis`）、快手（`ks`）、支付宝（`my`）小游戏、抖音小站（`dy`）与小红书小工具宿主 |

---

## 1. `@tinyfizz/fizzjs-motion`

安装：

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-motion@0.3.0
```

### 导出接口

- **`createSpringManager()` / `SpringManager` / `SpringHandle`**：无条件稳定的闭式解析解阻尼谐振子（`to(target, props, options?)`、`springTo`、`killOf(target)`、`clear()`、`update(dtMs)`、`dispose()`）。返回句柄支持 `.onComplete(fn)`、`.cancel()`、`.active`。
- **`squashStretch(node, springs, options?)`**：施加瞬时缩放冲量（`scaleX`、`scaleY`）并弹性回弹到静止缩放（`restScaleX`、`restScaleY`）。
- **`createMicroMotion(target, options?)`**：程序化待机微动画控制器，支持 `'breathe' | 'bob' | 'wobble' | 'tailWag' | 'blink'` 模式（`update(dtMs)`、`reset()`、`dispose()`、`.phase`、`.active`）。
- **`SpriteAnimator`**：帧序列动画播放器（`play(name, options?)`、`stop()`、`update(dtMs)`、`dispose()`、`.currentClip`、`.currentFrame`、`.frameIndex`、`.isPlaying`）。
- **`Paperdoll2D extends Node2D`**：有序分层换装槽位容器（`setSlot(name, node, { destroyPrevious? })`、`getSlot(name)`、`clearSlot(name, options?)`）。

### 使用示例

```js
import {
  createSpringManager,
  squashStretch,
  createMicroMotion,
  SpriteAnimator,
  Paperdoll2D,
} from '@tinyfizz/fizzjs-motion';

const springs = scene.track(createSpringManager());
const breathe = scene.track(createMicroMotion(node, { mode: 'bob', amplitude: 4 }));
const animator = scene.track(new SpriteAnimator({
  walk: { frames: ['walk_0', 'walk_1', 'walk_2'], fps: 10, loop: true },
}));
animator.play('walk');

const doll = new Paperdoll2D({ slots: ['body', 'outfit', 'hat'] });
doll.setSlot('body', headSprite);
scene.add(doll);

node.onTap(() => squashStretch(node, springs, { scaleX: 1.2, scaleY: 0.82 }));
scene.onUpdate = (dtMs) => {
  springs.update(dtMs);
  breathe.update(dtMs);
  animator.update(dtMs);
};
```

---

## 2. `@tinyfizz/fizzjs-effects`

安装：

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-effects@0.4.0
```

### 导出接口

- **`createHitStop(app)`**：多实例仲裁顿帧控制器（`trigger(durationMs?, scale?)`、`update(rawDtMs)`、`cancel()`、`dispose()`、`.active`、`.remainingMs`），通过 `beforeTick` 与 `tickEnd` 确保即使实时步抛错也能正确恢复速率上限。
- **`Trail2D extends Node2D`**：零 GC 固定环形缓冲拖尾（构造时固定 `maxPoints`，支持 `lifeMs`、`lineWidth`、`color`、`coreColor`、`glow`、`push(x, y)`、`clearPoints()`）。
- **`ScreenFX2D extends Node2D`**：全视口闪白、染色与径向暗角叠层（`flash(color?, durationMs?, alpha?)`、`tint(color?, alpha?)`、`vignette(options?)`）。
- **`createOffscreenMask(host, width, height)`**：零 `ctx.clip()` 的安全离屏 `destination-in` / `source-in` 遮罩工具。
- **`SpriteParticlePool extends Node2D`**：零 GC 贴图/发光粒子池，支持确定性 `rng` 与 `emit()`、`burst()`、`splash()`、`steam()`、`sparkle()`、`clearParticles()`。
- **`Shockwave2D extends Node2D`**：零 GC 扩散冲击波/水波纹池（`emit(options?)`、`clearRings()`）。
- **`LiquidSurface2D extends Node2D`**：多层杯中液面物理节点，支持随液面波动的圆柱 3D `volumeShade` 明暗、弯月面边缘、上升气泡（构造时固定 `bubbleCount`）、`setFill(ratio, immediate?)`、`setLayers(layers)`、`splash(impulse?)`、`tilt(angle?)` 与自定义 `createMask` 工厂。
- **`LightBurst2D extends Node2D`**：双层反向旋转径向星芒光爆（`pulse(strength?, decay?)`、`clearPulse()`）。
- **`SpeedLines2D extends Node2D`**：全视口漫画冲击速度线（`lineCount` 可在运行时修改，`trigger(durationMs?, strength?, color?)`、`clearLines()`）。

> **重置特效**：请分别调用 `clearParticles()`、`clearRings()`、`clearPulse()` 和 `clearLines()` 清理活跃特效。继承自 `Node2D` 的 `clear()` 用于移除子节点。

### 使用示例

```js
import {
  createHitStop,
  Trail2D,
  ScreenFX2D,
  SpriteParticlePool,
  Shockwave2D,
  LightBurst2D,
  SpeedLines2D,
} from '@tinyfizz/fizzjs-effects';

const hitStop = scene.track(createHitStop(app));
const trail = new Trail2D({ maxPoints: 24, color: '#38bdf8', glow: true });
const particles = new SpriteParticlePool({ max: 120, rng: app.rng });
const waves = new Shockwave2D({ max: 8 });
const burst = new LightBurst2D({ x: 360, y: 780, color: '#fde047' });
const fx = new ScreenFX2D();
const speedLines = new SpeedLines2D({ lineCount: 28, color: '#ffffff' });

scene.add(trail, particles, waves, burst);
scene.hud.add(fx, speedLines);

hitStop.trigger(70, 0.08);
fx.flash('#ffffff', 120, 0.35);
waves.emit({ x: 360, y: 780, startRadius: 16, endRadius: 180, durationMs: 360 });
particles.burst({ x: 360, y: 780, count: 18, colors: ['#fde047', '#38bdf8'] });
burst.pulse(1);
speedLines.trigger(240, 0.85);
```

---

## 3. `@tinyfizz/fizzjs-rig`

安装：

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-rig@0.3.0
```

分层 PNG 导出、表情与帽子热切换、JSON Schema 校验与视觉验收详见专题指南 **[2D 角色动画](./character-animation.md)**。

### 导出接口

- **核心骨架**：`Rig2D`、`Bone2D`、`createRigFromManifest(manifest, resolvePart?, options?)` → `{ rig, poses, gaze, blink, springs, features, manifest }`。
- **动作播放与预设**：`PosePlayer`（`transitionTo(name, { durationMs })`、`play(name, { blendMs, loop, speed })`、`.clipTimeMs`、`.isPlaying`）、`createWalkClip()`、`createRunClip()`、`createJumpClip()`、`createStrikeClip()`。若 `durationMs`、`blendMs` 或 `speed` 为非有限数（或 `speed === 0`），调用返回 `false` 且不中断当前播放。
- **二级动态控制器**：`SpringFollow`、`LookAt2D`、`BlinkController`（支持 `phase: 'pose' | 'constraint'`，`Rig2D` 每帧先执行 `pose` 再执行 `constraint`）。

### 使用示例

```js
import { createRigFromManifest } from '@tinyfizz/fizzjs-rig';

const { rig, poses } = createRigFromManifest({
  skeleton: [{ name: 'body', children: [{ name: 'head', y: -40 }] }],
  features: ['walk', 'lookAt'],
});
rig.attach('head', headSprite);
scene.add(rig);
poses.play('walk', { blendMs: 120, loop: true });
```

---

## 4. `@tinyfizz/fizzjs-vector`

安装：

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-vector@0.2.0
```

`@tinyfizz/fizzjs-vector` 提供零 DOM、零 `Path2D`、零 `ctx.clip()` 的 2D 矢量 IR（`group`、`path`、`ellipse`、`ink`、`cel`、`mask`、`hatch`、`screentone`）与 `$token` 调色板间接引用，同时支持 Canvas 2D 离屏烘焙（`bakeVectorDoc`、`createVectorSprite`）与独立 SVG 编译（`compileVectorDocToSvg`）。`0.2.0` 直接复用 `fizzjs/geometry`。

### 6 个子路径总览

| 子路径 | 定位 | 核心导出 |
| :--- | :--- | :--- |
| `@tinyfizz/fizzjs-vector` | Layer 1 IR、离屏烘焙、SVG 编译与语义构建器 | `bakeVectorDoc`、`createVectorSprite`、`compileVectorDocToSvg`、`validateVectorDoc`、`parseSvgPath`、`buildInkPolygon`、`hachureFill`、`buildScreentoneDots`、`celShape`、`inkStroke`、`mirrorGroup`、`outlineGroup`、`hatchRegion`、`screentoneRegion`、`softGlow`、`tintedOutline` |
| `@tinyfizz/fizzjs-vector/organic` | Layer 1.5 有机曲线、色阶与双骨 IK | `deriveHueShiftedRamp`、`solveTwoBoneIK`、`evalWidthProfile`、`pointsToSmoothPath`、`spineEnvelope`、`taperBlade`、`fluffContour`、`radialCluster` |
| `@tinyfizz/fizzjs-vector/anime` | Layer 2 赛璐珞二次元与黑白漫画角色及特效 | `createBodyRig`、`BODY_PRESETS`、`ANIME_PALETTES`、`HEAD_LANDMARKS`、`animeTorso`、`bustForm`、`hipPelvisForm`、`animeLimb`、`animeHand`、`animeFoot`、`animeHead`、`animeEye`、`animeEyebrow`、`animeNose`、`animeMouth`、`animeEar`、`hairClump`、`hairBangs`、`hairFlow`、`hairAhoge`、`pleatedSkirt`、`clothFold`、`speechBubble`、`sparkleStar`、`rosePetal`、`heartPop`、`sweatDrop`、`angerVein`、`gloomLines`、`shockBolts`、`energySlashAura`、`foregroundEnergySlash`、`speedLinesVfx` |
| `@tinyfizz/fizzjs-vector/nature` | Layer 2 动物、毛发、植物与自然地形 | `ANIMAL_PALETTES`、`SEASON_PALETTES`、`celAnimalHead`、`animalPaw`、`animalTail`、`furTuft`、`fluffyEar`、`fluffyTail`、`celCat`、`celTree`、`celFlower`、`celGrassTuft`、`celCloud`、`celRock`、`celTerrain` |
| `@tinyfizz/fizzjs-vector/props` | Layer 1.5/2 硬表面道具、建筑与载具 | `PROP_PALETTES`、`materialPattern`、`bevelPanel`、`celBox`、`celCylinder`、`celRoof`、`celBuilding`、`celWheel`、`celVehicle`、`celContainer`、`celTool`、`celFurniture` |
| `@tinyfizz/fizzjs-vector/fx` | Layer 1.5/2 天气、氛围与粒子图章工厂 | `WEATHER_PALETTES`、`jaggedPath`、`celSunMoon`、`celRainbow`、`celFogBand`、`celLightning`、`windRibbon`、`rainDropStamp`、`snowFlakeStamp`、`leafPetalStamp`、`flameStamp`、`smokePuffStamp`、`splashStamp`、`magicCircle`、`createStampDoc` |

### 运行时契约与创作要点

- **可复现发型**：`hairBangs` / `hairFlow` 支持 `{ variation, splitTips, flyaways, seed }`（`variation`、`splitTips` 取 `0..1`，`flyaways` 四舍五入并限制在 `0..12`，局部 `seed` 支持数字或字符串、默认 `9`；三项默认均为 `0` 以保留既有画面）。
- **资源归属与重烘**：`createVectorSprite` 句柄独占其离屏画布，推荐通过 `sprite.track(handle)` 托管释放。同尺寸 `rebake()` 借助暂存复制与回滚保持画布引用不变；重烘提交后的清理失败以 `committed: true` 的 `AggregateError` 交给 `onCleanupError`，禁止在 `onCleanupError` 内重入 `rebake()` 或 `dispose()`。
- **宿主兼容**：Chrome 已验证 Canvas 2D 像素，headless 验证结构；小游戏等目标需实测 `source-in`、`source-atop`、`destination-in`、`copy` 及渐变能力。Canvas 优先使用原生 `ellipse` 或经变换的 `arc` 绘制 SVG 椭圆弧。

### 使用示例（离屏烘焙 + 调色板热切换 + 粒子图章）

```js
import { bakeVectorDoc, createVectorSprite } from '@tinyfizz/fizzjs-vector';
import { PROP_PALETTES, celWheel } from '@tinyfizz/fizzjs-vector/props';
import { createStampDoc, snowFlakeStamp } from '@tinyfizz/fizzjs-vector/fx';
import { SpriteParticlePool } from '@tinyfizz/fizzjs-effects';

const wheel = createVectorSprite(app.host, {
  viewBox: [120, 120],
  pivot: [60, 60],
  palette: PROP_PALETTES.cozyDay,
  layers: [celWheel({ cx: 60, cy: 60, radius: 44 })],
}, { scale: 2 });
wheel.sprite.track(wheel);
wheel.rebake({ paletteOverrides: PROP_PALETTES.cozyNight });

const snow = bakeVectorDoc(app.host, createStampDoc(snowFlakeStamp({ radius: 18 }), { size: 48 }), { scale: 2 });
const pool = new SpriteParticlePool({ max: 120, texture: snow.canvas });
pool.track(snow);
scene.add(wheel.sprite, pool);
```

---

## 5. `@tinyfizz/fizzjs-host-minigame`

安装：

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-host-minigame@0.4.0
```

### 根入口（`@tinyfizz/fizzjs-host-minigame`）

- **`createMinigameHost({ api?, canvas?, audioMap?, capsuleInsetTop?, maxSfxCache?, maxConcurrentAudio? })`**：统一适配微信（`wx`）、抖音（`tt`）、TikTok（`TTMinis.game`）、快手（`ks`）与支付宝（`my`）小游戏，内置胶囊安全区避让、多指 `changedTouches`、命名空间存储桥接、音频缓存与并发治理以及 `exportImage()`。

### 抖音小站（`@tinyfizz/fizzjs-host-minigame/douyin-station`）

- **`createDouyinStationHost({ dy?, canvas?, inputMode?, audioMap?, maxSfxCache?, maxConcurrentAudio? })`**：当 FizzJS 主导帧循环时用于抖音小站（`dy`）Feed/Detail 双场景容器。原生触摸使用 `inputMode: 'native'`，浏览器画布预览可选 `'dom'`。
- **`createStationBridgeHost(stationApp, options?)`**：接入已有小站帧循环。在缩放前更新 `logicalW` / `logicalH` 与 `dpr` 并调用 `host.syncLayout()`，通过 `host.forwardPointer(type, point, event, app.layout)` 转发输入，并在每帧调用一次 `host.flushFrame()`。

### 小红书小工具（`@tinyfizz/fizzjs-host-minigame/xiaohongshu`）

- **`createXiaohongshuHost({ canvas, xhs?, safeInsets?, topInset?, capsuleAvoid?, safeArea?, ... })`** 与 **`resolveXiaohongshuSafeArea(viewport, options?)`**：面向小红书 WebView 画布，自动读取 `xhs` 系统安全区与菜单胶囊位置（目前为模拟验证，请在真机检查 HUD 避让）。`topInset` 设置回退顶部留白，`safeInsets.top` 覆盖实测顶部，`capsuleAvoid: false` 仅关闭模拟胶囊，显式 `safeArea`（含 `null`）将替代自动解析。

```ts
import type * as Core from 'fizzjs/core';
import {
  createXiaohongshuHost,
  resolveXiaohongshuSafeArea,
} from '@tinyfizz/fizzjs-host-minigame/xiaohongshu';

export function miniToolHost(canvas: Core.CanvasLike, xhs: unknown) {
  return createXiaohongshuHost({ canvas, xhs, safeInsets: { bottom: 16 } });
}

export const preview = resolveXiaohongshuSafeArea(
  { width: 390, height: 844 },
  { xhs: null, safeInsets: { bottom: 16 } },
);
```

---

## 6. `@tinyfizz/fizzjs-map`

安装：

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-map@0.1.0
```

### 导出接口

- **数据与图集**：`MAP_SCHEMA_VERSION`、`parseTileMap(input)`（直接消费 `fizzdev map compile` `1.0` 产物）、`createTileMapData(options)`、`loadTileMapSheets(host, map)`。
- **GID 变换**：`GID_FLIP_H`、`GID_FLIP_V`、`GID_FLIP_D`、`GID_ROT_HEX120`、`GID_MASK`、`decodeRawGid`、`encodeRawGid`、`tileFlagsToMatrix`、`transformTilePoint`、`transformTileCollisionRect`。
- **坐标、动态改格与标记点**：`worldToCell`、`cellToWorld`、`getWorldBounds`、`getTile`、`setTile`、`clearTile`、`getMarker`、`getMarkers`。
- **碰撞与渲染节点**：`isCellSolid`、`querySolidRects`、`resolveTileCollision(map, body, dx, dy, options?)`（X/Y 分离碰撞解析、`grounded`/`ceiling`/`wallLeft`/`wallRight`、`hitX`/`hitY`/`hits`、可选单向平台），以及 `TileMap2D extends Node2D`（`Camera2D` 半开区间视口裁剪、多图层显隐/透明度、16 种 GID 变换绘制）。

### 使用示例

```js
import { createTileMapData, loadTileMapSheets, TileMap2D } from '@tinyfizz/fizzjs-map';

const mapData = createTileMapData({
  width: 6,
  height: 4,
  solidGids: [1],
  layers: [{ name: 'ground', tiles: new Array(24).fill(0) }],
});
const images = await loadTileMapSheets(app.host, mapData);
const tileMap = new TileMap2D({ map: mapData, images });
scene.add(tileMap);

const hit = tileMap.resolveTileCollision({ x: 32, y: 32, width: 24, height: 30 }, 4, -8, { oneWayLayers: ['platforms'] });
if (hit.ceiling && hit.hitY[0]) {
  tileMap.clearTile(hit.hitY[0].layer, hit.hitY[0].col, hit.hitY[0].row);
}
```

---

## 7. `@tinyfizz/fizzjs-navigation`

安装：

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-navigation@0.1.0
```

### 导出接口

- **格网 A\***：`createAStarWorkspace(width, height)`（可复用 `TypedArray` 零 GC 工作区，4/8 方向、`allowCornerCutting`、自动可采纳 `heuristicScale`）、`buildGridCostsFromMap(map, options?)`、`createGridNavigator(options)`（`setCellCost`、`setCellBlocked`、`worldToCell`、`cellToWorld`、`findPath`、`findWorldPath`）。
- **NavMesh A\* + Funnel 平滑**：`parseNavMesh(input, regionIdOrIndex?)`（消费 `fizzdev geometry compile` 产出的 `nav-collision.json`）、`createNavMeshNavigator(navMesh, regionIdOrIndex?)`（`findTriangle`、`setTriangleCost`、`setTriangleBlocked`、`findPath` 基于 portal 中点 A* 与 SSFA 漏斗拉直）。
- **通用加权图**：`createGraphNavigator({ getNeighbors, heuristic? })`。

### 使用示例

```js
import { createGridNavigator, createNavMeshNavigator } from '@tinyfizz/fizzjs-navigation';

const gridNav = createGridNavigator({ width: 8, height: 6, tileWidth: 32, tileHeight: 32, diagonal: true });
const gridRoute = gridNav.findWorldPath(16, 16, 208, 144);

const navMesh = createNavMeshNavigator({
  id: 'arena',
  vertices: [[0, 0], [100, 0], [100, 100], [0, 100]],
  triangles: [{ id: 0, indices: [0, 1, 2] }, { id: 1, indices: [0, 2, 3] }],
});
const smoothRoute = navMesh.findPath([10, 50], [90, 50]);
```
