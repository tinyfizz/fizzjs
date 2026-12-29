// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { FizzApp, Rng } from 'fizzjs/core';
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

export declare function createHitStop(app: Pick<FizzApp, 'baseTimeScale' | 'setTimeScaleLimit' | 'on'>): HitStopController;

export declare class Trail2D extends Node2D {
  constructor(props?: Node2DProps & {
    maxPoints?: number;
    lifeMs?: number;
    lineWidth?: number;
    color?: string;
    coreColor?: string | null;
    glow?: boolean;
  });
  readonly maxPoints: number;
  lifeMs: number;
  lineWidth: number;
  color: string;
  coreColor: string | null;
  glow: boolean;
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

export interface SpriteParticleEmitOptions {
  x?: number;
  y?: number;
  count?: number;
  angle?: number;
  spread?: number;
  speed?: number;
  speedSpread?: number;
  gravity?: number;
  drag?: number;
  lifeMs?: number;
  lifeSpread?: number;
  size?: number;
  startScale?: number;
  endScale?: number;
  startAlpha?: number;
  endAlpha?: number;
  fadeIn?: number;
  rot?: number;
  vrot?: number;
  vrotSpread?: number;
  flip3d?: boolean;
  flipSpeed?: number;
  jitter?: number;
  sprite?: any;
  texture?: any;
  color?: string;
  colors?: string[];
  blendMode?: 'source-over' | 'lighter';
}

export declare class SpriteParticlePool extends Node2D {
  constructor(props?: Node2DProps & {
    max?: number;
    rng?: Rng;
    sprite?: any;
    texture?: any;
  });
  defaultSprite: any;
  readonly maxParticles: number;
  readonly activeCount: number;
  emit(options?: SpriteParticleEmitOptions): number;
  burst(options?: SpriteParticleEmitOptions): number;
  splash(options?: SpriteParticleEmitOptions): number;
  steam(options?: SpriteParticleEmitOptions): number;
  sparkle(options?: SpriteParticleEmitOptions): number;
  clearParticles(): void;
}

export interface ShockwaveEmitOptions {
  x?: number;
  y?: number;
  startRadius?: number;
  endRadius?: number;
  color?: string;
  lineWidth?: number;
  startAlpha?: number;
  durationMs?: number;
  blendMode?: 'source-over' | 'lighter';
  easing?: 'linear' | 'quadOut' | 'cubicOut' | 'expoOut';
  glow?: boolean;
}

export declare class Shockwave2D extends Node2D {
  constructor(props?: Node2DProps & {
    max?: number;
  });
  readonly maxRings: number;
  readonly activeCount: number;
  emit(options?: ShockwaveEmitOptions): boolean;
  clearRings(): void;
}

export interface LiquidLayer {
  color: string;
  colorTop?: string;
  ratio: number;
  foam?: boolean;
  waveScale?: number;
}

export declare class LiquidSurface2D extends Node2D {
  constructor(props?: Node2DProps & {
    createMask?: typeof createOffscreenMask;
    host?: { createOffscreenCanvas?: (w: number, h: number) => any } | null;
    width?: number;
    height?: number;
    fill?: number;
    layers?: LiquidLayer[];
    drawCupMask?: (ctx: any, w: number, h: number) => void;
    waveAmplitude?: number;
    waveSpeed?: number;
    segments?: number;
    tiltAngle?: number;
    maxTilt?: number;
    phase?: number;
    volumeShade?: boolean;
    meniscusDepth?: number;
    bubbleCount?: number;
  });
  drawCupMask: (ctx: any, w: number, h: number) => void;
  layers: LiquidLayer[];
  waveAmplitude: number;
  waveSpeed: number;
  segments: number;
  maxTilt: number;
  volumeShade: boolean;
  meniscusDepth: number;
  readonly bubbleCount: number;
  readonly fill: number;
  readonly targetFill: number;
  readonly tiltAngle: number;
  readonly splashEnergy: number;
  setHost(host: { createOffscreenCanvas?: (w: number, h: number) => any } | null): this;
  setFill(ratio: number, immediate?: boolean): this;
  setLayers(layers: LiquidLayer[]): this;
  splash(impulse?: number): void;
  tilt(angle?: number): void;
}

export declare class LightBurst2D extends Node2D {
  constructor(props?: Node2DProps & {
    rayCount?: number;
    innerRadius?: number;
    outerRadius?: number;
    color?: string;
    coreColor?: string;
    spinSpeed?: number;
    basePower?: number;
  });
  rayCount: number;
  innerRadius: number;
  outerRadius: number;
  color: string;
  coreColor: string;
  spinSpeed: number;
  basePower: number;
  readonly power: number;
  pulse(strength?: number, decay?: number): void;
  clearPulse(): void;
}

export declare class SpeedLines2D extends Node2D {
  constructor(props?: Node2DProps & {
    lineCount?: number;
    color?: string;
    innerRatio?: number;
  });
  lineCount: number;
  color: string;
  innerRatio: number;
  readonly active: boolean;
  trigger(durationMs?: number, strength?: number, color?: string | null): void;
  clearLines(): void;
}
