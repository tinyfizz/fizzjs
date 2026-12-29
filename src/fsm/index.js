// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export function createStateMachine(config) {
  if (!config || !config.initial || !config.states) {
    throw new Error('FizzJS: createStateMachine requires { initial, states }');
  }
  const { initial, states } = config;
  const stateOf = (name) => Object.hasOwn(states, name) ? states[name] : undefined;
  if (!stateOf(initial)) throw new Error('FizzJS: Unknown initial state');
  let current = initial;
  let prev = null;
  let elapsedMs = 0;
  let gen = 0;

  const enter = (name, payload) => {
    const def = stateOf(name);
    if (def && typeof def.onEnter === 'function') def.onEnter(payload, prev);
  };
  enter(current, undefined);

  const commit = (next, payload) => {
    const fromState = current;
    const cur = stateOf(fromState);
    const myGen = ++gen;
    prev = fromState;
    current = next;
    elapsedMs = 0;
    if (cur && typeof cur.onExit === 'function') cur.onExit(next, payload);
    if (gen !== myGen) return;
    enter(current, payload);
  };

  return {
    get state() { return current; },
    get prevState() { return prev; },
    get elapsedMs() { return elapsedMs; },
    is(name) { return current === name; },
    canTransition(next) {
      if (!stateOf(next)) return false;
      const cur = stateOf(current);
      if (cur && Array.isArray(cur.allow)) return cur.allow.includes(next);
      return true;
    },
    transition(next, payload) {
      if (!this.canTransition(next)) return false;
      commit(next, payload);
      return true;
    },
    update(dtMs) {
      elapsedMs += Math.max(0, dtMs || 0);
      const cur = stateOf(current);
      if (cur && typeof cur.onUpdate === 'function') cur.onUpdate(dtMs, elapsedMs);
    },
    reset(payload) {
      commit(initial, payload);
    },
  };
}
