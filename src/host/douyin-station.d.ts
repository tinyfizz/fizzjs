// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { CanvasLike, HostAdapter, HostAudioAdapter } from '../core/index.js';

export interface DouyinStationHostOptions {
  dy: any;
  canvas?: CanvasLike;
  window?: any;
  document?: any;
  audioMap?: Record<string, string>;
}

export interface DouyinStationHost extends HostAdapter {
  audio: HostAudioAdapter;
}

export declare function createDouyinStationHost(options: DouyinStationHostOptions): DouyinStationHost;
