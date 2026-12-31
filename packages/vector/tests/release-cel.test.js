import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { bakeVectorDoc, celShape, compileVectorDocToSvg, validateVectorDoc } from '../src/index.js';

const base = { type: 'ellipse', cx: 0, cy: 0, rx: 18, ry: 10 };
const red = { type: 'ellipse', cx: 0, cy: 0, rx: 28, ry: 28, fill: '#f00' };
const blue = { type: 'ellipse', cx: 4, cy: 0, rx: 10, ry: 10, fill: '#00f', alpha: 0.5 };
const wrap = layer => ({ viewBox: [64, 64], layers: [{ type: 'group', x: 32, y: 32, rotation: 0.5, children: [layer] }] });

test('cel compiles ordered source-atop primitives for each child with local coordinates', () => {
  const doc = wrap(celShape({ base, fill: '#0008', children: [red, blue] }));
  assert.deepEqual(validateVectorDoc(doc).issues, []);
  const svg = compileVectorDocToSvg(doc, { idPrefix: 'cel-test' });
  assert.equal(svg, compileVectorDocToSvg(doc, { idPrefix: 'cel-test' }));
  assert.equal((svg.match(/<feImage /g) || []).length, 2);
  assert.equal((svg.match(/operator="atop"/g) || []).length, 2);
  assert.match(svg, /in2="SourceGraphic"/);
  assert.match(svg, /in2="layer0"/);
  assert.match(svg, /viewBox="-/);
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const [, id] of svg.matchAll(/(?:href="#|url\(#)([^)"#]+)/g)) assert.ok(ids.includes(id));
  const result = bakeVectorDoc(createHeadlessHost(), doc);
  assert.equal(result.width, 128);
  result.dispose();
});

test('cel without children needs no compositing filter and does not require a host for SVG', () => {
  const d = wrap(celShape({ base, fill: '#0008', children: [] }));
  const svg = compileVectorDocToSvg(d, { idPrefix: 'empty' });
  assert.doesNotMatch(svg, /<feImage|<filter/);
  assert.match(svg, /fill="#0008"/);
});

test('nested cel, gradients, masks, accents and special prefixes produce valid references', () => {
  const inner = celShape({ base, fill: { type: 'linear', stops: [[0, '#0000'], [1, '#000f']] }, children: [red] });
  const d = wrap(celShape({ base, fill: '#0008', children: [{ type: 'mask', mask: base, children: [inner] }], outline: { color: '#0f0', width: 2 }, accents: [blue] }));
  const svg = compileVectorDocToSvg(d, { idPrefix: 'day&night' });
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const [, id] of svg.matchAll(/(?:href="#|url\(#)([^)"#]+)/g)) assert.ok(ids.includes(id));
  assert.equal((svg.match(/operator="atop"/g) || []).length, 2);
  assert.ok(ids.every(id => /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(id)));
});
