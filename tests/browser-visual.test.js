// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkLayout } from '../scripts/browser-visual.mjs';

const button = {
  value: 'Jump', x: 40, y: 20, right: 80, bottom: 45,
  surface: { x: 20, y: 10, right: 100, bottom: 55 },
};
const check = (...labels) => checkLayout('sample', { labels, width: 320, height: 640, fits: true });

test('Browser geometry rejects translations wider or taller than a button inside the viewport', () => {
  check(button);
  assert.throws(() => check({ ...button, right: 110 }), /button overflow/);
  assert.throws(() => check({ ...button, bottom: 60 }), /button overflow/);
});

test('Browser geometry rejects neighboring controls covering text, including empty padding', () => {
  const score = { value: 'Score', x: 105, y: 20, right: 200, bottom: 45 };
  check(button, score);
  assert.throws(() => check(button, { ...score, x: 85 }), /overlapping controls/);
  assert.throws(() => check(button, { ...score, x: 76 }), /overlapping controls/);
  assert.throws(() => check(button, { ...score, right: 326 }), /clipped/);
});

test('Browser geometry allows distinct lines on one card but rejects collisions', () => {
  const mark = { ...button, value: 'Icon', y: 11, bottom: 18 };
  check(button, mark);
  assert.throws(() => check(button, { ...mark, bottom: 24 }), /overlapping controls/);
});
