// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { Context2DLike, FizzApp, ImageLike, TweenManager } from '../core/index.js';

export interface Node2DProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  alpha?: number;
  visible?: boolean;
  anchor?: [number, number];
  zIndex?: number;
  interactive?: boolean;
}

export declare class Node2D {
  constructor(props?: Node2DProps);
  x: number;
  y: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  alpha: number;
  visible: boolean;
  anchor: [number, number];
  zIndex: number;
  interactive: boolean;
  parent: Node2D | null;
  children: Node2D[];
  onUpdate?: (dtMs: number) => void;
  add(...nodes: Node2D[]): this;
  remove(): this;
  clear(): this;
  onTap(fn: (evt: { x: number; y: number; target: Node2D }) => void): this;
  onPointerDown(fn: (evt: { x: number; y: number; localX: number; localY: number; target: Node2D }) => void): this;
  onDrag(fn: (evt: { x: number; y: number; dx: number; dy: number; target: Node2D }) => void): this;
  destroy(): void;
}

export declare class Camera2D {
  offsetX: number;
  offsetY: number;
  zoom: number;
  shake(intensity?: number, durationMs?: number): void;
  update(dtMs: number): void;
  readonly renderX: number;
  readonly renderY: number;
}

export interface LinearGradientSpec {
  type: 'linear';
  stops: Array<{ offset: number; color: string }>;
}

export declare class Scene2D extends Node2D {
  constructor(props?: Node2DProps & { background?: string | LinearGradientSpec | null });
  background: string | LinearGradientSpec | null;
  camera: Camera2D;
  tweens: TweenManager;
  app: FizzApp | null;
  onMount(app: FizzApp): void;
  onUnmount(): void;
  dispose(): void;
}

export declare class Sprite extends Node2D {
  constructor(props?: Node2DProps & { texture?: ImageLike | null; frame?: { x: number; y: number; w: number; h: number } | null });
  texture: ImageLike | null;
  frame: { x: number; y: number; w: number; h: number } | null;
  tintFlash(color?: string, durationMs?: number): void;
}

export declare class CustomNode2D extends Node2D {
  constructor(props?: Node2DProps & { draw?: (ctx: Context2DLike, node: CustomNode2D) => void });
  draw: ((ctx: Context2DLike, node: CustomNode2D) => void) | null;
}

export declare class NineSlice extends Node2D {
  constructor(props?: Node2DProps & {
    texture?: ImageLike | null;
    slice?: [number, number, number, number];
    fallbackFill?: string;
    fallbackStroke?: string | null;
    fallbackRadius?: number;
  });
  texture: ImageLike | null;
  slice: [number, number, number, number];
}

export declare class Text2D extends Node2D {
  constructor(props?: Node2DProps & {
    text?: string;
    fontSize?: number;
    fontFamily?: string;
    fontWeight?: string;
    fill?: string;
    stroke?: string | null;
    strokeWidth?: number;
    align?: 'left' | 'center' | 'right';
    baseline?: string;
    maxWidth?: number;
    autoFit?: boolean;
    shadowColor?: string | null;
    shadowBlur?: number;
    shadowOffsetY?: number;
  });
  text: string;
  fontSize: number;
  fill: string;
}
