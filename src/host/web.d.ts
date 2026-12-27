// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { CanvasLike, HostAdapter, HostAudioAdapter } from '../core/index.js';

export interface WebHostOptions {
  canvas: CanvasLike;
  window?: any;
  document?: any;
  audioMap?: Record<string, string>;
  maxSfxCache?: number;
  maxConcurrentAudio?: number;
}

export interface WebHost extends HostAdapter {
  audio: HostAudioAdapter;
}

export declare function createWebHost(options: WebHostOptions): WebHost;
