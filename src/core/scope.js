// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function toCleanupFn(item) {
  if (typeof item === 'function') return item;
  for (const key of ['dispose', 'destroy', 'cancel']) {
    if (typeof item?.[key] === 'function') return () => item[key]();
  }
  return null;
}

function report(message, error) {
  if (typeof console !== 'undefined') console.error?.(message, error);
}

export function createScope(label = 'FizzJS') {
  const map = new Map();
  let closing;
  return {
    track(item, fn = toCleanupFn(item)) {
      if (!fn || map.has(item) || closing?.has(item)) return item;
      map.set(item, fn);
      return item;
    },
    untrack(item) {
      map.delete(item);
    },
    flush() {
      // A release can acquire another resource. Drain it before leaving this scope.
      if (closing || !map.size) return;
      closing = new Set();
      try {
        while (map.size) {
          const list = [...map].reverse();
          for (const key of map.keys()) closing.add(key);
          map.clear();
          for (const [, fn] of list) {
            try { fn(); } catch (err) { report(label + ' cleanup error', err); }
          }
        }
      } finally { closing = null; }
    },
  };
}

// A mount's identity is independent of the scene object reused on later mounts.
export const mounts = new WeakMap();

export function finish(tasks, ...failures) {
  // Snapshot subscription sets and skip listeners removed during dispatch.
  for (const task of tasks.has ? [...tasks] : tasks) {
    if (tasks.has && !tasks.has(task)) continue;
    try { task(); } catch (error) { failures.push(error); }
  }
  for (let i = 1; i < failures.length; i++) report('FizzJS cleanup failed', failures[i]);
  if (failures.length) throw failures[0];
}
