// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { EaseFn, TweenManager } from '../core/index.js';
import type { Node2D } from '../2d/index.js';

export interface GlobalBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export interface DropZonePayload<T = unknown> {
  node: Node2D;
  data: T;
  zone: DropZone<T>;
  x?: number;
  y?: number;
}

export interface DropZoneOptions<T = unknown> {
  id?: string | number | null;
  accept?: (data: T, node: Node2D, zone: DropZone<T>) => boolean;
  onEnter?: (payload: DropZonePayload<T>) => void;
  onLeave?: (payload: DropZonePayload<T>) => void;
  onDrop?: (payload: Required<Pick<DropZonePayload<T>, 'x' | 'y'>> & DropZonePayload<T>) => void;
}

export interface DropZone<T = unknown> {
  node: Node2D;
  id: string | number | null;
  accept: ((data: T, node: Node2D, zone: DropZone<T>) => boolean) | null;
  onEnter: ((payload: DropZonePayload<T>) => void) | null;
  onLeave: ((payload: DropZonePayload<T>) => void) | null;
  onDrop: ((payload: Required<Pick<DropZonePayload<T>, 'x' | 'y'>> & DropZonePayload<T>) => void) | null;
}

export interface DraggableOptions<T = unknown> {
  data?: T;
  zones?: readonly DropZone<T>[];
  snap?: 'center' | 'none';
  raiseOnDrag?: boolean;
  dragZIndex?: number;
  tweens?: TweenManager | null;
  returnDurationMs?: number;
  returnEase?: EaseFn | null;
  onDragStart?: (payload: { node: Node2D; data: T; x: number; y: number }) => void;
  onHoverZone?: (zone: DropZone<T> | null, node: Node2D, data: T) => void;
  onDrop?: (payload: { node: Node2D; data: T; zone: DropZone<T>; x: number; y: number }) => void;
  onCancel?: (payload: { node: Node2D; data: T; x: number; y: number; cancelled?: boolean }) => void;
}

export interface DraggableHandle {
  /** Cancel the drag and its return tween, restoring the origin without cancelling other tweens. */
  reset(): void;
  destroy(): void;
}

/** Axis-aligned bounds of all four transformed corners in scene coordinates. */
export declare function getNodeGlobalBounds(node: Node2D): GlobalBounds;
export declare function createDropZone<T = unknown>(node: Node2D, options?: DropZoneOptions<T>): DropZone<T>;
/** Hit-test and snap across world and HUD layers in the same scene. Detached zones are ignored. */
export declare function makeDraggable<T = unknown>(node: Node2D, options?: DraggableOptions<T>): DraggableHandle;
