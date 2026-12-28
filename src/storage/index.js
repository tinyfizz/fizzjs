// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export function createMemoryStorage() {
  const map = new Map();
  return {
    temporary: true,
    getItem(key) { return map.get(key) ?? null; },
    setItem(key, value) { map.set(key, String(value)); },
    removeItem(key) { map.delete(key); },
    clear() { map.clear(); },
  };
}

export function createStorage(host, { namespace = 'fizzjs' } = {}) {
  if (typeof namespace !== 'string' || !namespace.trim() || namespace.includes(':')) {
    throw new TypeError('Expected a nonempty namespace without colons');
  }
  const raw = host?.storage ?? createMemoryStorage();
  const prefix = namespace + ':';
  const indexed = typeof raw.key === 'function' && typeof raw.length === 'number';
  function fullKey(key) {
    if (typeof key !== 'string' || !key) throw new TypeError('Expected a nonempty storage key');
    return prefix + key;
  }

  // The empty key is reserved for the index on hosts without key enumeration.
  function keys() {
    if (indexed) {
      const list = [];
      for (let i = 0; i < raw.length; i++) {
        const key = raw.key(i);
        if (key?.startsWith(prefix)) list.push(key);
      }
      return list;
    }
    const value = raw.getItem(prefix);
    const list = value ? JSON.parse(value) : [];
    if (!Array.isArray(list) || list.some((key) => typeof key !== 'string' || !key.startsWith(prefix))) {
      throw new Error('Invalid storage index');
    }
    return list;
  }

  function set(key, value) {
    const name = fullKey(key);
    if (!indexed) {
      const list = keys();
      if (!list.includes(name)) raw.setItem(prefix, JSON.stringify([...list, name]));
    }
    raw.setItem(name, String(value));
  }

  return {
    temporary: raw.temporary === true,
    get(key, fallback = null) {
      return raw.getItem(fullKey(key)) ?? fallback;
    },
    set,
    remove(key) {
      const name = fullKey(key);
      raw.removeItem(name);
      if (!indexed) raw.setItem(prefix, JSON.stringify(keys().filter((item) => item !== name)));
    },
    getJSON(key, fallback = null) {
      const value = raw.getItem(fullKey(key));
      if (value == null) return fallback;
      try { return JSON.parse(value); } catch { return fallback; }
    },
    setJSON(key, value) {
      const json = JSON.stringify(value);
      if (json === undefined) throw new TypeError('Expected JSON data');
      set(key, json);
    },
    clear() {
      for (const name of keys()) raw.removeItem(name);
      if (!indexed) raw.removeItem(prefix);
    },
  };
}
