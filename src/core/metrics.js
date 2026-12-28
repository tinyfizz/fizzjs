// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

const KEYS = [
  ['titleSize', 'titlePt'],
  ['headingSize', 'headingPt'],
  ['bodySize', 'bodyPt'],
  ['captionSize', 'captionPt'],
  ['minFontSize', 'minFontPt'],
  ['buttonHeight', 'buttonHeightPt'],
  ['buttonFontSize', 'buttonFontPt'],
  ['badgeFontSize', 'badgeFontPt'],
  ['gap', 'gapPt'],
  ['padding', 'paddingPt'],
  ['radius', 'radiusPt'],
];

const PRESETS = {
  compact: [20, 18, 15, 12, 11, 46, 16, 13, 8, 12, 12],
  regular: [24, 21, 17, 13, 11, 54, 18, 14, 12, 16, 14],
  wide: [26, 23, 18, 14, 12, 56, 19, 15, 14, 20, 16],
};

export function createResponsiveMetrics(layout, overrides, onChange) {
  const options = overrides && typeof overrides === 'object' ? overrides : {};
  const initScale = Number(options.uiScale);
  let uiScale = Number.isFinite(initScale) && initScale > 0 ? initScale : 1;

  const dp = (pt) => {
    const n = Number(pt);
    if (!Number.isFinite(n)) return 0;
    const s = n * uiScale;
    return layout && typeof layout.dp === 'function' ? layout.dp(s) : s;
  };

  const api = {
    get sizeClass() { return layout ? layout.sizeClass : 'regular'; },
    get uiScale() { return uiScale; },
    set uiScale(v) {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0 && n !== uiScale) {
        uiScale = n;
        if (typeof onChange === 'function') onChange();
      }
    },
    dp,
  };

  for (let i = 0; i < KEYS.length; i++) {
    const [prop, optKey] = KEYS[i];
    const idx = i;
    Object.defineProperty(api, prop, {
      enumerable: true,
      get() {
        const custom = options[optKey];
        const pt = typeof custom === 'number' && Number.isFinite(custom) && custom > 0
          ? custom
          : (PRESETS[layout ? layout.sizeClass : 'regular'] || PRESETS.regular)[idx];
        const v = Math.round(dp(pt));
        return idx === 4 ? Math.max(10, v) : v;
      },
    });
  }

  return api;
}
