# 公式拡張パッケージガイド（`@tinyfizz/fizzjs-*`）

FizzJS はジャンル特化機能や地域プラットフォーム向けホストアダプタを `@tinyfizz/fizzjs-*` として分離しています。未使用の拡張はバンドルに **0 B** しか追加しません。7 つの公式拡張はいずれも `fizzjs >=0.10.0 <0.11.0` を必要とします。SDK を更新する際は導入済みの拡張も同時に更新してください。

| パッケージ | バージョン | サブパス | 概要 |
| :--- | :--- | :--- | :--- |
| **`@tinyfizz/fizzjs-motion`** | `0.3.0` | `.` | 解析解スプリング、スクワッシュ＆ストレッチ、待機マイクロモーション、スプライト連番再生、`Paperdoll2D` 着せ替え |
| **`@tinyfizz/fizzjs-effects`** | `0.4.0` | `.` | `HitStop`、`Trail2D`、`ScreenFX2D`、安全な `OffscreenMask`、`SpriteParticlePool`、`Shockwave2D`、`LiquidSurface2D`、`LightBurst2D`、`SpeedLines2D` |
| **`@tinyfizz/fizzjs-rig`** | `0.3.0` | `.` | 2D ボーンアニメーション（`Rig2D`、`Bone2D`、`PosePlayer`、`createRigFromManifest`）、クリッププリセット、`SpringFollow`、`LookAt2D`、`BlinkController` |
| **`@tinyfizz/fizzjs-vector`** | `0.2.0` | `.`, `/organic`, `/anime`, `/nature`, `/props`, `/fx` | ゼロ DOM 2D ベクター IR、Canvas 2D オフスクリーンベイク、SVG コンパイラ、手続き型アート生成 |
| **`@tinyfizz/fizzjs-map`** | `0.1.0` | `.` | ゼロ DOM 直交 `TileMap2D`、`Camera2D` 視錐台カリング、16 種の GID 変換、動的タイル変更、マーカー、AABB 衝突解決 |
| **`@tinyfizz/fizzjs-navigation`** | `0.1.0` | `.` | ゼロ GC グリッド A*（`createGridNavigator`）、NavMesh A* + Funnel 平滑化（`createNavMeshNavigator`）、重み付きグラフ探索 |
| **`@tinyfizz/fizzjs-host-minigame`** | `0.4.0` | `.`, `/douyin-station`, `/xiaohongshu` | WeChat (`wx`)、Douyin (`tt`)、TikTok (`TTMinis`)、Kuaishou (`ks`)、Alipay (`my`)、Douyin Station (`dy`)、Xiaohongshu 向けホスト |

---

## 1. `@tinyfizz/fizzjs-motion`

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-motion@0.3.0
```

エクスポート：`createSpringManager` / `SpringManager` / `SpringHandle`、`squashStretch`、`createMicroMotion`（`'breathe' | 'bob' | 'wobble' | 'tailWag' | 'blink'`）、`SpriteAnimator`、`Paperdoll2D`。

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

エクスポート：`createHitStop`、`Trail2D`、`ScreenFX2D`、`createOffscreenMask`、`SpriteParticlePool`（`burst`/`splash`/`steam`/`sparkle`/`clearParticles`）、`Shockwave2D`（`clearRings`）、`LiquidSurface2D`、`LightBurst2D`（`clearPulse`）、`SpeedLines2D`（`clearLines`）。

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

詳しい作成手順・レイヤー PNG 差し替え・検証ツールは **[2D キャラクターアニメーション](./character-animation.md)** を参照してください。エクスポート：`Rig2D`、`Bone2D`、`PosePlayer`、`createRigFromManifest`、`createWalkClip`、`createRunClip`、`createJumpClip`、`createStrikeClip`、`SpringFollow`、`LookAt2D`、`BlinkController`。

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

`fizzjs/geometry` を利用するゼロ DOM・ゼロ `Path2D`・ゼロ `ctx.clip()` の 2D ベクターベイクと SVG コンパイラです。

| サブパス | 主な用途 |
| :--- | :--- |
| `@tinyfizz/fizzjs-vector` | Layer 1 IR、`bakeVectorDoc`、`createVectorSprite`、`compileVectorDocToSvg`、`validateVectorDoc`、各種ビルダー |
| `@tinyfizz/fizzjs-vector/organic` | 有機曲線、色相シフトランプ、2 ボーン IK（`solveTwoBoneIK`、`spineEnvelope` など） |
| `@tinyfizz/fizzjs-vector/anime` | アニメ・漫画キャラクター素体・顔パーツ・シード付き髪型・VFX（`createBodyRig`、`hairBangs`、`hairFlow` など） |
| `@tinyfizz/fizzjs-vector/nature` | 動物、毛並み、植物、自然地形（`celCat`、`celTree`、`celCloud`、`celTerrain` など） |
| `@tinyfizz/fizzjs-vector/props` | 建物、車両、家具、道具（`celBox`、`celWheel`、`celBuilding`、`celVehicle` など） |
| `@tinyfizz/fizzjs-vector/fx` | 天候エフェクトとパーティクルスタンプ（`celLightning`、`snowFlakeStamp`、`createStampDoc` など） |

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

- `@tinyfizz/fizzjs-host-minigame`：`createMinigameHost`（`wx` / `tt` / `TTMinis.game` / `ks` / `my`）
- `@tinyfizz/fizzjs-host-minigame/douyin-station`：`createDouyinStationHost`（`inputMode: 'native' | 'dom'`）、`createStationBridgeHost`
- `@tinyfizz/fizzjs-host-minigame/xiaohongshu`：`createXiaohongshuHost`、`resolveXiaohongshuSafeArea`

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

- `parseTileMap`、`createTileMapData`、`loadTileMapSheets`、`TileMap2D`、`worldToCell`、`cellToWorld`、`getTile`、`setTile`、`clearTile`、`getMarker`、`getMarkers`、`isCellSolid`、`querySolidRects`、`resolveTileCollision`。

---

## 7. `@tinyfizz/fizzjs-navigation`

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-navigation@0.1.0
```

- `createAStarWorkspace`、`buildGridCostsFromMap`、`createGridNavigator`、`parseNavMesh`、`createNavMeshNavigator`（A* + Funnel）、`createGraphNavigator`。
