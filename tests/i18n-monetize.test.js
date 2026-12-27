// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SUPPORTED_LOCALES, createI18n } from '../src/i18n/index.js';

test('fizzjs/i18n supports 7 locales, interpolation, fallback chain, and runtime switching', () => {
  assert.deepEqual(SUPPORTED_LOCALES, ['zh-CN', 'en', 'ja', 'ko', 'es', 'pt-BR', 'tr']);
  const i18n = createI18n({
    locale: 'zh-CN',
    fallback: 'en',
    messages: {
      'zh-CN': { score: '得分 {n}', greet: '你好' },
      zh: { baseOnly: '通用中文' },
      en: { score: 'Score {n}', englishOnly: 'Hi' },
    },
  });

  assert.equal(i18n.t('score', { n: 42 }), '得分 42');
  assert.equal(i18n.t('baseOnly'), '通用中文');
  assert.equal(i18n.t('englishOnly'), 'Hi');
  assert.equal(i18n.t('missing.key'), 'missing.key');
  assert.equal(i18n.has('greet'), true);
  assert.equal(i18n.has('nope'), false);

  i18n.setLocale('en');
  assert.equal(i18n.t('score', { n: 7 }), 'Score 7');
});
