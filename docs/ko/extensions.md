# 공식 확장 패키지 가이드 (`@tinyfizz/fizzjs-*`)

FizzJS는 장르별 전용 기능과 지역 플랫폼 호스트 어댑터를 `@tinyfizz/fizzjs-*` 선택형 패키지로 분리합니다. 사용하지 않는 확장은 번들에 **0 B**만 추가됩니다. 7개 공식 확장 패키지는 모두 `fizzjs >=0.10.0 <0.11.0`을 요구하며, SDK 업그레이드 시 함께 업데이트해야 합니다.

| 패키지 | 버전 | 서브패스 | 요약 |
| :--- | :--- | :--- | :--- |
| **`@tinyfizz/fizzjs-motion`** | `0.3.0` | `.` | 해석적 스프링, 스쿼시 앤 스트레치, 절차적 대기 모션, 스프라이트 애니메이터, `Paperdoll2D` 슬롯 |
| **`@tinyfizz/fizzjs-effects`** | `0.4.0` | `.` | `HitStop`, `Trail2D`, `ScreenFX2D`, 안전한 `OffscreenMask`, `SpriteParticlePool`, `Shockwave2D`, `LiquidSurface2D`, `LightBurst2D`, `SpeedLines2D` |
| **`@tinyfizz/fizzjs-rig`** | `0.3.0` | `.` | 2D 뼈대 애니메이션 (`Rig2D`, `Bone2D`, `PosePlayer`, `createRigFromManifest`), 클립 프리셋, `SpringFollow`, `LookAt2D`, `BlinkController` |
| **`@tinyfizz/fizzjs-vector`** | `0.2.0` | `.`, `/organic`, `/anime`, `/nature`, `/props`, `/fx` | 제로 DOM 2D 벡터 IR, 오프스크린 Canvas 2D 베이킹, 독립 SVG 컴파일러 및 절차적 아트 생성기 |
| **`@tinyfizz/fizzjs-map`** | `0.1.0` | `.` | 제로 DOM 직교 `TileMap2D`, `Camera2D` 뷰포트 컬링, 16종 GID 변환, 동적 타일 변경, 마커 및 AABB 충돌 해결 |
| **`@tinyfizz/fizzjs-navigation`** | `0.1.0` | `.` | 제로 GC 그리드 A* (`createGridNavigator`), NavMesh A* + Funnel 경로 스무딩 (`createNavMeshNavigator`), 가중치 그래프 탐색 |
| **`@tinyfizz/fizzjs-host-minigame`** | `0.4.0` | `.`, `/douyin-station`, `/xiaohongshu` | WeChat (`wx`), Douyin (`tt`), TikTok (`TTMinis`), Kuaishou (`ks`), Alipay (`my`), Douyin Station (`dy`), Xiaohongshu 호스트 |

---

## 1. `@tinyfizz/fizzjs-motion`

```sh
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-motion@0.3.0
```

내보내기: `createSpringManager` / `SpringManager` / `SpringHandle`, `squashStretch`, `createMicroMotion` (`'breathe' | 'bob' | 'wobble' | 'tailWag' | 'blink'`), `SpriteAnimator`, `Paperdoll2D`.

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

내보내기: `createHitStop`, `Trail2D`, `ScreenFX2D`, `createOffscreenMask`, `SpriteParticlePool`(`burst`/`splash`/`steam`/`sparkle`/`clearParticles`), `Shockwave2D`(`clearRings`), `LiquidSurface2D`, `LightBurst2D`(`clearPulse`), `SpeedLines2D`(`clearLines`).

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

레이어 PNG 제작, 표정/모자 슬롯 교체, 스키마 검증은 **[2D 캐릭터 애니메이션](./character-animation.md)** 가이드를 참고하세요. 내보내기: `Rig2D`, `Bone2D`, `PosePlayer`, `createRigFromManifest`, `createWalkClip`, `createRunClip`, `createJumpClip`, `createStrikeClip`, `SpringFollow`, `LookAt2D`, `BlinkController`.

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

`fizzjs/geometry` 기반의 제로 DOM, 제로 `Path2D`, 제로 `ctx.clip()` 2D 벡터 베이킹 및 SVG 컴파일러입니다.

| 서브패스 | 주요 기능 |
| :--- | :--- |
| `@tinyfizz/fizzjs-vector` | Layer 1 IR, `bakeVectorDoc`, `createVectorSprite`, `compileVectorDocToSvg`, `validateVectorDoc`, 빌더 |
| `@tinyfizz/fizzjs-vector/organic` | 유기 곡선, 색조 램프, 2본 IK (`solveTwoBoneIK`, `spineEnvelope` 등) |
| `@tinyfizz/fizzjs-vector/anime` | 애니메이션/만화 캐릭터 파츠, 시드 헤어, VFX (`createBodyRig`, `hairBangs`, `hairFlow` 등) |
| `@tinyfizz/fizzjs-vector/nature` | 동물, 털, 식물, 지형 (`celCat`, `celTree`, `celCloud`, `celTerrain` 등) |
| `@tinyfizz/fizzjs-vector/props` | 건물, 탈것, 가구, 소품 (`celBox`, `celWheel`, `celBuilding`, `celVehicle` 등) |
| `@tinyfizz/fizzjs-vector/fx` | 날씨 효과 및 파티클 스탬프 (`celLightning`, `snowFlakeStamp`, `createStampDoc` 등) |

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
