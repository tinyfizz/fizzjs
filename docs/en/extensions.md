# Official Extensions (`@tinyfizz/fizzjs-*`)

FizzJS keeps genre-specific systems and regional host adapters in optional workspace packages under `@tinyfizz/fizzjs-*`. Unused extensions add **0 bytes** to your bundle. All seven packages currently require `fizzjs >=0.10.0 <0.11.0` — upgrade the SDK and any installed official extensions together.

| Package | Version | Subpaths | Summary |
| :--- | :--- | :--- | :--- |
| **`@tinyfizz/fizzjs-motion`** | `0.3.0` | `.` | Analytical springs, squash-and-stretch, procedural micro-motion, sprite-sheet playback, and `Paperdoll2D` dress-up slots |
| **`@tinyfizz/fizzjs-effects`** | `0.4.0` | `.` | Arbitrated `HitStop`, `Trail2D`, `ScreenFX2D`, safe `OffscreenMask`, `SpriteParticlePool`, `Shockwave2D`, `LiquidSurface2D`, `LightBurst2D`, `SpeedLines2D` |
| **`@tinyfizz/fizzjs-rig`** | `0.3.0` | `.` | 2D skeletal animation (`Rig2D`, `Bone2D`, `PosePlayer`, `createRigFromManifest`), clip presets, `SpringFollow`, `LookAt2D`, `BlinkController` |
| **`@tinyfizz/fizzjs-vector`** | `0.2.0` | `.`, `/organic`, `/anime`, `/nature`, `/props`, `/fx` | Zero-DOM 2D vector IR, offscreen Canvas 2D baking, standalone SVG compiler, and procedural art generators |
| **`@tinyfizz/fizzjs-map`** | `0.1.0` | `.` | Zero-DOM orthogonal `TileMap2D`, `Camera2D` viewport culling, 16 Tiled GID transforms, dynamic tile mutation, markers, and AABB tile collision |
| **`@tinyfizz/fizzjs-navigation`** | `0.1.0` | `.` | Zero-GC Grid A* (`createGridNavigator`), NavMesh A* + Funnel smoothing (`createNavMeshNavigator`), and weighted graph search (`createGraphNavigator`) |
| **`@tinyfizz/fizzjs-host-minigame`** | `0.4.0` | `.`, `/douyin-station`, `/xiaohongshu` | WeChat (`wx`), Douyin (`tt`), TikTok (`TTMinis`), Kuaishou (`ks`), Alipay (`my`), Douyin Station (`dy`), and Xiaohongshu mini-tool hosts |

---

## 1. `@tinyfizz/fizzjs-motion`

Install:

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-motion@0.3.0
```

### Exports

- **`createSpringManager()` / `SpringManager` / `SpringHandle`**: Unconditionally stable closed-form analytical damped harmonic oscillator (`to(target, props, options?)`, `springTo`, `killOf(target)`, `clear()`, `update(dtMs)`, `dispose()`). Handles expose `.onComplete(fn)`, `.cancel()`, `.active`.
- **`squashStretch(node, springs, options?)`**: Applies an immediate scale impulse (`scaleX`, `scaleY`) and springs back to rest scale (`restScaleX`, `restScaleY`).
- **`createMicroMotion(target, options?)`**: Procedural idle motion supporting `'breathe' | 'bob' | 'wobble' | 'tailWag' | 'blink'` (`update(dtMs)`, `reset()`, `dispose()`, `.phase`, `.active`).
- **`SpriteAnimator`**: Frame-sequence clip player (`play(name, options?)`, `stop()`, `update(dtMs)`, `dispose()`, `.currentClip`, `.currentFrame`, `.frameIndex`, `.isPlaying`).
- **`Paperdoll2D extends Node2D`**: Ordered layered cosmetic slot container (`setSlot(name, node, { destroyPrevious? })`, `getSlot(name)`, `clearSlot(name, options?)`).

### Example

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

Install:

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-effects@0.4.0
```

### Exports

- **`createHitStop(app)`**: Multi-instance arbitrated unscaled-time freeze (`trigger(durationMs?, scale?)`, `update(rawDtMs)`, `cancel()`, `dispose()`, `.active`, `.remainingMs`). Uses `beforeTick` and `tickEnd` so rate caps restore even after a failed live tick.
- **`Trail2D extends Node2D`**: Zero-GC fixed ring-buffer trail with dual-pass glow (`maxPoints` fixed at construction, `lifeMs`, `lineWidth`, `color`, `coreColor`, `glow`, `push(x, y)`, `clearPoints()`).
- **`ScreenFX2D extends Node2D`**: Full-viewport flash, tint, and radial vignette overlay (`flash(color?, durationMs?, alpha?)`, `tint(color?, alpha?)`, `vignette(options?)`).
- **`createOffscreenMask(host, width, height)`**: Safe offscreen `destination-in` / `source-in` masking without `ctx.clip()`.
- **`SpriteParticlePool extends Node2D`**: Zero-GC textured/glowing particle pool with deterministic `rng`, `emit()`, `burst()`, `splash()`, `steam()`, `sparkle()`, and `clearParticles()`.
- **`Shockwave2D extends Node2D`**: Zero-GC expanding ring / water-ripple pool (`emit(options?)`, `clearRings()`).
- **`LiquidSurface2D extends Node2D`**: Multi-layer cup liquid surface with cylindrical `volumeShade` following the wavy surface, meniscus rim, rising micro-bubbles (`bubbleCount` fixed at construction), `setFill(ratio, immediate?)`, `setLayers(layers)`, `splash(impulse?)`, `tilt(angle?)`, and optional `createMask` factory.
- **`LightBurst2D extends Node2D`**: Counter-rotating dual-layer radial starburst glow (`pulse(strength?, decay?)`, `clearPulse()`).
- **`SpeedLines2D extends Node2D`**: Full-viewport comic impact speed lines (`lineCount` mutable at runtime, `trigger(durationMs?, strength?, color?)`, `clearLines()`).

> **Resetting effects**: Call `clearParticles()`, `clearRings()`, `clearPulse()`, or `clearLines()` to reset active particles/waves without removing child nodes. Inherited `clear()` detaches children.

### Example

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

Install:

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-rig@0.3.0
```

For layered PNG export, expression/hat slot hot-swapping, JSON schemas, and visual acceptance checks, see the dedicated **[2D Character Animation](./character-animation.md)** guide.

### Exports

- **Core skeleton**: `Rig2D`, `Bone2D`, `createRigFromManifest(manifest, resolvePart?, options?)` → `{ rig, poses, gaze, blink, springs, features, manifest }`.
- **Playback & presets**: `PosePlayer` (`transitionTo(name, { durationMs })`, `play(name, { blendMs, loop, speed })`, `.clipTimeMs`, `.isPlaying`), `createWalkClip()`, `createRunClip()`, `createJumpClip()`, `createStrikeClip()`. Non-finite `durationMs`, `blendMs`, or `speed` (and `speed === 0`) return `false` without interrupting current playback.
- **Secondary motion controllers**: `SpringFollow`, `LookAt2D`, `BlinkController` (optional `phase: 'pose' | 'constraint'`; `Rig2D` runs `pose` controllers before `constraint` controllers each tick).

### Example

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

Install:

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-vector@0.2.0
```

`@tinyfizz/fizzjs-vector` provides a zero-DOM, zero-`Path2D`, zero-`ctx.clip()` 2D vector IR (`group`, `path`, `ellipse`, `ink`, `cel`, `mask`, `hatch`, `screentone`) with `$token` palette indirection, offscreen Canvas 2D baking (`bakeVectorDoc`, `createVectorSprite`), and a standalone SVG compiler (`compileVectorDocToSvg`). Version `0.2.0` consumes `fizzjs/geometry` directly.

### Subpath Map (6 Subpaths)

| Subpath | Purpose | Key Exports |
| :--- | :--- | :--- |
| `@tinyfizz/fizzjs-vector` | Layer 1 IR, offscreen Canvas 2D baker, SVG compiler & builders | `bakeVectorDoc`, `createVectorSprite`, `compileVectorDocToSvg`, `validateVectorDoc`, `parseSvgPath`, `buildInkPolygon`, `hachureFill`, `buildScreentoneDots`, `celShape`, `inkStroke`, `mirrorGroup`, `outlineGroup`, `hatchRegion`, `screentoneRegion`, `softGlow`, `tintedOutline` |
| `@tinyfizz/fizzjs-vector/organic` | Layer 1.5 organic curves, ramps & 2-bone IK | `deriveHueShiftedRamp`, `solveTwoBoneIK`, `evalWidthProfile`, `pointsToSmoothPath`, `spineEnvelope`, `taperBlade`, `fluffContour`, `radialCluster` |
| `@tinyfizz/fizzjs-vector/anime` | Layer 2 anime/manga anatomy, hair, clothing & VFX | `createBodyRig`, `BODY_PRESETS`, `ANIME_PALETTES`, `HEAD_LANDMARKS`, `animeTorso`, `bustForm`, `hipPelvisForm`, `animeLimb`, `animeHand`, `animeFoot`, `animeHead`, `animeEye`, `animeEyebrow`, `animeNose`, `animeMouth`, `animeEar`, `hairClump`, `hairBangs`, `hairFlow`, `hairAhoge`, `pleatedSkirt`, `clothFold`, `speechBubble`, `sparkleStar`, `rosePetal`, `heartPop`, `sweatDrop`, `angerVein`, `gloomLines`, `shockBolts`, `energySlashAura`, `foregroundEnergySlash`, `speedLinesVfx` |
| `@tinyfizz/fizzjs-vector/nature` | Layer 2 animals, fur, plants & terrain | `ANIMAL_PALETTES`, `SEASON_PALETTES`, `celAnimalHead`, `animalPaw`, `animalTail`, `furTuft`, `fluffyEar`, `fluffyTail`, `celCat`, `celTree`, `celFlower`, `celGrassTuft`, `celCloud`, `celRock`, `celTerrain` |
| `@tinyfizz/fizzjs-vector/props` | Layer 1.5/2 hard-surface props, buildings & vehicles | `PROP_PALETTES`, `materialPattern`, `bevelPanel`, `celBox`, `celCylinder`, `celRoof`, `celBuilding`, `celWheel`, `celVehicle`, `celContainer`, `celTool`, `celFurniture` |
| `@tinyfizz/fizzjs-vector/fx` | Layer 1.5/2 weather, atmosphere & particle stamps | `WEATHER_PALETTES`, `jaggedPath`, `celSunMoon`, `celRainbow`, `celFogBand`, `celLightning`, `windRibbon`, `rainDropStamp`, `snowFlakeStamp`, `leafPetalStamp`, `flameStamp`, `smokePuffStamp`, `splashStamp`, `magicCircle`, `createStampDoc` |

### Runtime Contracts & Authoring Notes

- **Seeded hair**: `hairBangs` and `hairFlow` accept `{ variation, splitTips, flyaways, seed }` (`variation` and `splitTips` in `0..1`, `flyaways` rounded to `0..12`, `seed` number or string defaulting to `9`; all three default to `0` to preserve existing artwork).
- **Ownership & rebaking**: `createVectorSprite` handles own their offscreen canvas and lend sprite views; dispose handles via `sprite.track(handle)`. Same-size `rebake()` preserves canvas identity via staged copy/rollback; cleanup errors after commit surface as `AggregateError` (`committed: true`) via `onCleanupError`. Do not re-enter `rebake()` or `dispose()` inside `onCleanupError`.
- **Host support**: Chrome validates Canvas 2D pixels; headless validates structure. Verify `source-in`, `source-atop`, `destination-in`, `copy`, and gradients on each target runtime. SVG elliptical arcs prefer native `ellipse` or transformed `arc` on Canvas 2D.

### Example (Runtime Bake + Palette Hot-Swap + Particle Stamp)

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

Install:

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-host-minigame@0.4.0
```

### Root Entry (`@tinyfizz/fizzjs-host-minigame`)

- **`createMinigameHost({ api?, canvas?, audioMap?, capsuleInsetTop?, maxSfxCache?, maxConcurrentAudio? })`**: Unified zero-DOM host adapter for WeChat (`wx`), Douyin (`tt`), TikTok Mini Games (`TTMinis.game`), Kuaishou (`ks`), and Alipay (`my`), with capsule safe-area insets, multi-touch `changedTouches`, namespaced storage bridge, audio concurrency governance, and `exportImage()`.

### Douyin Station (`@tinyfizz/fizzjs-host-minigame/douyin-station`)

- **`createDouyinStationHost({ dy?, canvas?, inputMode?, audioMap?, maxSfxCache?, maxConcurrentAudio? })`**: For Douyin Station (`dy`) dual-scene Feed/Detail containers when FizzJS owns the frame loop. Use `inputMode: 'native'` for native platform touch or `'dom'` for browser preview.
- **`createStationBridgeHost(stationApp, options?)`**: Integrates with an existing Station frame loop. Update logical `logicalW` / `logicalH` and `dpr` before resize, call `host.syncLayout()`, forward input via `host.forwardPointer(type, point, event, app.layout)`, and call `host.flushFrame()` once per Station frame.

### Xiaohongshu Mini Tools (`@tinyfizz/fizzjs-host-minigame/xiaohongshu`)

- **`createXiaohongshuHost({ canvas, xhs?, safeInsets?, topInset?, capsuleAvoid?, safeArea?, ... })`** and **`resolveXiaohongshuSafeArea(viewport, options?)`**: WebView canvas host reading `xhs` system and menu-capsule metrics (simulated verification; verify HUD clearance on real devices). `topInset` sets the fallback top inset, `safeInsets.top` overrides measured top, `capsuleAvoid: false` disables only the fallback capsule, and an explicit `safeArea` (including `null`) replaces automatic resolution.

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

Install:

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-map@0.1.0
```

### Exports

- **Data & Sheets**: `MAP_SCHEMA_VERSION`, `parseTileMap(input)` (consumes `fizzdev map compile` `1.0` JSON), `createTileMapData(options)`, `loadTileMapSheets(host, map)`.
- **GID Math**: `GID_FLIP_H`, `GID_FLIP_V`, `GID_FLIP_D`, `GID_ROT_HEX120`, `GID_MASK`, `decodeRawGid`, `encodeRawGid`, `tileFlagsToMatrix`, `transformTilePoint`, `transformTileCollisionRect`.
- **Coordinates, Mutation & Markers**: `worldToCell`, `cellToWorld`, `getWorldBounds`, `getTile`, `setTile`, `clearTile`, `getMarker`, `getMarkers`.
- **Collision & Renderer**: `isCellSolid`, `querySolidRects`, `resolveTileCollision(map, body, dx, dy, options?)` (separated X/Y resolution, `grounded`/`ceiling`/`wallLeft`/`wallRight`, `hitX`/`hitY`/`hits`, optional one-way platforms), and `TileMap2D extends Node2D` (`Camera2D`-aware half-open viewport culling, multi-layer visibility/opacity, 16 GID transforms).

### Example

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

Install:

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-navigation@0.1.0
```

### Exports

- **Grid A\***: `createAStarWorkspace(width, height)` (reusable TypedArray zero-GC workspace, 4/8-way, `allowCornerCutting`, admissible `heuristicScale`), `buildGridCostsFromMap(map, options?)`, `createGridNavigator(options)` (`setCellCost`, `setCellBlocked`, `worldToCell`, `cellToWorld`, `findPath`, `findWorldPath`).
- **NavMesh A\* + Funnel**: `parseNavMesh(input, regionIdOrIndex?)` (consumes `fizzdev geometry compile` `nav-collision.json`), `createNavMeshNavigator(navMesh, regionIdOrIndex?)` (`findTriangle`, `setTriangleCost`, `setTriangleBlocked`, `findPath` using portal-midpoint A* + SSFA Funnel smoothing).
- **Weighted Graph**: `createGraphNavigator({ getNeighbors, heuristic? })`.

### Example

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
