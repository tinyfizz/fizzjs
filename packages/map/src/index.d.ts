// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { Context2DLike, HostAdapter, ImageLike, SafeLayout } from 'fizzjs/core';
import { Node2D } from 'fizzjs/2d';
import type { Node2DProps, Scene2D } from 'fizzjs/2d';

export declare const MAP_SCHEMA_VERSION: '1.0';
export declare const GID_FLIP_H: 0x80000000;
export declare const GID_FLIP_V: 0x40000000;
export declare const GID_FLIP_D: 0x20000000;
export declare const GID_ROT_HEX120: 0x10000000;
export declare const GID_MASK: 0x0fffffff;

export type TileCollisionBox = [number, number, number, number];
export type TileMatrix2D = [number, number, number, number, number, number];

export interface DecodedGid {
  raw: number;
  gid: number;
  flags: number;
  flipH: boolean;
  flipV: boolean;
  flipD: boolean;
  hex120: boolean;
}

export interface TileSheetInput {
  firstgid: number;
  count: number;
  columns?: number;
  name?: string;
  image?: string;
  imageWidth?: number;
  imageHeight?: number;
  sha256?: string;
  bytes?: number;
  png?: string;
  collisions?: Record<number | string, TileCollisionBox[]>;
}

export interface TileSheetData {
  firstgid: number;
  count: number;
  columns: number;
  name: string;
  image: string;
  imageWidth: number;
  imageHeight: number;
  sha256?: string;
  bytes?: number;
  png?: string;
  collisions: Record<number, TileCollisionBox[]>;
}

export interface TileCellInput {
  raw?: number;
  gid?: number;
  flags?: number;
  sheet?: number;
  local?: number;
  boxes?: TileCollisionBox[];
}

export interface TileCellData {
  raw: number;
  gid: number;
  flags: number;
  sheet: number;
  local: number;
  boxes: TileCollisionBox[];
}

export interface TileLayerInput {
  name: string;
  visible?: boolean;
  opacity?: number;
  solid?: boolean;
  oneWay?: boolean;
  tiles: Array<number | TileCellInput> | number[][];
}

export interface TileLayerData {
  name: string;
  visible: boolean;
  opacity: number;
  solid: boolean;
  oneWay: boolean;
  tiles: TileCellData[];
}

export interface TileMarkerInput {
  name?: string;
  id?: number;
  x: number;
  y: number;
  col?: number;
  row?: number;
  cell?: number;
  type?: string;
  properties?: Record<string, unknown>;
}

export interface TileMarkerData {
  name: string;
  id: number;
  x: number;
  y: number;
  col: number;
  row: number;
  cell: number;
  type?: string;
  properties?: Record<string, unknown>;
}

export interface TileMapInput {
  schemaVersion: '1.0';
  unit?: 'design-px';
  origin?: [number, number];
  tileWidth: number;
  tileHeight: number;
  width: number;
  height: number;
  sheets: TileSheetInput[];
  layers: Array<{
    name: string;
    visible?: boolean;
    opacity?: number;
    solid?: boolean;
    oneWay?: boolean;
    tiles: Array<number | TileCellInput>;
  }>;
  markers?: Record<string, TileMarkerInput> | TileMarkerInput[];
}

export interface CreateTileMapOptions {
  width: number;
  height: number;
  tileWidth?: number;
  tileHeight?: number;
  origin?: [number, number];
  sheets?: TileSheetInput[];
  solidGids?: Iterable<number>;
  layers?: TileLayerInput[];
  markers?: Record<string, TileMarkerInput> | TileMarkerInput[];
}

export interface TileMapData {
  schemaVersion: '1.0';
  unit: 'design-px';
  origin: [number, number];
  tileWidth: number;
  tileHeight: number;
  width: number;
  height: number;
  sheets: TileSheetData[];
  layers: TileLayerData[];
  markers: Record<string, TileMarkerData>;
  markerList: TileMarkerData[];
}

export interface CellCoord {
  col: number;
  row: number;
  inBounds: boolean;
}

export interface WorldRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WorldBounds extends WorldRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type MarkerFilter =
  | string
  | ((marker: TileMarkerData) => boolean)
  | {
      name?: string;
      type?: string;
      col?: number;
      row?: number;
    };

export interface TileCollisionQueryOptions {
  layers?: Iterable<string>;
  oneWayLayers?: Iterable<string>;
  oneWayGids?: Iterable<number>;
  includeOneWay?: boolean;
  isOneWay?: (info: {
    layer: string;
    tile: TileCellData;
    col: number;
    row: number;
    gid: number;
    flags: number;
  }) => boolean;
}

export interface SolidTileRect extends WorldRect {
  col: number;
  row: number;
  layer: string;
  gid: number;
  flags: number;
  oneWay: boolean;
}

export type TileContactSide = 'left' | 'right' | 'top' | 'bottom';

export interface TileCollisionHit extends SolidTileRect {
  side: TileContactSide;
}

export interface ResolveTileCollisionOptions extends TileCollisionQueryOptions {
  epsilon?: number;
  oneWayTolerance?: number;
  dropThrough?: boolean;
}

export interface TileCollisionResult {
  x: number;
  y: number;
  dx: number;
  dy: number;
  grounded: boolean;
  ceiling: boolean;
  wallLeft: boolean;
  wallRight: boolean;
  hitX: TileCollisionHit[];
  hitY: TileCollisionHit[];
  hits: TileCollisionHit[];
}

export type TileSheetImageRegistry =
  | ImageLike[]
  | Map<number | string, ImageLike>
  | Record<string, ImageLike>;

export interface TileMap2DProps extends Node2DProps {
  map: TileMapData | TileMapInput;
  images?: TileSheetImageRegistry;
  cull?: boolean;
  cullPadding?: number;
}

export declare function decodeRawGid(raw: number): DecodedGid;
export declare function encodeRawGid(gid: number, flags?: number): number;
export declare function tileFlagsToMatrix(flags: number, tileWidth?: number, tileHeight?: number): TileMatrix2D;
export declare function transformTilePoint(
  point: [number, number],
  flags: number,
  tileWidth?: number,
  tileHeight?: number,
): [number, number];
export declare function transformTileCollisionRect(
  rect: TileCollisionBox,
  flags: number,
  tileWidth?: number,
  tileHeight?: number,
): TileCollisionBox;

export declare function parseTileMap(input: TileMapInput | TileMapData): TileMapData;
export declare function createTileMapData(options: CreateTileMapOptions): TileMapData;
export declare function loadTileMapSheets(
  host: Pick<HostAdapter, 'createImage'>,
  map: TileMapData | TileMapInput,
): Promise<Map<number, ImageLike>>;

export declare function worldToCell(map: TileMapData, x: number, y: number): CellCoord;
export declare function cellToWorld(map: TileMapData, col: number, row: number): WorldRect;
export declare function getWorldBounds(map: TileMapData): WorldBounds;

export declare function getTile(
  map: TileMapData,
  layerRef: string | number,
  col: number,
  row: number,
): TileCellData | null;
export declare function setTile(
  map: TileMapData,
  layerRef: string | number,
  col: number,
  row: number,
  gidOrRaw: number,
  flags?: number,
): TileCellData | null;
export declare function clearTile(
  map: TileMapData,
  layerRef: string | number,
  col: number,
  row: number,
): TileCellData | null;

export declare function getMarker(map: TileMapData, name: string): TileMarkerData | null;
export declare function getMarkers(map: TileMapData, filter?: MarkerFilter | null): TileMarkerData[];

export declare function isCellSolid(
  map: TileMapData,
  col: number,
  row: number,
  options?: TileCollisionQueryOptions,
): boolean;
export declare function querySolidRects(
  map: TileMapData,
  aabb: WorldRect,
  options?: TileCollisionQueryOptions,
): SolidTileRect[];
export declare function resolveTileCollision(
  map: TileMapData,
  body: WorldRect,
  dx?: number,
  dy?: number,
  options?: ResolveTileCollisionOptions,
): TileCollisionResult;

export declare class TileMap2D extends Node2D {
  constructor(props: TileMap2DProps);
  map: TileMapData;
  cull: boolean;
  cullPadding: number;
  readonly lastRenderedTiles: number;
  setSheetImage(keyOrIndex: number | string, image: ImageLike | null): this;
  getSheetImage(keyOrIndex: number | string): ImageLike | null;
  getLayer(nameOrIndex: string | number): TileLayerData | null;
  setLayerVisible(nameOrIndex: string | number, visible: boolean): this;
  getLayerVisible(nameOrIndex: string | number): boolean;
  setLayerOpacity(nameOrIndex: string | number, opacity: number): this;
  getLayerOpacity(nameOrIndex: string | number): number;
  worldToCell(x: number, y: number): CellCoord;
  cellToWorld(col: number, row: number): WorldRect;
  getWorldBounds(): WorldBounds;
  getTile(layerRef: string | number, col: number, row: number): TileCellData | null;
  setTile(
    layerRef: string | number,
    col: number,
    row: number,
    gidOrRaw: number,
    flags?: number,
  ): TileCellData | null;
  clearTile(layerRef: string | number, col: number, row: number): TileCellData | null;
  isCellSolid(col: number, row: number, options?: TileCollisionQueryOptions): boolean;
  querySolidRects(aabb: WorldRect, options?: TileCollisionQueryOptions): SolidTileRect[];
  resolveTileCollision(
    body: WorldRect,
    dx?: number,
    dy?: number,
    options?: ResolveTileCollisionOptions,
  ): TileCollisionResult;
  getMarker(name: string): TileMarkerData | null;
  getMarkers(filter?: MarkerFilter | null): TileMarkerData[];
  override destroy(ownerScene?: Scene2D | null): void;
  protected override _measure(ctx: Context2DLike | null, maxWidth?: number): { width: number; height: number };
  protected override _layout(ctx: Context2DLike | null, safeLayout: SafeLayout | null): void;
  protected override _drawSelf(ctx: Context2DLike): void;
}
