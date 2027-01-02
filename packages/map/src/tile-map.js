// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from 'fizzjs/2d';
import { tileFlagsToMatrix } from './gid.js';
import {
  MAP_SCHEMA_VERSION,
  cellToWorld,
  clearTile,
  getMarker,
  getMarkers,
  getTile,
  getWorldBounds,
  parseTileMap,
  resolveLayer,
  setTile,
  worldToCell,
} from './data.js';
import {
  isCellSolid,
  querySolidRects,
  resolveTileCollision,
} from './collision.js';

function applyFallbackFlagTransform(ctx, flags, drawX, drawY, tileWidth, tileHeight) {
  const sx = flags & 8 ? -1 : 1;
  const sy = flags & 4 ? -1 : 1;
  const tx = sx < 0 ? tileWidth : 0;
  const ty = sy < 0 ? tileHeight : 0;
  ctx.translate(drawX + tx, drawY + ty);
  ctx.scale(sx, sy);
  if (flags & 2) {
    ctx.rotate(Math.PI * 0.5);
    ctx.scale(1, -1);
  }
}

export class TileMap2D extends Node2D {
  constructor(props = {}) {
    super(props);
    if (!props.map) {
      throw new TypeError('TileMap2D requires a map option');
    }
    const rawMap = props.map;
    this.map = rawMap.schemaVersion === MAP_SCHEMA_VERSION && Array.isArray(rawMap.markerList)
      ? rawMap
      : parseTileMap(rawMap);
    this.cull = props.cull !== false;
    this.cullPadding = Number.isFinite(props.cullPadding) ? Math.max(0, props.cullPadding) : 0;
    this._images = new Map();
    this._lastSafeLayout = null;
    this._lastRenderedTiles = 0;

    if (props.images) {
      this._registerImages(props.images);
    }

    this._setLayoutSize(
      this.map.width * this.map.tileWidth,
      this.map.height * this.map.tileHeight,
    );
  }

  get lastRenderedTiles() {
    return this._lastRenderedTiles;
  }

  _registerImages(images) {
    if (Array.isArray(images)) {
      for (let i = 0; i < images.length; i++) {
        if (images[i]) this._images.set(i, images[i]);
      }
      return;
    }
    if (images instanceof Map) {
      for (const [key, img] of images.entries()) {
        if (img) this.setSheetImage(key, img);
      }
      return;
    }
    if (typeof images === 'object') {
      for (const [key, img] of Object.entries(images)) {
        if (img) this.setSheetImage(key, img);
      }
    }
  }

  _resolveSheetIndex(keyOrIndex) {
    if (typeof keyOrIndex === 'number') {
      return Number.isSafeInteger(keyOrIndex) && keyOrIndex >= 0 && keyOrIndex < this.map.sheets.length
        ? keyOrIndex
        : -1;
    }
    if (typeof keyOrIndex === 'string') {
      const asNum = Number(keyOrIndex);
      if (Number.isSafeInteger(asNum) && String(asNum) === keyOrIndex && asNum >= 0 && asNum < this.map.sheets.length) {
        return asNum;
      }
      for (let i = 0; i < this.map.sheets.length; i++) {
        const sheet = this.map.sheets[i];
        if (sheet.image === keyOrIndex || sheet.name === keyOrIndex) return i;
      }
    }
    return -1;
  }

  setSheetImage(keyOrIndex, image) {
    const index = this._resolveSheetIndex(keyOrIndex);
    if (index < 0) {
      throw new RangeError(`Unknown tileset sheet: ${String(keyOrIndex)}`);
    }
    if (image) {
      this._images.set(index, image);
    } else {
      this._images.delete(index);
    }
    return this;
  }

  getSheetImage(keyOrIndex) {
    const index = this._resolveSheetIndex(keyOrIndex);
    return index >= 0 ? (this._images.get(index) || null) : null;
  }

  getLayer(nameOrIndex) {
    return resolveLayer(this.map, nameOrIndex);
  }

  setLayerVisible(nameOrIndex, visible) {
    const layer = resolveLayer(this.map, nameOrIndex);
    if (!layer) throw new RangeError(`Unknown tile layer: ${String(nameOrIndex)}`);
    layer.visible = Boolean(visible);
    return this;
  }

  getLayerVisible(nameOrIndex) {
    const layer = resolveLayer(this.map, nameOrIndex);
    return layer ? layer.visible : false;
  }

  setLayerOpacity(nameOrIndex, opacity) {
    const layer = resolveLayer(this.map, nameOrIndex);
    if (!layer) throw new RangeError(`Unknown tile layer: ${String(nameOrIndex)}`);
    const next = Number(opacity);
    if (!Number.isFinite(next)) throw new RangeError(`Invalid layer opacity: ${String(opacity)}`);
    layer.opacity = Math.max(0, Math.min(1, next));
    return this;
  }

  getLayerOpacity(nameOrIndex) {
    const layer = resolveLayer(this.map, nameOrIndex);
    return layer ? layer.opacity : 0;
  }

  _getWorldOffset() {
    if (!this.parent) {
      return { x: this.x, y: this.y };
    }
    return this.localToGlobal(0, 0);
  }

  worldToCell(x, y) {
    const off = this._getWorldOffset();
    return worldToCell(this.map, x - off.x, y - off.y);
  }

  cellToWorld(col, row) {
    const off = this._getWorldOffset();
    const cell = cellToWorld(this.map, col, row);
    return {
      x: cell.x + off.x,
      y: cell.y + off.y,
      width: cell.width,
      height: cell.height,
    };
  }

  getWorldBounds() {
    const off = this._getWorldOffset();
    const bounds = getWorldBounds(this.map);
    return {
      x: bounds.x + off.x,
      y: bounds.y + off.y,
      width: bounds.width,
      height: bounds.height,
      left: bounds.left + off.x,
      top: bounds.top + off.y,
      right: bounds.right + off.x,
      bottom: bounds.bottom + off.y,
    };
  }

  getTile(layerRef, col, row) {
    return getTile(this.map, layerRef, col, row);
  }

  setTile(layerRef, col, row, gidOrRaw, flags) {
    return setTile(this.map, layerRef, col, row, gidOrRaw, flags);
  }

  clearTile(layerRef, col, row) {
    return clearTile(this.map, layerRef, col, row);
  }

  isCellSolid(col, row, options) {
    return isCellSolid(this.map, col, row, options);
  }

  querySolidRects(aabb, options) {
    const off = this._getWorldOffset();
    if (off.x === 0 && off.y === 0) {
      return querySolidRects(this.map, aabb, options);
    }
    const localAabb = {
      x: aabb.x - off.x,
      y: aabb.y - off.y,
      width: aabb.width,
      height: aabb.height,
    };
    return querySolidRects(this.map, localAabb, options).map((rect) => ({
      ...rect,
      x: rect.x + off.x,
      y: rect.y + off.y,
    }));
  }

  resolveTileCollision(body, dx = 0, dy = 0, options) {
    const off = this._getWorldOffset();
    if (off.x === 0 && off.y === 0) {
      return resolveTileCollision(this.map, body, dx, dy, options);
    }
    const localBody = {
      x: body.x - off.x,
      y: body.y - off.y,
      width: body.width,
      height: body.height,
    };
    const res = resolveTileCollision(this.map, localBody, dx, dy, options);
    const shiftHit = (hit) => ({ ...hit, x: hit.x + off.x, y: hit.y + off.y });
    const hitX = res.hitX.map(shiftHit);
    const hitY = res.hitY.map(shiftHit);
    return {
      ...res,
      x: res.x + off.x,
      y: res.y + off.y,
      hitX,
      hitY,
      hits: hitX.concat(hitY),
    };
  }

  getMarker(name) {
    const marker = getMarker(this.map, name);
    if (!marker) return null;
    const off = this._getWorldOffset();
    if (off.x === 0 && off.y === 0) return marker;
    return { ...marker, x: marker.x + off.x, y: marker.y + off.y };
  }

  getMarkers(filter) {
    const list = getMarkers(this.map, filter);
    const off = this._getWorldOffset();
    if (off.x === 0 && off.y === 0) return list;
    return list.map((m) => ({ ...m, x: m.x + off.x, y: m.y + off.y }));
  }

  _measure(_ctx, _maxWidth) {
    return {
      width: this.map.width * this.map.tileWidth,
      height: this.map.height * this.map.tileHeight,
    };
  }

  _layout(_ctx, safeLayout) {
    this._lastSafeLayout = safeLayout || null;
    this._setLayoutSize(
      this.map.width * this.map.tileWidth,
      this.map.height * this.map.tileHeight,
    );
  }

  _worldToLocalPoint(worldX, worldY, scene) {
    const chain = [];
    let cur = this;
    while (cur && cur !== scene && cur !== scene?.hud) {
      chain.push(cur);
      cur = cur.parent;
    }
    let pt = { x: worldX, y: worldY };
    for (let i = chain.length - 1; i >= 0; i--) {
      pt = chain[i].parentToLocal(pt.x, pt.y);
    }
    return pt;
  }

  _computeVisibleCellBounds() {
    const map = this.map;
    if (!this.cull) {
      return { minCol: 0, maxCol: map.width - 1, minRow: 0, maxRow: map.height - 1 };
    }

    const scene = this._getScene();
    const layout = scene?.app?.layout || this._lastSafeLayout;
    if (!layout || typeof layout.getViewportDesignRect !== 'function') {
      return { minCol: 0, maxCol: map.width - 1, minRow: 0, maxRow: map.height - 1 };
    }

    let inHud = false;
    let cur = this;
    while (cur) {
      if (scene && cur === scene.hud) {
        inHud = true;
        break;
      }
      cur = cur.parent;
    }

    const view = layout.getViewportDesignRect();
    const corners = [
      [view.left, view.top],
      [view.right, view.top],
      [view.right, view.bottom],
      [view.left, view.bottom],
    ];

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < 4; i++) {
      const [dx, dy] = corners[i];
      const worldPt = !inHud && scene && typeof scene.designToWorld === 'function'
        ? scene.designToWorld(dx, dy, layout)
        : { x: dx, y: dy };
      const localPt = this._worldToLocalPoint(worldPt.x, worldPt.y, scene);
      if (localPt.x < minX) minX = localPt.x;
      if (localPt.x > maxX) maxX = localPt.x;
      if (localPt.y < minY) minY = localPt.y;
      if (localPt.y > maxY) maxY = localPt.y;
    }

    const pad = this.cullPadding;
    const ox = map.origin[0];
    const oy = map.origin[1];
    const minCol = Math.max(0, Math.floor((minX - pad - ox) / map.tileWidth));
    const maxCol = Math.min(map.width - 1, Math.ceil((maxX + pad - ox) / map.tileWidth) - 1);
    const minRow = Math.max(0, Math.floor((minY - pad - oy) / map.tileHeight));
    const maxRow = Math.min(map.height - 1, Math.ceil((maxY + pad - oy) / map.tileHeight) - 1);

    return { minCol, maxCol, minRow, maxRow };
  }

  _drawSelf(ctx) {
    const map = this.map;
    const { minCol, maxCol, minRow, maxRow } = this._computeVisibleCellBounds();
    if (minCol > maxCol || minRow > maxRow) {
      this._lastRenderedTiles = 0;
      return;
    }

    const tw = map.tileWidth;
    const th = map.tileHeight;
    const ox = map.origin[0];
    const oy = map.origin[1];
    const baseAlpha = ctx.globalAlpha !== undefined ? ctx.globalAlpha : 1;
    const hasTransform = typeof ctx.transform === 'function';
    let rendered = 0;

    for (let l = 0; l < map.layers.length; l++) {
      const layer = map.layers[l];
      if (!layer.visible || layer.opacity <= 0) continue;

      const restoreAlpha = layer.opacity < 1;
      if (restoreAlpha) {
        ctx.globalAlpha = baseAlpha * layer.opacity;
      }

      try {
        for (let row = minRow; row <= maxRow; row++) {
          const rowOffset = row * map.width;
          const drawY = oy + row * th;
          for (let col = minCol; col <= maxCol; col++) {
            const tile = layer.tiles[rowOffset + col];
            if (!tile || tile.gid === 0) continue;
            const img = this._images.get(tile.sheet);
            if (!img) continue;

            const sheet = map.sheets[tile.sheet];
            const srcX = (tile.local % sheet.columns) * tw;
            const srcY = Math.floor(tile.local / sheet.columns) * th;
            const drawX = ox + col * tw;

            if ((tile.flags & 14) === 0) {
              ctx.drawImage(img, srcX, srcY, tw, th, drawX, drawY, tw, th);
            } else {
              ctx.save();
              try {
                if (hasTransform) {
                  const [a, b, c, d, tx, ty] = tileFlagsToMatrix(tile.flags, tw, th);
                  ctx.transform(a, b, c, d, drawX + tx, drawY + ty);
                } else {
                  applyFallbackFlagTransform(ctx, tile.flags, drawX, drawY, tw, th);
                }
                ctx.drawImage(img, srcX, srcY, tw, th, 0, 0, tw, th);
              } finally {
                ctx.restore();
              }
            }
            rendered += 1;
          }
        }
      } finally {
        if (restoreAlpha) {
          ctx.globalAlpha = baseAlpha;
        }
      }
    }

    this._lastRenderedTiles = rendered;
  }

  destroy(ownerScene = null) {
    this._images.clear();
    this._lastSafeLayout = null;
    this._lastRenderedTiles = 0;
    super.destroy(ownerScene);
  }
}
