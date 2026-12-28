// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import type { Context2DLike, HostAdapter, SceneLike } from '../core/index.js';

export interface MountScope {
  isCurrent(): boolean;
  /** Transfer ownership once. A stale result is released immediately and returns null. */
  own<T>(resource: T, release: (resource: T) => void): T | null;
  dispose(): void;
}
export declare function createMountScope<C extends Context2DLike | null, H extends Partial<HostAdapter>>(scene: SceneLike<C, H>): MountScope;

export type SimulationPhase = 'input' | 'decide' | 'physics' | 'resolve' | 'present';
/** Called in phase order within a single tick. All callbacks must be synchronous. */
export declare function createSimulationStep(
  handlers: Partial<Record<SimulationPhase, (dtMs: number) => void>>,
): (dtMs: number) => void;
