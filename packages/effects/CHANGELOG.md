# Changelog

All notable changes to **`@tinyfizz/fizzjs-effects`** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.0] - Unreleased

### Changed
- Aligned `peerDependencies.fizzjs` to `>=0.10.0 <0.11.0` for FizzJS 0.10.0.

## [0.3.0] - 2026-12-29

### Fixed
- Respect particle color overrides and zero speed-line strength. Guard ray and segment counts against non-finite values.
- Keep particle and shockwave lifetimes finite and prevent invalid drag from corrupting fractional updates.
- Resize liquid masks with their surfaces, preserve inherited opacity and rebuild speed lines when their count changes.

### Changed
- Restore hit stop on failed live ticks. Retry failed mask allocation and release other resources even when disposal throws.
- Use public node properties and the createMask option for liquid surfaces. Restore Canvas state after failed masks and particle draws.
- Added capability metadata and bounded the FizzJS peer range to 0.9.x.
- Isolate particle streams and keep gameplay speed changes across hit stop. Use the public createMask option.

## [0.2.0] - 2026-12-27

### Added
- **`SpriteParticlePool extends Node2D`**: Zero-GC fixed-capacity textured/glowing particle pool with deterministic `rng`, `app.timeScale` / `HitStop` sync, `'source-over' | 'lighter'` blend modes, positive/negative `gravity`, `drag`, `startScale -> endScale`, `startAlpha -> endAlpha` (`fadeIn`), rotation/angular velocity, fake-3D `flip3d` tumbling, soft radial-dot fallback, and `emit()`, `burst()`, `splash()`, `steam()`, `sparkle()` presets.
- **`Shockwave2D extends Node2D`**: Zero-GC expanding ring pool with 3-pass outer-bloom/inner-core glow (`glow`), `linear` / `quadOut` / `cubicOut` / `expoOut` easings, width & alpha decay, and `'lighter'` blend support.
- **`LiquidSurface2D extends Node2D`**: Multi-layer cup/vessel liquid surface masked via `createOffscreenMask` (`destination-in`, zero `ctx.clip()`), featuring cylindrical 3D `volumeShade`, `meniscusDepth` rim sheen, rising micro-bubbles, multi-frequency sine waves, smooth `setFill(ratio)`, damped `splash(impulse)` & `tilt(angle)` slosh physics, and `setLayers(layers)`.
- **`LightBurst2D extends Node2D`**: Counter-rotating dual-layer radial starburst glow with overexposed core (`pulse(strength, decay)`).
- **`SpeedLines2D extends Node2D`**: Full-viewport comic impact speed lines overlay for `HitStop` / fever bursts (`trigger(durationMs, strength, color)`).
- **`Trail2D` Enhancement**: Added dual-pass glowing energy ribbon rendering (`glow` + `coreColor`).
- **Types & Tests**: Added `packages/effects/tests/vfx-primitives.test.js` and updated `src/index.d.ts` and `README.md`.

## [0.1.0] - 2026-12-27

### Added
- Initial release with arbitrated `createHitStop(app)`, zero-GC `Trail2D`, `ScreenFX2D` overlay, and `createOffscreenMask(host, w, h)` (zero-DOM, zero `ctx.clip()`).
