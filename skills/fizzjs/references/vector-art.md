# Procedural vector art (`@tinyfizz/fizzjs-vector`)

Use `@tinyfizz/fizzjs-vector` when a game calls for deliberate cel-shaded, cozy vector, or monochrome manga artwork that is authored in code, hot-swapped by palette at runtime (day/night, seasons, team skins), or baked into crisp offscreen textures without external PNG pipelines.

All six entries use zero-DOM ESM. This candidate covers tested Chrome pixels and headless structure. Validate other hosts independently. Use `vector-svg` for standalone SVG generation. For `vector-baking`, provide evidence of `canvas2d` and `offscreen-canvas` before selecting the package.

Use compileVectorDocToSvg(doc, { idPrefix: 'preview', debugLandmarks: { centerX: 60, eyeY: 30 } }) for inspection. Keep part dimensions and pivots stable across styles. Test source-in for tones, source-atop for cel interiors, destination-in for masks, copy for same-size rebakes and any gradients used. Choose prebuilt assets up front when dynamic changes are unnecessary. Do not fall back after allocation or paint failure. Track the handle with scene.trackMount(handle) for each new mount and detach the corresponding sprite at unmount. For node lifetime use handle.sprite.track(handle). Do not dispose a borrowed view to release the texture.

Keep part pivots and sockets stable. The default `celVehicle` includes wheels. Author a separate chassis when animating individual wheels. Test light and dark backgrounds at the smallest delivery size.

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
2. **Render with guides**: Compile an inspection SVG via `compileVectorDocToSvg(doc, { idPrefix: 'preview', debugLandmarks: { centerX: 60, eyeY: 30 } })` (or bake in a headless browser canvas and capture a PNG screenshot).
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
wheel.sprite.track(wheel);
weatherPool.track(petal);
scene.add(rig, weatherPool, screenFx);
```


Cel children composite in order within the base fill alpha; missing or fully transparent fill hides them. Outlines and accents draw separately. SVG uses internal filter references; verify support in each consumer. For geometric clipping on a transparent base, use an explicit mask instead. Zero outline width omits affected ink strokes; a minimal-width stroke may have been visible before. SVG arc flags must be literal 0 or 1; special idPrefix values are encoded, so use generated IDs rather than old literal IDs. For rebake cleanup failures, onCleanupError receives an AggregateError with committed: true. Without a callback it is thrown; a throwing callback also results in a committed error. Do not retry as if the previous image were still active. A failed copy and rollback can leave pixels invalid. During onCleanupError, rebake and dispose on the same handle throw. Defer them until the call returns. ES2020 declarations expose errors and cause structurally. Runtime cleanup reporting still uses AggregateError. Arc arithmetic overflow fails validation before allocation.


Canvas renders SVG elliptical arcs with native ellipse or a transformed arc when available; otherwise it retains the previous cubic approximation. This can change edge and stroke pixels compared with the former cubic approximation. The public parseSvgPath output remains cubic; SVG retains the original path.

### Vector 0.2.0 improvements (0.1.0 limitations resolved)

- Shared 2D geometry primitives (`transformEllipseBounds`, affine transforms, `ringBounds`, `transformRing`, vector helpers, and Bezier evaluators) now import from `fizzjs/geometry`.
- Standard SVG whitespace (`[\t\n\r ]`) is enforced strictly; non-standard separators such as `U+00A0` are rejected before allocation.
- Positive arc radii below `1e-6` scale safely per SVG F.6.6 without collapsing into straight lines.
- Simultaneous draw/copy and `restore()` errors preserve the primary failure in an `AggregateError`.
- `screentoneRegion` computes exact rotated ellipse bounds on both Canvas and SVG backends.

For large assets, keep the screentone grid within 48 steps of its center on each axis. Choose a larger spacing for wider coverage. Limit curve and ellipse subdivisions to 65,536 steps and each ink stroke to 65,536 total sampling intervals.
