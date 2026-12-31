// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { SafeAreaSnapshot, Viewport } from 'fizzjs/core';
import type { WebHost, WebHostOptions } from 'fizzjs/host/web';

export interface XiaohongshuSafeInsets {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export interface XiaohongshuHostOptions extends WebHostOptions {
  /** Optional Xiaohongshu runtime bridge (defaults to options.window.xhs / globalThis.xhs). */
  xhs?: any;
  /** Minimum top safe inset in CSS px when runtime metrics are unavailable. Default: 88. */
  topInset?: number;
  leftInset?: number;
  rightInset?: number;
  bottomInset?: number;
  /** Explicit inset overrides in CSS px. */
  safeInsets?: XiaohongshuSafeInsets;
  /** Include fallback top-right capsule avoid area when runtime capsule metrics are absent. Default: true. */
  capsuleAvoid?: boolean;
  capsuleWidth?: number;
  capsuleHeight?: number;
  capsuleTop?: number;
  capsuleRight?: number;
}

export declare function resolveXiaohongshuSafeArea(
  viewport: Pick<Viewport, 'width' | 'height'>,
  options?: Omit<XiaohongshuHostOptions, 'canvas'>,
): SafeAreaSnapshot;

export declare function createXiaohongshuHost(options: XiaohongshuHostOptions): WebHost;
