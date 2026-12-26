// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export interface GridCoord {
  r: number;
  c: number;
}

export interface GridRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export declare class GridBoard<T = unknown> {
  readonly rows: number;
  readonly cols: number;
  constructor(rows: number, cols: number, fill?: T | ((r: number, c: number) => T));
  inBounds(r: number, c: number): boolean;
  get(r: number, c: number): T | undefined;
  set(r: number, c: number, value: T): boolean;
  swap(r1: number, c1: number, r2: number, c2: number): boolean;
  neighbors4(r: number, c: number): Array<{ r: number; c: number; value: T }>;
  neighbors8(r: number, c: number): Array<{ r: number; c: number; value: T }>;
  forEach(fn: (value: T, r: number, c: number) => void): void;
  clone(): GridBoard<T>;
  findMatches(minLength?: number, eq?: (a: T | undefined, b: T | undefined) => boolean): GridCoord[];
  collapseGravity(
    isEmpty?: (v: T | undefined) => boolean,
    spawn?: ((r: number, c: number) => T) | null,
  ): Array<{ fromR: number; toR: number; c: number; value: T; spawned?: boolean }>;
  cellToDesign(r: number, c: number, rect: GridRect): { x: number; y: number; width: number; height: number };
  designToCell(x: number, y: number, rect: GridRect): GridCoord | null;
}
