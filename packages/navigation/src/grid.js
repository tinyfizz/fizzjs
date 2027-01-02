// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

const GID_MASK = 0x0fffffff;
const SQRT2 = Math.SQRT2;
const OCTILE_DIAG_DELTA = SQRT2 - 1;

function assertPositiveInt(value, label) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new RangeError(`Expected positive integer for ${label}, got ${String(value)}`);
  }
}

function extractGid(tile) {
  if (typeof tile === 'number') {
    return (tile >>> 0) & GID_MASK;
  }
  if (tile && typeof tile === 'object') {
    if (tile.gid !== undefined) {
      return (tile.gid >>> 0) & GID_MASK;
    }
    if (tile.raw !== undefined) {
      return (tile.raw >>> 0) & GID_MASK;
    }
  }
  return 0;
}

function lookupCostByGid(costByGid, gid) {
  if (!costByGid) return undefined;
  if (costByGid instanceof Map) {
    return costByGid.get(gid);
  }
  if (Object.hasOwn(costByGid, gid)) {
    return costByGid[gid];
  }
  return undefined;
}

/**
 * Create a reusable A* / Dijkstra search workspace backed by pre-allocated TypedArrays.
 * Uses `Uint32Array` generation stamping for O(1) reset and a TypedArray binary heap so repeated
 * searches allocate zero scratch buffers per query.
 */
export function createAStarWorkspace(width, height) {
  assertPositiveInt(width, 'width');
  assertPositiveInt(height, 'height');

  const n = width * height;
  const dist = new Float32Array(n);
  const prev = new Int32Array(n);
  const stamp = new Uint32Array(n);

  let heapCap = Math.min(Math.max(256, n), 16384);
  let heapNode = new Int32Array(heapCap);
  let heapF = new Float32Array(heapCap);
  let heapG = new Float32Array(heapCap);
  let currentStamp = 0;

  function ensureHeapCapacity(needed) {
    if (needed <= heapCap) return;
    const nextCap = Math.max(needed, heapCap * 2);
    const nextNode = new Int32Array(nextCap);
    const nextF = new Float32Array(nextCap);
    const nextG = new Float32Array(nextCap);
    nextNode.set(heapNode);
    nextF.set(heapF);
    nextG.set(heapG);
    heapNode = nextNode;
    heapF = nextF;
    heapG = nextG;
    heapCap = nextCap;
  }

  function findPath(costs, start, end, options = {}) {
    if (!costs || costs.length !== n) {
      throw new RangeError(`Expected costs length ${n}, got ${costs ? costs.length : 0}`);
    }
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      start >= n ||
      end < 0 ||
      end >= n
    ) {
      throw new RangeError('Start or end cell index outside grid bounds');
    }

    const astar = options.astar !== false;
    const diagonal = options.diagonal === true;
    const allowCornerCutting = options.allowCornerCutting === true;
    const edge = typeof options.edge === 'function' ? options.edge : null;
    const maxVisited = options.maxVisited !== undefined ? options.maxVisited : Infinity;

    if (maxVisited !== Infinity && (!Number.isInteger(maxVisited) || maxVisited < 1)) {
      throw new RangeError(`Expected positive integer for maxVisited, got ${String(maxVisited)}`);
    }

    let heuristicScale = 1;
    if (astar) {
      if (options.heuristicScale !== undefined) {
        if (
          typeof options.heuristicScale !== 'number' ||
          !Number.isFinite(options.heuristicScale) ||
          options.heuristicScale < 0
        ) {
          throw new RangeError(`Expected finite non-negative heuristicScale, got ${String(options.heuristicScale)}`);
        }
        heuristicScale = options.heuristicScale;
      } else {
        let minPositive = Infinity;
        for (let idx = 0; idx < n; idx += 1) {
          const c = costs[idx];
          if (c > 0 && c < minPositive) minPositive = c;
        }
        heuristicScale = minPositive === Infinity ? 1 : minPositive;
      }
    }

    if (!(costs[start] > 0) || !(costs[end] > 0)) {
      return { status: 'blocked', path: [], cost: null, visited: 0 };
    }
    if (start === end) {
      return { status: 'same', path: [start], cost: 0, visited: 1 };
    }

    currentStamp += 1;
    if (currentStamp === 0xffffffff) {
      stamp.fill(0);
      currentStamp = 1;
    }
    const gen = currentStamp;

    const endX = end % width;
    const endY = (end / width) | 0;
    let heapSize = 0;
    let visited = 0;

    function push(node, g) {
      if (heapSize >= heapCap) ensureHeapCapacity(heapSize + 1);
      let h = 0;
      if (astar && heuristicScale > 0) {
        const dx = Math.abs((node % width) - endX);
        const dy = Math.abs(((node / width) | 0) - endY);
        if (diagonal) {
          h = (dx > dy ? dx + OCTILE_DIAG_DELTA * dy : dy + OCTILE_DIAG_DELTA * dx) * heuristicScale;
        } else {
          h = (dx + dy) * heuristicScale;
        }
      }
      const f = g + h;
      let k = heapSize;
      heapSize += 1;
      while (k > 0) {
        const parent = (k - 1) >> 1;
        const pf = heapF[parent];
        if (
          f > pf ||
          (f === pf && (g < heapG[parent] || (g === heapG[parent] && node >= heapNode[parent])))
        ) {
          break;
        }
        heapNode[k] = heapNode[parent];
        heapF[k] = pf;
        heapG[k] = heapG[parent];
        k = parent;
      }
      heapNode[k] = node;
      heapF[k] = f;
      heapG[k] = g;
    }

    function relax(from, next, stepCost) {
      if (edge && !edge(from, next)) return;
      const candidateG = dist[from] + stepCost;
      if (stamp[next] !== gen || candidateG < dist[next]) {
        stamp[next] = gen;
        dist[next] = candidateG;
        prev[next] = from;
        push(next, dist[next]);
      }
    }

    stamp[start] = gen;
    dist[start] = 0;
    prev[start] = -1;
    push(start, 0);

    while (heapSize > 0) {
      const i = heapNode[0];
      const g = heapG[0];
      heapSize -= 1;
      if (heapSize > 0) {
        const lastNode = heapNode[heapSize];
        const lastF = heapF[heapSize];
        const lastG = heapG[heapSize];
        let k = 0;
        const half = heapSize >> 1;
        while (k < half) {
          let best = (k << 1) + 1;
          let bf = heapF[best];
          let bg = heapG[best];
          let bn = heapNode[best];
          const right = best + 1;
          if (right < heapSize) {
            const rf = heapF[right];
            const rg = heapG[right];
            const rn = heapNode[right];
            if (rf < bf || (rf === bf && (rg > bg || (rg === bg && rn < bn)))) {
              best = right;
              bf = rf;
              bg = rg;
              bn = rn;
            }
          }
          if (
            lastF < bf ||
            (lastF === bf && (lastG > bg || (lastG === bg && lastNode <= bn)))
          ) {
            break;
          }
          heapNode[k] = bn;
          heapF[k] = bf;
          heapG[k] = bg;
          k = best;
        }
        heapNode[k] = lastNode;
        heapF[k] = lastF;
        heapG[k] = lastG;
      }

      if (stamp[i] !== gen || g !== dist[i]) continue;
      if (visited >= maxVisited) {
        return { status: 'unreachable', path: [], cost: null, visited };
      }
      visited += 1;

      if (i === end) {
        const rev = [end];
        let cur = end;
        while (cur !== start) {
          cur = prev[cur];
          rev.push(cur);
        }
        rev.reverse();
        return { status: 'ok', path: rev, cost: g, visited };
      }

      const col = i % width;
      const row = (i / width) | 0;

      const canUp = row > 0;
      const canDown = row < height - 1;
      const canLeft = col > 0;
      const canRight = col < width - 1;

      const up = canUp ? i - width : -1;
      const down = canDown ? i + width : -1;
      const left = canLeft ? i - 1 : -1;
      const right = canRight ? i + 1 : -1;

      const upPassable = canUp && costs[up] > 0;
      const downPassable = canDown && costs[down] > 0;
      const leftPassable = canLeft && costs[left] > 0;
      const rightPassable = canRight && costs[right] > 0;

      if (upPassable) relax(i, up, costs[up]);
      if (downPassable) relax(i, down, costs[down]);
      if (leftPassable) relax(i, left, costs[left]);
      if (rightPassable) relax(i, right, costs[right]);

      if (diagonal) {
        if (canUp && canLeft) {
          const ul = up - 1;
          const c = costs[ul];
          if (c > 0 && (allowCornerCutting || (upPassable && leftPassable))) {
            relax(i, ul, c * SQRT2);
          }
        }
        if (canUp && canRight) {
          const ur = up + 1;
          const c = costs[ur];
          if (c > 0 && (allowCornerCutting || (upPassable && rightPassable))) {
            relax(i, ur, c * SQRT2);
          }
        }
        if (canDown && canLeft) {
          const dl = down - 1;
          const c = costs[dl];
          if (c > 0 && (allowCornerCutting || (downPassable && leftPassable))) {
            relax(i, dl, c * SQRT2);
          }
        }
        if (canDown && canRight) {
          const dr = down + 1;
          const c = costs[dr];
          if (c > 0 && (allowCornerCutting || (downPassable && rightPassable))) {
            relax(i, dr, c * SQRT2);
          }
        }
      }
    }

    return { status: 'unreachable', path: [], cost: null, visited };
  }

  return {
    width,
    height,
    cellCount: n,
    get workspaceBytes() {
      return (
        dist.byteLength +
        prev.byteLength +
        stamp.byteLength +
        heapNode.byteLength +
        heapF.byteLength +
        heapG.byteLength
      );
    },
    findPath,
  };
}

/**
 * Build a row-major `Float32Array` traversal cost grid from a `fizzdev map compile` `1.0` JSON
 * payload or duck-typed `TileMapData` (`0` = blocked, `> 0` = traversal cost).
 */
export function buildGridCostsFromMap(map, options = {}) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) {
    throw new TypeError('Expected map object with width, height, and layers');
  }
  assertPositiveInt(map.width, 'map.width');
  assertPositiveInt(map.height, 'map.height');
  if (!Array.isArray(map.layers)) {
    throw new TypeError('Expected map.layers to be an array');
  }

  const defaultCost = options.defaultCost !== undefined ? options.defaultCost : 1;
  if (typeof defaultCost !== 'number' || !Number.isFinite(defaultCost) || defaultCost < 0) {
    throw new RangeError(`Expected finite non-negative defaultCost, got ${String(defaultCost)}`);
  }

  const layerFilter = Array.isArray(options.layers) ? new Set(options.layers) : null;
  const solidSet = options.solidGids instanceof Set
    ? options.solidGids
    : Array.isArray(options.solidGids)
      ? new Set(options.solidGids.map((g) => (g >>> 0) & GID_MASK))
      : null;
  const costByGid = options.costByGid ?? null;
  const respectBoxes = options.respectBoxes !== false;
  const respectLayerSolid = options.respectLayerSolid !== false;

  const cellCount = map.width * map.height;
  const costs = new Float32Array(cellCount);
  costs.fill(defaultCost);

  for (let l = 0; l < map.layers.length; l += 1) {
    const layer = map.layers[l];
    if (!layer || typeof layer !== 'object') continue;
    if (layerFilter && !layerFilter.has(layer.name)) continue;
    const tiles = layer.tiles;
    if (!Array.isArray(tiles) || tiles.length !== cellCount) {
      throw new RangeError(
        `Layer "${layer.name ?? l}" expected ${cellCount} tiles, got ${Array.isArray(tiles) ? tiles.length : 0}`,
      );
    }

    const layerSolid = layer.solid === true;
    for (let i = 0; i < cellCount; i += 1) {
      const tile = tiles[i];
      const gid = extractGid(tile);
      if (gid === 0) continue;

      const override = lookupCostByGid(costByGid, gid);
      if (override !== undefined) {
        if (typeof override !== 'number' || !Number.isFinite(override) || override < 0) {
          throw new RangeError(`Invalid costByGid value for GID ${gid}: ${String(override)}`);
        }
        costs[i] = override;
        continue;
      }

      if (solidSet && solidSet.has(gid)) {
        costs[i] = 0;
        continue;
      }

      const hasBoxes = Boolean(tile && typeof tile === 'object' && Array.isArray(tile.boxes));
      if (respectBoxes && hasBoxes && tile.boxes.length > 0) {
        costs[i] = 0;
        continue;
      }

      if (respectLayerSolid && layerSolid && !(hasBoxes && tile.boxes.length === 0)) {
        costs[i] = 0;
      }
    }
  }

  return costs;
}

/**
 * Create a stateful Grid A* navigator wrapping `createAStarWorkspace` and a mutable cost grid.
 */
export function createGridNavigator(options = {}) {
  if (!options || typeof options !== 'object') {
    throw new TypeError('Expected options object for createGridNavigator');
  }

  const map = options.map ?? null;
  const width = map ? map.width : options.width;
  const height = map ? map.height : options.height;
  assertPositiveInt(width, 'width');
  assertPositiveInt(height, 'height');

  const tileWidth = options.tileWidth ?? map?.tileWidth ?? map?.tile ?? 32;
  const tileHeight = options.tileHeight ?? map?.tileHeight ?? map?.tile ?? 32;
  if (typeof tileWidth !== 'number' || !Number.isFinite(tileWidth) || tileWidth <= 0) {
    throw new RangeError(`Expected positive finite tileWidth, got ${String(tileWidth)}`);
  }
  if (typeof tileHeight !== 'number' || !Number.isFinite(tileHeight) || tileHeight <= 0) {
    throw new RangeError(`Expected positive finite tileHeight, got ${String(tileHeight)}`);
  }

  const rawOrigin = options.origin ?? map?.origin ?? [0, 0];
  const originX = Array.isArray(rawOrigin) ? rawOrigin[0] : (rawOrigin.x ?? 0);
  const originY = Array.isArray(rawOrigin) ? rawOrigin[1] : (rawOrigin.y ?? 0);
  if (!Number.isFinite(originX) || !Number.isFinite(originY)) {
    throw new RangeError('Expected finite origin coordinates');
  }

  const defaultCost = options.defaultCost !== undefined ? options.defaultCost : 1;
  if (typeof defaultCost !== 'number' || !Number.isFinite(defaultCost) || defaultCost < 0) {
    throw new RangeError(`Expected finite non-negative defaultCost, got ${String(defaultCost)}`);
  }

  const cellCount = width * height;
  let costs;
  if (options.costs) {
    if (options.costs.length !== cellCount) {
      throw new RangeError(`Expected costs length ${cellCount}, got ${options.costs.length}`);
    }
    costs = new Float32Array(options.costs);
  } else if (map) {
    costs = buildGridCostsFromMap(map, options);
  } else {
    costs = new Float32Array(cellCount);
    costs.fill(defaultCost);
  }

  const defaultDiagonal = options.diagonal === true;
  const defaultAllowCornerCutting = options.allowCornerCutting === true;
  const workspace = createAStarWorkspace(width, height);
  let cachedMinPositiveCost = 1;
  let minCostDirty = true;

  function getMinPositiveCost() {
    if (minCostDirty) {
      let minPositive = Infinity;
      for (let i = 0; i < cellCount; i += 1) {
        const c = costs[i];
        if (c > 0 && c < minPositive) minPositive = c;
      }
      cachedMinPositiveCost = minPositive === Infinity ? 1 : minPositive;
      minCostDirty = false;
    }
    return cachedMinPositiveCost;
  }

  function resolveCellIndex(cell) {
    if (typeof cell === 'number') {
      return Number.isInteger(cell) && cell >= 0 && cell < cellCount ? cell : -1;
    }
    if (Array.isArray(cell) && cell.length >= 2) {
      const col = cell[0];
      const row = cell[1];
      if (!Number.isInteger(col) || !Number.isInteger(row)) return -1;
      if (col < 0 || row < 0 || col >= width || row >= height) return -1;
      return row * width + col;
    }
    if (cell && typeof cell === 'object') {
      const col = cell.col;
      const row = cell.row;
      if (!Number.isInteger(col) || !Number.isInteger(row)) return -1;
      if (col < 0 || row < 0 || col >= width || row >= height) return -1;
      return row * width + col;
    }
    return -1;
  }

  function cellIndex(col, row) {
    if (!Number.isInteger(col) || !Number.isInteger(row)) return -1;
    if (col < 0 || row < 0 || col >= width || row >= height) return -1;
    return row * width + col;
  }

  function cellCoords(cell) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= cellCount) {
      throw new RangeError(`Cell index out of bounds: ${String(cell)}`);
    }
    return {
      col: cell % width,
      row: (cell / width) | 0,
    };
  }

  function getCellCost(colOrIndex, row) {
    const idx = row === undefined ? resolveCellIndex(colOrIndex) : cellIndex(colOrIndex, row);
    return idx === -1 ? 0 : costs[idx];
  }

  function setCellCost(colOrIndex, rowOrCost, maybeCost) {
    let idx;
    let cost;
    if (maybeCost === undefined) {
      idx = resolveCellIndex(colOrIndex);
      cost = rowOrCost;
    } else {
      idx = cellIndex(colOrIndex, rowOrCost);
      cost = maybeCost;
    }
    if (idx === -1) {
      throw new RangeError('Cell outside grid bounds');
    }
    if (typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0) {
      throw new RangeError(`Expected finite non-negative cost, got ${String(cost)}`);
    }
    costs[idx] = cost;
    minCostDirty = true;
  }

  function setCellBlocked(colOrIndex, rowOrBlocked, maybeBlocked) {
    let idx;
    let blocked;
    if (maybeBlocked === undefined) {
      idx = resolveCellIndex(colOrIndex);
      blocked = Boolean(rowOrBlocked);
    } else {
      idx = cellIndex(colOrIndex, rowOrBlocked);
      blocked = Boolean(maybeBlocked);
    }
    if (idx === -1) {
      throw new RangeError('Cell outside grid bounds');
    }
    costs[idx] = blocked ? 0 : (defaultCost > 0 ? defaultCost : 1);
    minCostDirty = true;
  }

  function worldToCell(worldX, worldY) {
    if (!Number.isFinite(worldX) || !Number.isFinite(worldY)) return -1;
    const col = Math.floor((worldX - originX) / tileWidth);
    const row = Math.floor((worldY - originY) / tileHeight);
    return col >= 0 && row >= 0 && col < width && row < height
      ? row * width + col
      : -1;
  }

  function cellToWorld(cell) {
    const idx = resolveCellIndex(cell);
    if (idx === -1) {
      throw new RangeError(`Cell outside grid bounds: ${String(cell)}`);
    }
    const col = idx % width;
    const row = (idx / width) | 0;
    return [
      originX + col * tileWidth + tileWidth * 0.5,
      originY + row * tileHeight + tileHeight * 0.5,
    ];
  }

  function findPath(startCell, endCell, queryOptions = {}) {
    const startIdx = resolveCellIndex(startCell);
    const endIdx = resolveCellIndex(endCell);
    if (startIdx === -1 || endIdx === -1) {
      return { status: 'out-of-bounds', cells: [], points: [], cost: null, visited: 0 };
    }

    const result = workspace.findPath(costs, startIdx, endIdx, {
      astar: queryOptions.astar,
      diagonal: queryOptions.diagonal !== undefined ? queryOptions.diagonal : defaultDiagonal,
      allowCornerCutting: queryOptions.allowCornerCutting !== undefined
        ? queryOptions.allowCornerCutting
        : defaultAllowCornerCutting,
      edge: queryOptions.edge,
      maxVisited: queryOptions.maxVisited,
      heuristicScale: queryOptions.heuristicScale !== undefined
        ? queryOptions.heuristicScale
        : getMinPositiveCost(),
    });

    const points = new Array(result.path.length);
    for (let i = 0; i < result.path.length; i += 1) {
      points[i] = cellToWorld(result.path[i]);
    }

    return {
      status: result.status,
      cells: result.path,
      points,
      cost: result.cost,
      visited: result.visited,
    };
  }

  function findWorldPath(startX, startY, endX, endY, queryOptions = {}) {
    const startCell = worldToCell(startX, startY);
    const endCell = worldToCell(endX, endY);
    if (startCell === -1 || endCell === -1) {
      return { status: 'out-of-bounds', cells: [], points: [], cost: null, visited: 0 };
    }
    return findPath(startCell, endCell, queryOptions);
  }

  return {
    width,
    height,
    cellCount,
    tileWidth,
    tileHeight,
    origin: [originX, originY],
    costs,
    get workspaceBytes() {
      return workspace.workspaceBytes;
    },
    cellIndex,
    cellCoords,
    getCellCost,
    setCellCost,
    setCellBlocked,
    worldToCell,
    cellToWorld,
    findPath,
    findWorldPath,
  };
}
