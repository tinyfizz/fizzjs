# @tinyfizz/fizzjs-navigation

Zero-DOM, contract-safe pathfinding and navigation runtime for **FizzJS**. Completes the offline-to-runtime loop for `fizzdev map compile` (Grid A*) and `fizzdev geometry compile` (NavMesh A* + Funnel smoothing), plus a generic weighted graph navigator for road networks and waypoint graphs.

## Features

- **Reusable TypedArray Grid A*** — `createAStarWorkspace(width, height)` uses `Uint32Array` generation stamping and a TypedArray binary heap for zero-allocation repeated queries, supporting 4-way and 8-way movement (`diagonal`, `allowCornerCutting`), deterministic tie-breaking, custom `edge` predicates, and `maxVisited` budgets.
- **TileMap Integration** — `buildGridCostsFromMap(map, options)` and `createGridNavigator(options)` consume `fizzdev map compile` `1.0` JSON or duck-typed `TileMapData` with dynamic cell cost/obstacle updates and world/cell coordinate conversion.
- **NavMesh A* + Funnel Smoothing** — `parseNavMesh(input, regionNameOrIndex)` and `createNavMeshNavigator(navMesh)` consume `fizzdev geometry compile` triangulated regions (`nav-collision.json`), run deterministic triangle-graph A*, support dynamic triangle costs/blocks, and pull tight shortest polylines with the Simple Stupid Funnel Algorithm (SSFA).
- **Generic Weighted Graph Search** — `createGraphNavigator(adapter)` runs deterministic A* or Dijkstra over any weighted graph adapter `{ getNeighbors(nodeId), heuristic?(a, b) }`.

## Install

Requires `fizzjs >=0.10.0 <0.11.0`.

```bash
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-navigation@0.1.0
```

## Quick Example

```js
import {
  createGridNavigator,
  parseNavMesh,
  createNavMeshNavigator,
  createGraphNavigator,
} from '@tinyfizz/fizzjs-navigation';

// 1. Grid A* (also accepts `map: compiledMapJson` from fizzdev map compile)
const gridNav = createGridNavigator({ width: 8, height: 6, tileWidth: 32, tileHeight: 32, diagonal: true });
gridNav.setCellBlocked(3, 2, true);
const gridPath = gridNav.findWorldPath(16, 16, 208, 144);

// 2. NavMesh A* + Funnel smoothing (also accepts nav-collision.json from fizzdev geometry compile)
const navMesh = parseNavMesh({
  id: 'arena',
  vertices: [[0, 0], [100, 0], [100, 100], [0, 100]],
  triangles: [{ id: 0, indices: [0, 1, 2] }, { id: 1, indices: [0, 2, 3] }],
});
const meshNav = createNavMeshNavigator(navMesh);
const meshPath = meshNav.findPath([10, 10], [90, 90]);

// 3. Generic weighted graph A* / Dijkstra
const adjacency = new Map([
  ['hub', [{ id: 'boss', cost: 5 }]],
  ['boss', []],
]);
const graphNav = createGraphNavigator({
  getNeighbors: (id) => adjacency.get(String(id)) ?? [],
});
const graphPath = graphNav.findPath('hub', 'boss');
```

## Host Compatibility

- **Web (`fizzjs/host/web`)**: Full support.
- **Headless (`fizzjs/host/headless`)**: Full deterministic support for Node.js tests and replay verification.
- **Minigame / Douyin Station (`@tinyfizz/fizzjs-host-minigame`)**: Pure JavaScript, zero-DOM, zero external dependencies.

## License

Apache-2.0 © TinyFizz
