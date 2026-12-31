import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeadlessHost } from 'fizzjs/host/headless';
import {
  bakeVectorDoc, createVectorSprite, compileVectorDocToSvg, validateVectorDoc,
  celShape, hatchRegion, inkStroke, outlineGroup, screentoneRegion, parseSvgPath,
} from '../src/index.js';

const shape = { type: 'ellipse', cx: 32, cy: 32, rx: 28, ry: 28 };
const solid = { ...shape, fill: '#f00' };
const mask = { type: 'mask', mask: shape, children: [solid] };
const tone = screentoneRegion({ shape, color: '#111', spacing: 6, dotRadius: 1.5 });
const cel = celShape({ base: shape, fill: '#fff', children: [solid] });
const group = { type: 'group', alpha: 0.5, children: [solid, solid] };
const doc = (...layers) => ({ viewBox: [64, 64], layers });
function recorder(hook = () => {}) {
  const base = createHeadlessHost();
  const surfaces = [];
  const host = {
    createOffscreenCanvas(width, height) {
      const canvas = base.createOffscreenCanvas(width, height);
      surfaces.push(canvas);
      return hook(canvas, surfaces.length) ?? canvas;
    },
  };
  return { host, surfaces };
}

test('disjoint dots share one source-in fill', () => {
  const { host, surfaces } = recorder();
  const result = bakeVectorDoc(host, doc(tone));
  const ops = surfaces[1].getContext('2d').ops;
  assert.ok(ops.filter(o => o.op === 'arc').length > 10);
  assert.equal(ops.filter(o => o.op === 'fill').length, 2);
  result.dispose();
});

test('group isolation follows active translucent depth and reuses sibling surfaces', () => {
  const { host, surfaces } = recorder();
  const nested = { ...group, children: [group] };
  const result = bakeVectorDoc(host, doc({ ...nested, alpha: 0 }, { ...group, alpha: 1 }));
  assert.equal(surfaces.length, 1);
  result.dispose();
  bakeVectorDoc(host, doc(nested, nested)).dispose();
  assert.equal(surfaces.length, 4);
  assert.ok(surfaces.every(c => c.width === 0 && c.height === 0));
});

for (const layer of [tone, mask, cel, group]) {
  test(layer.type + ' reports nested allocation errors and releases every owned canvas', () => {
    for (const failure of ['null', 'context', 'throw', 'alias']) {
      const { host, surfaces } = recorder((c, i) => {
        if (i !== 3) return;
        if (failure === 'throw') throw new Error('Allocation failed');
        if (failure === 'alias') return surfaces[1];
        if (failure === 'context') c.getContext = () => null;
      });
      const factory = host.createOffscreenCanvas;
      host.createOffscreenCanvas = (w, h) => surfaces.length === 2 && failure === 'null' ? null : factory(w, h);
      assert.throws(() => bakeVectorDoc(host, doc({ ...mask, children: [layer] })), /layers\[0\].children\[0\]/);
      assert.ok(surfaces.slice(0, failure === 'context' ? 3 : 2).every(c => c.width === 0));
    }
  });
}

test('missing factory, invalid targets and ignored composite assignments are explicit failures', () => {
  assert.throws(() => bakeVectorDoc({}, doc(solid)), /createOffscreenCanvas/);
  assert.throws(() => bakeVectorDoc({ createOffscreenCanvas: () => null }, doc(solid)));
  const bad = recorder(c => { c.getContext = () => null; });
  assert.throws(() => bakeVectorDoc(bad.host, doc(solid)));
  assert.equal(bad.surfaces[0].width, 0);
  for (const layer of [mask, cel, tone]) {
    const { host } = recorder(c => {
      Object.defineProperty(c.getContext('2d'), 'globalCompositeOperation', {
        get: () => 'source-over', set() {},
      });
    });
    assert.throws(() => bakeVectorDoc(host, doc(layer)), /layers\[0\].*composite/i);
  }
});

test('borrowed targets survive release and may not alias a scratch canvas', () => {
  const host = createHeadlessHost();
  const targetCanvas = host.createOffscreenCanvas(1, 1);
  const b = bakeVectorDoc(host, doc(solid), { targetCanvas });
  b.dispose();
  b.dispose();
  assert.equal(targetCanvas.width, 128);
  assert.throws(() => bakeVectorDoc({ createOffscreenCanvas: () => targetCanvas }, doc(mask), { targetCanvas }));
  assert.equal(targetCanvas.width, 128);
});

test('handle views cannot clear the live texture and disposal is terminal', () => {
  const { host, surfaces } = recorder();
  const h = createVectorSprite(host, doc(solid));
  const old = h.baked;
  const current = h.rebake();
  assert.equal(old.canvas, current.canvas);
  old.dispose();
  current.dispose();
  assert.equal(h.sprite.texture.width, 128);
  h.dispose();
  h.dispose();
  const n = surfaces.length;
  assert.throws(() => h.rebake(), /disposed/);
  assert.equal(surfaces.length, n);
  assert.equal(h.sprite.texture, null);
});

test('failed resize keeps committed metadata, palette and retry input', () => {
  let fail = false;
  const { host } = recorder(() => { if (fail) throw new Error('Allocation failed'); });
  const original = { ...doc({ ...solid, fill: '$ink' }), palette: { $ink: '#123' } };
  const h = createVectorSprite(host, original);
  const old = h.baked;
  fail = true;
  assert.throws(() => h.rebake({ doc: { ...doc(mask), viewBox: [96, 96] }, paletteOverrides: { $ink: '#456' } }));
  assert.equal(h.baked, old);
  assert.equal(old.canvas.width, 128);
  fail = false;
  assert.equal(h.rebake().width, 128);
  h.rebake({ doc: { ...original, viewBox: [96, 96], pivot: [24, 48] } });
  assert.equal(h.sprite.width, 96);
  assert.deepEqual(h.baked.anchor, [0.25, 0.5]);
  assert.equal(h.baked.canvas.getContext('2d').fillStyle, '#123');
  h.dispose();
});

test('render and final copy failure release staging surfaces and preserve ownership', () => {
  const { host, surfaces } = recorder();
  const h = createVectorSprite(host, doc(solid));
  const old = h.baked;
  const ctx = old.canvas.getContext('2d');
  const draw = ctx.drawImage;
  ctx.drawImage = () => { throw new Error('Copy failed'); };
  assert.throws(() => h.rebake(), /Copy failed/);
  assert.equal(h.baked, old);
  ctx.drawImage = draw;
  const make = host.createOffscreenCanvas;
  host.createOffscreenCanvas = (w, height) => {
    const c = make(w, height);
    c.getContext('2d').fill = () => { throw new Error('Render failed'); };
    return c;
  };
  assert.throws(() => h.rebake(), /Render failed/);
  assert.equal(h.sprite.texture, old.canvas);
  assert.ok(surfaces.slice(1).every(c => !c.width));
  h.dispose();
});

test('required fields and typed factory options are honored', () => {
  for (const make of [celShape, inkStroke, hatchRegion, screentoneRegion]) assert.throws(() => make());
  assert.equal(inkStroke({ points: [[0, 0], [1, 1]], stepsPerSeg: 6 }).stepsPerSeg, 6);
  assert.equal(outlineGroup({ mirrorX: 11 }).mirrorX, 11);
  for (const make of [celShape, hatchRegion, screentoneRegion]) {
    assert.equal(make({ base: shape, shape, visible: false }).visible, false);
  }
});

test('reject malformed paths, scalar ranges and missing shapes before drawing', () => {
  for (const d of ['M 1', 'M 0 0 L Z', 'Z 2', 'M 0 0 X 1', 'M 1e999 2', 'M 1 2 A 2 2 0 3 0 3 4']) {
    assert.throws(() => parseSvgPath(d));
  }
  assert.deepEqual(parseSvgPath('M1e1,-3 l2 1z'), [['M', 10, -3], ['L', 12, -2], ['Z']]);
  for (const layer of [
    { type: 'path', d: 'M 1' }, { ...tone, spacing: 0 }, { ...group, alpha: 1.2 },
    { ...mask, mask: { ...shape, rx: 0 } }, { type: 'cel' }, { ...group, x: Infinity },
    { type: 'ink', points: [[0, NaN], [2, 3]] },
    { ...solid, fill: { type: 'linear', stops: [[2, '#000']] } },
  ]) {
    const input = doc(layer);
    assert.equal(validateVectorDoc(input).valid, false);
    assert.throws(() => bakeVectorDoc(createHeadlessHost(), input), /layers\[0\]/);
    assert.throws(() => compileVectorDocToSvg(input), /layers\[0\]/);
  }
});

test('missing gradient methods on a rendering host do not silently change paint', () => {
  for (const type of ['linear', 'radial']) {
    const { host } = recorder(c => {
      const ctx = c.getContext('2d');
      delete ctx.createLinearGradient;
    });
    assert.throws(() => bakeVectorDoc(host, doc({ ...solid, fill: { type, stops: [[0, '#000']] } })), /layers\[0\]/);
  }
});

test('reject live aliases, missing backup and ignored copy before changing the live canvas', () => {
  const { host, surfaces } = recorder();
  const h = createVectorSprite(host, doc(solid), { width: 88, height: 77, anchor: 'center' });
  const old = h.baked;
  const factory = host.createOffscreenCanvas;
  host.createOffscreenCanvas = () => old.canvas;
  assert.throws(() => h.rebake(), /aliased/);
  for (const bad of [null, old.canvas]) {
    let calls = 0;
    host.createOffscreenCanvas = (w, height) => ++calls === 2 ? bad : factory(w, height);
    assert.throws(() => h.rebake(), /backup/);
  }
  host.createOffscreenCanvas = factory;
  Object.defineProperty(old.canvas.getContext('2d'), 'globalCompositeOperation', {
    get: () => 'source-over', set() {},
  });
  assert.throws(() => h.rebake(), /copy/);
  assert.equal(old.canvas.width, 128);
  assert.equal(h.baked, old);
  assert.ok(surfaces.slice(1).every(c => c.width === 0));
  h.rebake({ doc: { ...doc(solid), viewBox: [100, 100] } });
  assert.equal(old.canvas.width, 0);
  assert.equal(h.sprite.width, 88);
  assert.equal(h.sprite.height, 77);
  h.dispose();
});

test('validate numeric fields before allocating and preserve the original failure', () => {
  const { host, surfaces } = recorder();
  for (const layer of [
    { ...solid, fill: { type: 'radial', stops: [[0, '#fff', -1]] } },
    { ...solid, fill: { type: 'linear', x0: NaN, stops: [[1, '#fff']] } },
    { ...solid, outlinePath: 'M 1' }, { ...group, children: {} }, { ...tone, dotRadius: -1 },
    { ...solid, stroke: { color: '#fff', width: Infinity } },
  ]) assert.throws(() => bakeVectorDoc(host, doc(layer)), /layers/);
  assert.throws(() => bakeVectorDoc(host, doc(solid), { scale: 0 }));
  assert.equal(surfaces.length, 0);
  const error = new Error('Context failure');
  const failing = recorder((c, i) => {
    if (i === 2) c.getContext = () => { throw error; };
  });
  assert.throws(() => bakeVectorDoc(failing.host, doc(mask)), e => e.cause.cause === error);
  assert.ok(failing.surfaces.every(c => !c.width && !c.height));
});
