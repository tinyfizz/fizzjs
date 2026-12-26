// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
  };
}

export function createStorage(host, options = {}) {
  const raw = (host && host.storage) || createMemoryStorage();
  const ns = options.namespace ? `${options.namespace}:` : '';
  const knownKeys = new Set();

  const fullKey = (key) => `${ns}${key}`;

  const getItem = (k) => {
    try {
      if (typeof raw.getItem === 'function') {
        const v = raw.getItem(k);
        return v === undefined ? null : v;
      }
      if (typeof raw.get === 'function') {
        const v = raw.get(k);
        return v === undefined ? null : v;
      }
    } catch (_err) {}
    return null;
  };

  const setItem = (k, v) => {
    try {
      if (typeof raw.setItem === 'function') raw.setItem(k, String(v));
      else if (typeof raw.set === 'function') raw.set(k, String(v));
    } catch (_err) {}
  };

  const removeItem = (k) => {
    try {
      if (typeof raw.removeItem === 'function') raw.removeItem(k);
      else if (typeof raw.remove === 'function') raw.remove(k);
    } catch (_err) {}
  };

  return {
    get(key, fallback = null) {
      const k = fullKey(key);
      const val = getItem(k);
      return val === null || val === '' ? fallback : val;
    },
    set(key, value) {
      const k = fullKey(key);
      knownKeys.add(k);
      setItem(k, value);
    },
    remove(key) {
      const k = fullKey(key);
      knownKeys.delete(k);
      removeItem(k);
    },
    getJSON(key, fallback = null) {
      const str = this.get(key, null);
      if (str === null) return fallback;
      try {
        return JSON.parse(str);
      } catch (_err) {
        return fallback;
      }
    },
    setJSON(key, value) {
      try {
        this.set(key, JSON.stringify(value));
      } catch (_err) {}
    },
    clear() {
      if (ns) {
        if (typeof raw.length === 'number' && typeof raw.key === 'function') {
          try {
            const toRemove = [];
            for (let i = 0; i < raw.length; i++) {
              const k = raw.key(i);
              if (typeof k === 'string' && k.startsWith(ns)) toRemove.push(k);
            }
            for (let i = 0; i < toRemove.length; i++) removeItem(toRemove[i]);
          } catch (_err) {}
        }
        knownKeys.forEach((k) => removeItem(k));
        knownKeys.clear();
      } else if (typeof raw.clear === 'function') {
        try { raw.clear(); } catch (_err) {}
        knownKeys.clear();
      }
    },
  };
}
