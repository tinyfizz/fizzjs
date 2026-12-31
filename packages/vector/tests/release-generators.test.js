import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { validateVectorDoc, bakeVectorDoc, compileVectorDocToSvg } from '../src/index.js';
import { materialPattern, PROP_PALETTES } from '../src/props.js';
import { bustForm, hipPelvisForm, pleatedSkirt, clothFold, ANIME_PALETTES } from '../src/anime.js';

const wrap = (layer, palette = ANIME_PALETTES.midnight) => ({ viewBox: [320, 320], palette, layers: [layer] });
const visit = (node, predicate) => [node, ...['children', 'accents', 'creases'].flatMap(key => (node[key] ?? []).flatMap(child => visit(child, predicate)))].filter(predicate);
const valid = doc => {
  assert.deepEqual(validateVectorDoc(doc).issues, []);
  assert.match(compileVectorDocToSvg(doc), /<svg/);
  const baked = bakeVectorDoc(createHeadlessHost(), doc, { scale: 1 });
  assert.equal(baked.width, 320);
  baked.dispose();
};

test('wood clamps only derived opacity for legal input and keeps control values', () => {
  for (const alpha of [0, 1e-9, 0.8, 1]) {
    const options = Object.freeze({ kind: 'wood', alpha });
    const a = materialPattern(options);
    assert.deepEqual(a, materialPattern(options));
    assert.equal(a.children[0].alpha, Math.min(1, alpha * 1.15));
    assert.equal(a.children[3].alpha, alpha * 0.75);
    valid(wrap(a, PROP_PALETTES.wood));
  }
  for (const alpha of [-1, 1.01]) {
    const result = validateVectorDoc(wrap(materialPattern({ kind: 'wood', alpha }), PROP_PALETTES.wood));
    assert.equal(result.valid, false);
    assert.match(result.issues[0].path, /alpha/);
    assert.equal(result.issues[0].code, 'INVALID_FIELD');
  }
  for (const alpha of [NaN, Infinity, -Infinity]) {
    assert.deepEqual(materialPattern({ kind: 'wood', alpha }), materialPattern({ kind: 'wood' }));
  }
});

test('zero width omits only dependent ink and keeps visible body and skirt layers', () => {
  for (const build of [bustForm, hipPelvisForm, pleatedSkirt]) {
    const options = Object.freeze({ outlineWidth: 0 });
    const layer = build(options);
    assert.deepEqual(layer, build(options));
    assert.equal(visit(layer, node => node.type === 'ink' && node.size === 0).length, 0);
    assert.ok(visit(layer, node => node.type === 'cel' || node.type === 'ellipse').length > 0);
    valid(wrap(layer));
  }
  assert.equal(visit(bustForm({ outlineWidth: 0 }), node => node.type === 'ink').length, 0);
  assert.equal(visit(pleatedSkirt({ outlineWidth: 0 }), node => node.type === 'ink').length, 0);
});

test('cloth fold zero line width keeps its shadow and omits the ink', () => {
  const layer = clothFold({ lineWidth: 0 });
  assert.equal(layer.children.length, 1);
  assert.equal(layer.children[0].type, 'path');
  valid(wrap(layer));
});

test('positive widths remain unchanged and negative values remain invalid', () => {
  for (const build of [bustForm, hipPelvisForm, pleatedSkirt]) {
    for (const outlineWidth of [1e-9, 1, 1.7]) valid(wrap(build({ outlineWidth })));
    const invalid = validateVectorDoc(wrap(build({ outlineWidth: -1 })));
    assert.equal(invalid.valid, false);
    assert.ok(invalid.issues.some(issue => issue.path.endsWith('.size') && issue.code === 'INVALID_FIELD'));
    for (const outlineWidth of [NaN, Infinity, -Infinity]) assert.deepEqual(build({ outlineWidth }), build());
  }
  assert.equal(validateVectorDoc(wrap(clothFold({ lineWidth: -1 }))).valid, false);
});

test('invalid hand-authored documents retain precise validation errors', () => {
  const bad = wrap({ type: 'ink', points: [[0, 0], [1, 1]], size: 0, fill: '#000' });
  const result = validateVectorDoc(bad);
  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue => issue.path === 'layers[0].size' && issue.code === 'INVALID_FIELD'));
  assert.throws(() => compileVectorDocToSvg(bad), /layers\[0\]\.size/);
  assert.throws(() => bakeVectorDoc(createHeadlessHost(), bad), /layers\[0\]\.size/);
});

test('overflow from a finite input is not silently accepted as valid geometry', () => {
  const result = validateVectorDoc(wrap(bustForm({ outlineWidth: Number.MAX_VALUE })));
  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue => issue.path.endsWith('.size')));
});

test('zero outline widths omit rock cracks and ear tips while preserving their shapes', async () => {
  const { celRock, fluffyEar, ANIMAL_PALETTES, SEASON_PALETTES } = await import('../src/nature.js');
  for (const variant of ['boulder', 'peak']) {
    const options = Object.freeze({ cx: 160, cy: 160, outlineWidth: 0, variant });
    const layer = celRock(options);
    assert.deepEqual(layer, celRock(options));
    assert.equal(layer.children[1].accents.length, 0);
    assert.equal(layer.children[1].children.length, 2);
    valid(wrap(layer, SEASON_PALETTES.summer));
  }
  for (const kind of ['cat', 'fox', 'rabbit', 'dog']) {
    for (const openBase of [false, true]) {
      const options = Object.freeze({ cx: 160, cy: 160, outlineWidth: 0, kind, openBase });
      const layer = fluffyEar(options);
      assert.deepEqual(layer, fluffyEar(options));
      assert.equal(layer.children.length, 3);
      assert.equal(layer.children.some(child => child.type === 'ink'), false);
      valid(wrap(layer, ANIMAL_PALETTES.orangeTabby));
    }
  }
});

test('nature width boundary handling preserves positive, invalid and fallback behavior', async () => {
  const { celRock, fluffyEar, ANIMAL_PALETTES, SEASON_PALETTES } = await import('../src/nature.js');
  for (const [build, palette] of [[celRock, SEASON_PALETTES.summer], [fluffyEar, ANIMAL_PALETTES.orangeTabby]]) {
    for (const outlineWidth of [1e-9, 1, 2]) valid(wrap(build({ outlineWidth }), palette));
    const invalid = validateVectorDoc(wrap(build({ outlineWidth: -1 }), palette));
    assert.equal(invalid.valid, false);
    assert.ok(invalid.issues.some(issue => issue.path.endsWith('.size') && issue.code === 'INVALID_FIELD'));
    for (const outlineWidth of [NaN, Infinity, -Infinity]) assert.deepEqual(build({ outlineWidth }), build());
  }
  const overflow = validateVectorDoc(wrap(fluffyEar({ outlineWidth: Number.MAX_VALUE }), ANIMAL_PALETTES.orangeTabby));
  assert.equal(overflow.valid, false);
  assert.ok(overflow.issues.some(issue => issue.path.endsWith('.size')));
});
