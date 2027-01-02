// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function toSet(list) {
  if (!list) return null;
  if (list instanceof Set) return list;
  if (typeof list[Symbol.iterator] === 'function') return new Set(list);
  return null;
}

function overlaps(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function isRectOneWay(layer, tile, col, row, oneWayLayers, oneWayGids, predicate) {
  if (layer.oneWay) return true;
  if (oneWayLayers && oneWayLayers.has(layer.name)) return true;
  if (oneWayGids && oneWayGids.has(tile.gid)) return true;
  if (typeof predicate === 'function') {
    return Boolean(predicate({ layer: layer.name, tile, col, row, gid: tile.gid, flags: tile.flags }));
  }
  return false;
}

export function isCellSolid(map, col, row, options = {}) {
  if (!Number.isSafeInteger(col) || !Number.isSafeInteger(row)) return false;
  if (col < 0 || col >= map.width || row < 0 || row >= map.height) return false;
  const layerFilter = toSet(options.layers);
  const oneWayLayers = toSet(options.oneWayLayers);
  const oneWayGids = toSet(options.oneWayGids);
  const includeOneWay = options.includeOneWay !== false;
  const cellIndex = row * map.width + col;

  for (let i = 0; i < map.layers.length; i++) {
    const layer = map.layers[i];
    if (layerFilter && !layerFilter.has(layer.name)) continue;
    const tile = layer.tiles[cellIndex];
    if (!tile || tile.gid === 0 || tile.boxes.length === 0) continue;
    if (!includeOneWay && isRectOneWay(layer, tile, col, row, oneWayLayers, oneWayGids, options.isOneWay)) {
      continue;
    }
    return true;
  }
  return false;
}

export function querySolidRects(map, aabb, options = {}) {
  if (!aabb || typeof aabb !== 'object') {
    throw new TypeError('querySolidRects requires an { x, y, width, height } rect');
  }
  const ax = Number(aabb.x);
  const ay = Number(aabb.y);
  const aw = Number(aabb.width);
  const ah = Number(aabb.height);
  if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(aw) || !Number.isFinite(ah)) {
    throw new RangeError('querySolidRects requires finite rect coordinates');
  }
  if (aw <= 0 || ah <= 0) return [];

  const ox = map.origin[0];
  const oy = map.origin[1];
  const tw = map.tileWidth;
  const th = map.tileHeight;

  const minCol = Math.max(0, Math.floor((ax - ox) / tw));
  const maxCol = Math.min(map.width - 1, Math.floor((ax + aw - 1e-9 - ox) / tw));
  const minRow = Math.max(0, Math.floor((ay - oy) / th));
  const maxRow = Math.min(map.height - 1, Math.floor((ay + ah - 1e-9 - oy) / th));
  if (minCol > maxCol || minRow > maxRow) return [];

  const layerFilter = toSet(options.layers);
  const oneWayLayers = toSet(options.oneWayLayers);
  const oneWayGids = toSet(options.oneWayGids);
  const includeOneWay = options.includeOneWay !== false;
  const results = [];

  for (let l = 0; l < map.layers.length; l++) {
    const layer = map.layers[l];
    if (layerFilter && !layerFilter.has(layer.name)) continue;
    for (let row = minRow; row <= maxRow; row++) {
      const rowOffset = row * map.width;
      const cellY = oy + row * th;
      for (let col = minCol; col <= maxCol; col++) {
        const tile = layer.tiles[rowOffset + col];
        if (!tile || tile.gid === 0 || tile.boxes.length === 0) continue;
        const oneWay = isRectOneWay(layer, tile, col, row, oneWayLayers, oneWayGids, options.isOneWay);
        if (oneWay && !includeOneWay) continue;
        const cellX = ox + col * tw;
        for (let b = 0; b < tile.boxes.length; b++) {
          const box = tile.boxes[b];
          const rx = cellX + box[0];
          const ry = cellY + box[1];
          const rw = box[2];
          const rh = box[3];
          if (overlaps(ax, ay, aw, ah, rx, ry, rw, rh)) {
            results.push({
              x: rx,
              y: ry,
              width: rw,
              height: rh,
              col,
              row,
              layer: layer.name,
              gid: tile.gid,
              flags: tile.flags,
              oneWay,
            });
          }
        }
      }
    }
  }

  return results;
}

export function resolveTileCollision(map, body, dx = 0, dy = 0, options = {}) {
  if (!body || typeof body !== 'object') {
    throw new TypeError('resolveTileCollision requires a body { x, y, width, height }');
  }
  const startX = Number(body.x);
  const startY = Number(body.y);
  const width = Number(body.width);
  const height = Number(body.height);
  const moveX = Number(dx);
  const moveY = Number(dy);
  if (
    !Number.isFinite(startX) ||
    !Number.isFinite(startY) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    !Number.isFinite(moveX) ||
    !Number.isFinite(moveY)
  ) {
    throw new RangeError('resolveTileCollision requires finite body dimensions (> 0) and movement deltas');
  }

  const eps = options.epsilon !== undefined ? Math.max(0, Number(options.epsilon)) : 1e-4;
  const oneWayTolerance = options.oneWayTolerance !== undefined
    ? Math.max(0, Number(options.oneWayTolerance))
    : 0.01;
  const dropThrough = Boolean(options.dropThrough);

  const queryOptions = {
    layers: options.layers,
    oneWayLayers: options.oneWayLayers,
    oneWayGids: options.oneWayGids,
    isOneWay: options.isOneWay,
    includeOneWay: true,
  };

  let x = startX + moveX;
  let y = startY;
  let wallLeft = false;
  let wallRight = false;
  let grounded = false;
  let ceiling = false;
  const hitX = [];
  const hitY = [];

  // 1. Horizontal axis (X) resolution with vertical inset epsilon to prevent floor/ceiling corner snagging.
  if (moveX !== 0) {
    const insetY = Math.min(eps, height * 0.25);
    const rectsX = querySolidRects(
      map,
      { x, y: y + insetY, width, height: height - insetY * 2 },
      queryOptions,
    );
    const solidX = [];
    for (let i = 0; i < rectsX.length; i++) {
      if (!rectsX[i].oneWay) solidX.push(rectsX[i]);
    }
    if (solidX.length > 0) {
      if (moveX > 0) {
        let clampedX = x;
        for (let i = 0; i < solidX.length; i++) {
          const candidate = solidX[i].x - width;
          if (candidate < clampedX) clampedX = candidate;
        }
        x = clampedX;
        wallRight = true;
        for (let i = 0; i < solidX.length; i++) {
          if (Math.abs(solidX[i].x - (x + width)) <= eps + 1e-6) {
            hitX.push({ ...solidX[i], side: 'right' });
          }
        }
      } else {
        let clampedX = x;
        for (let i = 0; i < solidX.length; i++) {
          const candidate = solidX[i].x + solidX[i].width;
          if (candidate > clampedX) clampedX = candidate;
        }
        x = clampedX;
        wallLeft = true;
        for (let i = 0; i < solidX.length; i++) {
          if (Math.abs(solidX[i].x + solidX[i].width - x) <= eps + 1e-6) {
            hitX.push({ ...solidX[i], side: 'left' });
          }
        }
      }
    }
  }

  // 2. Vertical axis (Y) resolution using resolved X and horizontal inset epsilon to prevent wall seam snagging.
  const prevBottom = startY + height;
  y = startY + moveY;
  if (moveY !== 0) {
    const insetX = Math.min(eps, width * 0.25);
    const rectsY = querySolidRects(
      map,
      { x: x + insetX, y, width: width - insetX * 2, height },
      queryOptions,
    );
    const activeY = [];
    for (let i = 0; i < rectsY.length; i++) {
      const rect = rectsY[i];
      if (rect.oneWay) {
        if (dropThrough || moveY < 0) continue;
        if (prevBottom > rect.y + oneWayTolerance) continue;
      }
      activeY.push(rect);
    }
    if (activeY.length > 0) {
      if (moveY > 0) {
        let clampedY = y;
        for (let i = 0; i < activeY.length; i++) {
          const candidate = activeY[i].y - height;
          if (candidate < clampedY) clampedY = candidate;
        }
        y = clampedY;
        grounded = true;
        for (let i = 0; i < activeY.length; i++) {
          if (Math.abs(activeY[i].y - (y + height)) <= eps + 1e-6) {
            hitY.push({ ...activeY[i], side: 'bottom' });
          }
        }
      } else {
        let clampedY = y;
        for (let i = 0; i < activeY.length; i++) {
          const candidate = activeY[i].y + activeY[i].height;
          if (candidate > clampedY) clampedY = candidate;
        }
        y = clampedY;
        ceiling = true;
        for (let i = 0; i < activeY.length; i++) {
          if (Math.abs(activeY[i].y + activeY[i].height - y) <= eps + 1e-6) {
            hitY.push({ ...activeY[i], side: 'top' });
          }
        }
      }
    }
  }

  return {
    x,
    y,
    dx: x - startX,
    dy: y - startY,
    grounded,
    ceiling,
    wallLeft,
    wallRight,
    hitX,
    hitY,
    hits: hitX.concat(hitY),
  };
}
