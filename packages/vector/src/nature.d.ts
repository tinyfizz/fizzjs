// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import type { CelNode, GroupNode, Point2, VectorPaint } from './index.js';

export const ANIMAL_PALETTES: Readonly<Record<'orangeTabby' | 'calico' | 'tuxedo' | 'shiba', Readonly<Record<string, string>>>>;
export const SEASON_PALETTES: Readonly<Record<'spring' | 'summer' | 'sakura' | 'autumn', Readonly<Record<string, string>>>>;

export function celAnimalHead(options?: {
  cx?: number;
  cy?: number;
  radius?: number;
  eyeStyle?: 'cat' | 'bean' | 'happy';
  markings?: 'tabby' | 'calico' | 'tuxedo' | 'none';
  outlineWidth?: number;
}): GroupNode;

export function animalPaw(options?: {
  cx?: number;
  cy?: number;
  scale?: number;
  rotation?: number;
  showPads?: boolean;
  fill?: VectorPaint;
}): GroupNode;

export function animalTail(options?: {
  start?: Point2;
  mid?: Point2;
  end?: Point2;
  radius?: number;
  fill?: VectorPaint;
  striped?: boolean;
}): CelNode;

export function celCat(options?: {
  cx?: number;
  cy?: number;
  scale?: number;
  markings?: 'tabby' | 'calico' | 'tuxedo' | 'none';
  eyeStyle?: 'cat' | 'bean' | 'happy';
}): GroupNode;

export function celTree(options?: {
  cx?: number;
  cy?: number;
  scale?: number;
  seed?: number;
  outlineWidth?: number;
}): GroupNode;

export function celFlower(options?: {
  cx?: number;
  cy?: number;
  kind?: 'sakura' | 'sunflower' | 'rose';
  radius?: number;
  rotation?: number;
  fill?: VectorPaint;
  shadow?: string;
  centerFill?: string;
  lineColor?: string;
}): GroupNode;

export function celGrassTuft(options?: {
  cx?: number;
  cy?: number;
  count?: number;
  height?: number;
  spread?: number;
  fill?: VectorPaint;
  shadow?: string;
  lineColor?: string;
}): GroupNode;

export function celCloud(options?: {
  cx?: number;
  cy?: number;
  width?: number;
  height?: number;
  seed?: number;
  fill?: VectorPaint;
  shadow?: string;
  lineColor?: string;
  outline?: boolean;
}): CelNode;

export function celRock(options?: {
  cx?: number;
  cy?: number;
  width?: number;
  height?: number;
  variant?: 'boulder' | 'peak';
  snowCap?: boolean;
  fill?: VectorPaint;
  shadow?: string;
  highlight?: string;
  lineColor?: string;
  outlineWidth?: number;
}): GroupNode;

export function celTerrain(options?: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  layers?: number;
  phase?: number;
  farColor?: VectorPaint;
  nearColor?: VectorPaint;
  rimColor?: string;
  lineColor?: string;
  outlineWidth?: number;
}): GroupNode;

export function furTuft(options?: {
  cx?: number;
  cy?: number;
  width?: number;
  height?: number;
  spikes?: number;
  rotation?: number;
  fill?: VectorPaint;
  shadow?: string;
  lineColor?: string;
  outlineWidth?: number;
  openBase?: boolean;
}): GroupNode;

export function fluffyEar(options?: {
  cx?: number;
  cy?: number;
  kind?: 'cat' | 'fox' | 'rabbit' | 'dog';
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  fill?: VectorPaint;
  innerFill?: VectorPaint;
  tuftFill?: VectorPaint;
  rimFill?: string;
  lineColor?: string;
  outlineWidth?: number;
  furDensity?: number;
  openBase?: boolean;
}): GroupNode;

export function fluffyTail(options?: {
  start?: Point2;
  mid?: Point2;
  end?: Point2;
  radius?: number;
  fluffiness?: number;
  fill?: VectorPaint;
  shadow?: string;
  tipColor?: VectorPaint | null;
  lineColor?: string;
  outlineWidth?: number;
}): CelNode;
