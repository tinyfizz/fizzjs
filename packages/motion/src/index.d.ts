// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from 'fizzjs/2d';
import type { Node2DProps } from 'fizzjs/2d';

export interface SpringOptions {
  stiffness?: number;
  damping?: number;
  mass?: number;
  epsilon?: number;
  velocity?: Record<string, number>;
  onComplete?: () => void;
}

export declare class SpringHandle {
  onComplete(fn: () => void): this;
  cancel(): void;
  readonly active: boolean;
}

export declare class SpringManager {
  to(target: Record<string, any>, props: Record<string, number>, options?: SpringOptions): SpringHandle;
  springTo(target: Record<string, any>, props: Record<string, number>, options?: SpringOptions): SpringHandle;
  killOf(target: unknown): void;
  clear(): void;
  update(dtMs: number): void;
  dispose(): void;
  readonly count: number;
}

export declare function createSpringManager(): SpringManager;

export declare function squashStretch(
  node: Record<string, any>,
  springs: SpringManager,
  options?: {
    scaleX?: number;
    scaleY?: number;
    restScaleX?: number;
    restScaleY?: number;
    stiffness?: number;
    damping?: number;
    onComplete?: () => void;
  },
): SpringHandle | null;

export interface MicroMotionOptions {
  mode?: 'breathe' | 'bob' | 'wobble' | 'tailWag' | 'blink';
  speed?: number;
  amplitude?: number;
  baseScaleX?: number;
  baseScaleY?: number;
  baseY?: number;
  baseRotation?: number;
  phase?: number;
}

export interface MicroMotion {
  readonly phase: number;
  readonly active: boolean;
  update(dtMs: number): void;
  reset(): void;
  dispose(): void;
}

export declare function createMicroMotion(target: Record<string, any>, options?: MicroMotionOptions): MicroMotion;

export interface SpriteClip<T = any> {
  frames: T[];
  fps?: number;
  loop?: boolean;
}

export declare class SpriteAnimator<T = any> {
  constructor(clips?: Record<string, SpriteClip<T>>);
  clips: Record<string, SpriteClip<T>>;
  currentClip: string | null;
  frameIndex: number;
  readonly currentFrame: T | null;
  readonly isPlaying: boolean;
  play(name: string, options?: { loop?: boolean; onComplete?: (clipName: string) => void }): boolean;
  stop(): void;
  update(dtMs: number): T | null;
  dispose(): void;
}

export declare class Paperdoll2D extends Node2D {
  constructor(props?: Node2DProps & { slots?: string[] });
  setSlot(name: string, node: Node2D | null, options?: { destroyPrevious?: boolean }): this;
  getSlot(name: string): Node2D | null;
  clearSlot(name: string, options?: { destroyPrevious?: boolean }): this;
}
