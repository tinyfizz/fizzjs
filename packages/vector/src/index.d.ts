// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import type { HostAdapter } from 'fizzjs/core';
import type { Sprite } from 'fizzjs/2d';

export interface OffscreenCanvasLike {
  width: number;
  height: number;
  getContext(contextId: '2d'): unknown;
}

export type Point2 = [number, number];
export type WeightedPoint = [number, number] | [number, number, number];
export type ColorStop = [number, string] | [number, string, number];

export interface LinearGradientPaint {
  type: 'linear';
  x0?: number;
  y0?: number;
  x1?: number;
  y1?: number;
  stops: ColorStop[];
}

export interface RadialGradientPaint {
  type: 'radial';
  cx?: number;
  cy?: number;
  r?: number;
  stops: ColorStop[];
}

export type VectorPaint = string | LinearGradientPaint | RadialGradientPaint | null;

export interface StrokeSpec {
  color: string;
  width?: number;
  lineCap?: 'butt' | 'round' | 'square';
  lineJoin?: 'bevel' | 'round' | 'miter';
}

export interface PathNode {
  type: 'path';
  d: string;
  fill?: VectorPaint;
  stroke?: string | StrokeSpec | null;
  strokeWidth?: number;
  lineCap?: 'butt' | 'round' | 'square';
  lineJoin?: 'bevel' | 'round' | 'miter';
  alpha?: number;
  visible?: boolean;
  outlinePath?: string;
  skipOutline?: boolean;
}

export interface EllipseNode {
  type: 'ellipse';
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotation?: number;
  fill?: VectorPaint;
  stroke?: string | StrokeSpec | null;
  strokeWidth?: number;
  lineCap?: 'butt' | 'round' | 'square';
  lineJoin?: 'bevel' | 'round' | 'miter';
  alpha?: number;
  visible?: boolean;
  outlinePath?: string;
  skipOutline?: boolean;
}

export type VectorShapeNode = PathNode | EllipseNode;

export interface InkNode {
  type: 'ink';
  points: WeightedPoint[];
  size?: number;
  taperStart?: number;
  taperEnd?: number;
  minTip?: number;
  stepsPerSeg?: number;
  fill?: string;
  alpha?: number;
  visible?: boolean;
}

/** Children composite in order within the base fill alpha. A missing or transparent fill hides children; outlines and accents are separate. */
export interface CelNode {
  type: 'cel';
  base: VectorShapeNode;
  fill?: VectorPaint;
  outline?: string | StrokeSpec | null;
  children?: VectorNode[];
  accents?: VectorNode[];
  alpha?: number;
  visible?: boolean;
  outlinePath?: string;
  skipOutline?: boolean;
}

export interface MaskNode {
  type: 'mask';
  mask: VectorShapeNode;
  children?: VectorNode[];
  alpha?: number;
  visible?: boolean;
}

export interface GroupNode {
  type: 'group';
  x?: number;
  y?: number;
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  mirrorX?: number;
  alpha?: number;
  visible?: boolean;
  outline?: string | StrokeSpec | null;
  children?: VectorNode[];
  creases?: VectorNode[];
  skipOutline?: boolean;
}

export interface HatchNode {
  type: 'hatch';
  shape: VectorShapeNode;
  angle?: number;
  gap?: number;
  crossHatch?: boolean;
  crossAngle?: number;
  crossGap?: number;
  lineWidth?: number;
  taper?: boolean;
  color?: string;
  alpha?: number;
  visible?: boolean;
}

export interface ScreentoneNode {
  type: 'screentone';
  shape: VectorShapeNode;
  spacing?: number;
  dotRadius?: number;
  angle?: number;
  fade?: 'top-to-bottom' | 'bottom-to-top' | null;
  color?: string;
  alpha?: number;
  visible?: boolean;
}

export type VectorNode =
  | GroupNode
  | PathNode
  | EllipseNode
  | InkNode
  | CelNode
  | MaskNode
  | HatchNode
  | ScreentoneNode;

export interface VectorDoc {
  viewBox: [number, number];
  pivot?: [number, number];
  palette?: Record<string, string>;
  layers: VectorNode[];
}

export interface ParsedBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BakeOptions {
  scale?: number;
  paletteOverrides?: Record<string, string> | null;
  /** Borrowed for exclusive writing. Disposal leaves this surface intact. */
  targetCanvas?: OffscreenCanvasLike;
}

export interface BakedVector {
  canvas: OffscreenCanvasLike;
  width: number;
  height: number;
  designWidth: number;
  designHeight: number;
  anchor: [number, number];
  dispose(): void;
}

/** Cleanup failures after a successful rebake carry committed: true. */
export interface VectorCleanupError extends Error {
  errors: unknown[];
  cause?: unknown;
  committed: true;
}

export interface VectorSpriteOptions {
  /** Reports cleanup failures after commit. Reentrant rebake and dispose throw. If omitted, rebake throws the committed error. */
  onCleanupError?: (error: VectorCleanupError) => void;
  scale?: number;
  paletteOverrides?: Record<string, string> | null;
  width?: number;
  height?: number;
  anchor?: [number, number] | 'top-left' | 'center' | 'bottom-center';
  x?: number;
  y?: number;
  zIndex?: number;
  interactive?: boolean;
}

export interface RebakeOptions {
  doc?: VectorDoc;
  paletteOverrides?: Record<string, string> | null;
}

export interface VectorSpriteHandle {
  sprite: Sprite;
  /** Borrowed view. Only the handle may release the texture. */
  readonly baked: BakedVector;
  /** Returns a borrowed view. A thrown cleanup error with committed: true means the new result was committed. Copy and rollback failures may leave pixels invalid. */
  rebake(nextOptions?: RebakeOptions): BakedVector;
  dispose(): void;
}

export interface SvgCompileOptions {
  scale?: number;
  idPrefix?: string;
  paletteOverrides?: Record<string, string>;
  debugLandmarks?: {
    centerX?: number;
    crownY?: number;
    browY?: number;
    eyeY?: number;
    noseY?: number;
    mouthY?: number;
    chinY?: number;
  };
}

export interface ValidationIssue {
  path: string;
  code: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

/** Normalizes arcs to cubic segments; Canvas baking uses native elliptical arcs when possible. */
export function parseSvgPath(d: string): Array<Array<string | number>>;
export function traceParsedPath(ctx: unknown, commands: Array<Array<string | number>>): void;
export function computeParsedBounds(commands: Array<Array<string | number>>): ParsedBounds;
/** Pass an integer from 1 to 65,536 steps per curve. */
export function flattenParsedPath(commands: Array<Array<string | number>>, stepsPerCurve?: number): Point2[][];

/** Throws RangeError above 65,536 total sampling intervals. */
export function buildInkPolygon(
  points: WeightedPoint[],
  options?: { size?: number; taperStart?: number; taperEnd?: number; minTip?: number; stepsPerSeg?: number },
): Point2[];
export function polygonToSvgPath(polygon: Point2[]): string;
export function traceInkPolygon(ctx: unknown, polygon: Point2[]): void;

export function hachureFill(polygons: Point2[] | Point2[][], options?: { angle?: number; gap?: number }): Array<[Point2, Point2]>;
/** Ellipse subdivision accepts 1 to 65,536 integer steps. */
export function shapeToRings(shape: VectorShapeNode, steps?: number): Point2[][];
export function computeShapeHatchSegments(
  shape: VectorShapeNode,
  options?: { angle?: number; gap?: number; crossHatch?: boolean; crossAngle?: number; crossGap?: number },
): Array<[Point2, Point2]>;
export function buildScreentoneDots(
  bounds: ParsedBounds,
  options?: { spacing?: number; dotRadius?: number; angle?: number; fade?: 'top-to-bottom' | 'bottom-to-top' | null },
): Array<[number, number, number]>;

export function resolveColorToken(value: string, palette?: Record<string, string>): string;
export function bakeVectorDoc(host: HostAdapter, doc: VectorDoc, options?: BakeOptions): BakedVector;
export function createVectorSprite(host: HostAdapter, doc: VectorDoc, options?: VectorSpriteOptions): VectorSpriteHandle;
export function compileVectorDocToSvg(doc: VectorDoc, options?: SvgCompileOptions): string;
export function validateVectorDoc(doc: unknown, options?: { paletteOverrides?: Record<string, string> }): ValidationResult;

export function celShape(options: Omit<CelNode, 'type'>): CelNode;
export function inkStroke(options: Omit<InkNode, 'type'>): InkNode;
export function mirrorGroup(axisX: number, children?: VectorNode[]): GroupNode;
export function outlineGroup(options?: Omit<GroupNode, 'type'>): GroupNode;
export function hatchRegion(options: Omit<HatchNode, 'type'>): HatchNode;
export function screentoneRegion(options: Omit<ScreentoneNode, 'type'>): ScreentoneNode;
export function softGlow(options?: {
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
  radius?: number;
  color?: string;
  alpha?: number;
  rotation?: number;
}): EllipseNode;
export function tintedOutline(
  baseColor: string,
  options?: {
    width?: number;
    darkness?: number;
    hueShift?: number;
    lineCap?: 'butt' | 'round' | 'square';
    lineJoin?: 'bevel' | 'round' | 'miter';
  },
): StrokeSpec;
