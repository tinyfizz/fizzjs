// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function compareHeapItems(a, b) {
  if (a.f !== b.f) return a.f < b.f;
  if (a.g !== b.g) return a.g > b.g;
  return a.seq < b.seq;
}

/**
 * Create a lightweight deterministic A* / Dijkstra navigator over any weighted graph adapter
 * `{ getNeighbors(nodeId), heuristic?(fromId, toId) }`.
 */
export function createGraphNavigator(adapter) {
  if (!adapter || typeof adapter !== 'object' || typeof adapter.getNeighbors !== 'function') {
    throw new TypeError('Expected graph adapter with a getNeighbors(nodeId) function');
  }

  const getNeighbors = adapter.getNeighbors;
  const heuristic = typeof adapter.heuristic === 'function' ? adapter.heuristic : null;

  function findPath(startId, endId, options = {}) {
    const astar = options.astar !== false;
    const edge = typeof options.edge === 'function' ? options.edge : null;
    const maxVisited = options.maxVisited !== undefined ? options.maxVisited : Infinity;

    if (maxVisited !== Infinity && (!Number.isInteger(maxVisited) || maxVisited < 1)) {
      throw new RangeError(`Expected positive integer for maxVisited, got ${String(maxVisited)}`);
    }

    if (Object.is(startId, endId)) {
      return { status: 'same', path: [startId], cost: 0, visited: 1 };
    }

    const dist = new Map();
    const prev = new Map();
    const heap = [];
    let seqCounter = 0;
    let visited = 0;

    function push(id, g) {
      let h = 0;
      if (astar && heuristic) {
        h = heuristic(id, endId);
        if (typeof h !== 'number' || !Number.isFinite(h) || h < 0) {
          throw new RangeError(`Heuristic must return a finite non-negative number, got ${String(h)}`);
        }
      }
      const item = { id, g, f: g + h, seq: seqCounter };
      seqCounter += 1;
      let k = heap.length;
      heap.push(item);
      while (k > 0) {
        const parent = (k - 1) >> 1;
        if (!compareHeapItems(item, heap[parent])) break;
        heap[k] = heap[parent];
        k = parent;
      }
      heap[k] = item;
    }

    function pop() {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length > 0) {
        let k = 0;
        const len = heap.length;
        while (true) {
          const left = (k << 1) + 1;
          if (left >= len) break;
          let best = left;
          const right = left + 1;
          if (right < len && compareHeapItems(heap[right], heap[left])) {
            best = right;
          }
          if (!compareHeapItems(heap[best], last)) break;
          heap[k] = heap[best];
          k = best;
        }
        heap[k] = last;
      }
      return top;
    }

    dist.set(startId, 0);
    push(startId, 0);

    while (heap.length > 0) {
      const current = pop();
      const currentBest = dist.get(current.id);
      if (currentBest !== current.g) continue;

      if (visited >= maxVisited) {
        return { status: 'unreachable', path: [], cost: null, visited };
      }
      visited += 1;

      if (Object.is(current.id, endId)) {
        const path = [endId];
        let cursor = endId;
        while (!Object.is(cursor, startId)) {
          cursor = prev.get(cursor);
          path.push(cursor);
        }
        path.reverse();
        return { status: 'ok', path, cost: current.g, visited };
      }

      const neighbors = getNeighbors(current.id);
      if (!neighbors) continue;

      for (const entry of neighbors) {
        if (!entry || typeof entry !== 'object') continue;
        const nextId = entry.id !== undefined ? entry.id : entry.to;
        if (nextId === undefined) continue;
        const rawCost = entry.cost !== undefined
          ? entry.cost
          : (entry.weight !== undefined ? entry.weight : 1);

        if (typeof rawCost !== 'number' || !Number.isFinite(rawCost) || rawCost < 0) {
          throw new RangeError(`Expected finite non-negative edge cost, got ${String(rawCost)}`);
        }
        if (edge && !edge(current.id, nextId, rawCost)) continue;

        const candidateG = current.g + rawCost;
        const existingG = dist.get(nextId);
        if (existingG === undefined || candidateG < existingG) {
          dist.set(nextId, candidateG);
          prev.set(nextId, current.id);
          push(nextId, candidateG);
        }
      }
    }

    return { status: 'unreachable', path: [], cost: null, visited };
  }

  return {
    findPath,
  };
}
