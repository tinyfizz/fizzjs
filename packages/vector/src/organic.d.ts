// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import type { CelNode, GroupNode, Point2, StrokeSpec, VectorNode, VectorPaint } from './index.js';

export interface HueShiftedRamp {
  base: string;
  mid: string;
  shadow: string;
  shadow2: string;
  highlight: string;
  line: string;
}

export interface TwoBoneIkResult {
  start: Point2;
  mid: Point2;
  end: Point2;
  clamped: boolean;
}

export interface SpineEnvelopeProfile {
  upperOuter: Point2[];
  upperInner: Point2[];
  lowerOuter: Point2[];
  lowerInner: Point2[];
}

export interface SpineEnvelopeOptions {
  start?: Point2;
  mid?: Point2;
  end?: Point2;
  baseRadius?: number;
  profile?: SpineEnvelopeProfile;
  fatMaskUpper?: Point2[];
  fatMaskLower?: Point2[];
  weight?: number;
  openStart?: boolean;
  openEnd?: boolean;
  shadowSide?: 1 | -1;
  depthShade?: number;
  jointBlush?: number;
  jointCapScale?: number;
  outlineWidth?: number;
  fill?: VectorPaint;
  shadowColor?: string;
  shadow2Color?: string | null;
  blushColor?: string | null;
  lineColor?: string;
  showCrease?: boolean;
  sssGlow?: boolean;
  specular?: boolean;
  bendSign?: 1 | -1;
  band?: { t?: number; width?: number; fill?: string; line?: string } | null;
  children?: VectorNode[];
}

export interface TaperBladeOptions {
  root?: Point2;
  tip?: Point2;
  bend?: number;
  widthRoot?: number;
  widthMid?: number;
  midT?: number;
  tipShape?: 'sharp' | 'round' | 'notched';
  openRoot?: boolean;
  fill?: VectorPaint;
  outline?: boolean;
  outlineColor?: string;
  outlineWidth?: number;
  vein?: boolean | string;
  children?: VectorNode[];
  accents?: VectorNode[];
  alpha?: number;
}

export interface FluffContourOptions {
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
  lobes?: number;
  amplitude?: number;
  style?: 'foliage' | 'cloud' | 'fur';
  rng?: { next(): number };
  seed?: number;
  flatBottom?: boolean;
  fill?: VectorPaint;
  outline?: false | StrokeSpec;
  children?: VectorNode[];
  accents?: VectorNode[];
  alpha?: number;
}

export interface RadialClusterItemContext {
  index: number;
  count: number;
  angle: number;
  x: number;
  y: number;
  rng: { next(): number };
}

export interface RadialClusterOptions {
  cx?: number;
  cy?: number;
  count?: number;
  startAngle?: number;
  sweep?: number;
  radius?: number;
  jitter?: number;
  rng?: { next(): number };
  seed?: number;
  buildItem?: (context: RadialClusterItemContext) => VectorNode | null | undefined;
}

export function deriveHueShiftedRamp(
  baseHex: string,
  options?: { shadowHueShift?: number; highlightHueShift?: number },
): HueShiftedRamp;
export function solveTwoBoneIK(
  root: Point2,
  target: Point2,
  upperLen: number,
  lowerLen: number,
  options?: { bendDirection?: 1 | -1 },
): TwoBoneIkResult;
export function evalWidthProfile(stops: Point2[], t: number): number;
export function pointsToSmoothPath(points: Point2[], close?: boolean): string;
export function spineEnvelope(options?: SpineEnvelopeOptions): CelNode;
export function taperBlade(options?: TaperBladeOptions): CelNode;
export function fluffContour(options?: FluffContourOptions): CelNode;
export function radialCluster(options?: RadialClusterOptions): GroupNode;
