# @tinyfizz/fizzjs-vector

A zero-DOM, zero-`Path2D`, zero-`ctx.clip()` 2D vector baking, cel-shading, manga hatching, anatomical anime/manga character, and cel-shaded nature toolkit for **FizzJS**.

Every component compiles into the same **Layer 1 Safe-Subset JSON IR** (`group`, `path`, `ellipse`, `ink`, `cel`, `mask`, `hatch`, `screentone`) with `$token` palette indirection, and renders identically through:
- **Canvas 2D Offscreen Baker (`bakeVectorDoc`, `createVectorSprite`)**: Uses `host.createOffscreenCanvas(w, h)` and `source-atop` / `destination-in` compositing for runtime palette swaps and direct `Rig2D` attachment with zero per-frame path redraw cost.
- **SVG Compiler (`compileVectorDocToSvg`)**: Outputs standalone SVG with optional landmark guides for build-time PNG baking and visual inspection.

## Subpath Exports

| Subpath | Contents |
| :--- | :--- |
| `@tinyfizz/fizzjs-vector` | Layer 1 renderer (`bakeVectorDoc`, `createVectorSprite`, `compileVectorDocToSvg`), `validateVectorDoc`, `parseSvgPath`, `buildInkPolygon`, `hachureFill`, `buildScreentoneDots`, and semantic builders (`celShape`, `inkStroke`, `mirrorGroup`, `outlineGroup`, `hatchRegion`, `screentoneRegion`, `softGlow`, `tintedOutline`). |
| `@tinyfizz/fizzjs-vector/organic` | Layer 1.5 universal organic primitives: `deriveHueShiftedRamp`, `solveTwoBoneIK`, `evalWidthProfile`, `pointsToSmoothPath`, `spineEnvelope`, `taperBlade`, `fluffContour`, `radialCluster`. |
| `@tinyfizz/fizzjs-vector/anime` | Layer 2 cel-shaded anime & monochrome shonen manga components: `createBodyRig` (with contrapposto `spineBend`/`shoulderTilt`/`hipTilt`), `BODY_PRESETS`, `ANIME_PALETTES`, `animeTorso`, `bustForm`, `hipPelvisForm`, `animeLimb`, `animeHand`, `animeFoot`, `animeHead`, `animeEye`, `animeEyebrow`, `animeNose`, `animeMouth`, `animeEar`, `hairClump`, `hairBangs`, `hairFlow`, `hairAhoge`, `pleatedSkirt`, `clothFold`, and VFX (`speechBubble`, `sparkleStar`, `rosePetal`, `heartPop`, `sweatDrop`, `angerVein`, `gloomLines`, `shockBolts`, `energySlashAura`, `speedLinesVfx`). |
| `@tinyfizz/fizzjs-vector/nature` | Layer 2 cel-shaded animals, fur, plants, and terrain: `ANIMAL_PALETTES`, `SEASON_PALETTES`, `celAnimalHead`, `animalPaw`, `animalTail`, `furTuft`, `fluffyEar`, `fluffyTail`, `celCat`, `celTree`, `celFlower`, `celGrassTuft`, `celCloud`, `celRock`, `celTerrain`. |
| `@tinyfizz/fizzjs-vector/props` | Layer 1.5 hard-surface primitives (`celBox`, `bevelPanel`, `celCylinder`, `materialPattern`, `PROP_PALETTES`) and Layer 2 man-made assemblies (`celRoof`, `celBuilding`, `celWheel`, `celVehicle`, `celContainer`, `celTool`, `celFurniture`). |
| `@tinyfizz/fizzjs-vector/fx` | Layer 1.5 `jaggedPath` plus Layer 2 weather, atmosphere, and particle stamp factories (`WEATHER_PALETTES`, `celSunMoon`, `celRainbow`, `celFogBand`, `celLightning`, `windRibbon`, `rainDropStamp`, `snowFlakeStamp`, `leafPetalStamp`, `flameStamp`, `smokePuffStamp`, `splashStamp`, `magicCircle`, `createStampDoc`) designed to bake once and feed `@tinyfizz/fizzjs-effects` `SpriteParticlePool`. |

For seeded hair, use `hairBangs` / `hairFlow` (`{ variation: 0.8, splitTips: 0.6, flyaways: 4, seed: 31 }`). Variation and split depth range from 0 to 1. Extra strands round to 0–12 independently of `wisps`. All three default to zero to preserve existing art. The local seed accepts numbers or strings and defaults to 9.

## Install

```bash
npm install fizzjs @tinyfizz/fizzjs-vector
```

## Host Compatibility

All six subpaths are contract-safe and work on `web`, `headless`, and `minigame` (`wx`, `tt`, `dy`, `ks`, `my`) hosts. They never access `window`, `document`, `Path2D`, `roundRect`, `ctx.clip()`, or unsupported blend modes.

## Quick Example

```js
import { createVectorSprite } from '@tinyfizz/fizzjs-vector';
import { ANIME_PALETTES, createBodyRig, animeEye, animeMouth } from '@tinyfizz/fizzjs-vector/anime';

const rig = createBodyRig({ preset: 'moe', headHeight: 64, weight: 0 });
const doc = {
  viewBox: [220, 240],
  pivot: [110, 186],
  palette: ANIME_PALETTES.midnight,
  layers: [
    animeEye({ cx: 86, cy: 120, side: -1, style: 'moe' }),
    animeEye({ cx: 134, cy: 120, side: 1, style: 'moe' }),
    animeMouth({ cx: 110, cy: 154, expression: 'happy' }),
  ],
};

const handle = createVectorSprite(app.host, doc, { scale: 2 });
scene.add(handle.sprite);

// Hot-swap palette at runtime without rebuilding geometry
handle.rebake({ paletteOverrides: ANIME_PALETTES.sakura });
```

## License

Apache-2.0 © TinyFizz
