// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from '../2d/index.js';
import type { Node2DProps } from '../2d/index.js';
import type { InputDirection } from './index.js';

export interface VirtualJoystickState {
  x: number;
  y: number;
  angle: number;
  strength: number;
  active: boolean;
}

export declare class VirtualJoystick2D extends Node2D {
  constructor(props?: Node2DProps & {
    radius?: number;
    knobRadius?: number;
    deadZone?: number;
    baseFill?: string;
    baseStroke?: string | null;
    knobFill?: string;
    onChange?: (state: VirtualJoystickState) => void;
  });
  radius: number;
  knobRadius: number;
  deadZone: number;
  baseFill: string;
  baseStroke: string | null;
  knobFill: string;
  knobX: number;
  knobY: number;
  vectorX: number;
  vectorY: number;
  active: boolean;
  onChange(fn: ((state: VirtualJoystickState) => void) | null): this;
}

export declare class DPad2D extends Node2D {
  constructor(props?: Node2DProps & {
    size?: number;
    fill?: string;
    activeFill?: string;
    stroke?: string | null;
    onDirection?: (direction: InputDirection) => void;
  });
  size: number;
  fill: string;
  activeFill: string;
  stroke: string | null;
  direction: InputDirection;
  onDirection(fn: ((direction: InputDirection) => void) | null): this;
}
