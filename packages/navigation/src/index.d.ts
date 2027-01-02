// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export type Point2Tuple = [number, number];
export type Point2Like = Point2Tuple | { readonly x: number; readonly y: number };
export type GridCellLike = number | [number, number] | { readonly col: number; readonly row: number };

export type GridPathStatus = 'ok' | 'same' | 'blocked' | 'unreachable';
export type GridNavigatorPathStatus = GridPathStatus | 'out-of-bounds';
export type NavMeshPathStatus = 'ok' | 'same' | 'blocked' | 'unreachable' | 'out-of-bounds';
export type GraphPathStatus = 'ok' | 'same' | 'unreachable';

export interface GridQueryOptions {
  astar?: boolean;
  diagonal?: boolean;
  allowCornerCutting?: boolean;
  edge?: (fromCell: number, toCell: number) => boolean;
  maxVisited?: number;
  heuristicScale?: number;
}

export interface AStarResult {
  status: GridPathStatus;
  path: number[];
  cost: number | null;
  visited: number;
}

export interface AStarWorkspace {
  readonly width: number;
  readonly height: number;
  readonly cellCount: number;
  readonly workspaceBytes: number;
  findPath(
    costs: ArrayLike<number>,
    start: number,
    end: number,
    options?: GridQueryOptions,
  ): AStarResult;
}

export interface MapTileLike {
  readonly gid?: number;
  readonly raw?: number;
  readonly boxes?: ReadonlyArray<ReadonlyArray<number>>;
}

export interface MapLayerLike {
  readonly name?: string;
  readonly solid?: boolean;
  readonly tiles: ReadonlyArray<number | MapTileLike>;
}

export interface CompiledMapLike {
  readonly schemaVersion?: string;
  readonly width: number;
  readonly height: number;
  readonly tileWidth?: number;
  readonly tileHeight?: number;
  readonly tile?: number;
  readonly origin?: Point2Like;
  readonly layers: ReadonlyArray<MapLayerLike>;
}

export interface BuildGridCostsOptions {
  layers?: ReadonlyArray<string>;
  solidGids?: ReadonlyArray<number> | ReadonlySet<number>;
  costByGid?: Readonly<Record<number, number>> | ReadonlyMap<number, number>;
  defaultCost?: number;
  respectBoxes?: boolean;
  respectLayerSolid?: boolean;
}

export interface GridNavigatorOptions extends BuildGridCostsOptions {
  map?: CompiledMapLike;
  width?: number;
  height?: number;
  costs?: ArrayLike<number>;
  tileWidth?: number;
  tileHeight?: number;
  origin?: Point2Like;
  diagonal?: boolean;
  allowCornerCutting?: boolean;
}

export interface GridNavigatorPathResult {
  status: GridNavigatorPathStatus;
  cells: number[];
  points: Point2Tuple[];
  cost: number | null;
  visited: number;
}

export interface GridNavigator {
  readonly width: number;
  readonly height: number;
  readonly cellCount: number;
  readonly tileWidth: number;
  readonly tileHeight: number;
  readonly origin: Point2Tuple;
  readonly costs: Float32Array;
  readonly workspaceBytes: number;
  cellIndex(col: number, row: number): number;
  cellCoords(cell: number): { col: number; row: number };
  getCellCost(cell: GridCellLike): number;
  getCellCost(col: number, row: number): number;
  setCellCost(cell: GridCellLike, cost: number): void;
  setCellCost(col: number, row: number, cost: number): void;
  setCellBlocked(cell: GridCellLike, blocked: boolean): void;
  setCellBlocked(col: number, row: number, blocked: boolean): void;
  worldToCell(worldX: number, worldY: number): number;
  cellToWorld(cell: GridCellLike): Point2Tuple;
  findPath(
    startCell: GridCellLike,
    endCell: GridCellLike,
    options?: GridQueryOptions,
  ): GridNavigatorPathResult;
  findWorldPath(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    options?: GridQueryOptions,
  ): GridNavigatorPathResult;
}

export interface NavMeshBounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface NavMeshTriangleInput {
  readonly id?: number;
  readonly indices: readonly [number, number, number];
  readonly points?: readonly [Point2Like, Point2Like, Point2Like];
  readonly centroid?: Point2Like;
  readonly area?: number;
  readonly neighbors?: ReadonlyArray<number>;
}

export interface NavMeshRegionInput {
  readonly id?: string;
  readonly name?: string;
  readonly bounds?: NavMeshBounds;
  readonly vertices: ReadonlyArray<Point2Like>;
  readonly triangles: ReadonlyArray<NavMeshTriangleInput>;
}

export interface NavMeshDocumentInput {
  readonly schemaVersion?: string;
  readonly unit?: string;
  readonly coordinateSystem?: string;
  readonly regions: ReadonlyArray<NavMeshRegionInput>;
}

export interface NavMeshPortal {
  readonly left: Point2Tuple;
  readonly right: Point2Tuple;
  readonly midpoint: Point2Tuple;
}

export interface NavMeshTriangle {
  readonly id: number;
  readonly indices: [number, number, number];
  readonly points: [Point2Tuple, Point2Tuple, Point2Tuple];
  readonly centroid: Point2Tuple;
  readonly area: number;
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly neighbors: number[];
  readonly portals: Map<number, NavMeshPortal>;
}

export interface NavMeshData {
  readonly id: string;
  readonly bounds: NavMeshBounds;
  readonly vertices: Point2Tuple[];
  readonly triangles: NavMeshTriangle[];
}

export interface NavMeshQueryOptions {
  smooth?: boolean;
  astar?: boolean;
  edge?: (fromTriangleId: number, toTriangleId: number) => boolean;
  maxVisited?: number;
}

export interface NavMeshPathResult {
  status: NavMeshPathStatus;
  triangles: number[];
  points: Point2Tuple[];
  cost: number | null;
  visited: number;
}

export interface NavMeshNavigator {
  readonly navMesh: NavMeshData;
  readonly triangleCount: number;
  findTriangle(x: number, y: number): number;
  getTriangleCost(id: number): number;
  setTriangleCost(id: number, cost: number): void;
  setTriangleBlocked(id: number, blocked: boolean, restoreCost?: number): void;
  findPath(
    start: Point2Like,
    end: Point2Like,
    options?: NavMeshQueryOptions,
  ): NavMeshPathResult;
}

export interface GraphNeighbor<TNodeId = string | number> {
  readonly id?: TNodeId;
  readonly to?: TNodeId;
  readonly cost?: number;
  readonly weight?: number;
}

export interface GraphAdapter<TNodeId = string | number> {
  getNeighbors(nodeId: TNodeId): Iterable<GraphNeighbor<TNodeId>> | null | undefined;
  heuristic?: (fromId: TNodeId, toId: TNodeId) => number;
}

export interface GraphQueryOptions<TNodeId = string | number> {
  astar?: boolean;
  edge?: (fromId: TNodeId, toId: TNodeId, cost: number) => boolean;
  maxVisited?: number;
}

export interface GraphPathResult<TNodeId = string | number> {
  status: GraphPathStatus;
  path: TNodeId[];
  cost: number | null;
  visited: number;
}

export interface GraphNavigator<TNodeId = string | number> {
  findPath(
    startId: TNodeId,
    endId: TNodeId,
    options?: GraphQueryOptions<TNodeId>,
  ): GraphPathResult<TNodeId>;
}

export declare function createAStarWorkspace(width: number, height: number): AStarWorkspace;
export declare function buildGridCostsFromMap(
  map: CompiledMapLike,
  options?: BuildGridCostsOptions,
): Float32Array;
export declare function createGridNavigator(options: GridNavigatorOptions): GridNavigator;
export declare function parseNavMesh(
  input: NavMeshDocumentInput | NavMeshRegionInput,
  regionNameOrIndex?: string | number,
): NavMeshData;
export declare function createNavMeshNavigator(
  navMesh: NavMeshData | NavMeshDocumentInput | NavMeshRegionInput,
  regionNameOrIndex?: string | number,
): NavMeshNavigator;
export declare function createGraphNavigator<TNodeId = string | number>(
  adapter: GraphAdapter<TNodeId>,
): GraphNavigator<TNodeId>;
