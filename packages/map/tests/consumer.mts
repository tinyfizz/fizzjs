// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createApp } from 'fizzjs/core';
import { Scene2D } from 'fizzjs/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';
import {
  MAP_SCHEMA_VERSION,
  TileMap2D,
  createTileMapData,
  decodeRawGid,
  encodeRawGid,
  loadTileMapSheets,
  parseTileMap,
  resolveTileCollision,
  type TileCollisionResult,
  type TileMapData,
} from '@tinyfizz/fizzjs-map';

const host = createHeadlessHost({ width: 320, height: 240, dpr: 1 });
const app = createApp({ host, designWidth: 320, designHeight: 240 });
const scene = new Scene2D();

const mapData: TileMapData = createTileMapData({
  width: 4,
  height: 4,
  tileWidth: 32,
  tileHeight: 32,
  solidGids: [1],
  layers: [{ name: 'ground', tiles: new Array(16).fill(0) }],
  markers: { start: { x: 16, y: 16 } },
});

const parsed: TileMapData = parseTileMap({
  ...mapData,
  schemaVersion: MAP_SCHEMA_VERSION,
});

const raw: number = encodeRawGid(1, 8);
const decoded = decodeRawGid(raw);
void decoded.flipH;

const tileMap = new TileMap2D({ map: parsed });
tileMap.setTile('ground', 0, 3, 1);
const hit: TileCollisionResult = resolveTileCollision(
  parsed,
  { x: 0, y: 60, width: 24, height: 30 },
  0,
  10,
);
void hit.grounded;
void loadTileMapSheets(host, parsed);

scene.add(tileMap);
app.mount(scene);
app.destroy();
