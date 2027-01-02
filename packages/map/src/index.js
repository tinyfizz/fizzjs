// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export {
  GID_FLIP_H,
  GID_FLIP_V,
  GID_FLIP_D,
  GID_ROT_HEX120,
  GID_MASK,
  decodeRawGid,
  encodeRawGid,
  tileFlagsToMatrix,
  transformTilePoint,
  transformTileCollisionRect,
} from './gid.js';

export {
  MAP_SCHEMA_VERSION,
  parseTileMap,
  createTileMapData,
  loadTileMapSheets,
  worldToCell,
  cellToWorld,
  getWorldBounds,
  getTile,
  setTile,
  clearTile,
  getMarker,
  getMarkers,
} from './data.js';

export {
  isCellSolid,
  querySolidRects,
  resolveTileCollision,
} from './collision.js';

export { TileMap2D } from './tile-map.js';
