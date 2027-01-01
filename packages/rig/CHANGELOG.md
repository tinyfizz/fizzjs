# Changelog

All notable changes to `@tinyfizz/fizzjs-rig` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - Unreleased

### Changed
- Aligned `peerDependencies.fizzjs` to `>=0.10.0 <0.11.0` for FizzJS 0.10.0.

## [0.2.0] - 2026-12-29

### Added
- Allow custom controllers to select the pose or constraint phase. The default custom phase is constraint.
- Read signed playback time in milliseconds from `PosePlayer.clipTimeMs`. The clock continues across loop boundaries and returns `null` outside clip playback.

### Changed
- Reset spring offsets without disturbing other controllers and keep attachment ownership consistent after node removal.
- `createRigFromManifest()` throws on duplicate spring targets. Merge duplicate entries in `controllers.springs` so each bone has at most one spring.
- The returned `springs` dictionary has a null prototype. Use `Object.keys(springs)` to enumerate targets.

### Fixed
- Preserve offsets on invalid ticks and handle fractional and zero-duration clip boundaries consistently.
- Protect reassigned visuals and roll back attachments when rig creation fails.
- Exclude constraint offsets from blends, honor run head tilt and reject non-finite playback timing without interrupting a clip.
- Stabilize heavily damped springs and handle replacement bones and explicit blink targets.
- Stabilize registration during updates, isolate controller disposal failures and use public node order for outlines. Support FizzJS 0.9.x.
- Enforce single controller ownership and reapply only active offsets on mid-pose removal.
- Reject zero and non-finite clip speeds. Start reverse one-shots at the final frame, clamp playback at the endpoint and limit the blend duration to the available playback time.

## [0.1.0] - 2026-12-28

### Added
- Added `Bone2D` and `Rig2D` hierarchies with visual attachments, rest poses, and unified outlines.
- Added `PosePlayer`, `SpringFollow`, `LookAt2D`, and `BlinkController` for layered animation.
- Added walk, run, jump, and strike clip presets and `createRigFromManifest`.
- Added TypeScript declarations and headless tests.
