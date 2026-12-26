// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export function createStateMachine(config) {
  if (!config || !config.initial || !config.states) {
    throw new Error('FizzJS: createStateMachine requires { initial, states }');
  }
  const states = config.states;
  let current = config.initial;
  let prev = null;
  let elapsedMs = 0;

  const enter = (name, payload) => {
    const def = states[name];
    if (def && typeof def.onEnter === 'function') def.onEnter(payload, prev);
  };
  enter(current, undefined);

  return {
    get state() { return current; },
    get prevState() { return prev; },
    get elapsedMs() { return elapsedMs; },
    is(name) { return current === name; },
    canTransition(next) {
      if (!states[next]) return false;
      const cur = states[current];
      if (cur && Array.isArray(cur.allow)) return cur.allow.includes(next);
      return true;
    },
    transition(next, payload) {
      if (!this.canTransition(next)) return false;
      const cur = states[current];
      if (cur && typeof cur.onExit === 'function') cur.onExit(next, payload);
      prev = current;
      current = next;
      elapsedMs = 0;
      enter(current, payload);
      return true;
    },
    update(dtMs) {
      elapsedMs += Math.max(0, dtMs || 0);
      const cur = states[current];
      if (cur && typeof cur.onUpdate === 'function') cur.onUpdate(dtMs, elapsedMs);
    },
    reset(payload) {
      const cur = states[current];
      if (cur && typeof cur.onExit === 'function') cur.onExit(config.initial, payload);
      prev = current;
      current = config.initial;
      elapsedMs = 0;
      enter(current, payload);
    },
  };
}
