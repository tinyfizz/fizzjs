// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Regression tests for @tinyfizz/fizzjs-vector migration to fizzjs/geometry and all 4 closed 0.1.0 limitations.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeadlessHost } from 'fizzjs/host/headless';
import {
  pointInRegion,
  signedArea,
  transformEllipseBounds,
  transformPoint,
  matRotate,
} from 'fizzjs/geometry';
import {
  bakeVectorDoc,
  buildInkPolygon,
  flattenParsedPath,
  shapeToRings,
  compileVectorDocToSvg,
  createVectorSprite,
  hachureFill,
  parseSvgPath,
  screentoneRegion,
  traceParsedPath,
  validateVectorDoc,
} from '../src/index.js';
import { parseSvgPathForCanvas } from '../src/path-parser.js';

function recorder() {
  const base = createHeadlessHost();
  const surfaces = [];
  const host = {
    createOffscreenCanvas(width, height) {
      const canvas = base.createOffscreenCanvas(width, height);
      surfaces.push(canvas);
      return canvas;
    },
  };
  return { host, surfaces };
}

test('Limitation 1: rotated non-circular ellipse screentoneRegion covers all 7 bands along major axis in Canvas and SVG', () => {
  for (const rotation of [Math.PI / 2, Math.PI / 4, -Math.PI / 3, (3 * Math.PI) / 4]) {
    const cx = 60;
    const cy = 60;
    const rx = 40;
    const ry = 10;
    const shape = { type: 'ellipse', cx, cy, rx, ry, rotation };
    const tone = screentoneRegion({ shape, spacing: 5, dotRadius: 1.5, angle: 0, color: '#111111' });
    const doc = { viewBox: [120, 120], layers: [tone] };

    assert.equal(validateVectorDoc(doc).valid, true);

    // Canvas backend: inspect arc calls recorded after the source-in switch (excluding the headless ellipse mask arc).
    const { host, surfaces } = recorder();
    const baked = bakeVectorDoc(host, doc, { scale: 1 });
    const scratchOps = surfaces[1].getContext('2d').ops;
    const canvasDots = scratchOps
      .filter((entry) => entry.op === 'arc' && !(entry.args[0] === 0 && entry.args[1] === 0 && entry.args[2] === 1))
      .map((entry) => [entry.args[0], entry.args[1]]);
    baked.dispose();

    // SVG backend: parse generated <circle cx="..." cy="..."/> inside screentone group.
    const svg = compileVectorDocToSvg(doc, { idPrefix: 'rot' });
    const svgDots = [...svg.matchAll(/<circle cx="([^"]+)" cy="([^"]+)"/g)]
      .map((match) => [Number(match[1]), Number(match[2])]);

    assert.equal(canvasDots.length, svgDots.length);
    assert.ok(canvasDots.length > 20, `Expected dense dots for rotation=${rotation}`);

    // Verify 7 evenly-spaced sample bands along the rotated major axis (u in [-0.75..+0.75]).
    const expectedBounds = transformEllipseBounds(cx, cy, rx, ry, rotation);
    const invRot = matRotate(-rotation);
    for (const dots of [canvasDots, svgDots]) {
      let coveredBands = 0;
      for (let k = 0; k < 7; k++) {
        const targetU = (-0.75 + (k / 6) * 1.5) * rx;
        const hit = dots.some((dot) => {
          const [lx, ly] = transformPoint(invRot, [dot[0] - cx, dot[1] - cy]);
          return Math.abs(lx - targetU) <= 5.5 && Math.abs(ly) <= ry;
        });
        if (hit) coveredBands++;
      }
      assert.equal(coveredBands, 7, `All 7 major-axis sample bands must be covered at rotation=${rotation}`);
    }

    // Bounds must cover the rotated extent, not the unrotated [-ry, +ry] y-band.
    if (Math.abs(rotation - Math.PI / 2) < 1e-6) {
      assert.ok(expectedBounds.height > 79, '90-deg rotated ellipse bounds height must be ~80');
      assert.ok(canvasDots.some((dot) => dot[1] < cy - 30), 'Top end of 90-deg ellipse must have dots');
      assert.ok(canvasDots.some((dot) => dot[1] > cy + 30), 'Bottom end of 90-deg ellipse must have dots');
    }
  }
});

test('Limitation 2: non-standard SVG whitespace (U+00A0, U+2000, U+3000, U+FEFF, \\f, \\v) is rejected consistently', () => {
  const host = createHeadlessHost();
  let allocations = 0;
  host.createOffscreenCanvas = () => { allocations++; throw new Error('unexpected allocation'); };

  const badPaths = [
    'M 0\u00A00 L 10 10 Z',
    '\u00A0M 0 0 L 10 10 Z',
    'M 0 0 L 10 10 Z\u00A0',
    'M 0\u20000 L 10 10 Z',
    'M 0\u30000 L 10 10 Z',
    '\uFEFFM 0 0 L 10 10 Z',
    'M 0\f0 L 10 10 Z',
    'M 0\v0 L 10 10 Z',
  ];

  for (const d of badPaths) {
    assert.throws(() => parseSvgPath(d), /moveto|separator|suffix/);
    assert.throws(() => parseSvgPathForCanvas(d), /moveto|separator|suffix/);
    const doc = { viewBox: [32, 32], layers: [{ type: 'path', d, fill: '#f00' }] };
    const result = validateVectorDoc(doc);
    assert.equal(result.valid, false);
    assert.equal(result.issues[0].code, 'INVALID_PATH');
    assert.equal(result.issues[0].path, 'layers[0].d');
    assert.throws(() => compileVectorDocToSvg(doc), /layers\[0\]\.d/);
    assert.throws(() => bakeVectorDoc(host, doc), /layers\[0\]\.d/);
  }
  assert.equal(allocations, 0);

  // Valid SVG/XML whitespace (space, tab, LF, CR) remains accepted.
  const validPath = ' \t\n\rM 0\t0\nL 10\r10\tZ\r\n ';
  assert.deepEqual(parseSvgPath(validPath), [['M', 0, 0], ['L', 10, 10], ['Z']]);
  assert.equal(validateVectorDoc({ viewBox: [32, 32], layers: [{ type: 'path', d: validPath, fill: '#f00' }] }).valid, true);
});

test('Limitation 3: positive arc radii < 1e-6 scale per SVG spec instead of collapsing to straight lines', () => {
  // SVG spec F.6.6: positive tiny radii scale up proportionally to bridge endpoints.
  const tinySemi = 'M 0 10 A 1e-7 1e-7 0 0 1 20 10';
  const cubics = parseSvgPath(tinySemi);
  assert.equal(cubics[0][0], 'M');
  assert.ok(cubics.some((cmd) => cmd[0] === 'C'), 'Tiny positive radius must produce cubic arc, not line');
  assert.ok(!cubics.some((cmd) => cmd[0] === 'L'), 'Tiny positive radius must not collapse to L');

  const native = parseSvgPathForCanvas(tinySemi);
  const arcCmd = native.find((cmd) => cmd[0] === 'E');
  assert.ok(arcCmd, 'Native Canvas path must preserve arc as E command');
  assert.ok(Math.abs(arcCmd[1] - 10) < 1e-6 && Math.abs(arcCmd[2] - 10) < 1e-6, 'Center must be (10, 10)');
  assert.ok(Math.abs(arcCmd[3] - 10) < 1e-6 && Math.abs(arcCmd[4] - 10) < 1e-6, 'Scaled radii must be (10, 10)');

  // Non-circular aspect ratio 1:2 preserved for tiny radii.
  const elliptical = parseSvgPathForCanvas('M 0 10 A 1e-8 2e-8 0 0 1 20 10');
  const ellArc = elliptical.find((cmd) => cmd[0] === 'E');
  assert.ok(ellArc);
  assert.ok(Math.abs(ellArc[3] - 10) < 1e-6);
  assert.ok(Math.abs(ellArc[4] - 20) < 1e-6);

  // Tiny radii with correspondingly tiny chord stay finite without 0/0 underflow.
  const microArc = parseSvgPathForCanvas('M 0 0 A 1e-8 1e-8 0 0 1 1e-8 0');
  assert.equal(microArc[1][0], 'E');
  assert.ok(microArc[1].slice(1).every(Number.isFinite));

  // Zero radius still degenerates to straight line per SVG spec F.6.2.
  assert.deepEqual(parseSvgPath('M 0 10 A 0 10 0 0 1 20 10'), [['M', 0, 10], ['L', 20, 10]]);
  assert.deepEqual(parseSvgPathForCanvas('M 0 10 A 10 0 0 0 1 20 10'), [['M', 0, 10], ['L', 20, 10]]);
});

test('Limitation 4: simultaneous draw/copy/arc error and restore() error preserves primary error via AggregateError', () => {
  const solidDoc = { viewBox: [16, 16], layers: [{ type: 'ellipse', cx: 8, cy: 8, rx: 4, ry: 4, fill: '#f00' }] };

  // 4a. Direct draw failure + ctx.restore() failure in bakeVectorDoc.
  {
    const base = createHeadlessHost();
    const drawErr = new Error('primary-draw-failure');
    const restoreErr = new Error('secondary-restore-failure');
    const pathDoc = { viewBox: [16, 16], layers: [{ type: 'path', d: 'M 2 2 L 14 2 L 14 14 Z', fill: '#f00' }] };
    const host = {
      createOffscreenCanvas(w, h) {
        const canvas = base.createOffscreenCanvas(w, h);
        const ctx = canvas.getContext('2d');
        ctx.fill = () => { throw drawErr; };
        ctx.restore = () => { throw restoreErr; };
        return canvas;
      },
    };
    assert.throws(() => bakeVectorDoc(host, pathDoc), (error) => {
      assert.match(error.message, /primary-draw-failure/);
      // Inside drawNode: error.cause is AggregateError([drawErr, restoreErr])
      // Outer bake withSavedContext also fails on restore -> AggregateError([drawNodeErr, restoreErr])
      const flat = [];
      const walk = (item) => {
        if (!item) return;
        flat.push(item);
        if (Array.isArray(item.errors)) item.errors.forEach(walk);
        if (item.cause) walk(item.cause);
      };
      walk(error);
      assert.ok(flat.includes(drawErr), 'Primary draw error must be preserved');
      assert.ok(flat.includes(restoreErr), 'Restore error must also be retained');
      return true;
    });
  }

  // 4b. Rebake copyFrame failure + ctx.restore() failure preserves primary copy error.
  {
    const base = createHeadlessHost();
    const handle = createVectorSprite(base, solidDoc);
    const liveCtx = handle.sprite.texture.getContext('2d');
    const copyErr = new Error('primary-copy-failure');
    const restoreErr = new Error('secondary-copy-restore-failure');
    const origDrawImage = liveCtx.drawImage.bind(liveCtx);
    const origRestore = liveCtx.restore.bind(liveCtx);
    let failNext = true;
    liveCtx.drawImage = (...args) => {
      if (failNext) {
        failNext = false;
        throw copyErr;
      }
      return origDrawImage(...args);
    };
    let failRestoreOnce = true;
    liveCtx.restore = () => {
      if (failRestoreOnce) {
        failRestoreOnce = false;
        throw restoreErr;
      }
      return origRestore();
    };
    assert.throws(() => handle.rebake({ doc: { ...solidDoc, layers: [{ ...solidDoc.layers[0], fill: '#00f' }] } }), (error) => {
      assert.ok(error instanceof AggregateError);
      assert.equal(error.cause, copyErr);
      assert.equal(error.errors[0], copyErr);
      assert.equal(error.errors[1], restoreErr);
      return true;
    });
    handle.dispose();
  }

  // 4c. traceParsedPath arc fallback failure + ctx.restore() failure preserves primary arc error.
  {
    const arcErr = new Error('primary-arc-failure');
    const restoreErr = new Error('secondary-arc-restore-failure');
    const ctx = {
      beginPath() {},
      moveTo() {},
      save() {},
      translate() {},
      rotate() {},
      scale() {},
      arc() { throw arcErr; },
      restore() { throw restoreErr; },
      closePath() {},
    };
    const cmds = parseSvgPathForCanvas('M 8 16 A 12 8 15 0 1 24 16 Z');
    assert.throws(() => traceParsedPath(ctx, cmds), (error) => {
      assert.ok(error instanceof AggregateError);
      assert.equal(error.cause, arcErr);
      assert.equal(error.errors[0], arcErr);
      assert.equal(error.errors[1], restoreErr);
      return true;
    });
  }

  // 4d. Falsy primary error + ctx.restore() failure still preserves falsy primary cause.
  {
    const restoreErr = new Error('restore-after-falsy');
    const ctx = {
      beginPath() {},
      moveTo() {},
      save() {},
      translate() {},
      rotate() {},
      scale() {},
      arc() { throw 0; },
      restore() { throw restoreErr; },
      closePath() {},
    };
    const cmds = parseSvgPathForCanvas('M 8 16 A 12 8 15 0 1 24 16 Z');
    assert.throws(() => traceParsedPath(ctx, cmds), (error) => {
      assert.ok(error instanceof AggregateError);
      assert.equal(error.cause, 0);
      assert.equal(error.errors[0], 0);
      assert.equal(error.errors[1], restoreErr);
      return true;
    });
  }
});

test('Shared Vector + Geometry dual-consumer fixture consistency on holed polygon', () => {
  const outer = [[0, 0], [100, 0], [100, 100], [0, 100]];
  const hole = [[20, 20], [20, 80], [80, 80], [80, 20]];
  assert.equal(signedArea(outer) + signedArea(hole), 6400);

  const region = { outer, holes: [hole] };
  const segments = hachureFill([outer, hole], { angle: 0, gap: 10 });
  assert.ok(segments.length > 0);
  // Every midpoint of every generated hatch segment must lie strictly inside the holed region!
  for (const [p1, p2] of segments) {
    const mid = [(p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5];
    assert.equal(pointInRegion(mid, region), 'inside', `Hatch midpoint ${JSON.stringify(mid)} leaked into hole or outside`);
  }
});

test('bounded sampling and scanlines terminate even when adding the gap cannot advance a coordinate', () => {
  const y = 1e20;
  const lines = hachureFill([[0, y], [10, y], [10, y + 32768], [0, y + 32768]], { angle: 0 });
  assert.ok(lines.length && lines.length <= 400);
  const points = [[1, 1], [2, 2]];
  assert.throws(() => buildInkPolygon(points, { stepsPerSeg: 1e10 }), RangeError);
  assert.throws(() => shapeToRings({ type: 'ellipse' }, Infinity), RangeError);
  assert.throws(() => flattenParsedPath([], Infinity), RangeError);
  const layer = { type: 'ink', points, fill: '#f00', stepsPerSeg: 1e10 };
  assert.equal(validateVectorDoc({ viewBox: [10, 10], layers: [layer] }).valid, false);
});

test('closepath resets the cubic fallback and starts the next flattened subpath at the origin of the last ring', () => {
  const commands = parseSvgPath('M2 2 L6 2 L6 6 Z c0 0 0 0 4 0 L2 6 Z');
  const points = [];
  traceParsedPath({
    beginPath() {}, moveTo() {}, closePath() {},
    lineTo(x, y) { points.push([x, y]); },
  }, commands);
  assert.deepEqual(points[2], [2.0625, 2]);
  const rings = flattenParsedPath(commands);
  assert.equal(rings.length, 2);
  assert.deepEqual(rings[1][0], [2, 2]);
});

test('tiny angular spans stay nonzero and the cubic arc ends at the requested point', () => {
  const path = 'M0 0 A1e10 1e10 0 0 1 1 0';
  const arc = parseSvgPathForCanvas(path)[1];
  assert.ok(arc[7] > arc[6]);
  assert.deepEqual(parseSvgPath(path).at(-1).slice(-2), [1, 0]);
  assert.throws(() => parseSvgPath('M1e308 1 l1e308 0'), /overflow/);
});
