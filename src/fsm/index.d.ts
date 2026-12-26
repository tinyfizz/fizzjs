// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export interface StateDefinition<S extends string = string> {
  allow?: S[];
  onEnter?: (payload?: unknown, prevState?: S | null) => void;
  onExit?: (nextState: S, payload?: unknown) => void;
  onUpdate?: (dtMs: number, elapsedMs: number) => void;
}

export interface StateMachine<S extends string = string> {
  readonly state: S;
  readonly prevState: S | null;
  readonly elapsedMs: number;
  is(name: S): boolean;
  canTransition(next: S): boolean;
  transition(next: S, payload?: unknown): boolean;
  update(dtMs: number): void;
  reset(payload?: unknown): void;
}

export declare function createStateMachine<S extends string = string>(config: {
  initial: S;
  states: Record<S, StateDefinition<S>>;
}): StateMachine<S>;
