# Changelog

All notable changes to `@tinyfizz/fizzjs-motion` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - Unreleased

### Changed
- Aligned `peerDependencies.fizzjs` to `>=0.10.0 <0.11.0` for FizzJS 0.10.0.

## [0.2.0] - 2026-12-29

### Fixed
- Preserve reassigned slots during pointer cancellation and allow playback of clips with an empty string key.
- Preserve fractional frame timing over long sprite loops.
- Handle missing motion targets safely and preserve horizontal scale when resetting a blink.
- Ignore invalid time deltas and guard spring and sprite updates against non-finite values.

### Changed
- Preserve both paperdoll slots when an attempted cross-app transfer fails.
- Use the public destroyed flag when tracking animation targets.
- Added capability metadata and bounded the FizzJS peer range to 0.9.x.
- Declare per-entry ownership and verification environments.

## [0.1.0] - 2026-12-27

### Added
- Initial package with `SpringManager`, `createSpringManager`, `squashStretch`, and `createMicroMotion`.
- Added `SpriteAnimator` and `Paperdoll2D` for sprite animation and layered character outfits.
