import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { parseSvgPath, validateVectorDoc, compileVectorDocToSvg, bakeVectorDoc } from '../src/index.js';

const doc = d => ({ viewBox: [32, 32], layers: [{ type: 'path', d, fill: '#f00' }] });
const arcs = ['M 8 16 A 8 8 0 0 1 24 16 L 8 16 Z', 'M8 16A8 8 0 01 24 16L8 16Z', 'M8 16A8 8 0 0124 16L8 16Z'];

test('arc flags use SVG flag grammar with compact forms and normal numeric coordinates', () => {
  for (const d of arcs) assert.deepEqual(parseSvgPath(d), parseSvgPath(arcs[0]));
  for (const large of [0, 1]) for (const sweep of [0, 1]) {
    const absolute = `M 8 16 A 12 8 15 ${large} ${sweep} 24 16`;
    const compact = `M8 16A12 8 15 ${large}${sweep}24 16`;
    const relative = `M8 16a12 8 15 ${large}${sweep}16 0`;
    assert.deepEqual(parseSvgPath(compact), parseSvgPath(absolute));
    assert.deepEqual(parseSvgPath(relative), parseSvgPath(absolute));
    assert.equal(validateVectorDoc(doc(compact)).valid, true);
  }
  assert.deepEqual(parseSvgPath('M8 16 A8 8 0 0 0.0 16'), parseSvgPath('M8 16 A8 8 0 0 0 .0 16'));
  for (const d of ['M 1 1', 'M1e0 1.0 L+2.4e1-1', 'M8 16 A8 8 0 01 24 16 8 8 0 10 8 16']) {
    assert.doesNotThrow(() => parseSvgPath(d));
    assert.equal(validateVectorDoc(doc(d)).valid, true);
  }
});

test('reject invalid arc flags and missing arguments consistently before consumption', () => {
  for (const flag of ['0.0', '+0', '00', '0e0', '2', '-1']) {
    const d = `M 8 16 A 8 8 0 ${flag} 1 24 16 L 8 16 Z`;
    assert.throws(() => parseSvgPath(d), /arc flag|finite argument/);
    const result = validateVectorDoc(doc(d));
    assert.equal(result.valid, false);
    assert.equal(result.issues[0].path, 'layers[0].d');
    assert.throws(() => compileVectorDocToSvg(doc(d)), /layers\[0\]\.d/);
    assert.throws(() => bakeVectorDoc(createHeadlessHost(), doc(d)), /layers\[0\]\.d/);
  }
  for (const flag of ['1.0', '+1', '1e0', '2', '-1']) {
    const d = `M 8 16 A 8 8 0 0 ${flag} 24 16 L 8 16 Z`;
    assert.throws(() => parseSvgPath(d));
    const result = validateVectorDoc(doc(d));
    assert.equal(result.valid, false);
    assert.equal(result.issues[0].path, 'layers[0].d');
    assert.throws(() => compileVectorDocToSvg(doc(d)), /layers\[0\]\.d/);
    assert.throws(() => bakeVectorDoc(createHeadlessHost(), doc(d)), /layers\[0\]\.d/);
  }
  for (const d of ['M 1', 'M 1 1 A 8 8 0 0', 'M1 1 A-8 8 0 0 1 10 10']) {
    assert.throws(() => parseSvgPath(d));
    assert.equal(validateVectorDoc(doc(d)).valid, false);
  }
});

test('special prefixes produce deterministic collision-free internal references', () => {
  const shape = { type: 'ellipse', cx: 16, cy: 16, rx: 12, ry: 12 };
  const d = { viewBox: [32, 32], layers: [
    { type: 'mask', mask: shape, children: [{ ...shape, fill: { type: 'linear', stops: [[0, '#f00'], [1, '#00f']] } }] },
    { type: 'cel', base: shape, fill: '#f00', children: [shape] },
  ] };
  const prefixes = ['day', 'day&night', 'white space', '"<>', '猫🐈', 'fzenc_0061', 'a'];
  const allIds = new Set();
  for (const idPrefix of prefixes) {
    const svg = compileVectorDocToSvg(d, { idPrefix });
    assert.equal(svg, compileVectorDocToSvg(d, { idPrefix }));
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    const refs = [...svg.matchAll(/url\(#([^)]*)\)/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.length >= 3);
    for (const id of ids) { assert.match(id, /^[A-Za-z_][A-Za-z0-9_.-]*$/); assert.equal(allIds.has(id), false); allIds.add(id); }
    for (const ref of refs) assert.ok(ids.includes(ref));
    if (idPrefix === 'day') assert.match(svg, /id="day_msk_1"/);
  }
});

test('automatic prefixes differ between documents while explicit prefixes remain deterministic', () => {
  const shape = { type: 'ellipse', cx: 16, cy: 16, rx: 10, ry: 10 };
  const d = { viewBox: [32, 32], layers: [{ type: 'mask', mask: shape, children: [{ ...shape, fill: '#f00' }] }] };
  const id = svg => svg.match(/\bid="([^"]+)"/)[1];
  assert.notEqual(id(compileVectorDocToSvg(d)), id(compileVectorDocToSvg(d, { idPrefix: '' })));
  assert.equal(compileVectorDocToSvg(d, { idPrefix: 'day' }), compileVectorDocToSvg(d, { idPrefix: 'day' }));
});

test('arc arithmetic overflow fails before allocation on both rendering paths', () => {
  const host = createHeadlessHost();
  let allocations = 0;
  host.createOffscreenCanvas = () => { allocations++; throw new Error('unexpected allocation'); };
  for (const args of ['1e78 1e78 0', '1e200 5 0', '8 8 1e308']) {
    const d = 'M 1 1 A ' + args + ' 0 1 25 16 L 1 1 Z';
    assert.throws(() => parseSvgPath(d), /overflow/);
    assert.equal(validateVectorDoc(doc(d)).issues[0].path, 'layers[0].d');
    assert.throws(() => compileVectorDocToSvg(doc(d)), /layers\[0\].d/);
    assert.throws(() => bakeVectorDoc(host, doc(d)), /layers\[0\].d/);
  }
  assert.equal(allocations, 0);
  assert.equal(validateVectorDoc(doc('M1 1 A1000 400 30 0 1 25 16')).valid, true);
});
