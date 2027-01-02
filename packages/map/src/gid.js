// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export const GID_FLIP_H = 0x80000000;
export const GID_FLIP_V = 0x40000000;
export const GID_FLIP_D = 0x20000000;
export const GID_ROT_HEX120 = 0x10000000;
export const GID_MASK = 0x0fffffff;

export function decodeRawGid(raw) {
  if (!Number.isSafeInteger(raw) || raw < 0 || raw > 0xffffffff) {
    throw new RangeError(`Invalid uint32 GID: ${String(raw)}`);
  }
  const gid = raw & GID_MASK;
  const flags = raw >>> 28;
  return {
    raw,
    gid,
    flags,
    flipH: Boolean(flags & 8),
    flipV: Boolean(flags & 4),
    flipD: Boolean(flags & 2),
    hex120: Boolean(flags & 1),
  };
}

export function encodeRawGid(gid, flags = 0) {
  if (!Number.isSafeInteger(gid) || gid < 0 || gid > GID_MASK) {
    throw new RangeError(`Invalid GID: ${String(gid)}`);
  }
  if (!Number.isSafeInteger(flags) || flags < 0 || flags > 15) {
    throw new RangeError(`Invalid GID flags: ${String(flags)}`);
  }
  return flags * 0x10000000 + gid;
}

// Build the 2D affine matrix [a, b, c, d, tx, ty] in tile-local space for the 4-bit Tiled GID flags.
// Orthogonal order per Tiled spec: diagonal swap (bit 1) -> horizontal flip (bit 3) -> vertical flip (bit 2).
// Hexagonal rotation bit 0 (0x10000000) is preserved in flags and intentionally ignored on orthogonal tiles.
export function tileFlagsToMatrix(flags, tileWidth = 32, tileHeight = 32) {
  const x = flags & 8 ? -1 : 1;
  const y = flags & 4 ? -1 : 1;
  const tx = x < 0 ? tileWidth : 0;
  const ty = y < 0 ? tileHeight : 0;
  return flags & 2 ? [0, y, x, 0, tx, ty] : [x, 0, 0, y, tx, ty];
}

export function transformTilePoint(point, flags, tileWidth = 32, tileHeight = 32) {
  const [a, b, c, d, tx, ty] = tileFlagsToMatrix(flags, tileWidth, tileHeight);
  const px = point[0];
  const py = point[1];
  return [a * px + c * py + tx, b * px + d * py + ty];
}

export function transformTileCollisionRect(rect, flags, tileWidth = 32, tileHeight = 32) {
  const x = rect[0];
  const y = rect[1];
  const width = rect[2];
  const height = rect[3];
  const [x1, y1] = transformTilePoint([x, y], flags, tileWidth, tileHeight);
  const [x2, y2] = transformTilePoint([x + width, y + height], flags, tileWidth, tileHeight);
  return [
    Math.round(Math.min(x1, x2) * 1e6) / 1e6,
    Math.round(Math.min(y1, y2) * 1e6) / 1e6,
    Math.round(Math.abs(x2 - x1) * 1e6) / 1e6,
    Math.round(Math.abs(y2 - y1) * 1e6) / 1e6,
  ];
}
