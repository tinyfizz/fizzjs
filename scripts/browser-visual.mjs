// Geometry and text probes on the actual game canvas. Keep SDK code untouched.
import assert from 'node:assert/strict';

export function observeCanvas() {
  document.addEventListener('readystatechange', () => {
    if (document.readyState !== 'interactive') return;
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { clearRect, beginPath, quadraticCurveTo, fill, fillText } = ctx;
    const corners = [];
    const surfaces = [];
    function bounds(points) {
      const xs = points.map((p) => p.x);
      const ys = points.map((p) => p.y);
      return { x: Math.min(...xs), right: Math.max(...xs), y: Math.min(...ys), bottom: Math.max(...ys) };
    }
    // Rounded buttons use four quadratic corners. Record the filled surfaces
    // in paint order so depth shadows and backgrounds don't mask overflow.
    ctx.clearRect = function (...args) {
      window.labels = [];
      surfaces.length = 0;
      clearRect.apply(this, args);
    };
    ctx.beginPath = function () {
      corners.length = 0;
      beginPath.call(this);
    };
    ctx.quadraticCurveTo = function (x, y, ...args) {
      corners.push(this.getTransform().transformPoint({ x, y }));
      quadraticCurveTo.call(this, x, y, ...args);
    };
    ctx.fill = function (...args) {
      if (corners.length === 4) surfaces.push(bounds(corners));
      fill.apply(this, args);
    };
    ctx.fillText = function (value, x, y, ...args) {
      const m = ctx.getTransform();
      const metrics = ctx.measureText(value);
      const box = bounds([
        m.transformPoint({ x: x - metrics.actualBoundingBoxLeft, y: y - metrics.actualBoundingBoxAscent }),
        m.transformPoint({ x: x + metrics.actualBoundingBoxRight, y: y + metrics.actualBoundingBoxDescent }),
      ]);
      const cx = (box.x + box.right) / 2;
      const cy = (box.y + box.bottom) / 2;
      const surface = surfaces.findLast((b) => cx >= b.x && cx <= b.right && cy >= b.y && cy <= b.bottom);
      window.labels.push({ value, ...box, surface, font: ctx.font });
      fillText.call(this, value, x, y, ...args);
    };
    window.stopProbes = () => Object.assign(ctx, { clearRect, beginPath, quadraticCurveTo, fill, fillText });
  });
}

// Compare rasterized glyphs to an unassigned code point in the same font.
// Measuring character advances alone cannot distinguish tofu from CJK.
export function missingGlyphs(strings) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const missing = new Set();
  function glyph(char) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillText(char, 5, 46);
    return canvas.toDataURL();
  }
  const blank = canvas.toDataURL();
  for (const { font, value } of strings) {
    const chars = [...new Set(value.match(/[\p{Script=Han}\p{Script=Hangul}\p{Script=Katakana}\p{Script=Hiragana}]/gu))];
    if (!chars.length) continue;
    ctx.font = font.replace(/[\d.]+px/, '36px');
    const tofu = glyph('\u0378');
    for (const char of chars) {
      const rendered = glyph(char);
      if (rendered === blank || rendered === tofu) missing.add(char);
    }
  }
  return Array.from(missing);
}

export function checkLayout(name, { labels, width, height, fits }) {
  assert.ok(fits, name + ' viewport overflow');
  assert.ok(labels.length, name + ' empty frame');
  assert.ok(labels.some((l) => l.surface), name + ' missing button surface');
  function contains(outer, inner) {
    return inner.x >= outer.x - 1 && inner.right <= outer.right + 1 &&
      inner.y >= outer.y - 1 && inner.bottom <= outer.bottom + 1;
  }
  function overlaps(a, b) {
    return Math.min(a.right, b.right) - Math.max(a.x, b.x) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 1;
  }
  for (const [i, label] of labels.entries()) {
    assert.ok(contains({ x: 0, y: 0, right: width, bottom: height }, label), name + ' clipped ' + label.value);
    assert.doesNotMatch(label.value, /undefined|\{\w+\}/);
    if (label.surface) assert.ok(contains(label.surface, label), name + ' button overflow ' + JSON.stringify(label));
    for (const prev of labels.slice(0, i)) {
      const a = label.surface;
      const b = prev.surface;
      const shared = a && b && contains(a, b) && contains(b, a);
      const collision = overlaps(label, prev) || (!shared && overlaps(a || label, b || prev));
      assert.ok(!collision, name + ' overlapping controls ' + prev.value + ' / ' + label.value);
    }
  }
}

export function capture(el) {
  const small = document.createElement('canvas');
  small.width = 12;
  small.height = 20;
  const ctx = small.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(el, 0, 0, 12, 20);
  const data = ctx.getImageData(0, 0, 12, 20).data;
  const pixels = [];
  for (let i = 0; i < data.length; i += 4) pixels.push(Math.round((data[i] + data[i + 1] + data[i + 2]) / 3));
  return {
    pixels, labels: window.labels, width: el.width, height: el.height, png: el.toDataURL(),
    fits: document.documentElement.scrollWidth <= innerWidth && el.getBoundingClientRect().bottom <= innerHeight + 1,
  };
}
