// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

const TWO_PI = Math.PI * 2;

export const Ease = {
  linear(t) {
    return t;
  },
  quadIn(t) {
    return t * t;
  },
  quadOut(t) {
    return t * (2 - t);
  },
  quadInOut(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  },
  cubicOut(t) {
    const f = t - 1;
    return f * f * f + 1;
  },
  backOut(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const f = t - 1;
    return 1 + c3 * f * f * f + c1 * f * f;
  },
  elasticOut(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const c4 = TWO_PI / 3;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },
  bounceOut(t) {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) {
      const u = t - 1.5 / d1;
      return n1 * u * u + 0.75;
    }
    if (t < 2.5 / d1) {
      const u = t - 2.25 / d1;
      return n1 * u * u + 0.9375;
    }
    const u = t - 2.625 / d1;
    return n1 * u * u + 0.984375;
  },
};
