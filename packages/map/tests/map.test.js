// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createApp } from 'fizzjs/core';
import { Node2D, Scene2D } from 'fizzjs/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';
import {
  GID_FLIP_D,
  GID_FLIP_H,
  GID_FLIP_V,
  GID_MASK,
  GID_ROT_HEX120,
  MAP_SCHEMA_VERSION,
  TileMap2D,
  cellToWorld,
  clearTile,
  createTileMapData,
  decodeRawGid,
  encodeRawGid,
  getMarker,
  getMarkers,
  getTile,
  getWorldBounds,
  isCellSolid,
  loadTileMapSheets,
  parseTileMap,
  querySolidRects,
  resolveTileCollision,
  setTile,
  tileFlagsToMatrix,
  transformTileCollisionRect,
  transformTilePoint,
  worldToCell,
} from '@tinyfizz/fizzjs-map';

function makeCompiledMapFixture() {
  // Matches exact output shape of `fizzdev map compile` schema 1.0
  const halfBox = [0, 0, 16, 12];
  const fullBox = [0, 0, 32, 32];
  const tiles = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      if (row === 3) {
        tiles.push({
          raw: 1,
          gid: 1,
          flags: 0,
          sheet: 0,
          local: 0,
          boxes: [fullBox],
        });
      } else if (row === 1 && col === 2) {
        const flags = 10; // flipH | flipD (90 deg CW)
        const raw = encodeRawGid(2, flags);
        tiles.push({
          raw,
          gid: 2,
          flags,
          sheet: 0,
          local: 1,
          boxes: [transformTileCollisionRect(halfBox, flags, 32, 32)],
        });
      } else {
        tiles.push({ raw: 0, gid: 0, flags: 0 });
      }
    }
  }

  return {
    schemaVersion: MAP_SCHEMA_VERSION,
    unit: 'design-px',
    origin: [16, 16],
    tileWidth: 32,
    tileHeight: 32,
    width: 6,
    height: 4,
    sheets: [
      {
        firstgid: 1,
        count: 4,
        name: 'world',
        image: 'world.png',
        imageWidth: 128,
        imageHeight: 32,
        sha256: '0000000000000000000000000000000000000000000000000000000000000000',
        bytes: 68,
        collisions: {
          0: [fullBox],
          1: [halfBox],
        },
        png: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      },
    ],
    layers: [
      { name: 'ground', tiles },
    ],
    markers: {
      start: { id: 1, x: 48, y: 96, cell: 13 },
      goal: { id: 2, x: 176, y: 96, cell: 17 },
    },
  };
}

describe('@tinyfizz/fizzjs-map schema validation and GID math', () => {
  it('validates schema errors strictly', () => {
    const base = makeCompiledMapFixture();
    assert.throws(() => parseTileMap(null), TypeError);
    assert.throws(() => parseTileMap({ ...base, schemaVersion: '2.0' }), /schemaVersion/);
    assert.throws(() => parseTileMap({ ...base, unit: 'meters' }), /unit/);
    assert.throws(() => parseTileMap({ ...base, width: 0 }), /width/);
    assert.throws(() => parseTileMap({ ...base, origin: [1] }), /origin/);
    assert.throws(() => parseTileMap({ ...base, sheets: [{ firstgid: 1, count: 2 }, { firstgid: 2, count: 2 }] }), /firstgid/);
    assert.throws(() => parseTileMap({
      ...base,
      layers: [{ name: 'ground', tiles: [0] }],
    }), /requires 24 tiles/);
    assert.throws(() => parseTileMap({
      ...base,
      layers: [base.layers[0], { ...base.layers[0] }],
    }), /Duplicate layer name/);
    assert.throws(() => parseTileMap({
      ...base,
      layers: [{ ...base.layers[0], opacity: 2 }],
    }), /Invalid opacity/);
    assert.throws(() => parseTileMap({
      ...base,
      layers: [{ name: 'bad', tiles: new Array(24).fill(99) }],
    }), /no matching tileset/);
    assert.throws(() => decodeRawGid(-1), RangeError);
    assert.throws(() => decodeRawGid(0x100000000), RangeError);
  });

  it('decodes, encodes, and transforms all 16 Tiled GID flag combinations', () => {
    const rect = [2, 4, 10, 6];
    for (let flags = 0; flags < 16; flags++) {
      const raw = encodeRawGid(3, flags);
      const decoded = decodeRawGid(raw);
      assert.equal(decoded.gid, 3);
      assert.equal(decoded.flags, flags);
      assert.equal(decoded.flipH, Boolean(raw & GID_FLIP_H));
      assert.equal(decoded.flipV, Boolean(raw & GID_FLIP_V));
      assert.equal(decoded.flipD, Boolean(raw & GID_FLIP_D));
      assert.equal(decoded.hex120, Boolean(raw & GID_ROT_HEX120));
      assert.equal(raw & GID_MASK, 3);

      const matrix = tileFlagsToMatrix(flags, 32, 32);
      assert.equal(matrix.length, 6);
      const [px, py] = transformTilePoint([2, 4], flags, 32, 32);
      assert.ok(px >= 0 && px <= 32 && py >= 0 && py <= 32);

      const transformed = transformTileCollisionRect(rect, flags, 32, 32);
      assert.ok(transformed[0] >= 0 && transformed[1] >= 0);
      assert.ok(transformed[0] + transformed[2] <= 32);
      assert.ok(transformed[1] + transformed[3] <= 32);
      // Diagonal swap transposes width and height
      if (flags & 2) {
        assert.equal(transformed[2], 6);
        assert.equal(transformed[3], 10);
      } else {
        assert.equal(transformed[2], 10);
        assert.equal(transformed[3], 6);
      }
    }
  });
});

describe('@tinyfizz/fizzjs-map fizzdev 1.0 compatibility and rendering', () => {
  it('loads embedded PNG sheets via HostAdapter and renders all 16 flag transforms', async () => {
    const host = createHeadlessHost({ width: 512, height: 128, dpr: 1 });
    const compiled = makeCompiledMapFixture();
    const mapData = parseTileMap(compiled);
    assert.equal(mapData.origin[0], 16);
    assert.equal(mapData.origin[1], 16);
    assert.equal(getMarker(mapData, 'start')?.x, 48);
    assert.equal(getMarker(mapData, 'goal')?.y, 96);

    const images = await loadTileMapSheets(host, mapData);
    assert.equal(images.size, 1);
    assert.ok(images.get(0).src.startsWith('data:image/png;base64,'));

    // Build a 16-column strip with flags 0..15 to verify every transform op
    const flagTiles = [];
    for (let flags = 0; flags < 16; flags++) {
      flagTiles.push(encodeRawGid(1, flags));
    }
    const stripMap = createTileMapData({
      width: 16,
      height: 1,
      tileWidth: 32,
      tileHeight: 32,
      layers: [{ name: 'flags', tiles: flagTiles }],
    });

    const app = createApp({ host, designWidth: 512, designHeight: 128 });
    const scene = new Scene2D();
    const tileMap = new TileMap2D({ map: stripMap, images: [images.get(0)], cull: false });
    assert.ok(tileMap instanceof Node2D);
    scene.add(tileMap);
    app.mount(scene);

    host.ctx.ops.length = 0;
    app.render();

    const drawOps = host.ctx.ops.filter((op) => op.op === 'drawImage');
    const transformOps = host.ctx.ops.filter((op) => op.op === 'transform');
    assert.equal(drawOps.length, 16);
    // Flags 0 and 1 (only hex120 bit) take the direct drawImage fast path; flags 2..15 use ctx.transform
    assert.equal(transformOps.length, 14);
    assert.equal(tileMap.lastRenderedTiles, 16);

    // Check flag 10 (col 10, flipH | flipD): matrix [0, 1, -1, 0, 10*32 + 32, 0]
    const flag10Op = transformOps[8]; // flags 2..10 -> index 8
    assert.deepEqual(flag10Op.args, [0, 1, -1, 0, 352, 0]);

    app.destroy();
  });

  it('culls tiles to the Camera2D viewport and respects layer visibility and opacity', () => {
    const host = createHeadlessHost({ width: 160, height: 128, dpr: 1 });
    const app = createApp({ host, designWidth: 160, designHeight: 128 });
    const scene = new Scene2D();
    const dummyImg = { width: 64, height: 32 };

    // 40x20 map = 800 solid tiles on ground + 800 on deco
    const mapData = createTileMapData({
      width: 40,
      height: 20,
      tileWidth: 32,
      tileHeight: 32,
      layers: [
        { name: 'ground', tiles: new Array(800).fill(1), solid: true },
        { name: 'deco', tiles: new Array(800).fill(1), opacity: 0.5 },
      ],
    });
    const tileMap = new TileMap2D({ map: mapData, images: { 'default.png': dummyImg } });
    scene.add(tileMap);
    app.mount(scene);

    // Viewport 160x128 = 5x4 tiles (inclusive boundary -> at most 6x5 = 30 per layer -> <= 60 total, far below 1600)
    host.ctx.ops.length = 0;
    app.render();
    const firstDraws = host.ctx.ops.filter((op) => op.op === 'drawImage');
    assert.ok(firstDraws.length > 0 && firstDraws.length <= 60, `Expected culled draw count, got ${firstDraws.length}`);
    // Verify globalAlpha restored after semi-transparent deco layer
    assert.equal(host.ctx.globalAlpha, 1);

    // Hide deco layer -> half as many draws
    tileMap.setLayerVisible('deco', false);
    assert.equal(tileMap.getLayerVisible('deco'), false);
    host.ctx.ops.length = 0;
    app.render();
    const groundOnlyDraws = host.ctx.ops.filter((op) => op.op === 'drawImage');
    assert.equal(groundOnlyDraws.length * 2, firstDraws.length);

    // Pan camera right by 320px (offsetX = -320) -> world x in [320, 480] -> cols 10..15
    scene.camera.offsetX = -320;
    host.ctx.ops.length = 0;
    app.render();
    const pannedDraws = host.ctx.ops.filter((op) => op.op === 'drawImage');
    assert.ok(pannedDraws.length > 0);
    for (const op of pannedDraws) {
      const drawX = op.args[5];
      assert.ok(drawX >= 320 && drawX <= 480, `Culled tile drawX=${drawX} should be within camera view`);
    }

    // Pan camera completely off-map -> 0 tiles drawn
    scene.camera.offsetX = -5000;
    host.ctx.ops.length = 0;
    app.render();
    assert.equal(host.ctx.ops.filter((op) => op.op === 'drawImage').length, 0);
    assert.equal(tileMap.lastRenderedTiles, 0);

    app.destroy();
  });
});

describe('@tinyfizz/fizzjs-map coordinates, dynamic mutation, and markers', () => {
  it('converts world/cell coordinates with origin and node offset', () => {
    const mapData = createTileMapData({
      width: 5,
      height: 4,
      tileWidth: 32,
      tileHeight: 32,
      origin: [16, 16],
      layers: [{ name: 'ground', tiles: new Array(20).fill(0) }],
    });

    assert.deepEqual(worldToCell(mapData, 16, 16), { col: 0, row: 0, inBounds: true });
    assert.deepEqual(worldToCell(mapData, 80, 48), { col: 2, row: 1, inBounds: true });
    assert.deepEqual(worldToCell(mapData, 15, 16), { col: -1, row: 0, inBounds: false });
    assert.deepEqual(cellToWorld(mapData, 2, 1), { x: 80, y: 48, width: 32, height: 32 });
    assert.deepEqual(getWorldBounds(mapData), {
      x: 16,
      y: 16,
      width: 160,
      height: 128,
      left: 16,
      top: 16,
      right: 176,
      bottom: 144,
    });

    const node = new TileMap2D({ map: mapData, x: 100, y: 50 });
    assert.deepEqual(node.worldToCell(180, 98), { col: 2, row: 1, inBounds: true });
    assert.deepEqual(node.cellToWorld(2, 1), { x: 180, y: 98, width: 32, height: 32 });
    assert.equal(node.getWorldBounds().left, 116);
  });

  it('mutates tiles dynamically and updates both rendering and collision', () => {
    const host = createHeadlessHost({ width: 160, height: 128, dpr: 1 });
    const app = createApp({ host, designWidth: 160, designHeight: 128 });
    const scene = new Scene2D();

    const mapData = createTileMapData({
      width: 5,
      height: 4,
      tileWidth: 32,
      tileHeight: 32,
      sheets: [{
        firstgid: 1,
        count: 3,
        name: 'bricks',
        image: 'bricks.png',
        collisions: {
          0: [[0, 0, 32, 32]],
          1: [[0, 0, 32, 16]], // top half slab
        },
      }],
      layers: [{
        name: 'ground',
        tiles: [
          [0, 0, 0, 0, 0],
          [0, 0, 1, 0, 0],
          [0, 0, 0, 0, 0],
          [1, 1, 1, 1, 1],
        ],
      }],
    });

    const tileMap = new TileMap2D({ map: mapData, images: { 'bricks.png': { width: 96, height: 32 } } });
    scene.add(tileMap);
    app.mount(scene);

    assert.equal(tileMap.isCellSolid(2, 1), true);
    assert.equal(tileMap.getTile('ground', 2, 1)?.gid, 1);

    host.ctx.ops.length = 0;
    app.render();
    const initialDraws = host.ctx.ops.filter((op) => op.op === 'drawImage').length;
    assert.equal(initialDraws, 6);

    // Break the brick at (2, 1)
    tileMap.clearTile('ground', 2, 1);
    assert.equal(tileMap.isCellSolid(2, 1), false);
    assert.equal(tileMap.getTile('ground', 2, 1)?.gid, 0);

    host.ctx.ops.length = 0;
    app.render();
    assert.equal(host.ctx.ops.filter((op) => op.op === 'drawImage').length, 5);

    // Place a vertically-flipped top-half slab (gid 2, flags = 4 -> bottom half [0, 16, 32, 16])
    const placed = tileMap.setTile('ground', 2, 1, 2, 4);
    assert.equal(placed.gid, 2);
    assert.deepEqual(placed.boxes, [[0, 16, 32, 16]]);
    assert.equal(tileMap.isCellSolid(2, 1), true);

    const rects = tileMap.querySolidRects({ x: 64, y: 48, width: 32, height: 16 });
    assert.equal(rects.length, 1);
    assert.equal(rects[0].y, 48);
    assert.equal(rects[0].height, 16);

    app.destroy();
  });

  it('queries markers by name, type, predicate, and object filter', () => {
    const mapData = createTileMapData({
      width: 10,
      height: 6,
      tileWidth: 32,
      tileHeight: 32,
      layers: [{ name: 'ground', tiles: new Array(60).fill(0) }],
      markers: [
        { name: 'start', type: 'spawn', x: 32, y: 128 },
        { name: 'coin_1', type: 'coin', x: 96, y: 96, properties: { value: 10 } },
        { name: 'coin_2', type: 'coin', x: 128, y: 96, properties: { value: 10 } },
        { name: 'goomba', type: 'enemy', x: 200, y: 128 },
      ],
    });

    assert.equal(getMarker(mapData, 'start')?.x, 32);
    assert.equal(getMarker(mapData, 'missing'), null);
    assert.equal(getMarkers(mapData).length, 4);
    assert.equal(getMarkers(mapData, 'coin').length, 2);
    assert.equal(getMarkers(mapData, { type: 'coin', col: 3 }).length, 1);
    assert.equal(getMarkers(mapData, (m) => m.properties?.value === 10).length, 2);
  });
});

describe('@tinyfizz/fizzjs-map platformer AABB collision resolution', () => {
  function makePlatformerMap() {
    // 10x8 grid, 32x32 tiles:
    // Row 2: brick block at col 4 (gid 2), question block at col 5 (gid 3)
    // Row 4: one-way platform at cols 2..4 (gid 4 on 'platforms' layer)
    // Row 5: wall column at col 7, rows 5..6 (gid 1)
    // Row 7: solid floor across cols 0..9 (gid 1)
    return createTileMapData({
      width: 10,
      height: 8,
      tileWidth: 32,
      tileHeight: 32,
      solidGids: [1, 2, 3, 4],
      layers: [
        {
          name: 'ground',
          tiles: [
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 2, 3, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
            [1, 0, 0, 0, 0, 0, 0, 1, 0, 0],
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
          ],
        },
        {
          name: 'platforms',
          oneWay: true,
          tiles: [
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 4, 4, 4, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          ],
        },
      ],
    });
  }

  it('resolves floor landing, wall stops, and ceiling bonk returning hit tile cells', () => {
    const map = makePlatformerMap();

    // 1. Floor landing onto row 7 (y = 224)
    const fall = resolveTileCollision(map, { x: 64, y: 190, width: 24, height: 30 }, 0, 12);
    assert.equal(fall.grounded, true);
    assert.equal(fall.ceiling, false);
    assert.equal(fall.y, 194); // 224 - 30
    assert.equal(fall.hitY[0].row, 7);
    assert.equal(fall.hitY[0].side, 'bottom');

    // 2. Right wall stop against col 7 (x = 224)
    const rightHit = resolveTileCollision(map, { x: 195, y: 194, width: 24, height: 30 }, 10, 0);
    assert.equal(rightHit.wallRight, true);
    assert.equal(rightHit.wallLeft, false);
    assert.equal(rightHit.x, 200); // 224 - 24
    assert.equal(rightHit.hitX[0].col, 7);
    assert.equal(rightHit.hitX[0].side, 'right');

    // 3. Left wall stop against col 0 (x = 0..32)
    const leftHit = resolveTileCollision(map, { x: 35, y: 194, width: 24, height: 30 }, -10, 0);
    assert.equal(leftHit.wallLeft, true);
    assert.equal(leftHit.x, 32);
    assert.equal(leftHit.hitX[0].col, 0);
    assert.equal(leftHit.hitX[0].side, 'left');

    // 4. Ceiling bonk against question block at col 5, row 2 (gid 3, y = 64..96)
    const bonk = resolveTileCollision(map, { x: 164, y: 100, width: 24, height: 30 }, 0, -12);
    assert.equal(bonk.ceiling, true);
    assert.equal(bonk.y, 96);
    assert.equal(bonk.hitY.length, 1);
    assert.equal(bonk.hitY[0].col, 5);
    assert.equal(bonk.hitY[0].row, 2);
    assert.equal(bonk.hitY[0].gid, 3);
    assert.equal(bonk.hitY[0].layer, 'ground');
    assert.equal(bonk.hitY[0].side, 'top');
  });

  it('supports one-way platforms (pass-through from below, land from above, drop-through)', () => {
    const map = makePlatformerMap();
    // One-way platform is at row 4 (y = 128..160), cols 2..4 (x = 64..160)

    // Jump up from below -> passes right through!
    const jumpUp = resolveTileCollision(map, { x: 80, y: 145, width: 24, height: 30 }, 0, -30);
    assert.equal(jumpUp.ceiling, false);
    assert.equal(jumpUp.y, 115);

    // Move horizontally into the side of the one-way platform -> passes right through!
    const sidePass = resolveTileCollision(map, { x: 42, y: 130, width: 24, height: 28 }, 30, 0);
    assert.equal(sidePass.wallRight, false);
    assert.equal(sidePass.x, 72);

    // Fall from above (prevBottom = 126 <= 128) -> lands on top at y = 128 - 30 = 98!
    const land = resolveTileCollision(map, { x: 80, y: 96, width: 24, height: 30 }, 0, 12);
    assert.equal(land.grounded, true);
    assert.equal(land.y, 98);
    assert.equal(land.hitY[0].oneWay, true);
    assert.equal(land.hitY[0].layer, 'platforms');

    // Fall while already below top edge (prevBottom = 135 > 128) -> does NOT snap up!
    const midFall = resolveTileCollision(map, { x: 80, y: 105, width: 24, height: 30 }, 0, 10);
    assert.equal(midFall.grounded, false);
    assert.equal(midFall.y, 115);

    // Drop-through while standing on one-way platform -> falls through!
    const drop = resolveTileCollision(
      map,
      { x: 80, y: 98, width: 24, height: 30 },
      0,
      8,
      { dropThrough: true },
    );
    assert.equal(drop.grounded, false);
    assert.equal(drop.y, 106);
  });

  it('maintains corner seam stability when sliding across tiled floors and walls', () => {
    const map = makePlatformerMap();
    // Run across 5 consecutive floor tiles at row 7 without ever snagging on a tile seam
    let body = { x: 40, y: 194, width: 24, height: 30 };
    for (let step = 0; step < 30; step++) {
      const res = resolveTileCollision(map, body, 5, 4);
      assert.equal(res.wallRight, false, `Snagged on floor seam at step ${step}, x=${body.x}`);
      assert.equal(res.grounded, true);
      assert.equal(res.y, 194);
      body = { ...body, x: res.x, y: res.y };
    }
    assert.equal(body.x, 190);

    // Slide vertically flush against right wall at col 7 (x = 200, right edge = 224)
    let wallBody = { x: 200, y: 150, width: 24, height: 30 };
    for (let step = 0; step < 5; step++) {
      const res = resolveTileCollision(map, wallBody, 0, 4);
      assert.equal(res.grounded, false);
      assert.equal(res.ceiling, false);
      wallBody = { ...wallBody, x: res.x, y: res.y };
    }
    assert.equal(wallBody.y, 170);
  });
});

describe('@tinyfizz/fizzjs-map remount, disposal, and deterministic replay', () => {
  it('survives scene unmount/remount, cleans up on destroy, and replays deterministically', () => {
    function runSimulation() {
      const host = createHeadlessHost({ width: 320, height: 240, dpr: 1 });
      const app = createApp({ host, designWidth: 320, designHeight: 240, fixedStepMs: 16 });
      const scene = new Scene2D();
      const mapData = createTileMapData({
        width: 10,
        height: 8,
        tileWidth: 32,
        tileHeight: 32,
        solidGids: [1],
        layers: [{
          name: 'ground',
          tiles: [
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
          ],
        }],
      });
      const tileMap = new TileMap2D({ map: mapData, images: [{ width: 32, height: 32 }] });
      scene.add(tileMap);
      app.mount(scene);

      // Unmount and remount cleanly
      app.mount(null);
      app.mount(scene);

      const player = { x: 32, y: 120, width: 24, height: 30, vx: 3.5, vy: 0 };
      const off = scene.trackMount(app.on('afterFixedUpdate', () => {
        player.vy += 0.6;
        const hit = tileMap.resolveTileCollision(player, player.vx, player.vy);
        player.x = hit.x;
        player.y = hit.y;
        if (hit.grounded) player.vy = 0;
        if (hit.wallRight) player.vx = -player.vx;
      }));
      assert.equal(typeof off, 'function');

      app.advanceTicks(45);
      app.render();
      const rendered = tileMap.lastRenderedTiles;
      const snapshot = { x: player.x, y: player.y, vx: player.vx, vy: player.vy, rendered };

      app.destroy();
      assert.equal(tileMap.destroyed, true);
      assert.equal(tileMap.getSheetImage(0), null);
      return snapshot;
    }

    const runA = runSimulation();
    const runB = runSimulation();
    assert.deepEqual(runA, runB);
    assert.ok(runA.rendered > 0);
  });

  it('uses half-open upper bounds for exact tile-aligned viewport culling', () => {
    // 10x8 map of 32x32 tiles; viewport is exactly 192x128 (6x4 tiles)
    const host = createHeadlessHost({ width: 192, height: 128 });
    const app = createApp({ host, designWidth: 192, designHeight: 128 });
    const scene = new Scene2D();
    const mapData = createTileMapData({
      width: 10,
      height: 8,
      tileWidth: 32,
      tileHeight: 32,
      layers: [{ name: 'ground', tiles: new Array(80).fill(1) }],
    });
    const tileMap = new TileMap2D({ map: mapData, images: [{ width: 32, height: 32 }] });
    scene.add(tileMap);
    app.mount(scene);
    app.render();

    assert.equal(tileMap.lastRenderedTiles, 24);
    app.destroy();
  });

  it('aligns coordinates, markers, and collisions when nested under an offset parent Node2D', () => {
    const mapData = createTileMapData({
      width: 4,
      height: 4,
      tileWidth: 32,
      tileHeight: 32,
      solidGids: [1],
      layers: [{
        name: 'ground',
        tiles: [
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [1, 1, 1, 1],
        ],
      }],
      markers: [{ name: 'spawn', x: 16, y: 64 }],
    });
    const container = new Node2D({ x: 100, y: 50 });
    const tileMap = new TileMap2D({ map: mapData, x: 20, y: 10 });
    container.add(tileMap);

    // Total world offset is (120, 60); row 3 top is at y = 60 + 96 = 156
    assert.deepEqual(tileMap.worldToCell(120 + 32, 60 + 96), { col: 1, row: 3, inBounds: true });
    assert.equal(tileMap.cellToWorld(1, 3).x, 152);
    assert.equal(tileMap.cellToWorld(1, 3).y, 156);
    assert.equal(tileMap.getWorldBounds().left, 120);
    assert.equal(tileMap.getWorldBounds().top, 60);
    assert.equal(tileMap.getMarker('spawn')?.x, 136);
    assert.equal(tileMap.getMarker('spawn')?.y, 124);

    const hit = tileMap.resolveTileCollision({ x: 130, y: 120, width: 20, height: 30 }, 0, 20);
    assert.equal(hit.grounded, true);
    assert.equal(hit.y, 126);
    assert.equal(hit.hitY[0].y, 156);
  });
});
