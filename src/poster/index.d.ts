// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { Node2D, Node2DProps } from '../2d/index.js';
import type { HostAdapter } from '../core/index.js';

export interface RadarChart2DProps extends Node2DProps {
  size?: number;
  labels?: string[];
  values?: number[];
  maxValue?: number;
  rings?: number;
  gridStroke?: string;
  areaFill?: string | null;
  areaStroke?: string | null;
  dotFill?: string | null;
  labelColor?: string | null;
  fontSize?: number;
  fontFamily?: string;
}

export declare class RadarChart2D extends Node2D {
  constructor(props?: RadarChart2DProps);
  size: number;
  labels: string[];
  values: number[];
  maxValue: number;
  rings: number;
  gridStroke: string;
  areaFill: string | null;
  areaStroke: string | null;
  dotFill: string | null;
  labelColor: string | null;
  fontSize: number;
  fontFamily: string;
}

export interface ExportImageOptions {
  type?: string;
  quality?: number;
}

export declare function exportCanvasImage(
  host: (HostAdapter & { exportImage?: (opts?: ExportImageOptions) => Promise<string | null> | string | null }) | null | undefined,
  options?: ExportImageOptions,
): Promise<string | null>;
