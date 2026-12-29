// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type {
  Context2DLike,
  FizzApp,
  ImageLike,
  SafeLayout,
  SceneLike,
  TimerHandle,
  TimerManager,
  TweenManager,
} from '../core/index.js';

export type AnchorPreset =
  | 'top-left'
  | 'top'
  | 'top-right'
  | 'left'
  | 'center'
  | 'right'
  | 'bottom-left'
  | 'bottom'
  | 'bottom-right';

export type AnchorValue = AnchorPreset | [number, number];

export type InsetsValue =
  | number
  | [number, number]
  | [number, number, number, number]
  | { top?: number; right?: number; bottom?: number; left?: number };

export type AlignMode = 'start' | 'center' | 'end' | 'stretch';
export type AlignSelfMode = 'auto' | AlignMode;
export type JustifyMode = AlignMode | 'space-between' | 'space-around';

export interface PointerEventPayload {
  x: number;
  y: number;
  designX: number;
  designY: number;
  localX?: number;
  localY?: number;
  pointerId?: number;
  target: Node2D;
}

export type Direction4 = 'up' | 'down' | 'left' | 'right';

export interface SwipeEventPayload extends PointerEventPayload {
  direction: Direction4;
  dx: number;
  dy: number;
  startLocalX: number;
  startLocalY: number;
}

export interface Node2DProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  alpha?: number;
  blendMode?: 'source-over' | 'lighter' | null;
  visible?: boolean;
  anchor?: AnchorValue;
  zIndex?: number;
  interactive?: boolean;
  hitPadding?: number;
  swipeThreshold?: number;
  flex?: number;
  margin?: InsetsValue;
  alignSelf?: AlignSelfMode;
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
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
  blendMode: 'source-over' | 'lighter' | null;
  visible: boolean;
  anchor: [number, number];
  zIndex: number;
  interactive: boolean;
  hitPadding: number;
  flex: number;
  margin: [number, number, number, number];
  alignSelf: AlignSelfMode;
  minWidth: number;
  minHeight: number;
  maxWidth: number;
  maxHeight: number;
  parent: Node2D | null;
  children: Node2D[];
  /** Borrowed render order. Do not mutate or retain across tree changes. */
  getRenderChildren(): readonly Node2D[];
  readonly destroyed: boolean;
  onUpdate?: ((dtMs: number) => void) | null;
  setScale(sx: number, sy?: number): this;
  markLayoutDirty(): void;
  markSubtreeLayoutDirty(): void;
  updateLayout(ctx?: Context2DLike | null, safeLayout?: SafeLayout | null): this;
  parentToLocal(px: number, py: number): { x: number; y: number };
  localToGlobal(lx?: number, ly?: number): { x: number; y: number };
  getGlobalPosition(): { x: number; y: number };
  containsLocalPoint(lx: number, ly: number): boolean;
  add(...nodes: Node2D[]): this;
  remove(): this;
  clear(): this;
  onTap(fn: (evt: PointerEventPayload) => void): this;
  offTap(fn: (evt: PointerEventPayload) => void): this;
  onPointerDown(fn: (evt: PointerEventPayload & { localX: number; localY: number }) => void): this;
  offPointerDown(fn: (evt: PointerEventPayload & { localX: number; localY: number }) => void): this;
  onPointerUp(fn: (evt: PointerEventPayload & { cancelled?: boolean; immediate?: boolean }) => void): this;
  offPointerUp(fn: (evt: PointerEventPayload & { cancelled?: boolean; immediate?: boolean }) => void): this;
  onDrag(fn: (evt: PointerEventPayload & { dx: number; dy: number }) => void): this;
  offDrag(fn: (evt: PointerEventPayload & { dx: number; dy: number }) => void): this;
  onSwipe(fn: (evt: SwipeEventPayload) => void, threshold?: number): this;
  offSwipe(fn: (evt: SwipeEventPayload) => void): this;
  track<T>(item: T): T;
  untrack(item: unknown): void;
  onDestroy(fn: () => void): () => void;
  destroy(ownerScene?: Scene2D | null): void;
  /** Supported protected extension hooks for custom Node2D subclasses. */
  protected _layoutDirty: boolean;
  protected _setLayoutSize(w: number, h: number): void;
  protected _getScene(): Scene2D | null;
  protected _measure(ctx: Context2DLike | null, maxWidth?: number): { width: number; height: number };
  protected _layout(ctx: Context2DLike | null, safeLayout: SafeLayout | null): void;
  protected _update(dtMs: number): void;
  protected _drawSelf(ctx: Context2DLike): void;
  protected _hitTest(parentX: number, parentY: number): { node: Node2D; localX: number; localY: number } | null;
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
  horizontal?: boolean;
  stops: Array<{ offset: number; color: string }>;
}

export interface RadialGradientSpec {
  type: 'radial';
  cx?: number;
  cy?: number;
  r?: number;
  stops: Array<{ offset: number; color: string }>;
}

export interface ImageBackgroundSpec {
  type: 'image';
  image: ImageLike;
}

export type SceneBackground = string | LinearGradientSpec | RadialGradientSpec | ImageBackgroundSpec | null;
export type BoxFill = string | LinearGradientSpec | RadialGradientSpec | null;

export declare class Scene2D extends Node2D implements SceneLike {
  constructor(props?: Node2DProps & { background?: SceneBackground; clear?: boolean; clearBeforeRender?: boolean });
  background: SceneBackground;
  clearBeforeRender: boolean;
  camera: Camera2D;
  tweens: TweenManager;
  timers: TimerManager;
  hud: Node2D;
  app: FizzApp | null;
  after(delayMs: number, fn: () => void): TimerHandle;
  every(intervalMs: number, fn: (count: number) => void, maxCount?: number): TimerHandle;
  designToWorld(designX: number, designY: number, layout?: SafeLayout): { x: number; y: number };
  trackMount<T>(item: T): T;
  untrackMount(item: unknown): void;
  cancelPointers(immediate?: boolean): void;
  onMount(app: FizzApp): void;
  onUnmount(): void;
  dispose(): void;
  update(dtMs: number): void;
  handlePointer(type: 'down' | 'up' | 'move' | 'cancel', designX: number, designY: number, id?: number, layout?: SafeLayout): boolean;
  render(ctx: Context2DLike, layout: SafeLayout): void;
}

export interface BoxSurfaceProps {
  fill?: BoxFill;
  stroke?: string | null;
  strokeWidth?: number;
  dash?: number[] | null;
  depth?: number;
  depthColor?: string | null;
  radius?: number;
  shadowColor?: string | null;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  gloss?: boolean | number;
}

export declare class Rect2D extends Node2D {
  constructor(props?: Node2DProps & BoxSurfaceProps);
  fill: BoxFill;
  stroke: string | null;
  strokeWidth: number;
  radius: number;
  shadowColor: string | null;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  gloss: boolean | number;
  dash: number[] | null;
  depth: number;
  depthColor: string | null;
}

export declare class Circle2D extends Node2D {
  constructor(props?: Node2DProps & { radius?: number; fill?: string | null; stroke?: string | null; strokeWidth?: number });
  radius: number;
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
}

export declare class Sprite extends Node2D {
  constructor(props?: Node2DProps & { texture?: string | ImageLike | null; frame?: { x: number; y: number; w: number; h: number } | null });
  texture: string | ImageLike | null;
  frame: { x: number; y: number; w: number; h: number } | null;
  tintFlash(color?: string, durationMs?: number): void;
}

export declare class CustomNode2D extends Node2D {
  constructor(props?: Node2DProps & { draw?: (ctx: Context2DLike, node: CustomNode2D) => void });
  draw: ((ctx: Context2DLike, node: CustomNode2D) => void) | null;
}

export declare class NineSlice extends Node2D {
  constructor(props?: Node2DProps & {
    texture?: string | ImageLike | null;
    slice?: [number, number, number, number];
    fallbackFill?: string;
    fallbackStroke?: string | null;
    fallbackRadius?: number;
  });
  texture: string | ImageLike | null;
  slice: [number, number, number, number];
  fallbackFill: string;
  fallbackStroke: string | null;
  fallbackRadius: number;
}

export declare class Text2D extends Node2D {
  constructor(props?: Node2DProps & {
    text?: string;
    fontSize?: number;
    minFontSize?: number;
    fontFamily?: string;
    fontWeight?: string;
    fill?: string;
    stroke?: string | null;
    strokeWidth?: number;
    align?: 'left' | 'center' | 'right';
    lineHeight?: number;
    wrap?: boolean;
    maxLines?: number;
    ellipsis?: string;
    autoFit?: boolean;
    shadowColor?: string | null;
    shadowBlur?: number;
    shadowOffsetX?: number;
    shadowOffsetY?: number;
  });
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  fill: string;
  stroke: string | null;
  strokeWidth: number;
  align: 'left' | 'center' | 'right';
  shadowColor: string | null;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  lineHeight: number;
  wrap: boolean;
  maxLines: number;
  ellipsis: string;
  autoFit: boolean;
  readonly lines: string[];
}

export declare class LayoutNode extends Node2D {
  constructor(props?: Node2DProps & BoxSurfaceProps & { padding?: InsetsValue });
  padding: [number, number, number, number];
  fill: BoxFill;
  stroke: string | null;
  strokeWidth: number;
  radius: number;
  shadowColor: string | null;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  gloss: boolean | number;
  dash: number[] | null;
  depth: number;
  depthColor: string | null;
}

export declare class Stack2D extends LayoutNode {
  constructor(props?: Node2DProps & BoxSurfaceProps & {
    padding?: InsetsValue;
    direction?: 'column' | 'row' | 'overlay';
    gap?: number;
    align?: AlignMode;
    justify?: JustifyMode;
  });
  direction: 'column' | 'row' | 'overlay';
  gap: number;
  align: AlignMode;
  justify: JustifyMode;
}

export declare class Grid2D extends LayoutNode {
  constructor(props?: Node2DProps & BoxSurfaceProps & {
    padding?: InsetsValue;
    columns?: number;
    gap?: number;
    colGap?: number;
    rowGap?: number;
    cellWidth?: number;
    cellHeight?: number;
    align?: AlignMode;
    justify?: AlignMode;
  });
  columns: number;
  colGap: number;
  rowGap: number;
  cellWidth: number;
  cellHeight: number;
  align: AlignMode;
  justify: AlignMode;
}

export declare class SafeBox2D extends Stack2D {
  constructor(props?: Node2DProps & BoxSurfaceProps & {
    mode?: 'safe' | 'centeredBand' | 'viewport' | 'design';
    bandY?: number | null;
    bandHeight?: number | null;
    avoidPadding?: number;
    padding?: InsetsValue;
    direction?: 'column' | 'row' | 'overlay';
    gap?: number;
    align?: AlignMode;
    justify?: JustifyMode;
  });
  mode: 'safe' | 'centeredBand' | 'viewport' | 'design';
  bandY: number | null;
  bandHeight: number | null;
  avoidPadding: number;
}

export declare class Button2D extends Node2D {
  constructor(props?: Node2DProps & BoxSurfaceProps & {
    text?: string;
    label?: string;
    texture?: string | ImageLike | null;
    slice?: [number, number, number, number];
    pressedFill?: BoxFill;
    disabledFill?: BoxFill;
    fontSize?: number;
    fontFamily?: string;
    fontWeight?: string;
    textColor?: string;
    textStroke?: string | null;
    textStrokeWidth?: number;
    subtitle?: string;
    subtitleFontSize?: number;
    subtitleFontWeight?: string;
    subtitleColor?: string;
    icon?: string | ImageLike | ((ctx: Context2DLike, cx: number, cy: number, r: number) => void) | null;
    iconSize?: number;
    trailingBadge?: string | { text: string; fill?: string; textColor?: string; fontSize?: number } | null;
    align?: 'center' | 'left';
    padding?: InsetsValue;
    pressedScale?: number;
    disabled?: boolean;
    onTap?: (evt: PointerEventPayload) => void;
  });
  text: string;
  subtitle: string;
  disabled: boolean;
  label: Text2D;
  subLabel: Text2D;
  fill: BoxFill;
  pressedFill: BoxFill;
  disabledFill: BoxFill;
  stroke: string | null;
  strokeWidth: number;
  dash: number[] | null;
  depth: number;
  depthColor: string | null;
  radius: number;
  shadowColor: string | null;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  gloss: boolean | number;
  icon: string | ImageLike | ((ctx: Context2DLike, cx: number, cy: number, r: number) => void) | null;
  iconSize: number;
  trailingBadge: string | { text: string; fill?: string; textColor?: string; fontSize?: number } | null;
  align: 'center' | 'left';
  padding: [number, number, number, number];
  pressedScale: number;
  texture: string | ImageLike | null;
  slice: [number, number, number, number];
}

export declare class ProgressBar2D extends Node2D {
  constructor(props?: Node2DProps & {
    value?: number;
    trackFill?: string | null;
    fill?: BoxFill;
    stroke?: string | null;
    strokeWidth?: number;
    radius?: number;
  });
  value: number;
  trackFill: string | null;
  fill: BoxFill;
  stroke: string | null;
  strokeWidth: number;
  radius: number;
}

export declare function drawRoundedRectPath(
  ctx: Context2DLike,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void;

export declare function buildFill(
  ctx: Context2DLike,
  fill: BoxFill,
  x: number,
  y: number,
  w: number,
  h: number,
): unknown;
export declare function buildLinearGradient(
  ctx: Context2DLike,
  spec: LinearGradientSpec,
  x: number,
  y: number,
  w: number,
  h: number,
): unknown;

export declare function drawBoxSurface(
  ctx: Context2DLike,
  x: number,
  y: number,
  w: number,
  h: number,
  style?: BoxSurfaceProps,
): void;
