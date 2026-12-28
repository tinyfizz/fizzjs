// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { CanvasLike, HostAdapter, HostAudioAdapter } from '../core/index.js';

export interface WebHostOptions {
  canvas: CanvasLike;
  /** Disable pointer listeners and capture when another renderer owns input. */
  pointerInput?: boolean;
  keyboardInput?: boolean;
  window?: any;
  document?: any;
  audioMap?: Record<string, string>;
  maxSfxCache?: number;
  maxConcurrentAudio?: number;
}

export interface WebHost extends HostAdapter {
  audio: HostAudioAdapter;
  onBlur(callback: () => void): () => void;
  onFocus(callback: () => void): () => void;
}

export declare function createWebHost(options: WebHostOptions): WebHost;
