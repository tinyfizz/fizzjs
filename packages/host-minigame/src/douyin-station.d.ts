// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { CanvasLike, HostAdapter, HostAudioAdapter, SafeLayout, RectBounds } from 'fizzjs/core';

export interface DouyinStationHostOptions {
  dy?: any;
  canvas?: CanvasLike;
  window?: any;
  document?: any;
  audioMap?: Record<string, string>;
  maxSfxCache?: number;
  maxConcurrentAudio?: number;
}

export interface DouyinStationHost extends HostAdapter {
  audio: HostAudioAdapter;
}

export declare function createDouyinStationHost(options?: DouyinStationHostOptions): DouyinStationHost;

export interface StationBridgeHost extends HostAdapter {
  audio: HostAudioAdapter;
  forwardPointer(type: string, designPoint: { x: number; y: number } | null, rawEvent?: { pointerId?: number }, layout?: SafeLayout): void;
  setVisible(visible: boolean): void;
  syncLayout(fizzApp?: unknown): void;
  flushFrame(): void;
}

export declare function createStationBridgeHost(
  stationApp: { canvas: CanvasLike; dpr?: number; w?: number; logicalW?: number; box?: RectBounds | null },
  options?: Omit<DouyinStationHostOptions, 'canvas' | 'document'> & { designWidth?: number; designHeight?: number },
): StationBridgeHost;
