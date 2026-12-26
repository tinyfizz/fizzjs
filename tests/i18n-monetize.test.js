// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHeadlessHost } from '../src/host/headless.js';
import { createMinigameHost } from '../src/host/minigame.js';
import { SUPPORTED_LOCALES, createI18n } from '../src/i18n/index.js';
import { createAdsClient, isPartnerCtaAllowed, resolveChannelConfig } from '../src/monetize/index.js';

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

test('fizzjs/monetize enforces channelMode partnerCTA isolation strictly', () => {
  const raw = {
    brand: { name: 'Cafe Cat', primaryColor: '#123456' },
    partnerCTA: {
      headline: '领取 9.9 元体验券',
      couponCode: 'CAT99',
      qrCodeUrl: 'https://example.com/qr.png',
      externalUrl: 'https://example.com',
    },
  };

  assert.equal(isPartnerCtaAllowed('douyin-minigame'), false);
  assert.equal(isPartnerCtaAllowed('wechat-minigame'), false);
  assert.equal(isPartnerCtaAllowed('web-arcade'), false);
  assert.equal(isPartnerCtaAllowed('web-h5-partner'), true);

  const dyCfg = resolveChannelConfig(raw, 'douyin-minigame');
  assert.equal(dyCfg.partnerCTA.enabled, false);
  assert.equal(dyCfg.partnerCTA.externalUrl, '');
  assert.equal(dyCfg.partnerCTA.qrCodeUrl, '');

  const wxCfg = resolveChannelConfig(raw, 'wechat-minigame');
  assert.equal(wxCfg.partnerCTA.enabled, false);

  const partnerCfg = resolveChannelConfig(raw, 'web-h5-partner');
  assert.equal(partnerCfg.partnerCTA.enabled, true);
  assert.equal(partnerCfg.partnerCTA.couponCode, 'CAT99');
  assert.equal(partnerCfg.brand.name, 'Cafe Cat');

  // Null config safely falls back to defaults
  const nullCfg = resolveChannelConfig(null, 'douyin-minigame');
  assert.equal(nullCfg.brand.name, 'TinyFizz');
  assert.equal(nullCfg.partnerCTA.enabled, false);
});

test('createAdsClient bridges HeadlessHost and MinigameHost rewarded video ads cleanly', async () => {
  const host = createHeadlessHost();
  const ads = createAdsClient(host, { adUnitIds: { revive: 'u1' } });
  assert.equal(ads.isSupported, true);

  host.setRewardedAdResult({ rewarded: true });
  assert.deepEqual(await ads.showRewardedVideo('revive'), { rewarded: true, reason: undefined });

  host.setRewardedAdResult({ rewarded: false, reason: 'skipped' });
  assert.deepEqual(await ads.showRewardedVideo('revive'), { rewarded: false, reason: 'skipped' });
  host.dispose();

  // MinigameHost createRewardedVideoAd bridge
  let closeCb = null;
  const mgHost = createMinigameHost({
    api: {
      createCanvas: () => ({ width: 390, height: 844, getContext: () => ({}) }),
      getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
      createRewardedVideoAd: () => ({
        onClose: (fn) => { closeCb = fn; },
        offClose: () => { closeCb = null; },
        onError: () => {},
        offError: () => {},
        show: () => {
          queueMicrotask(() => closeCb && closeCb({ isEnded: true }));
          return Promise.resolve();
        },
      }),
    },
  });
  const mgAds = createAdsClient(mgHost, { adUnitIds: { bonus: 'ad-123' } });
  assert.deepEqual(await mgAds.showRewardedVideo('bonus'), { rewarded: true, reason: undefined });
  assert.equal(closeCb, null); // cleaned up after close!
  mgHost.dispose();

  // Unsupported host safely returns unavailable
  const noAds = createAdsClient({});
  assert.equal(noAds.isSupported, false);
  assert.deepEqual(await noAds.showRewardedVideo('x'), { rewarded: false, reason: 'unavailable' });
});
