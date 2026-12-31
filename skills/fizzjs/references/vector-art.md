# Procedural vector art (`@tinyfizz/fizzjs-vector`)

Use `@tinyfizz/fizzjs-vector` when a game calls for deliberate cel-shaded, cozy vector, or monochrome manga artwork that is authored in code, hot-swapped by palette at runtime (day/night, seasons, team skins), or baked into crisp offscreen textures without external PNG pipelines.

All six subpaths are contract-safe zero-DOM ESM modules (`web`, `headless`, `minigame` / Douyin Station): they never touch `window`, `document`, `Path2D`, `ctx.roundRect`, or `ctx.clip()`.

## Style boundaries: PNG sprites vs. `@tinyfizz/fizzjs-vector`

- **Preloaded transparent PNGs** (`references/character-art.md`): Choose for painterly, hand-illustrated, or externally painted character sheets.
- **`@tinyfizz/fizzjs-vector`**: Choose when the art direction is intentionally cel-shaded anime, cozy vector, hard-surface props, or monochrome shonen manga, or when runtime palette swaps (`cozyDay` / `cozyNight`, `spring` / `sakura` / `autumn`, `mangaBw`) and zero-asset single-file bundles matter.
- **Avoid per-frame vector redraws**: Always bake documents once into an offscreen canvas (`createVectorSprite` or `bakeVectorDoc`) and animate the resulting `Sprite` via `Rig2D`, `TweenManager`, or `SpriteParticlePool`.

## Six subpaths at a glance

| Subpath | Layer | Primary exports |
| :--- | :--- | :--- |
| `@tinyfizz/fizzjs-vector` | Layer 1 Core | `bakeVectorDoc`, `createVectorSprite`, `compileVectorDocToSvg`, `validateVectorDoc`, `parseSvgPath`, `buildInkPolygon`, `hachureFill`, `buildScreentoneDots`, `celShape`, `inkStroke`, `mirrorGroup`, `outlineGroup`, `hatchRegion`, `screentoneRegion`, `softGlow`, `tintedOutline` |
| `@tinyfizz/fizzjs-vector/organic` | Layer 1.5 Organic | `deriveHueShiftedRamp`, `solveTwoBoneIK`, `evalWidthProfile`, `pointsToSmoothPath`, `spineEnvelope`, `taperBlade`, `fluffContour`, `radialCluster` |
| `@tinyfizz/fizzjs-vector/anime` | Layer 2 Anime & Manga | `createBodyRig`, `BODY_PRESETS`, `ANIME_PALETTES`, `animeTorso`, `bustForm`, `hipPelvisForm`, `animeLimb`, `animeHand`, `animeFoot`, `animeHead`, `animeEye`, `animeEyebrow`, `animeNose`, `animeMouth`, `animeEar`, `hairClump`, `hairBangs`, `hairFlow`, `hairAhoge`, `pleatedSkirt`, `clothFold`, VFX (`speechBubble`, `sparkleStar`, `rosePetal`, `heartPop`, `sweatDrop`, `angerVein`, `gloomLines`, `shockBolts`, `energySlashAura`, `speedLinesVfx`) |
| `@tinyfizz/fizzjs-vector/nature` | Layer 2 Nature | `ANIMAL_PALETTES`, `SEASON_PALETTES`, `celAnimalHead`, `animalPaw`, `animalTail`, `furTuft`, `fluffyEar`, `fluffyTail`, `celCat`, `celTree`, `celFlower`, `celGrassTuft`, `celCloud`, `celRock`, `celTerrain` |
| `@tinyfizz/fizzjs-vector/props` | Layer 1.5/2 Props | `PROP_PALETTES`, `celBox`, `bevelPanel`, `celCylinder`, `materialPattern`, `celRoof`, `celBuilding`, `celWheel`, `celVehicle`, `celContainer`, `celTool`, `celFurniture` |
| `@tinyfizz/fizzjs-vector/fx` | Layer 1.5/2 Weather & Stamps | `WEATHER_PALETTES`, `jaggedPath`, `celSunMoon`, `celRainbow`, `celFogBand`, `celLightning`, `windRibbon`, `rainDropStamp`, `snowFlakeStamp`, `leafPetalStamp`, `flameStamp`, `smokePuffStamp`, `splashStamp`, `magicCircle`, `createStampDoc` |

For seeded hair, use `hairBangs` / `hairFlow` (`{ variation: 0.8, splitTips: 0.6, flyaways: 4, seed: 31 }`). Variation and split depth range from 0 to 1. Extra strands round to 0–12 independently of `wisps`. All three default to zero to preserve existing art. The local seed accepts numbers or strings and defaults to 9.

## `Render → Inspect → Refine` workflow

Procedural vector art should never be shipped blind. Follow a tight visual review loop:

1. **Validate IR first**: Run `validateVectorDoc(doc)` in Node to catch malformed paths, missing palette `$token` references, or non-finite coordinates before rendering.
2. **Render with guides**: Compile an inspection SVG via `compileVectorDocToSvg(doc, { guides: true })` (or bake in a headless browser canvas and capture a PNG screenshot).
3. **Inspect visually**: Open the rendered image and check silhouette clarity, pivot alignment, outline weight consistency, cel shadow direction, and palette contrast across every target theme (e.g., `cozyDay`, `cozyNight`, `mangaBw`).
4. **Refine parameters**: Adjust `viewBox`, `pivot`, `outlineWidth`, `hatch`, or `$token` overrides rather than patching raw pixels, then re-render and verify.

## Composing with `Rig2D`, `SpriteParticlePool`, and `ScreenFX2D`

Bake each articulated part or particle stamp once at scene setup, attach parts to `Rig2D` bones, and call `handle.rebake({ paletteOverrides })` when switching day/night, season, or manga themes:

```js
import { bakeVectorDoc, createVectorSprite } from '@tinyfizz/fizzjs-vector';
import { PROP_PALETTES, celWheel } from '@tinyfizz/fizzjs-vector/props';
import { createStampDoc, leafPetalStamp } from '@tinyfizz/fizzjs-vector/fx';
import { Rig2D } from '@tinyfizz/fizzjs-rig';
import { SpriteParticlePool, ScreenFX2D } from '@tinyfizz/fizzjs-effects';

// Articulated wheel baked once and mounted on a Rig2D bone
const wheel = createVectorSprite(app.host, {
  viewBox: [120, 120],
  pivot: [60, 60],
  palette: PROP_PALETTES.cozyDay,
  layers: [celWheel({ cx: 60, cy: 60, radius: 44, spokes: 6 })],
}, { scale: 2 });
const rig = new Rig2D({ bones: [{ name: 'root', children: [{ name: 'wheel', x: 0, y: 0 }] }] });
rig.attach('wheel', wheel.sprite);

// Weather particle stamp baked once for SpriteParticlePool + lightning flash
const petal = bakeVectorDoc(app.host, createStampDoc(leafPetalStamp({ kind: 'sakura' }), { size: 48 }), { scale: 2 });
const weatherPool = new SpriteParticlePool({ max: 96, texture: petal.canvas });
const screenFx = new ScreenFX2D();
scene.add(rig, weatherPool, screenFx);
```
