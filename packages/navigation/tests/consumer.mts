// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import {
  buildGridCostsFromMap,
  createAStarWorkspace,
  createGraphNavigator,
  createGridNavigator,
  createNavMeshNavigator,
  parseNavMesh,
  type AStarResult,
  type GraphPathResult,
  type GridNavigatorPathResult,
  type NavMeshData,
  type NavMeshPathResult,
} from '@tinyfizz/fizzjs-navigation';

const ws = createAStarWorkspace(4, 4);
const costs = new Float32Array(16).fill(1);
const wsRes: AStarResult = ws.findPath(costs, 0, 15, { diagonal: true, allowCornerCutting: false });
void wsRes.cost;

const mapCosts: Float32Array = buildGridCostsFromMap({
  schemaVersion: '1.0',
  width: 2,
  height: 2,
  tileWidth: 32,
  tileHeight: 32,
  origin: [0, 0],
  layers: [{ name: 'ground', tiles: [0, 1, 0, 0] }],
}, { solidGids: [1] });
void mapCosts.length;

const gridNav = createGridNavigator({ width: 4, height: 4, diagonal: true });
gridNav.setCellBlocked(1, 1, true);
gridNav.setCellCost(2, 2, 3);
const gridRes: GridNavigatorPathResult = gridNav.findWorldPath(16, 16, 112, 112);
void gridRes.points;

const mesh: NavMeshData = parseNavMesh({
  vertices: [[0, 0], [100, 0], [100, 100], [0, 100]],
  triangles: [
    { id: 0, indices: [0, 1, 2] },
    { id: 1, indices: [0, 2, 3] },
  ],
});
const meshNav = createNavMeshNavigator(mesh);
meshNav.setTriangleCost(1, 2);
const meshRes: NavMeshPathResult = meshNav.findPath([10, 10], [90, 90], { smooth: true });
void meshRes.triangles;

const graphNav = createGraphNavigator<string>({
  getNeighbors: (id) => (id === 'a' ? [{ id: 'b', cost: 2 }] : []),
  heuristic: () => 0,
});
const graphRes: GraphPathResult<string> = graphNav.findPath('a', 'b');
void graphRes.path;
