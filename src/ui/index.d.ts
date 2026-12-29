// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { Context2DLike, ImageLike } from '../core/index.js';
import { Node2D } from '../2d/index.js';
import type { BoxFill, InsetsValue, Node2DProps, PointerEventPayload, Stack2D, Text2D } from '../2d/index.js';

export declare class Badge2D extends Node2D {
  constructor(props?: Node2DProps & {
    text?: string;
    fill?: BoxFill;
    stroke?: string | null;
    strokeWidth?: number;
    gloss?: boolean | number;
    padding?: InsetsValue;
    fontSize?: number;
    fontFamily?: string;
    fontWeight?: string;
    textColor?: string;
  });
  text: string;
  label: Text2D;
  padding: [number, number, number, number];
  readonly radius: number;
  fill: BoxFill;
  stroke: string | null;
  strokeWidth: number;
  gloss: boolean | number;
}

export declare class IconButton2D extends Node2D {
  constructor(props?: Node2DProps & {
    title?: string;
    text?: string;
    subtitle?: string;
    badge?: string | number | null;
    icon?: string | ImageLike | ((ctx: Context2DLike, cx: number, cy: number, r: number) => void) | null;
    iconSize?: number;
    fill?: BoxFill;
    pressedFill?: BoxFill;
    disabledFill?: BoxFill;
    stroke?: string | null;
    strokeWidth?: number;
    radius?: number;
    gloss?: boolean | number;
    titleColor?: string;
    subtitleColor?: string;
    badgeFill?: string;
    badgeColor?: string;
    fontSize?: number;
    subtitleFontSize?: number;
    fontFamily?: string;
    pressedScale?: number;
    disabled?: boolean;
    onTap?: (evt: PointerEventPayload) => void;
  });
  title: string;
  subtitle: string;
  badge: string | number | null;
  icon: string | ImageLike | ((ctx: Context2DLike, cx: number, cy: number, r: number) => void) | null;
  iconSize: number;
  titleColor: string;
  subtitleColor: string;
  badgeFill: string;
  badgeColor: string;
  fontSize: number;
  subtitleFontSize: number;
  fontFamily: string;
  pressedScale: number;
  disabled: boolean;
  fill: BoxFill;
  pressedFill: BoxFill;
  disabledFill: BoxFill;
  stroke: string | null;
  strokeWidth: number;
  radius: number;
  gloss: boolean | number;
}

export declare class Modal2D extends Node2D {
  constructor(props?: Node2DProps & {
    backdropFill?: string | null;
    closeOnBackdrop?: boolean;
    gap?: number;
    padding?: InsetsValue;
    cardWidth?: number;
    cardFill?: BoxFill;
    cardStroke?: string | null;
  });
  card: Stack2D;
  backdropFill: string | null;
  closeOnBackdrop: boolean;
  addContent(...nodes: Node2D[]): this;
  open(): this;
  close(): this;
}

export interface RichTextSegment {
  text: string;
  color?: string;
  bold?: boolean;
  fontWeight?: string;
  fontSize?: number;
}

export declare class RichText2D extends Node2D {
  constructor(props?: Node2DProps & {
    segments?: RichTextSegment[];
    fontSize?: number;
    fontFamily?: string;
    fill?: string;
    align?: 'left' | 'center' | 'right';
  });
  segments: RichTextSegment[];
  fontSize: number;
  fontFamily: string;
  defaultColor: string;
  align: 'left' | 'center' | 'right';
}

export declare class Toast2D extends Node2D {
  constructor(props?: Node2DProps & {
    fill?: string | null;
    stroke?: string | null;
    textColor?: string;
    fontSize?: number;
  });
  fill: string | null;
  stroke: string | null;
  textColor: string;
  fontSize: number;
  show(text: string, durationMs?: number): this;
}
