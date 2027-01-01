// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

/** 2D point or vector tuple `[x, y]` in y-down design/local coordinates. */
export type Point2 = [number, number];

/** 2D affine matrix `[a, b, c, d, tx, ty]` mapping `(x, y)` to `(a*x + c*y + tx, b*x + d*y + ty)`. */
export type Matrix2D = [number, number, number, number, number, number];

/** Axis-aligned bounding rectangle. */
export interface Bounds2D {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Polygon region consisting of an outer ring and optional inner hole rings. */
export interface PolygonRegion2D {
  outer: ReadonlyArray<Readonly<Point2>>;
  holes?: ReadonlyArray<ReadonlyArray<Readonly<Point2>>>;
}

/** Point containment classification independent of collision policy. */
export type ContainmentState = 'inside' | 'boundary' | 'outside';

/** Winding role in y-down space (`outer` = positive clockwise area, `hole` = negative counter-clockwise area). */
export type RingRole = 'outer' | 'hole';

export interface TransformRingOptions {
  /** Automatically restore original winding sign when `det(matrix) < 0` (mirror). Defaults to `true`. */
  preserveWinding?: boolean;
}

export interface ResamplePolylineOptions {
  /** Target spacing between consecutive resampled points in coordinate units. */
  step?: number;
  /** Explicit output point count (takes precedence over `step`). */
  count?: number;
  /** Treat the polyline as a closed loop (does not duplicate the closing endpoint). */
  closed?: boolean;
}

export interface SplitPolylineCornersOptions {
  /** Turning angle threshold in radians at or above which a vertex is treated as a sharp corner. Defaults to `Math.PI / 6`. */
  angleThreshold?: number;
  /** Treat the polyline as a closed ring. */
  closed?: boolean;
  /** Explicit vertex indices to split at instead of angle detection. */
  corners?: ReadonlyArray<number>;
}

export function vecAdd(first: Readonly<Point2>, second: Readonly<Point2>): Point2;
export function vecSub(first: Readonly<Point2>, second: Readonly<Point2>): Point2;
export function vecScale(vector: Readonly<Point2>, scalar: number): Point2;
export function vecLen(vector: Readonly<Point2>): number;
export function vecDot(first: Readonly<Point2>, second: Readonly<Point2>): number;
export function vecCross(first: Readonly<Point2>, second: Readonly<Point2>): number;
export function vecNorm(vector: Readonly<Point2>): Point2;
export function distSq(first: Readonly<Point2>, second: Readonly<Point2>): number;
export function dist(first: Readonly<Point2>, second: Readonly<Point2>): number;

export function matIdentity(): Matrix2D;
export function matMultiply(first: Readonly<Matrix2D>, second: Readonly<Matrix2D>): Matrix2D;
export function matTranslate(tx: number, ty: number): Matrix2D;
export function matRotate(radians: number): Matrix2D;
export function matScale(sx: number, sy?: number): Matrix2D;
export function matInvert(matrix: Readonly<Matrix2D>): Matrix2D;
export function transformPoint(matrix: Readonly<Matrix2D>, point: Readonly<Point2>): Point2;
export function transformVector(matrix: Readonly<Matrix2D>, vector: Readonly<Point2>): Point2;
export function transformRectBounds(matrix: Readonly<Matrix2D>, rect: Readonly<Bounds2D>): Bounds2D;
export function transformEllipseBounds(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotation?: number,
  matrix?: Readonly<Matrix2D> | null,
): Bounds2D;
export function transformRing(
  matrix: Readonly<Matrix2D>,
  ring: ReadonlyArray<Readonly<Point2>>,
  options?: TransformRingOptions,
): Point2[];

export function signedArea(ring: ReadonlyArray<Readonly<Point2>>): number;
export function normalizeWinding(ring: ReadonlyArray<Readonly<Point2>>, role?: RingRole): Point2[];
export function ringBounds(ring: ReadonlyArray<Readonly<Point2>>): Bounds2D;
export function boundsIntersects(first: Readonly<Bounds2D>, second: Readonly<Bounds2D>): boolean;
export function pointInBounds(point: Readonly<Point2>, bounds: Readonly<Bounds2D>, epsilon?: number): boolean;
export function circleIntersectsBounds(cx: number, cy: number, radius: number, bounds: Readonly<Bounds2D>): boolean;
export function pointOnSegment(
  point: Readonly<Point2>,
  start: Readonly<Point2>,
  end: Readonly<Point2>,
  epsilon?: number,
): boolean;
export function pointInRing(
  point: Readonly<Point2>,
  ring: ReadonlyArray<Readonly<Point2>>,
  epsilon?: number,
): ContainmentState;
export function pointInRegion(
  point: Readonly<Point2>,
  region: PolygonRegion2D,
  epsilon?: number,
): ContainmentState;
export function segmentsIntersect(
  a1: Readonly<Point2>,
  a2: Readonly<Point2>,
  b1: Readonly<Point2>,
  b2: Readonly<Point2>,
  epsilon?: number,
): boolean;

export function evalQuadBezier(
  p0: Readonly<Point2>,
  p1: Readonly<Point2>,
  p2: Readonly<Point2>,
  t: number,
): Point2;
export function evalCubicBezier(
  p0: Readonly<Point2>,
  p1: Readonly<Point2>,
  p2: Readonly<Point2>,
  p3: Readonly<Point2>,
  t: number,
): Point2;
export function cubicTangent(
  p0: Readonly<Point2>,
  p1: Readonly<Point2>,
  p2: Readonly<Point2>,
  p3: Readonly<Point2>,
  t: number,
): Point2;
export function cubicNormal(
  p0: Readonly<Point2>,
  p1: Readonly<Point2>,
  p2: Readonly<Point2>,
  p3: Readonly<Point2>,
  t: number,
): Point2;
export function flattenQuadBezier(
  p0: Readonly<Point2>,
  p1: Readonly<Point2>,
  p2: Readonly<Point2>,
  tolerance?: number,
  maxDepth?: number,
): Point2[];
export function flattenCubicBezier(
  p0: Readonly<Point2>,
  p1: Readonly<Point2>,
  p2: Readonly<Point2>,
  p3: Readonly<Point2>,
  tolerance?: number,
  maxDepth?: number,
): Point2[];
export function polylineLength(points: ReadonlyArray<Readonly<Point2>>, closed?: boolean): number;
/** Throws RangeError for non-finite lengths or more than 65,536 output points. */
export function resamplePolyline(
  points: ReadonlyArray<Readonly<Point2>>,
  options?: ResamplePolylineOptions,
): Point2[];
/** Angle detection skips consecutive duplicates. Explicit indices address the original vertices. */
export function splitPolylineCorners(
  points: ReadonlyArray<Readonly<Point2>>,
  options?: SplitPolylineCornersOptions,
): Point2[][];
