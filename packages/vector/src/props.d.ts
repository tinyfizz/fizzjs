// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import type { CelNode, GroupNode, Point2, VectorNode, VectorPaint } from './index.js';

export type PropPaletteName = 'wood' | 'metal' | 'stone' | 'cozyDay' | 'cozyNight' | 'mangaBw';
export type MaterialKind = 'wood' | 'brick' | 'glass' | 'metal';

export const PROP_PALETTES: Readonly<Record<PropPaletteName, Readonly<Record<string, string>>>>;

export interface BoxAnchors {
  topCenter: Point2;
  frontCenter: Point2;
  topLeft: Point2;
  topRight: Point2;
  backRight: Point2;
  bottomCenter: Point2;
}

export interface AnchoredPropGroup<TAnchors> extends GroupNode {
  anchors: TAnchors;
}

export function materialPattern(options?: {
  kind?: MaterialKind;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rows?: number;
  cols?: number;
  color?: string;
  highlightColor?: string;
  alpha?: number;
}): GroupNode;

export function bevelPanel(options?: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  radius?: number;
  chamfer?: boolean;
  fill?: VectorPaint;
  lineColor?: string;
  outlineWidth?: number;
  inset?: number;
  insetFill?: VectorPaint;
  insetLineColor?: string;
  glint?: boolean;
  glintColor?: string;
  children?: VectorNode[];
  accents?: VectorNode[];
  alpha?: number;
}): CelNode;

export function celBox(options?: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  depthX?: number;
  depthY?: number;
  frontFill?: VectorPaint;
  topFill?: VectorPaint;
  sideFill?: VectorPaint;
  lineColor?: string;
  outlineWidth?: number;
  hatch?: boolean;
  topChildren?: VectorNode[];
  frontChildren?: VectorNode[];
  sideChildren?: VectorNode[];
}): AnchoredPropGroup<BoxAnchors>;

export function celCylinder(options?: {
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
  height?: number;
  topScale?: number;
  bulge?: number;
  fill?: VectorPaint;
  topFill?: VectorPaint;
  shadow?: string;
  highlightColor?: string;
  lineColor?: string;
  outlineWidth?: number;
  showTopCap?: boolean;
  bands?: Array<{ t?: number; width?: number; fill?: string; lineColor?: string }>;
  children?: VectorNode[];
  topChildren?: VectorNode[];
}): GroupNode;

export function celRoof(options?: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  depthX?: number;
  depthY?: number;
  overhang?: number;
  chimney?: boolean;
  hatch?: boolean;
  fill?: VectorPaint;
  shadow?: string;
  lineColor?: string;
  outlineWidth?: number;
}): GroupNode;

export function celBuilding(options?: {
  x?: number;
  y?: number;
  width?: number;
  floors?: number;
  floorHeight?: number;
  depthX?: number;
  depthY?: number;
  style?: 'cottage' | 'shop' | 'tower';
  hatch?: boolean;
  lineColor?: string;
}): GroupNode;

export function celWheel(options?: {
  cx?: number;
  cy?: number;
  radius?: number;
  spokes?: number;
  rotation?: number;
  tireColor?: string;
  rimColor?: string;
  lineColor?: string;
  outlineWidth?: number;
}): GroupNode;

export function celVehicle(options?: {
  cx?: number;
  cy?: number;
  kind?: 'car' | 'truck' | 'boat';
  scale?: number;
  bodyColor?: string;
  bodyShadow?: string;
  lineColor?: string;
  outlineWidth?: number;
  hatch?: boolean;
}): AnchoredPropGroup<{ wheels: Point2[] }>;

export function celContainer(options?: {
  cx?: number;
  cy?: number;
  kind?: 'crate' | 'chest' | 'barrel';
  size?: number;
  openness?: number;
  lineColor?: string;
}): GroupNode;

export function celTool(options?: {
  cx?: number;
  cy?: number;
  kind?: 'sword' | 'hammer' | 'pickaxe' | 'wrench' | 'staff';
  scale?: number;
  rotation?: number;
  lineColor?: string;
}): AnchoredPropGroup<{ grip: Point2 }>;

export function celFurniture(options?: {
  cx?: number;
  cy?: number;
  kind?: 'table' | 'chair' | 'lamp';
  scale?: number;
  lineColor?: string;
}): GroupNode;
