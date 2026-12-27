// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function toCleanupFn(item) {
  if (!item) return null;
  if (typeof item === 'function') return item;
  if (typeof item.dispose === 'function') return () => item.dispose();
  if (typeof item.destroy === 'function') return () => item.destroy();
  if (typeof item.cancel === 'function') return () => item.cancel();
  return null;
}

export function createScope(label = 'FizzJS') {
  const fns = new Set();
  const map = new Map();
  return {
    track(item) {
      const fn = toCleanupFn(item);
      if (!fn || map.has(item)) return item;
      fns.add(fn);
      map.set(item, fn);
      return item;
    },
    untrack(item) {
      const fn = item ? map.get(item) : null;
      if (fn) {
        map.delete(item);
        fns.delete(fn);
      }
    },
    flush() {
      if (fns.size === 0) return;
      const list = Array.from(fns);
      fns.clear();
      map.clear();
      for (let i = list.length - 1; i >= 0; i--) {
        try {
          list[i]();
        } catch (err) {
          if (typeof console !== 'undefined' && typeof console.error === 'function') {
            console.error(`${label}: cleanup error:`, err);
          }
        }
      }
    },
  };
}
