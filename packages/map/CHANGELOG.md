# Changelog

All notable changes to **`@tinyfizz/fizzjs-map`** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2027-01-02

### Added
- Initial release of `@tinyfizz/fizzjs-map` for FizzJS `0.10.x`.
- `parseTileMap()` and `createTileMapData()` for validating and normalizing `fizzdev map compile` schema `1.0` maps as well as programmatic maps.
- `loadTileMapSheets(host, map)` zero-DOM helper for loading embedded base64 PNG sheets via `HostAdapter.createImage()`.
- `TileMap2D extends Node2D` with `Camera2D`-aware viewport culling, multi-layer visibility/opacity, sheet image registry, and all 16 Tiled GID flip/rotation flag transforms.
- Coordinate helpers (`worldToCell`, `cellToWorld`, `getWorldBounds`), dynamic tile mutation (`getTile`, `setTile`, `clearTile`), and marker queries (`getMarker`, `getMarkers`).
- Platformer AABB collision helpers (`isCellSolid`, `querySolidRects`, `resolveTileCollision`) with separated X/Y axis resolution, contact flags, hit tile cell reporting, and one-way platform support.
