// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { languages, messages, resolveLocale } from '../examples/fizz-runway/locales.js';
import { locales } from '../scripts/site-locales.mjs';

test('Runway translations cover all site languages, controls, scenes and hints', () => {
  assert.deepEqual(languages, Object.keys(locales));
  const source = ['main.js', 'language.js'].map((file) =>
    readFileSync(new URL(`../examples/fizz-runway/${file}`, import.meta.url), 'utf8'),
  ).join('\n');
  const keys = new Set(Object.keys(messages.en));
  for (const [, key] of source.matchAll(/i18n\.t\('([^']+)'/g)) keys.add(key);
  const features = [...source.matchAll(/id: '(\w+)',\s+group: '(\w+)'/g)];
  assert.equal(features.length, 12);
  for (const [, id, group] of features) {
    keys.add(`feat_${id}`);
    keys.add(`hint_${id}`);
    keys.add(`group_${group}`);
  }
  for (const code of languages) {
    for (const key of keys) assert.ok(messages[code][key]?.trim(), `${code}: ${key}`);
  }
});

test('Runway chooses the referring language, saved preference, browser or English in order', () => {
  assert.equal(resolveLocale('ja', 'ko', ['en']), 'ja');
  assert.equal(resolveLocale(null, 'ko', ['zh-CN']), 'ko');
  assert.equal(resolveLocale('invalid', null, ['fr', 'pt-PT']), 'pt-BR');
  assert.equal(resolveLocale(null, null, ['es-MX']), 'es');
  assert.equal(resolveLocale(null, null, ['zh-Hans']), 'zh-CN');
  assert.equal(resolveLocale(null, null, ['fr']), 'en');
});
