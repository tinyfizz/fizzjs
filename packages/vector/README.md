# @tinyfizz/fizzjs-vector

A zero-DOM, zero-`Path2D`, zero-`ctx.clip()` 2D vector baking, cel-shading, manga hatching, anatomical anime/manga character, and cel-shaded nature toolkit for **FizzJS**.

Every component compiles into the same **Layer 1 Safe-Subset JSON IR** (`group`, `path`, `ellipse`, `ink`, `cel`, `mask`, `hatch`, `screentone`) with `$token` palette indirection, and supports two output paths. Antialiasing, gradients and clipping can differ.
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

Requires `fizzjs >=0.10.0 <0.11.0`.

```bash
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-vector@0.2.0
```

Use 1–65,536 steps per flattened curve or ellipse. Ink strokes allow up to 65,536 sampling intervals in total. Excessive requests throw `RangeError` in the sampling helpers. Keep source artwork small enough for the target host. The screentone grid extends 48 steps per axis from the center. Increase spacing for larger shapes.

## Host Compatibility

Web Canvas 2D was tested in Chrome. Headless records structure only, including radial paint intent. Mini-game runtimes and hosted cards require independent pixel and resource checks. Choose prebuilt images before initialization when static artwork is sufficient. Never switch renderers after an error.

- Supply a factory for independent, writable 2D surfaces even with a borrowed target. Require working transforms, save/restore, clear and drawImage. Test source-in (dots), source-atop (cel interiors), destination-in (mask), copy (same-size rebake), and each gradient method used. Use #RGB or #RRGGBB for gradient stops with separate opacity. Unsupported operations can throw. Mode readback alone cannot verify rendering.
- Canvas renders SVG elliptical arcs with native ellipse or a transformed arc when available; otherwise it retains the previous cubic approximation. This can change edge and stroke pixels compared with the former cubic approximation. The public parseSvgPath output remains cubic; SVG retains the original path.
- Group alpha applies once to the complete group. Zero skips drawing and one paints directly. Each active translucent group, cel, mask or tone adds a full-size scratch surface. Budget 4 × pixel width × pixel height bytes per RGBA8 surface before backend overhead. Bake on change.
- Direct bake owns its result unless targetCanvas is supplied. The target is borrowed, resized and cleared. Use a clean unclipped surface. Failed direct writes may change it. Dispose owned results when done.
- Only the sprite handle owns its texture. Its baked and rebake results are borrowed views with inert disposal. Treat inputs and views as read-only. Same-size updates stage and back up before copying into the original texture. Resizing swaps canvases. On failure retry with the last committed inputs. Require reliable copy and rollback. A double failure raises AggregateError and the host cannot guarantee pixel recovery. Handle disposal is terminal and idempotent.
- Pass base to celShape, points to inkStroke and shape to hatchRegion and screentoneRegion. Supply palette entries for tokens including the default $line where used. Validation checks structure, numeric domains and path arguments before Canvas or SVG consumption. Use explicit numeric arc flags separated by whitespace or commas. Validation does not check every CSS color, bound input complexity or certify host support. Use trusted, finite documents and positive scales. For reproducible SVG IDs pass idPrefix. Use debugLandmarks for guides.

## Quick Example

```js
import { createVectorSprite } from '@tinyfizz/fizzjs-vector';
import { ANIME_PALETTES, animeEye, animeMouth } from '@tinyfizz/fizzjs-vector/anime';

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
handle.sprite.track(handle);

// Hot-swap palette at runtime without rebuilding geometry
handle.rebake({ paletteOverrides: ANIME_PALETTES.sakura });
```

## Rendering and rebaking

Cel children composite in order within the base fill alpha; missing or fully transparent fill hides them. Outlines and accents draw separately. SVG uses internal filter references; verify support in each consumer. For geometric clipping on a transparent base, use an explicit mask instead. Zero outline width omits affected ink strokes; a minimal-width stroke may have been visible before. SVG arc flags must be literal 0 or 1; special idPrefix values are encoded, so use generated IDs rather than old literal IDs. For rebake cleanup failures, onCleanupError receives an AggregateError with committed: true. Without a callback it is thrown; a throwing callback also results in a committed error. Do not retry as if the previous image were still active. A failed copy and rollback can leave pixels invalid. During onCleanupError, rebake and dispose on the same handle throw. Defer them until the call returns. ES2020 declarations expose errors and cause structurally. Runtime cleanup reporting still uses AggregateError. Arc arithmetic overflow fails validation before allocation.

### Vector 0.2.0 improvements

- Consumes `fizzjs/geometry` (`fizzjs >= 0.10.0 < 0.11.0`) for rotated ellipse bounds, affine transforms, ring bounds, vector math, and Bezier evaluation.
- Resolves all four 0.1.0 limitations: strict SVG whitespace validation, SVG F.6.6 tiny positive arc radius scaling, primary error preservation on simultaneous draw/copy + `restore()` failures, and exact rotated ellipse `screentoneRegion` bounds on both Canvas and SVG backends.

## License

Apache-2.0 © TinyFizz
