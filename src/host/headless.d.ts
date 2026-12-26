// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { Context2DLike, HostAdapter, SafeAreaSnapshot } from '../core/index.js';

export interface HeadlessHostOptions {
  width?: number;
  height?: number;
  dpr?: number;
  safeArea?: SafeAreaSnapshot | null;
}

export interface HeadlessHost extends HostAdapter {
  ctx: Context2DLike & { ops: Array<{ op: string; args: any[] }> };
  advanceFrame(dtMs?: number): void;
  setViewport(width: number, height: number, dpr?: number): void;
  setSafeArea(snapshot: SafeAreaSnapshot | null): void;
  setVisible(visible: boolean): void;
  setMuted(muted: boolean): void;
  simulatePointer(type: 'down' | 'move' | 'up' | 'cancel', clientX: number, clientY: number, id?: number): void;
  simulateTap(clientX: number, clientY: number, id?: number): void;
  simulateKey(type: 'down' | 'up', code: string, key?: string, repeat?: boolean): void;
  setGamepad(state: import('../core/index.js').HostGamepadState | null): void;
  setRewardedAdResult(result: { rewarded: boolean; reason?: string } | boolean): void;
}

export declare function createHeadlessHost(options?: HeadlessHostOptions): HeadlessHost;
export declare function getNodeCenterScreen(app: any, node: any): { x: number; y: number } | null;
export declare function tapNode(app: any, node: any, id?: number): boolean;
export declare function swipeNode(app: any, node: any, direction: 'left' | 'right' | 'up' | 'down', distance?: number, id?: number): boolean;
