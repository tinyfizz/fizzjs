# Changelog

All notable changes to `@tinyfizz/fizzjs-host-minigame` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.0] - Unreleased

### Changed
- Aligned `peerDependencies.fizzjs` to `>=0.10.0 <0.11.0` for FizzJS 0.10.0.

### Fixed
- Corrected the Xiaohongshu compatibility diagnostic for the 0.10.x SDK line.

## [0.3.0] - 2026-12-31

### Added
- `./xiaohongshu` provides `createXiaohongshuHost` and `resolveXiaohongshuSafeArea` for WebView mini tools. Use fizzjs 0.9.1 for WebHost safe areas. Coverage is simulated. Earlier WebHost versions are rejected when creating the host.

## [0.2.0] - 2026-12-29

### Fixed
- Detach retained safe-area callbacks, preserve partial resize metrics, stop pause-only audio and finish input cleanup when a subscriber throws.
- Reuse idle native sound effects, isolate delayed stops and continue playback when native cleanup throws.
- Forward Station audio interruptions, track pointers with omitted IDs and cancel bridge frames individually.
- Keep audio slots consistent across failed playback and track changes. Scale Station DOM input to the viewport and release outside pointers. Preserve valid bounds on partial resizes.

### Changed
- Standardized callback and options parameter names while keeping public commands unchanged.
- Added capability metadata and bounded the FizzJS peer range to 0.9.x.
- Separate station and minigame requirements. Surface storage write failures and distinguish temporary fallback.
- Select native or DOM input with `inputMode` on Station. Keep bridge dimensions stable when the render DPR is capped.
- Roll back partial subscriptions, finish cleanup after teardown errors and preserve empty strings in native saves.

## [0.1.0] - 2026-12-27

### Added
- Initial package with `createMinigameHost` for WeChat, Douyin, TTMinis, Kuaishou, and Alipay minigame runtimes.
- Added the `douyin-station` entry point with `createDouyinStationHost` and `createStationBridgeHost`.
- Added image export support for the minigame and Douyin Station hosts.
