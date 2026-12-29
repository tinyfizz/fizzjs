// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { Rng, TweenHandle } from '../core/index.js';
import { Node2D } from '../2d/index.js';
import type { Camera2D, Node2DProps, Scene2D } from '../2d/index.js';

export declare class ParticlePool extends Node2D {
  constructor(props?: Node2DProps & { max?: number; maxTexts?: number; rng?: Rng | null });
  burst(options: {
    x: number;
    y: number;
    count?: number;
    colors?: readonly string[];
    speed?: number;
    gravity?: number;
    lifeMs?: number;
    size?: number;
    shape?: 'circle' | 'confetti';
  }): void;
  confetti(options?: { x?: number; y?: number; count?: number; colors?: readonly string[]; speed?: number; gravity?: number; lifeMs?: number; size?: number }): void;
  floatText(options: {
    x: number;
    y: number;
    text: string;
    color?: string;
    stroke?: string | null;
    fontSize?: number;
    vy?: number;
    durationMs?: number;
  }): void;
  /** Discard active particles and floating text without destroying the pool. */
  clearEffects(): void;
  readonly activeCount: number;
}

export interface JuiceController {
  particles: ParticlePool;
  pop(node: Node2D, options?: { scale?: number; scaleX?: number; scaleY?: number; pressMs?: number; durationMs?: number }): void;
  shake(targetOrCamera: Camera2D | Node2D, intensity?: number, durationMs?: number): void;
  burst(pos: { x: number; y: number }, options?: { count?: number; colors?: readonly string[]; speed?: number; gravity?: number; lifeMs?: number; size?: number; shape?: 'circle' | 'confetti' }): void;
  confetti(pos: { x: number; y: number }, options?: { count?: number; colors?: readonly string[]; speed?: number; gravity?: number; lifeMs?: number; size?: number }): void;
  floatText(pos: { x: number; y: number }, text: string, options?: { color?: string; stroke?: string | null; fontSize?: number; vy?: number; durationMs?: number }): void;
  countUp(from: number, to: number, durationMs: number, onUpdate: (value: number) => void): TweenHandle | null;
  pulse(node: Node2D, options?: { minScale?: number; maxScale?: number; periodMs?: number }): { cancel(): void };
  combo(count: number, pos: { x: number; y: number }): void;
}

export declare function createJuice(
  scene: Scene2D,
  options?: { maxParticles?: number; maxTexts?: number; zIndex?: number; rng?: Rng | null; layer?: 'world' | 'hud' },
): JuiceController;
