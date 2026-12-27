// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { FizzApp } from 'fizzjs/core';
import { Node2D } from 'fizzjs/2d';
import type { Node2DProps } from 'fizzjs/2d';

export interface HitStopController {
  readonly active: boolean;
  readonly remainingMs: number;
  trigger(durationMs?: number, scale?: number): void;
  update(rawDtMs: number): void;
  cancel(): void;
  dispose(): void;
}

export declare function createHitStop(app: Pick<FizzApp, 'timeScale'> & Partial<Pick<FizzApp, 'on'>>): HitStopController;

export declare class Trail2D extends Node2D {
  constructor(props?: Node2DProps & {
    maxPoints?: number;
    lifeMs?: number;
    lineWidth?: number;
    color?: string;
  });
  maxPoints: number;
  lifeMs: number;
  lineWidth: number;
  color: string;
  readonly length: number;
  push(x: number, y: number): void;
  clearPoints(): void;
}

export declare class ScreenFX2D extends Node2D {
  constructor(props?: Node2DProps);
  flash(color?: string, durationMs?: number, alpha?: number): void;
  tint(color?: string | null, alpha?: number): void;
  vignette(options?: { color?: string; strength?: number } | null): void;
}

export interface OffscreenMask {
  canvas: any;
  ctx: any;
  readonly width: number;
  readonly height: number;
  apply(
    drawContent: (ctx: any, w: number, h: number) => void,
    drawMask: (ctx: any, w: number, h: number) => void,
    compositeMode?: 'source-in' | 'destination-in',
  ): any;
  dispose(): void;
}

export declare function createOffscreenMask(
  host: { createOffscreenCanvas?: (w: number, h: number) => any },
  width: number,
  height: number,
): OffscreenMask | null;
