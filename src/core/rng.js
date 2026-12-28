// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function hashString(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export function createRng(seed = 0x6d2b79f5) {
  let state = typeof seed === 'string' ? hashString(seed) : (Number(seed) | 0);

  const next = () => {
    state = (state + 0x9e3779b9) | 0;
    let t = state ^ (state >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t = t ^ (t >>> 15);
    t = Math.imul(t, 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };

  return {
    next,
    fork(name) {
      return createRng(JSON.stringify([seed, name]));
    },
    range(min, max) {
      return min + (max - min) * next();
    },
    int(min, max) {
      const lo = Math.ceil(min);
      const hi = Math.floor(max);
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    chance(probability = 0.5) {
      return next() < probability;
    },
    pick(list) {
      if (!Array.isArray(list) || list.length === 0) return undefined;
      return list[Math.floor(next() * list.length)];
    },
    reseed(nextSeed) {
      seed = nextSeed;
      state = typeof nextSeed === 'string' ? hashString(nextSeed) : (Number(nextSeed) | 0);
    },
  };
}
