# Extensiones oficiales (`@tinyfizz/fizzjs-*`)

FizzJS mantiene los sistemas específicos de género y los adaptadores de plataforma regionales en paquetes opcionales bajo `@tinyfizz/fizzjs-*`. Las extensiones no utilizadas añaden **0 bytes** al paquete final. Los siete paquetes requieren `fizzjs >=0.10.0 <0.11.0`; actualiza el SDK y las extensiones instaladas juntos.

| Paquete | Versión | Subrutas | Resumen |
| :--- | :--- | :--- | :--- |
| **`@tinyfizz/fizzjs-motion`** | `0.3.0` | `.` | Resortes analíticos, squash-and-stretch, micromovimiento procedimental, reproducción de sprites y `Paperdoll2D` |
| **`@tinyfizz/fizzjs-effects`** | `0.4.0` | `.` | `HitStop`, `Trail2D`, `ScreenFX2D`, `OffscreenMask` seguro, `SpriteParticlePool`, `Shockwave2D`, `LiquidSurface2D`, `LightBurst2D`, `SpeedLines2D` |
| **`@tinyfizz/fizzjs-rig`** | `0.3.0` | `.` | Animación esquelética 2D (`Rig2D`, `Bone2D`, `PosePlayer`, `createRigFromManifest`), clips integrados, `SpringFollow`, `LookAt2D`, `BlinkController` |
| **`@tinyfizz/fizzjs-vector`** | `0.2.0` | `.`, `/organic`, `/anime`, `/nature`, `/props`, `/fx` | IR vectorial 2D sin DOM, horneado Canvas 2D fuera de pantalla, compilador SVG y generadores procedimentales |
| **`@tinyfizz/fizzjs-map`** | `0.1.0` | `.` | `TileMap2D` ortogonal sin DOM, recorte de cámara, 16 transformaciones GID, mutación dinámica de tiles, marcadores y colisión AABB |
| **`@tinyfizz/fizzjs-navigation`** | `0.1.0` | `.` | Búsqueda Grid A* sin GC (`createGridNavigator`), NavMesh A* + suavizado Funnel (`createNavMeshNavigator`) y grafos ponderados (`createGraphNavigator`) |
| **`@tinyfizz/fizzjs-host-minigame`** | `0.4.0` | `.`, `/douyin-station`, `/xiaohongshu` | Hosts para WeChat (`wx`), Douyin (`tt`), TikTok (`TTMinis`), Kuaishou (`ks`), Alipay (`my`), Douyin Station (`dy`) y Xiaohongshu |

---

## 1. `@tinyfizz/fizzjs-motion`

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-motion@0.3.0
```

Exportaciones: `createSpringManager` / `SpringManager` / `SpringHandle`, `squashStretch`, `createMicroMotion` (`'breathe' | 'bob' | 'wobble' | 'tailWag' | 'blink'`), `SpriteAnimator`, `Paperdoll2D`.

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

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-effects@0.4.0
```

Exportaciones: `createHitStop`, `Trail2D`, `ScreenFX2D`, `createOffscreenMask`, `SpriteParticlePool` (`burst`/`splash`/`steam`/`sparkle`/`clearParticles`), `Shockwave2D` (`clearRings`), `LiquidSurface2D`, `LightBurst2D` (`clearPulse`), `SpeedLines2D` (`clearLines`).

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

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-rig@0.3.0
```

Consulta **[Animación de personajes 2D](./character-animation.md)** para PNGs por capas, intercambio de ranuras y validación. Exportaciones: `Rig2D`, `Bone2D`, `PosePlayer`, `createRigFromManifest`, `createWalkClip`, `createRunClip`, `createJumpClip`, `createStrikeClip`, `SpringFollow`, `LookAt2D`, `BlinkController`.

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

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-vector@0.2.0
```

Horneado vectorial 2D sin DOM, sin `Path2D` y sin `ctx.clip()`, junto con compilación SVG independiente basada en `fizzjs/geometry`.

| Subruta | Propósito |
| :--- | :--- |
| `@tinyfizz/fizzjs-vector` | IR de capa 1, `bakeVectorDoc`, `createVectorSprite`, `compileVectorDocToSvg`, `validateVectorDoc`, constructores |
| `@tinyfizz/fizzjs-vector/organic` | Curvas orgánicas, rampas de tono e IK de 2 huesos (`solveTwoBoneIK`, `spineEnvelope`, etc.) |
| `@tinyfizz/fizzjs-vector/anime` | Anatomía anime/manga, cabello con semilla y VFX (`createBodyRig`, `hairBangs`, `hairFlow`, etc.) |
| `@tinyfizz/fizzjs-vector/nature` | Animales, pelaje, plantas y terreno (`celCat`, `celTree`, `celCloud`, `celTerrain`, etc.) |
| `@tinyfizz/fizzjs-vector/props` | Edificios, vehículos, muebles y objetos (`celBox`, `celWheel`, `celBuilding`, `celVehicle`, etc.) |
| `@tinyfizz/fizzjs-vector/fx` | Clima, atmósfera y sellos de partículas (`celLightning`, `snowFlakeStamp`, `createStampDoc`, etc.) |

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

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-host-minigame@0.4.0
```

- `@tinyfizz/fizzjs-host-minigame`: `createMinigameHost` (`wx` / `tt` / `TTMinis.game` / `ks` / `my`)
- `@tinyfizz/fizzjs-host-minigame/douyin-station`: `createDouyinStationHost` (`inputMode: 'native' | 'dom'`), `createStationBridgeHost`
- `@tinyfizz/fizzjs-host-minigame/xiaohongshu`: `createXiaohongshuHost`, `resolveXiaohongshuSafeArea`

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

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-map@0.1.0
```

- `parseTileMap`, `createTileMapData`, `loadTileMapSheets`, `TileMap2D`, `worldToCell`, `cellToWorld`, `getTile`, `setTile`, `clearTile`, `getMarker`, `getMarkers`, `isCellSolid`, `querySolidRects`, `resolveTileCollision`.

---

## 7. `@tinyfizz/fizzjs-navigation`

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-navigation@0.1.0
```

- `createAStarWorkspace`, `buildGridCostsFromMap`, `createGridNavigator`, `parseNavMesh`, `createNavMeshNavigator` (A* + Funnel), `createGraphNavigator`.
