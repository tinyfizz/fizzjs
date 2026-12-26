// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { CanvasLike, HostAdapter, HostAudioAdapter } from '../core/index.js';

export interface DouyinStationHostOptions {
  dy?: any;
  canvas?: CanvasLike;
  window?: any;
  document?: any;
  audioMap?: Record<string, string>;
}

export interface DouyinStationHost extends HostAdapter {
  audio: HostAudioAdapter;
}

export declare function createDouyinStationHost(options?: DouyinStationHostOptions): DouyinStationHost;

export interface StationBridgeHost extends HostAdapter {
  audio: HostAudioAdapter;
  forwardPointer(type: string, designPoint: { x: number; y: number } | null, rawEvent?: any, layout?: any): void;
  syncLayout(fizzApp?: any): void;
  flushFrame(): void;
}

export declare function createStationBridgeHost(
  stationApp: { canvas: CanvasLike; box?: { left: number; top: number; right: number; bottom: number } | null },
  options?: { designWidth?: number; designHeight?: number; dy?: any; window?: any; audioMap?: Record<string, string> },
): StationBridgeHost;

export declare function drawBrandFooter(
  ctx: any,
  options?: {
    cx?: number;
    y?: number;
    wordmark?: any;
    wordmarkWidth?: number;
    wordmarkHeight?: number;
    text?: string;
    gap?: number;
    font?: string;
    color?: string;
  },
): void;
