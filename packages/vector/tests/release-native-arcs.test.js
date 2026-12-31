import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSvgPath, parseSvgPathForCanvas, traceParsedPath } from '../src/path-parser.js';

function recorder(withEllipse = true, failArc = false) {
  const calls = [];
  const ctx = Object.fromEntries([
    'beginPath', 'moveTo', 'lineTo', 'bezierCurveTo', 'quadraticCurveTo',
    'closePath', 'save', 'restore', 'translate', 'rotate', 'scale',
  ].map((key) => [key, (...args) => calls.push([key, ...args])]));
  ctx.arc = (...args) => { calls.push(['arc', ...args]); if (failArc) throw new Error('arc failed'); };
  if (withEllipse) ctx.ellipse = (...args) => calls.push(['ellipse', ...args]);
  return { ctx, calls };
}

test('native Canvas arcs retain the public cubic parser and exact endpoint semantics', () => {
  for (const large of [0, 1]) for (const sweep of [0, 1]) {
    const path = `M8 16 A12 8 15 ${large} ${sweep}24 16 L8 16 Z`;
    const publicPath = parseSvgPath(path);
    const native = parseSvgPathForCanvas(path);
    assert.equal(publicPath[0][0], 'M');
    assert(publicPath.some((command) => command[0] === 'C'));
    assert(!publicPath.some((command) => command[0] === 'E'));
    const arc = native.find((command) => command[0] === 'E');
    assert.deepEqual(arc.slice(8), [sweep ? 0 : 1, 24, 16]);
    const { ctx, calls } = recorder();
    traceParsedPath(ctx, native);
    const ellipse = calls.find((call) => call[0] === 'ellipse');
    assert(ellipse);
    assert.equal(ellipse[8], !sweep);
    assert.equal(calls.filter((call) => call[0] === 'ellipse').length, 1);
  }
});

test('relative, repeated, degenerate and compact arcs preserve SVG parsing rules', () => {
  const compact = 'M8 16 A8 8 0 0 0.0 16 L8 16 Z';
  const explicit = 'M8 16 A8 8 0 0 0 .0 16 L8 16 Z';
  assert.deepEqual(parseSvgPathForCanvas(compact), parseSvgPathForCanvas(explicit));
  const repeated = parseSvgPathForCanvas('M8 16 a8 8 0 01 16 0 8 8 0 01 -16 0 Z');
  assert.equal(repeated.filter((entry) => entry[0] === 'E').length, 2);
  assert.deepEqual(parseSvgPathForCanvas('M1 1 A0 4 0 0 1 5 7'), [['M', 1, 1], ['L', 5, 7]]);
  assert.deepEqual(parseSvgPathForCanvas('M1 1 A4 4 0 0 1 1 1'), [['M', 1, 1]]);
  for (const d of ['M8 16 A8 8 0 +0 1 24 16', 'M8 16 A-8 8 0 0 1 24 16', 'M8 16 A8 8 0 2 1 24 16']) {
    assert.throws(() => parseSvgPathForCanvas(d));
    assert.throws(() => parseSvgPath(d));
  }
});

test('arc fallback balances transforms, restores on failure and never silently ignores missing support', () => {
  const path = parseSvgPathForCanvas('M8 16 A12 8 15 0 1 24 16 Z');
  const { ctx, calls } = recorder(false);
  traceParsedPath(ctx, path);
  assert.deepEqual(calls.filter((c) => ['save', 'translate', 'rotate', 'scale', 'arc', 'restore'].includes(c[0])).map((c) => c[0]),
    ['save', 'translate', 'rotate', 'scale', 'arc', 'restore']);
  const failing = recorder(false, true);
  assert.throws(() => traceParsedPath(failing.ctx, path), /arc failed/);
  assert.equal(failing.calls.at(-1)[0], 'restore');
  const missing = recorder(false);
  delete missing.ctx.arc;
  assert.throws(() => traceParsedPath(missing.ctx, path), /arc/);
  assert.equal(missing.calls.at(-1)[0], 'restore');
});

test('baking preserves the cubic capability fallback and propagates native arc failures', async () => {
  const { createHeadlessHost } = await import('fizzjs/host/headless');
  const { bakeVectorDoc } = await import('../src/index.js');
  const doc = { viewBox: [32, 32], layers: [{ type: 'path', d: 'M8 16 A8 8 0 0 1 24 16 Z', fill: '#f00' }] };
  const host = createHeadlessHost();
  const create = host.createOffscreenCanvas;
  let context;
  host.createOffscreenCanvas = (width, height) => {
    const canvas = create(width, height);
    context = canvas.getContext('2d');
    delete context.arc;
    context.bezierCurveTo = (...args) => context.ops.push({ op: 'bezierCurveTo', args });
    return canvas;
  };
  const baked = bakeVectorDoc(host, doc, { scale: 1 });
  assert(context.ops.some((op) => op.op === 'bezierCurveTo'));
  baked.dispose();

  const throwingHost = createHeadlessHost();
  const createThrowing = throwingHost.createOffscreenCanvas;
  throwingHost.createOffscreenCanvas = (width, height) => {
    const canvas = createThrowing(width, height);
    const ctx = canvas.getContext('2d');
    ctx.ellipse = () => { throw new Error('ellipse failed'); };
    return canvas;
  };
  assert.throws(() => bakeVectorDoc(throwingHost, doc), /ellipse failed/);
});
