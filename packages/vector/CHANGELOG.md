# Changelog

All notable changes to `@tinyfizz/fizzjs-vector` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - Unreleased

### Changed
- Migrated shared 2D geometry primitives (rotated ellipse bounds, affine transforms, ring bounds, vector helpers, and Bezier evaluators) to `fizzjs/geometry` and updated peer range to `fizzjs >= 0.10.0 < 0.11.0`.

### Fixed
- Resume at the correct subpath origin after closepath and retain small arc sweeps. Bound scanline iterations and reject excessive sampling requests.
- Computed exact rotated ellipse bounds via `transformEllipseBounds` so `screentoneRegion` covers rotated ellipses evenly on both Canvas and SVG backends.
- Enforced strict SVG whitespace (`[\t\n\r ]`) in path parsing and validation, rejecting `U+00A0` and other non-standard separators before allocation.
- Scaled tiny positive elliptical arc radii (`< 1e-6`) safely per SVG F.6.6 instead of collapsing to straight lines.
- Preserved primary draw/copy/arc errors via `AggregateError` when `ctx.restore()` also throws.

## [0.1.0] - 2026-12-31

### Added
- Layer 1 safe-subset core (`@tinyfizz/fizzjs-vector`): zero-`Path2D` SVG path parser/tracer, Catmull-Rom variable-width G-pen ink ribbons, scanline concave/holed polygon hatching (`hachureFill`), deterministic manga screentone dots (`buildScreentoneDots`), zero-`ctx.clip()` Canvas 2D offscreen baker (`bakeVectorDoc`, `createVectorSprite`), standalone SVG compiler (`compileVectorDocToSvg`), and structural/token validator (`validateVectorDoc`).
- Layer 1.5 organic primitives (`@tinyfizz/fizzjs-vector/organic`): `deriveHueShiftedRamp`, analytic `solveTwoBoneIK`, `evalWidthProfile`, `pointsToSmoothPath`, `spineEnvelope`, `taperBlade`, `fluffContour`, and `radialCluster`.
- Layer 2 anime & manga components (`@tinyfizz/fizzjs-vector/anime`): head-height canonical `createBodyRig` (`chibi`, `moe`, `glamour`, `manga`), anatomical `animeTorso` (`bustForm` + `hipPelvisForm`), IK `animeLimb`, 6 sculpted `animeHand` gestures, `animeFoot`, multi-style facial features (`animeEye`, `animeEyebrow`, `animeNose`, `animeMouth`, `animeEar`), `hairClump`, `pleatedSkirt`, `clothFold`, and anime/manga VFX (`speechBubble`, `sparkleStar`, `rosePetal`, `heartPop`, `sweatDrop`, `angerVein`, `gloomLines`, `shockBolts`, `energySlashAura`, `foregroundEnergySlash`, `speedLinesVfx`).
- Layer 2 cel-shaded nature components (`@tinyfizz/fizzjs-vector/nature`): `ANIMAL_PALETTES`, `SEASON_PALETTES`, `celAnimalHead`, `animalPaw`, `animalTail`, `celCat`, `celTree`, `celFlower`, `celGrassTuft`, `celCloud`, `celRock`, and `celTerrain`.
- Layer 1.5/2 hard-surface props (`@tinyfizz/fizzjs-vector/props`): `PROP_PALETTES`, `celBox`, `bevelPanel` (zero-`roundRect`), `celCylinder`, `materialPattern`, `celRoof`, `celBuilding`, `celWheel`, `celVehicle`, `celContainer`, `celTool`, and `celFurniture`.
- Layer 1.5/2 weather & FX stamps (`@tinyfizz/fizzjs-vector/fx`): `WEATHER_PALETTES`, `jaggedPath`, `celSunMoon`, `celRainbow`, `celFogBand`, `celLightning`, `windRibbon`, `rainDropStamp`, `snowFlakeStamp`, `leafPetalStamp`, `flameStamp`, `smokePuffStamp`, `splashStamp`, `magicCircle`, and `createStampDoc`.
- Full TypeScript declarations, headless unit tests, and strict consumer verification.
- Seeded hair variation, split tips and flyaways. Zero outline widths omit strokes.
- Cel layers respect base fill alpha and keep child coordinates under ellipse rotation. SVG arc flags are strict and special ID prefixes are encoded.
- Cleanup failures after a successful rebake report `committed: true`. Defer further handle operations until `onCleanupError` returns.

### Vector 0.1.0 limitations tracked for 0.1.1

- Use standard SVG whitespace. Other separators such as U+00A0 can pass validation while SVG drops the path.
- A positive radius below `1e-6` can become a line on Canvas.
- If drawing or copying and `restore` both fail, the second error can hide the first.
- `screentoneRegion` can lose dots at both ends of a rotated ellipse on either backend. For a quarter turn, swap the radii and omit the rotation.
