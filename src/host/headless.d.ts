// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { HostAdapter, SafeAreaSnapshot } from '../core/index.js';

export interface HeadlessHost extends HostAdapter {
  readonly ctx: { ops: Array<{ op: string; args: any[] }> };
  advanceFrame(dtMs?: number): void;
  setViewport(width: number, height: number, dpr?: number): void;
  setSafeArea(snapshot: SafeAreaSnapshot | null): void;
  setVisible(visible: boolean): void;
  simulatePointer(type: 'down' | 'move' | 'up' | 'cancel', clientX: number, clientY: number, id?: number): void;
  simulateTap(clientX: number, clientY: number, id?: number): void;
}

export declare function createHeadlessHost(options?: {
  width?: number;
  height?: number;
  dpr?: number;
  safeArea?: SafeAreaSnapshot | null;
}): HeadlessHost;
