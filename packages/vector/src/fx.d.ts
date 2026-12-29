// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import type { CelNode, GroupNode, Point2, VectorDoc, VectorNode } from './index.js';

export type WeatherPaletteName = 'sunny' | 'sunset' | 'night' | 'rainy' | 'storm' | 'snow';

export const WEATHER_PALETTES: Readonly<Record<WeatherPaletteName, Readonly<Record<string, string>>>>;

export interface JaggedPathResult {
  points: Point2[];
  d: string;
}

export function jaggedPath(
  start: Point2,
  end: Point2,
  options?: { segments?: number; jaggedness?: number; rng?: { next(): number }; seed?: number },
): JaggedPathResult;

export function celSunMoon(options?: {
  cx?: number;
  cy?: number;
  radius?: number;
  kind?: 'sun' | 'crescent' | 'fullMoon';
  rays?: boolean;
  fill?: string;
  glow?: string;
  lineColor?: string;
}): GroupNode;

export function celRainbow(options?: {
  cx?: number;
  cy?: number;
  radius?: number;
  bandWidth?: number;
  alpha?: number;
  colors?: string[];
}): GroupNode;

export function celFogBand(options?: {
  cx?: number;
  cy?: number;
  width?: number;
  height?: number;
  alpha?: number;
  seed?: number;
  fill?: string;
}): CelNode;

export function celLightning(options?: {
  start?: Point2;
  end?: Point2;
  seed?: number;
  rng?: { next(): number };
  segments?: number;
  jaggedness?: number;
  width?: number;
  branches?: number;
  coreColor?: string;
  glowColor?: string;
}): GroupNode;

export function windRibbon(options?: {
  cx?: number;
  cy?: number;
  width?: number;
  color?: string;
  alpha?: number;
}): GroupNode;

export function rainDropStamp(options?: {
  cx?: number;
  cy?: number;
  scale?: number;
  variant?: 'drop' | 'streak';
  rotation?: number;
  fill?: string;
  highlight?: string;
  lineColor?: string;
}): GroupNode;

export function snowFlakeStamp(options?: {
  cx?: number;
  cy?: number;
  radius?: number;
  variant?: 'crystal' | 'puff';
  fill?: string;
  shadow?: string;
}): GroupNode;

export function leafPetalStamp(options?: {
  cx?: number;
  cy?: number;
  kind?: 'leaf' | 'sakura' | 'autumn';
  scale?: number;
  rotation?: number;
  fill?: string;
  lineColor?: string;
}): GroupNode;

export function flameStamp(options?: {
  cx?: number;
  cy?: number;
  scale?: number;
  outerColor?: string;
  midColor?: string;
  coreColor?: string;
  lineColor?: string;
}): GroupNode;

export function smokePuffStamp(options?: {
  cx?: number;
  cy?: number;
  radius?: number;
  seed?: number;
  fill?: string;
  shadow?: string;
  lineColor?: string;
  outline?: boolean;
}): CelNode;

export function splashStamp(options?: {
  cx?: number;
  cy?: number;
  scale?: number;
  fill?: string;
  highlight?: string;
}): GroupNode;

export function magicCircle(options?: {
  cx?: number;
  cy?: number;
  radius?: number;
  points?: number;
  rotation?: number;
  color?: string;
  glow?: string;
}): GroupNode;

export function createStampDoc(
  stampNode: VectorNode,
  options?: { size?: number; palette?: Readonly<Record<string, string>> },
): VectorDoc;
