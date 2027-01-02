// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGridCostsFromMap,
  createAStarWorkspace,
  createGraphNavigator,
  createGridNavigator,
  createNavMeshNavigator,
  parseNavMesh,
} from '../src/index.js';

// --- 1. Grid A* Workspace & Grid Navigator ---

test('createAStarWorkspace: 4-way, 8-way with/without corner cutting, edge & maxVisited', () => {
  // 4x4 grid with a diagonal-pinch wall at (1, 0) and (0, 1):
  //   col: 0 1 2 3
  // r0:    . # . .
  // r1:    # . . .
  // r2:    . . . .
  // r3:    . . . .
  const costs = new Float32Array([
    1, 0, 1, 1,
    0, 1, 1, 1,
    1, 1, 1, 1,
    1, 1, 1, 1,
  ]);
  const ws = createAStarWorkspace(4, 4);

  // 4-way cannot reach (1,1)=5 from (0,0)=0 because both (1,0) and (0,1) are blocked
  const fourWay = ws.findPath(costs, 0, 5);
  assert.equal(fourWay.status, 'unreachable');
  assert.deepEqual(fourWay.path, []);
  assert.equal(fourWay.cost, null);

  // 8-way without corner cutting also rejects squeezing between (1,0) and (0,1)
  const diagNoCut = ws.findPath(costs, 0, 5, { diagonal: true, allowCornerCutting: false });
  assert.equal(diagNoCut.status, 'unreachable');

  // 8-way with corner cutting succeeds directly in 1 diagonal step
  const diagCut = ws.findPath(costs, 0, 5, { diagonal: true, allowCornerCutting: true });
  assert.equal(diagCut.status, 'ok');
  assert.deepEqual(diagCut.path, [0, 5]);
  assert.ok(Math.abs(diagCut.cost - Math.SQRT2) < 1e-5);

  // Open (1, 0) so 4-way & 8-way without corner cutting can both find paths
  costs[1] = 1;
  const open4 = ws.findPath(costs, 0, 15);
  assert.equal(open4.status, 'ok');
  assert.equal(open4.cost, 6);

  const open8 = ws.findPath(costs, 0, 15, { diagonal: true });
  assert.equal(open8.status, 'ok');
  assert.ok(open8.cost < open4.cost);

  // Blocked start/end and same cell
  assert.equal(ws.findPath(costs, 4, 15).status, 'blocked');
  assert.equal(ws.findPath(costs, 0, 4).status, 'blocked');
  const same = ws.findPath(costs, 0, 0);
  assert.equal(same.status, 'same');
  assert.deepEqual(same.path, [0]);
  assert.equal(same.cost, 0);

  // Edge predicate blocking transitions into row 3
  const edgeBlocked = ws.findPath(costs, 0, 15, {
    edge: (_from, to) => to < 12,
  });
  assert.equal(edgeBlocked.status, 'unreachable');

  // maxVisited budget stops search early
  const budgetExceeded = ws.findPath(costs, 0, 15, { maxVisited: 2 });
  assert.equal(budgetExceeded.status, 'unreachable');
  assert.equal(budgetExceeded.visited, 2);
});

test('createAStarWorkspace: deterministic and zero-allocation workspace reuse', () => {
  const size = 16;
  const costs = new Float32Array(size * size).fill(1);
  for (let row = 1; row < size - 1; row += 1) {
    if (row !== 8) costs[row * size + 7] = 0;
  }

  const ws = createAStarWorkspace(size, size);
  const first = ws.findPath(costs, 0, size * size - 1);
  assert.equal(first.status, 'ok');
  const bytesAfterFirst = ws.workspaceBytes;

  for (let i = 0; i < 20; i += 1) {
    const again = ws.findPath(costs, 0, size * size - 1);
    assert.deepEqual(again, first);
  }
  assert.equal(ws.workspaceBytes, bytesAfterFirst);
});

test('buildGridCostsFromMap & createGridNavigator: fizzdev map compile 1.0 payload and dynamic obstacles', () => {
  // 5x3 compiled map.json matching fizzdev map compile schemaVersion 1.0
  // Row 0: floor(1), floor(1), wall(2 with box), floor(1), floor(1)
  // Row 1: floor(1), mud(3),   wall(2 with box), floor(1), floor(1)
  // Row 2: floor(1), floor(1), floor(1),         floor(1), floor(1)
  const floorTile = { raw: 1, gid: 1, flags: 0, boxes: [] };
  const wallTile = { raw: 2, gid: 2, flags: 0, boxes: [[0, 0, 32, 32]] };
  const mudTile = { raw: 3, gid: 3, flags: 0, boxes: [] };
  const emptyTile = { raw: 0, gid: 0, flags: 0, boxes: [] };

  const compiledMap = {
    schemaVersion: '1.0',
    width: 5,
    height: 3,
    tileWidth: 32,
    tileHeight: 32,
    origin: [10, 20],
    layers: [
      {
        name: 'terrain',
        tiles: [
          floorTile, floorTile, floorTile, floorTile, floorTile,
          floorTile, mudTile, floorTile, floorTile, floorTile,
          floorTile, floorTile, floorTile, floorTile, floorTile,
        ],
      },
      {
        name: 'walls',
        tiles: [
          emptyTile, emptyTile, wallTile, emptyTile, emptyTile,
          emptyTile, emptyTile, wallTile, emptyTile, emptyTile,
          emptyTile, emptyTile, emptyTile, emptyTile, emptyTile,
        ],
      },
    ],
    markers: {
      start: { x: 26, y: 36 },
      goal: { x: 154, y: 36 },
    },
  };

  const costs = buildGridCostsFromMap(compiledMap, {
    costByGid: { 3: 5 },
  });
  assert.equal(costs.length, 15);
  assert.equal(costs[2], 0); // wall at (2, 0)
  assert.equal(costs[7], 0); // wall at (2, 1)
  assert.equal(costs[6], 5); // mud at (1, 1)
  assert.equal(costs[12], 1); // gap at (2, 2)

  const nav = createGridNavigator({
    map: compiledMap,
    costByGid: { 3: 5 },
  });

  // Coordinate conversions respect map.origin = [10, 20]
  assert.equal(nav.worldToCell(26, 36), 0);
  assert.deepEqual(nav.cellToWorld(0), [26, 36]);
  assert.equal(nav.worldToCell(0, 0), -1);

  const path = nav.findWorldPath(
    compiledMap.markers.start.x,
    compiledMap.markers.start.y,
    compiledMap.markers.goal.x,
    compiledMap.markers.goal.y,
  );
  assert.equal(path.status, 'ok');
  // Must go around the wall via (2, 2) = cell 12 and avoid expensive mud (1, 1) = cell 6
  assert.ok(path.cells.includes(12));
  assert.ok(!path.cells.includes(6));
  assert.equal(path.points.length, path.cells.length);
  assert.deepEqual(path.points[0], [26, 36]);
  assert.deepEqual(path.points[path.points.length - 1], [154, 36]);

  // Dynamically block the only gap at (2, 2)
  nav.setCellBlocked(2, 2, true);
  assert.equal(nav.getCellCost(2, 2), 0);
  const blocked = nav.findPath([0, 0], [4, 0]);
  assert.equal(blocked.status, 'unreachable');

  // Unblock (2, 0) to open a direct top corridor
  nav.setCellBlocked(2, 0, false);
  const direct = nav.findPath({ col: 0, row: 0 }, { col: 4, row: 0 });
  assert.equal(direct.status, 'ok');
  assert.deepEqual(direct.cells, [0, 1, 2, 3, 4]);
  assert.equal(direct.cost, 4);

  // Out-of-bounds world query
  const oob = nav.findWorldPath(-100, -100, 154, 36);
  assert.equal(oob.status, 'out-of-bounds');
  assert.deepEqual(oob.cells, []);
});

// --- 2. NavMesh A* + Funnel Smoothing ---

/**
 * Build a triangulated square arena [0..100] x [0..100] with a central square hole [30..70] x [30..70]
 * matching the exact `fizzdev geometry compile` (`nav-collision.json`) schema.
 *
 * Outer ring (CW in y-down):
 *   0: (0,0), 1: (100,0), 2: (100,100), 3: (0,100)
 * Hole ring:
 *   4: (30,30), 5: (70,30), 6: (70,70), 7: (30,70)
 *
 * Partitioned into 8 non-overlapping triangles around the hole:
 *   Top strip:    T0 (0,1,4), T1 (1,5,4)
 *   Right strip:  T2 (1,2,5), T3 (2,6,5)
 *   Bottom strip: T4 (2,3,6), T5 (3,7,6)
 *   Left strip:   T6 (3,0,7), T7 (0,4,7)
 */
function createArenaWithHoleNavMeshDoc() {
  const vertices = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
    [30, 30],
    [70, 30],
    [70, 70],
    [30, 70],
  ];
  const triIndices = [
    [0, 1, 4], // T0: top-left
    [1, 5, 4], // T1: top-right
    [1, 2, 5], // T2: right-top
    [2, 6, 5], // T3: right-bottom
    [2, 3, 6], // T4: bottom-right
    [3, 7, 6], // T5: bottom-left
    [3, 0, 7], // T6: left-bottom
    [0, 4, 7], // T7: left-top
  ];
  const triangles = triIndices.map((indices, id) => {
    const [a, b, c] = indices.map((idx) => vertices[idx]);
    return {
      id,
      indices,
      centroid: [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3],
      centroidState: 'inside',
      area: Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * 0.5,
      neighbors: [],
    };
  });

  return {
    schemaVersion: '1.0',
    unit: 'design-px',
    coordinateSystem: 'y-down-cw-outer',
    regions: [
      {
        id: 'arena-hole',
        bounds: { minX: 0, minY: 0, maxX: 100, maxY: 100 },
        vertexCount: vertices.length,
        triangleCount: triangles.length,
        vertices,
        triangles,
      },
    ],
  };
}

test('parseNavMesh & createNavMeshNavigator: straight-line shortcut, hole detour, dynamic block, OOB', () => {
  const doc = createArenaWithHoleNavMeshDoc();
  const parsed = parseNavMesh(doc, 'arena-hole');
  assert.equal(parsed.id, 'arena-hole');
  assert.equal(parsed.triangles.length, 8);
  // Every triangle in this ring has exactly 2 neighbors
  for (const tri of parsed.triangles) {
    assert.equal(tri.neighbors.length, 2);
  }

  const nav = createNavMeshNavigator(parsed);

  // 1. Straight-line shortcut across multiple triangles along the top corridor (T0 -> T1 -> T2)
  const straight = nav.findPath([15, 10], [85, 10]);
  assert.equal(straight.status, 'ok');
  assert.ok(straight.triangles.length >= 2);
  // Funnel collapses intermediate portals into a 2-point straight line!
  assert.equal(straight.points.length, 2);
  assert.deepEqual(straight.points[0], [15, 10]);
  assert.deepEqual(straight.points[1], [85, 10]);
  assert.ok(Math.abs(straight.cost - 70) < 1e-6);

  // Compare with unsmoothed portal-midpoint path: smoothed must be strictly shorter
  const unsmoothed = nav.findPath([15, 10], [85, 10], { smooth: false });
  assert.equal(unsmoothed.status, 'ok');
  assert.ok(unsmoothed.points.length > 2);
  assert.ok(straight.cost < unsmoothed.cost);

  // 2. Detour around the central hole from top-left (10, 10) to bottom-right (90, 90)
  const detour = nav.findPath([10, 10], [90, 90]);
  assert.equal(detour.status, 'ok');
  // Tightest path around [30..70]x[30..70] hugs one of the hole's corners: (70, 30) or (30, 70)
  assert.equal(detour.points.length, 3);
  const corner = detour.points[1];
  const isTopRightCorner = corner[0] === 70 && corner[1] === 30;
  const isBottomLeftCorner = corner[0] === 30 && corner[1] === 70;
  assert.ok(isTopRightCorner || isBottomLeftCorner, `Expected hole corner, got [${corner}]`);
  const expectedDist = Math.hypot(60, 20) + Math.hypot(20, 60);
  assert.ok(Math.abs(detour.cost - expectedDist) < 1e-5);

  // 3. Dynamic triangle block forces the opposite detour around the hole
  // Block T2 (right-top strip) so top-right route is closed; must go bottom-left via (30, 70)
  nav.setTriangleBlocked(2, true);
  const forcedLeft = nav.findPath([10, 10], [90, 90]);
  assert.equal(forcedLeft.status, 'ok');
  assert.deepEqual(forcedLeft.points[1], [30, 70]);

  // Also block T5 (bottom-left strip) -> both corridors around the hole are now severed
  nav.setTriangleBlocked(5, true);
  const severed = nav.findPath([10, 10], [90, 90]);
  assert.equal(severed.status, 'unreachable');

  // Unblock T2 and T5
  nav.setTriangleBlocked(2, false);
  nav.setTriangleBlocked(5, false);

  // 4. Out-of-bounds checks: outside arena AND inside the central hole
  assert.equal(nav.findTriangle(50, 50), -1);
  assert.equal(nav.findTriangle(-5, 10), -1);
  assert.equal(nav.findPath([50, 50], [90, 90]).status, 'out-of-bounds');
  assert.equal(nav.findPath([10, 10], [150, 150]).status, 'out-of-bounds');

  // 5. Same point & same-triangle direct line
  const samePt = nav.findPath([10, 10], [10, 10]);
  assert.equal(samePt.status, 'same');
  assert.equal(samePt.cost, 0);

  const sameTri = nav.findPath([10, 5], [20, 5]);
  assert.equal(sameTri.status, 'ok');
  assert.equal(sameTri.triangles.length, 1);
  assert.deepEqual(sameTri.points, [[10, 5], [20, 5]]);
  assert.ok(Math.abs(sameTri.cost - 10) < 1e-6);

  // 6. Start inside a blocked triangle returns 'blocked'
  const startTri = nav.findTriangle(10, 5);
  nav.setTriangleBlocked(startTri, true);
  assert.equal(nav.findPath([10, 5], [90, 90]).status, 'blocked');
});

// --- 3. Generic Weighted Graph Navigator ---

test('createGraphNavigator: weighted Dijkstra, heuristic A*, edge filter, unreachable', () => {
  const coords = {
    A: [0, 0],
    B: [2, 0],
    C: [4, 0],
    D: [0, 3],
    E: [4, 3],
    F: [10, 10],
  };

  const adj = new Map([
    ['A', [{ id: 'B', cost: 2 }, { id: 'D', cost: 3 }]],
    ['B', [{ id: 'C', cost: 10 }, { id: 'E', cost: 4 }]],
    ['C', [{ id: 'E', cost: 1 }]],
    ['D', [{ id: 'E', cost: 4 }]],
    ['E', []],
    ['F', []],
  ]);

  const dijkstra = createGraphNavigator({
    getNeighbors: (id) => adj.get(id),
  });

  // Shortest path A -> B -> E (cost 2 + 4 = 6) beats A -> D -> E (3 + 4 = 7) and A -> B -> C -> E (13)
  const resDijkstra = dijkstra.findPath('A', 'E');
  assert.equal(resDijkstra.status, 'ok');
  assert.deepEqual(resDijkstra.path, ['A', 'B', 'E']);
  assert.equal(resDijkstra.cost, 6);

  // Heuristic A* finds the exact same optimal path
  const astar = createGraphNavigator({
    getNeighbors: (id) => adj.get(id),
    heuristic: (a, b) => Math.hypot(coords[b][0] - coords[a][0], coords[b][1] - coords[a][1]),
  });
  const resAStar = astar.findPath('A', 'E');
  assert.equal(resAStar.status, 'ok');
  assert.deepEqual(resAStar.path, ['A', 'B', 'E']);
  assert.equal(resAStar.cost, 6);
  assert.ok(resAStar.visited <= resDijkstra.visited);

  // Same node
  const same = astar.findPath('A', 'A');
  assert.equal(same.status, 'same');
  assert.deepEqual(same.path, ['A']);
  assert.equal(same.cost, 0);

  // Unreachable node
  const unreachable = astar.findPath('A', 'F');
  assert.equal(unreachable.status, 'unreachable');
  assert.deepEqual(unreachable.path, []);
  assert.equal(unreachable.cost, null);

  // Edge filter blocking B -> E forces A -> D -> E (cost 7)
  const detoured = astar.findPath('A', 'E', {
    edge: (from, to) => !(from === 'B' && to === 'E'),
  });
  assert.equal(detoured.status, 'ok');
  assert.deepEqual(detoured.path, ['A', 'D', 'E']);
  assert.equal(detoured.cost, 7);
});

test('Grid A* remains admissible and optimal with sub-unit (< 1) terrain costs', () => {
  // 5x3 grid: direct middle row (y=1) costs 1.0 per cell (cost 4 from (0,1) to (4,1));
  // top highway row (y=0) costs 0.2 per cell (detour up -> across -> down = 0.2+0.2+0.2+0.2+0.2+1.0 = 2.0)
  const nav = createGridNavigator({ width: 5, height: 3, defaultCost: 1 });
  for (let x = 0; x < 5; x += 1) {
    nav.setCellCost(x, 0, 0.2);
  }

  const astarRes = nav.findPath([0, 1], [4, 1], { astar: true });
  const dijkstraRes = nav.findPath([0, 1], [4, 1], { astar: false });

  assert.equal(astarRes.status, 'ok');
  assert.equal(dijkstraRes.status, 'ok');
  assert.ok(Math.abs(astarRes.cost - dijkstraRes.cost) < 1e-5, `A* (${astarRes.cost}) should match Dijkstra (${dijkstraRes.cost})`);
  assert.ok(astarRes.cost < 2.5, 'Should take the cheaper sub-unit highway');
});

test('NavMesh A* remains admissible with sub-unit triangle costs and uses portal midpoints', () => {
  // Two corridors from left [0..10] to right [90..100] separated by a hole [10..90] x [40..60]:
  // Top corridor [10..90] x [0..40] (normal cost 1), bottom corridor [10..90] x [60..100] (fast cost 0.2)
  const vertices = [
    [0, 0], [100, 0], [100, 100], [0, 100],
    [10, 40], [90, 40], [90, 60], [10, 60],
  ];
  const triangles = [
    // Left strip
    { id: 0, indices: [0, 4, 7] },
    { id: 1, indices: [0, 7, 3] },
    // Top corridor
    { id: 2, indices: [0, 1, 5] },
    { id: 3, indices: [0, 5, 4] },
    // Right strip
    { id: 4, indices: [1, 2, 6] },
    { id: 5, indices: [1, 6, 5] },
    // Bottom corridor
    { id: 6, indices: [3, 7, 6] },
    { id: 7, indices: [3, 6, 2] },
  ];
  const nav = createNavMeshNavigator({ id: 'dual-corridor', vertices, triangles });
  // Make bottom corridor 5x faster than top
  nav.setTriangleCost(6, 0.2);
  nav.setTriangleCost(7, 0.2);

  // Start slightly closer to top (y=35) and end slightly closer to top (y=35);
  // even though top is geometrically shorter, bottom fast lane is much cheaper.
  const astarRes = nav.findPath([5, 35], [95, 35], { astar: true });
  const dijkstraRes = nav.findPath([5, 35], [95, 35], { astar: false });

  assert.equal(astarRes.status, 'ok');
  assert.equal(dijkstraRes.status, 'ok');
  assert.ok(Math.abs(astarRes.cost - dijkstraRes.cost) < 1e-5, `A* (${astarRes.cost}) should match Dijkstra (${dijkstraRes.cost})`);
  assert.ok(astarRes.triangles.includes(6) || astarRes.triangles.includes(7), 'Should route through fast bottom corridor');
});
