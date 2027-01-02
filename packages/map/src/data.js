// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import {
  GID_MASK,
  decodeRawGid,
  encodeRawGid,
  transformTileCollisionRect,
} from './gid.js';

export const MAP_SCHEMA_VERSION = '1.0';

function assertPositiveInt(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`Expected positive integer for ${label}, got ${String(value)}`);
  }
}

function normalizeBox(rect, tileWidth, tileHeight, label) {
  if (!Array.isArray(rect) || rect.length !== 4) {
    throw new TypeError(`Invalid collision rect at ${label}`);
  }
  const [x, y, w, h] = rect;
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(w) ||
    !Number.isFinite(h) ||
    x < 0 ||
    y < 0 ||
    w <= 0 ||
    h <= 0 ||
    x + w > tileWidth + 1e-6 ||
    y + h > tileHeight + 1e-6
  ) {
    throw new RangeError(`Collision rect out of tile bounds at ${label}`);
  }
  return [x, y, w, h];
}

function findSheetForGid(sheets, gid) {
  for (let i = sheets.length - 1; i >= 0; i--) {
    const sheet = sheets[i];
    if (sheet.firstgid <= gid) {
      const local = gid - sheet.firstgid;
      if (local < sheet.count) {
        return { sheetIndex: i, local, sheet };
      }
      return null;
    }
  }
  return null;
}

function computeTileBoxes(sheet, local, flags, tileWidth, tileHeight, layerSolid) {
  const hasExplicit = Object.hasOwn(sheet.collisions, local);
  if (hasExplicit) {
    const localBoxes = sheet.collisions[local];
    return localBoxes.map((rect) => transformTileCollisionRect(rect, flags, tileWidth, tileHeight));
  }
  if (layerSolid) {
    return [[0, 0, tileWidth, tileHeight]];
  }
  return [];
}

function normalizeSheet(rawSheet, index, tileWidth, tileHeight, prevEndGid) {
  if (!rawSheet || typeof rawSheet !== 'object' || Array.isArray(rawSheet)) {
    throw new TypeError(`Invalid sheet at index ${index}`);
  }
  const firstgid = rawSheet.firstgid;
  const count = rawSheet.count;
  assertPositiveInt(firstgid, `sheets[${index}].firstgid`);
  assertPositiveInt(count, `sheets[${index}].count`);
  if (firstgid <= prevEndGid) {
    throw new RangeError(`Overlapping or unsorted firstgid at sheets[${index}]: ${firstgid}`);
  }
  if (firstgid + count - 1 > GID_MASK) {
    throw new RangeError(`Tileset GID range overflows 28-bit limit at sheets[${index}]`);
  }

  const imageWidth = Number.isSafeInteger(rawSheet.imageWidth) && rawSheet.imageWidth > 0
    ? rawSheet.imageWidth
    : count * tileWidth;
  const imageHeight = Number.isSafeInteger(rawSheet.imageHeight) && rawSheet.imageHeight > 0
    ? rawSheet.imageHeight
    : tileHeight;
  const columns = Number.isSafeInteger(rawSheet.columns) && rawSheet.columns > 0
    ? rawSheet.columns
    : Math.max(1, Math.floor(imageWidth / tileWidth));

  const collisions = {};
  if (rawSheet.collisions !== undefined) {
    if (!rawSheet.collisions || typeof rawSheet.collisions !== 'object' || Array.isArray(rawSheet.collisions)) {
      throw new TypeError(`Invalid collisions map at sheets[${index}]`);
    }
    for (const [key, list] of Object.entries(rawSheet.collisions)) {
      const localId = Number(key);
      if (!Number.isSafeInteger(localId) || localId < 0 || localId >= count) {
        throw new RangeError(`Invalid collision tile id "${key}" at sheets[${index}]`);
      }
      if (!Array.isArray(list)) {
        throw new TypeError(`Expected collision array for tile ${key} at sheets[${index}]`);
      }
      collisions[localId] = list.map((rect, rectIndex) =>
        normalizeBox(rect, tileWidth, tileHeight, `sheets[${index}].collisions[${key}][${rectIndex}]`),
      );
    }
  }

  const sheet = {
    firstgid,
    count,
    columns,
    name: typeof rawSheet.name === 'string' && rawSheet.name.length > 0 ? rawSheet.name : `sheet_${index}`,
    image: typeof rawSheet.image === 'string' ? rawSheet.image : '',
    imageWidth,
    imageHeight,
    collisions,
  };
  if (typeof rawSheet.sha256 === 'string') sheet.sha256 = rawSheet.sha256;
  if (Number.isSafeInteger(rawSheet.bytes) && rawSheet.bytes >= 0) sheet.bytes = rawSheet.bytes;
  if (typeof rawSheet.png === 'string' && rawSheet.png.length > 0) sheet.png = rawSheet.png;
  return sheet;
}

function normalizeTileEntry(entry, sheets, tileWidth, tileHeight, layerSolid, label) {
  let raw = 0;
  let gid = 0;
  let flags = 0;
  let explicitBoxes = null;

  if (typeof entry === 'number') {
    const decoded = decodeRawGid(entry);
    raw = decoded.raw;
    gid = decoded.gid;
    flags = decoded.flags;
  } else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
    if (entry.raw !== undefined) {
      const decoded = decodeRawGid(entry.raw);
      raw = decoded.raw;
      gid = entry.gid !== undefined ? entry.gid : decoded.gid;
      flags = entry.flags !== undefined ? entry.flags : decoded.flags;
      if (gid !== decoded.gid || flags !== decoded.flags) {
        throw new RangeError(`Inconsistent raw/gid/flags at ${label}`);
      }
    } else {
      gid = entry.gid ?? 0;
      flags = entry.flags ?? 0;
      raw = encodeRawGid(gid, flags);
    }
    if (Array.isArray(entry.boxes)) {
      explicitBoxes = entry.boxes.map((rect, idx) =>
        normalizeBox(rect, tileWidth, tileHeight, `${label}.boxes[${idx}]`),
      );
    }
  } else {
    throw new TypeError(`Invalid tile entry at ${label}`);
  }

  if (gid === 0) {
    return { raw, gid: 0, flags, sheet: -1, local: -1, boxes: [] };
  }

  const found = findSheetForGid(sheets, gid);
  if (!found) {
    throw new RangeError(`GID ${gid} has no matching tileset at ${label}`);
  }

  const boxes = explicitBoxes !== null
    ? explicitBoxes
    : computeTileBoxes(found.sheet, found.local, flags, tileWidth, tileHeight, layerSolid);

  return {
    raw,
    gid,
    flags,
    sheet: found.sheetIndex,
    local: found.local,
    boxes,
  };
}

function normalizeMarker(name, rawMarker, origin, tileWidth, tileHeight, width, index) {
  if (!rawMarker || typeof rawMarker !== 'object' || Array.isArray(rawMarker)) {
    throw new TypeError(`Invalid marker at index ${index}`);
  }
  const markerName = typeof name === 'string' && name.length > 0
    ? name
    : (typeof rawMarker.name === 'string' ? rawMarker.name : '');
  const x = Number(rawMarker.x);
  const y = Number(rawMarker.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new RangeError(`Invalid marker coordinates for "${markerName}"`);
  }
  const col = Number.isSafeInteger(rawMarker.col)
    ? rawMarker.col
    : Math.floor((x - origin[0]) / tileWidth);
  const row = Number.isSafeInteger(rawMarker.row)
    ? rawMarker.row
    : Math.floor((y - origin[1]) / tileHeight);
  const cell = Number.isSafeInteger(rawMarker.cell)
    ? rawMarker.cell
    : row * width + col;
  const marker = {
    name: markerName,
    id: Number.isSafeInteger(rawMarker.id) ? rawMarker.id : index + 1,
    x,
    y,
    col,
    row,
    cell,
  };
  if (typeof rawMarker.type === 'string' && rawMarker.type.length > 0) {
    marker.type = rawMarker.type;
  }
  if (rawMarker.properties && typeof rawMarker.properties === 'object' && !Array.isArray(rawMarker.properties)) {
    marker.properties = { ...rawMarker.properties };
  }
  return marker;
}

export function parseTileMap(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Tile map input must be a plain object');
  }
  if (input.schemaVersion !== MAP_SCHEMA_VERSION) {
    throw new RangeError(
      `Unsupported map schemaVersion "${String(input.schemaVersion)}"; expected "${MAP_SCHEMA_VERSION}"`,
    );
  }
  if (input.unit !== undefined && input.unit !== 'design-px') {
    throw new RangeError(`Unsupported map unit "${String(input.unit)}"; expected "design-px"`);
  }

  const width = input.width;
  const height = input.height;
  const tileWidth = input.tileWidth;
  const tileHeight = input.tileHeight;
  assertPositiveInt(width, 'width');
  assertPositiveInt(height, 'height');
  assertPositiveInt(tileWidth, 'tileWidth');
  assertPositiveInt(tileHeight, 'tileHeight');

  let origin = [0, 0];
  if (input.origin !== undefined) {
    if (
      !Array.isArray(input.origin) ||
      input.origin.length !== 2 ||
      !Number.isFinite(input.origin[0]) ||
      !Number.isFinite(input.origin[1])
    ) {
      throw new TypeError('origin must be a [x, y] pair of finite numbers');
    }
    origin = [input.origin[0], input.origin[1]];
  }

  if (!Array.isArray(input.sheets)) {
    throw new TypeError('sheets must be an array');
  }
  let prevEndGid = 0;
  const sheets = input.sheets.map((rawSheet, index) => {
    const sheet = normalizeSheet(rawSheet, index, tileWidth, tileHeight, prevEndGid);
    prevEndGid = sheet.firstgid + sheet.count - 1;
    return sheet;
  });

  if (!Array.isArray(input.layers)) {
    throw new TypeError('layers must be an array');
  }
  const cellCount = width * height;
  const seenNames = new Set();
  const layers = input.layers.map((rawLayer, layerIndex) => {
    if (!rawLayer || typeof rawLayer !== 'object' || Array.isArray(rawLayer)) {
      throw new TypeError(`Invalid layer at index ${layerIndex}`);
    }
    if (typeof rawLayer.name !== 'string' || rawLayer.name.length === 0) {
      throw new TypeError(`Layer at index ${layerIndex} requires a non-empty name`);
    }
    if (seenNames.has(rawLayer.name)) {
      throw new RangeError(`Duplicate layer name "${rawLayer.name}"`);
    }
    seenNames.add(rawLayer.name);

    const rawTiles = Array.isArray(rawLayer.tiles) ? rawLayer.tiles : null;
    if (!rawTiles || rawTiles.length !== cellCount) {
      throw new RangeError(
        `Layer "${rawLayer.name}" requires ${cellCount} tiles, got ${rawTiles ? rawTiles.length : String(rawLayer.tiles)}`,
      );
    }

    const opacity = rawLayer.opacity === undefined ? 1 : Number(rawLayer.opacity);
    if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
      throw new RangeError(`Invalid opacity for layer "${rawLayer.name}": ${String(rawLayer.opacity)}`);
    }
    const visible = rawLayer.visible !== false;
    const solid = Boolean(rawLayer.solid);
    const oneWay = Boolean(rawLayer.oneWay);

    const tiles = new Array(cellCount);
    for (let i = 0; i < cellCount; i++) {
      tiles[i] = normalizeTileEntry(
        rawTiles[i],
        sheets,
        tileWidth,
        tileHeight,
        solid,
        `layers[${layerIndex}].tiles[${i}]`,
      );
    }

    return {
      name: rawLayer.name,
      visible,
      opacity,
      solid,
      oneWay,
      tiles,
    };
  });

  const markerList = [];
  const markers = {};
  if (Array.isArray(input.markers)) {
    for (let i = 0; i < input.markers.length; i++) {
      const m = normalizeMarker(null, input.markers[i], origin, tileWidth, tileHeight, width, i);
      markerList.push(m);
      if (m.name && !Object.hasOwn(markers, m.name)) {
        markers[m.name] = m;
      }
    }
  } else if (input.markers !== undefined && input.markers !== null) {
    if (typeof input.markers !== 'object') {
      throw new TypeError('markers must be an object or array');
    }
    const entries = Object.entries(input.markers);
    for (let i = 0; i < entries.length; i++) {
      const [name, rawMarker] = entries[i];
      const m = normalizeMarker(name, rawMarker, origin, tileWidth, tileHeight, width, i);
      markerList.push(m);
      markers[name] = m;
    }
  }

  return {
    schemaVersion: MAP_SCHEMA_VERSION,
    unit: 'design-px',
    origin,
    tileWidth,
    tileHeight,
    width,
    height,
    sheets,
    layers,
    markers,
    markerList,
  };
}

function flattenLayerTiles(rawTiles, width, height) {
  if (!Array.isArray(rawTiles)) return new Array(width * height).fill(0);
  if (rawTiles.length === height && Array.isArray(rawTiles[0])) {
    const flat = new Array(width * height);
    for (let row = 0; row < height; row++) {
      const rowData = rawTiles[row];
      if (!Array.isArray(rowData) || rowData.length !== width) {
        throw new RangeError(`Expected row ${row} to have length ${width}`);
      }
      for (let col = 0; col < width; col++) {
        flat[row * width + col] = rowData[col];
      }
    }
    return flat;
  }
  return rawTiles;
}

export function createTileMapData(options = {}) {
  if (!options || typeof options !== 'object') {
    throw new TypeError('createTileMapData requires an options object');
  }
  const width = options.width;
  const height = options.height;
  const tileWidth = options.tileWidth ?? 32;
  const tileHeight = options.tileHeight ?? 32;
  const origin = options.origin ?? [0, 0];

  const layers = (options.layers ?? []).map((layer) => ({
    ...layer,
    tiles: flattenLayerTiles(layer.tiles, width, height),
  }));

  let sheets = options.sheets;
  if (!sheets) {
    let maxGid = 0;
    for (const layer of layers) {
      for (const entry of layer.tiles) {
        const gid = typeof entry === 'number'
          ? (entry & GID_MASK)
          : (entry && typeof entry === 'object' ? (entry.gid ?? 0) : 0);
        if (gid > maxGid) maxGid = gid;
      }
    }
    const count = Math.max(1, maxGid);
    const collisions = {};
    if (options.solidGids) {
      for (const gid of options.solidGids) {
        if (Number.isSafeInteger(gid) && gid >= 1 && gid <= count) {
          collisions[gid - 1] = [[0, 0, tileWidth, tileHeight]];
        }
      }
    }
    sheets = [
      {
        firstgid: 1,
        count,
        name: 'default',
        image: 'default.png',
        imageWidth: count * tileWidth,
        imageHeight: tileHeight,
        collisions,
      },
    ];
  }

  return parseTileMap({
    schemaVersion: MAP_SCHEMA_VERSION,
    unit: 'design-px',
    origin,
    tileWidth,
    tileHeight,
    width,
    height,
    sheets,
    layers,
    markers: options.markers ?? {},
  });
}

export function resolveLayer(map, layerRef) {
  if (typeof layerRef === 'number') {
    if (!Number.isSafeInteger(layerRef) || layerRef < 0 || layerRef >= map.layers.length) {
      return null;
    }
    return map.layers[layerRef];
  }
  if (typeof layerRef === 'string') {
    for (let i = 0; i < map.layers.length; i++) {
      if (map.layers[i].name === layerRef) return map.layers[i];
    }
  }
  return null;
}

export function worldToCell(map, x, y) {
  const col = Math.floor((x - map.origin[0]) / map.tileWidth);
  const row = Math.floor((y - map.origin[1]) / map.tileHeight);
  const inBounds = col >= 0 && col < map.width && row >= 0 && row < map.height;
  return { col, row, inBounds };
}

export function cellToWorld(map, col, row) {
  return {
    x: map.origin[0] + col * map.tileWidth,
    y: map.origin[1] + row * map.tileHeight,
    width: map.tileWidth,
    height: map.tileHeight,
  };
}

export function getWorldBounds(map) {
  const x = map.origin[0];
  const y = map.origin[1];
  const width = map.width * map.tileWidth;
  const height = map.height * map.tileHeight;
  return {
    x,
    y,
    width,
    height,
    left: x,
    top: y,
    right: x + width,
    bottom: y + height,
  };
}

export function getTile(map, layerRef, col, row) {
  if (!Number.isSafeInteger(col) || !Number.isSafeInteger(row)) return null;
  if (col < 0 || col >= map.width || row < 0 || row >= map.height) return null;
  const layer = resolveLayer(map, layerRef);
  if (!layer) return null;
  return layer.tiles[row * map.width + col];
}

export function setTile(map, layerRef, col, row, gidOrRaw, flags) {
  if (!Number.isSafeInteger(col) || !Number.isSafeInteger(row)) return null;
  if (col < 0 || col >= map.width || row < 0 || row >= map.height) return null;
  const layer = resolveLayer(map, layerRef);
  if (!layer) {
    throw new RangeError(`Unknown tile layer: ${String(layerRef)}`);
  }

  let gid;
  let resolvedFlags;
  let raw;
  if (flags === undefined && Number.isSafeInteger(gidOrRaw) && gidOrRaw > GID_MASK) {
    const decoded = decodeRawGid(gidOrRaw);
    gid = decoded.gid;
    resolvedFlags = decoded.flags;
    raw = decoded.raw;
  } else {
    gid = gidOrRaw;
    resolvedFlags = flags ?? 0;
    raw = encodeRawGid(gid, resolvedFlags);
  }

  const index = row * map.width + col;
  if (gid === 0) {
    const empty = { raw, gid: 0, flags: resolvedFlags, sheet: -1, local: -1, boxes: [] };
    layer.tiles[index] = empty;
    return empty;
  }

  const found = findSheetForGid(map.sheets, gid);
  if (!found) {
    throw new RangeError(`GID ${gid} has no matching tileset`);
  }
  const boxes = computeTileBoxes(
    found.sheet,
    found.local,
    resolvedFlags,
    map.tileWidth,
    map.tileHeight,
    layer.solid,
  );
  const next = {
    raw,
    gid,
    flags: resolvedFlags,
    sheet: found.sheetIndex,
    local: found.local,
    boxes,
  };
  layer.tiles[index] = next;
  return next;
}

export function clearTile(map, layerRef, col, row) {
  return setTile(map, layerRef, col, row, 0, 0);
}

export function getMarker(map, name) {
  if (typeof name !== 'string' || name.length === 0) return null;
  if (Object.hasOwn(map.markers, name)) return map.markers[name];
  return null;
}

export function getMarkers(map, filter) {
  const list = map.markerList;
  if (filter === undefined || filter === null) {
    return list.slice();
  }
  if (typeof filter === 'string') {
    return list.filter((m) => m.name === filter || m.type === filter);
  }
  if (typeof filter === 'function') {
    return list.filter(filter);
  }
  if (typeof filter === 'object') {
    return list.filter((m) => {
      if (filter.name !== undefined && m.name !== filter.name) return false;
      if (filter.type !== undefined && m.type !== filter.type) return false;
      if (filter.col !== undefined && m.col !== filter.col) return false;
      if (filter.row !== undefined && m.row !== filter.row) return false;
      return true;
    });
  }
  return [];
}

export function loadTileMapSheets(host, map) {
  if (!host || typeof host.createImage !== 'function') {
    return Promise.reject(new TypeError('loadTileMapSheets requires a HostAdapter with createImage()'));
  }
  const data = map && map.schemaVersion === MAP_SCHEMA_VERSION ? map : parseTileMap(map);
  const tasks = data.sheets.map((sheet, index) => {
    if (!sheet.png) {
      return Promise.resolve([index, null]);
    }
    return new Promise((resolve, reject) => {
      const img = host.createImage();
      img.onload = () => resolve([index, img]);
      img.onerror = (error) => {
        reject(new Error(`Failed to load embedded tileset "${sheet.name}": ${String(error || 'image error')}`));
      };
      img.src = `data:image/png;base64,${sheet.png}`;
    });
  });
  return Promise.all(tasks).then((pairs) => {
    const result = new Map();
    for (const [index, img] of pairs) {
      if (img) result.set(index, img);
    }
    return result;
  });
}
