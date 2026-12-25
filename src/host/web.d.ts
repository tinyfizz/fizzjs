// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { CanvasLike, HostAdapter } from '../core/index.js';

export declare function createWebHost(options: {
  canvas: CanvasLike;
  window?: any;
  document?: any;
}): HostAdapter;
