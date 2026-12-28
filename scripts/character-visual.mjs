import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { decodePng } from '../skills/fizzjs/scripts/check-character.mjs';
import { validateArt, validateCheck } from '../skills/fizzjs/assets/character-slots/validators.mjs';

export const phases = ['start', 'quarter', 'peak', 'closed', 'reopened', 'return', 'loop'];
const hash = (data) => createHash('sha256').update(data).digest('hex');

export function previewConfig(folder) {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(folder, name + '.json'), 'utf8'));
  const check = read('character-check');
  const art = read('character-art');
  assert.ok(validateCheck(check) && validateArt(art), 'Invalid character preview configuration');
  assert.deepEqual(Object.keys(check.viewports).sort(), ['desktop', 'mobile']);
  assert.ok(check.viewports.desktop.width > check.viewports.mobile.width);
  // The localized studio and its fault probes use these specific IDs.
  assert.deepEqual(art.slots, { expression: ['smile', 'laugh', 'surprise'], accessory: ['none', 'cap', 'crown'] });
  for (const slot of ['expression', 'accessory']) {
    assert.deepEqual(art.slots[slot], check.slots[slot].values);
    assert.equal(art.defaults[slot], check.slots[slot].default);
  }
  const names = art.slots.expression.flatMap((face) => art.slots.accessory.map((hat) => face + '-' + hat));
  const keys = Object.keys(check.viewports).flatMap((viewport) =>
    [...names, ...phases.map((phase) => 'motion-' + phase)].map((name) => viewport + '-' + name));
  const images = Object.values(art.parts).map(({ file }) => hash(fs.readFileSync(path.join(folder, file))));
  return { check, art, keys, fingerprint: hash(JSON.stringify({ art, check, images, phases })) };
}

// Derive both the human reference and the numerical comparison from the same PNG.
export function describeFrame(png) {
  const { width, height, pixels } = decodePng(png);
  const sums = new Float64Array(40 * 42 * 4);
  const counts = new Uint32Array(40 * 42);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = Math.floor(y * 42 / height) * 40 + Math.floor(x * 40 / width);
      const offset = (y * width + x) * 4;
      const alpha = pixels[offset + 3];
      counts[cell]++;
      for (let i = 0; i < 3; i++) sums[cell * 4 + i] += pixels[offset + i] * alpha / 255;
      sums[cell * 4 + 3] += alpha;
    }
  }
  const signature = Buffer.from(Array.from(sums, (n, i) => Math.round(n / counts[i >> 2]))).toString('base64');
  return { width, height, sha256: hash(png), signature };
}

export function checkBaselines(config, index, read) {
  assert.equal(index.fingerprint, config.fingerprint, 'Stale visual configuration or artwork');
  assert.deepEqual(Object.keys(index.frames).sort(), [...config.keys].sort(), 'Unexpected baseline inventory');
  for (const key of config.keys) {
    const actual = describeFrame(read(key));
    const expected = index.frames[key];
    for (const field of ['width', 'height', 'sha256', 'signature']) {
      assert.ok(expected[field] === actual[field], key + ' inconsistent ' + field);
    }
  }
}
