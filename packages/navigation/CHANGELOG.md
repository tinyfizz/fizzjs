# Changelog

All notable changes to **`@tinyfizz/fizzjs-navigation`** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2027-01-02

### Added
- Initial release of `@tinyfizz/fizzjs-navigation` for FizzJS `0.10.x`.
- Reusable TypedArray Grid A* / Dijkstra workspace (`createAStarWorkspace`) with `Uint32Array` generation stamping, TypedArray binary heap, 4-way and 8-way movement, corner-cutting control, deterministic tie-breaking, edge predicates, and `maxVisited` budgets.
- `buildGridCostsFromMap()` and `createGridNavigator()` for building and mutating cost grids directly from `fizzdev map compile` `1.0` JSON or duck-typed `TileMapData` with world/cell coordinate conversion.
- `parseNavMesh()` and `createNavMeshNavigator()` for consuming `fizzdev geometry compile` NavMesh regions, performing triangle-graph A*, dynamic triangle cost/block toggles, and Simple Stupid Funnel Algorithm (SSFA) path smoothing.
- `createGraphNavigator()` for deterministic A* / Dijkstra shortest-path queries over arbitrary weighted graphs.
