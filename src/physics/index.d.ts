// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export interface RectShape {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CircleShape {
  x: number;
  y: number;
  r: number;
}

export interface PhysicsBody {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
}

export interface PhysicsBounds {
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
}

export interface StepBodyOptions {
  gravity?: number;
  drag?: number;
  bounce?: number;
  bounds?: PhysicsBounds | null;
  radius?: number;
  halfW?: number;
  halfH?: number;
}

export interface TrajectoryPoint {
  x: number;
  y: number;
  tMs: number;
}

export interface StackItem {
  x: number;
  width: number;
}

export interface StackBalanceResult {
  balanced: boolean;
  tipIndex: number;
  overhang: number;
}

export declare function aabbOverlap(a: RectShape, b: RectShape): boolean;
export declare function circleOverlap(a: CircleShape, b: CircleShape): boolean;
export declare function circleRectOverlap(circle: CircleShape, rect: RectShape): boolean;
export declare function stepBody(body: PhysicsBody, dtMs: number, options?: StepBodyOptions): { grounded: boolean; bounced: boolean };
export declare function predictTrajectory(
  origin: PhysicsBody,
  options?: { gravity?: number; steps?: number; stepMs?: number; drag?: number },
): TrajectoryPoint[];
export declare function checkStackBalance(items: StackItem[], options?: { tolerance?: number }): StackBalanceResult;
export declare function resolveCircleCollision(
  a: PhysicsBody & { r: number; mass?: number; static?: boolean },
  b: PhysicsBody & { r: number; mass?: number; static?: boolean },
  restitution?: number,
): boolean;
export interface ObjectPool<T> {
  acquire(...args: any[]): T;
  release(item: T): void;
  releaseAll(): void;
  forEach(fn: (item: T) => void): void;
  readonly activeCount: number;
  readonly freeCount: number;
}
export declare function createObjectPool<T>(factory: () => T, reset?: (item: T, ...args: any[]) => void, initialSize?: number): ObjectPool<T>;
