# @tinyfizz/fizzjs-map

Zero-DOM, contract-safe orthogonal 2D tilemap runtime for **FizzJS**. Consumes `fizzdev map compile` schema `1.0` JSON directly and powers side-scrolling platformers, top-down tile games, and deterministic headless tests across Web, Headless, and Minigame hosts.

## Features

- **`parseTileMap(input)` & `createTileMapData(options)`** — Strict validation and normalization for `fizzdev map compile` `1.0` payloads and concise programmatic map construction.
- **`loadTileMapSheets(host, map)`** — Zero-DOM helper that decodes embedded tileset PNGs via `HostAdapter.createImage()`.
- **`TileMap2D extends Node2D`** — Orthogonal multi-layer tile renderer with `Camera2D`-aware viewport culling, per-layer visibility/opacity, sheet image registry, and all 16 Tiled GID flip/rotation flags via `ctx.transform`.
- **Dynamic tile mutation** — `getTile`, `setTile`, and `clearTile` update both rendering and transformed collision boxes in sync (ideal for breaking bricks, hitting question blocks, and collecting tile coins).
- **Platformer AABB collision** — `isCellSolid`, `querySolidRects`, and `resolveTileCollision` with separated X/Y resolution, `grounded` / `ceiling` / `wallLeft` / `wallRight` contact flags, hit tile cell reporting (`hitX` / `hitY` / `hits`), seam-safe corner epsilon, and one-way platform pass-through / drop-through.
- **Coordinate & marker helpers** — `worldToCell`, `cellToWorld`, `getWorldBounds`, `getMarker`, and `getMarkers`.

## Install

Requires `fizzjs >=0.10.0 <0.11.0`.

```bash
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-map@0.1.0
```

## Quick Example

```js
import {
  createTileMapData,
  loadTileMapSheets,
  TileMap2D,
} from '@tinyfizz/fizzjs-map';

const mapData = createTileMapData({
  width: 6,
  height: 4,
  tileWidth: 32,
  tileHeight: 32,
  solidGids: [1, 2],
  layers: [
    {
      name: 'ground',
      tiles: [
        [0, 0, 0, 0, 0, 0],
        [0, 0, 2, 0, 0, 0],
        [0, 0, 0, 0, 0, 0],
        [1, 1, 1, 1, 1, 1],
      ],
    },
  ],
  markers: [{ name: 'start', x: 32, y: 64 }],
});
const images = await loadTileMapSheets(app.host, mapData);
const tileMap = new TileMap2D({ map: mapData, images });
scene.add(tileMap);

const spawn = tileMap.getMarker('start') ?? { x: 32, y: 64 };
const player = { x: spawn.x, y: spawn.y, width: 24, height: 30 };

const hit = tileMap.resolveTileCollision(player, 4, 8, {
  oneWayLayers: ['platforms'],
});
player.x = hit.x;
player.y = hit.y;

if (hit.ceiling) {
  for (const contact of hit.hitY) {
    // React to head-bonking a brick or question block
    tileMap.clearTile(contact.layer, contact.col, contact.row);
  }
}
```

## Host Compatibility

- **Web (`fizzjs/host/web`)**: Full support.
- **Headless (`fizzjs/host/headless`)**: Full deterministic support for rendering ops and collision tests.
- **Minigame / Douyin Station (`@tinyfizz/fizzjs-host-minigame`)**: Zero-DOM, zero `Path2D` / `ctx.clip()` / `ctx.roundRect`, safe for all restricted Canvas 2D runtimes.

## License

Apache-2.0 © TinyFizz
