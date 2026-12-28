// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { HostAdapter, HostKeyEvent } from '../core/index.js';

export type InputDirection = 'up' | 'down' | 'left' | 'right' | null;

export interface InputKeyMap {
  up?: string[];
  down?: string[];
  left?: string[];
  right?: string[];
  confirm?: string[];
  cancel?: string[];
}

export interface InputOptions {
  deadZone?: number;
  gamepadIndex?: number;
  keyMap?: InputKeyMap;
}

export interface InputSnapshot {
  x: number;
  y: number;
  direction: InputDirection;
  confirm: boolean;
  cancel: boolean;
  /** Includes a keyboard press released between consecutive reads. */
  confirmJustPressed: boolean;
  /** Includes a keyboard press released between consecutive reads. */
  cancelJustPressed: boolean;
  gamepadConnected: boolean;
}

export interface InputController {
  isDown(code: string): boolean;
  onKey(fn: (event: HostKeyEvent) => void): () => void;
  read(): InputSnapshot;
  reset(): void;
  dispose(): void;
}

export declare function createInput(host: HostAdapter | null | undefined, options?: InputOptions): InputController;
