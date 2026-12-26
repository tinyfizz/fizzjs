// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export const CHANNEL_MODES = ['douyin-minigame', 'wechat-minigame', 'web-arcade', 'web-h5-partner'];

export function isPartnerCtaAllowed(channelMode) {
  return channelMode === 'web-h5-partner';
}

export function resolveChannelConfig(config = {}, channelMode = 'web-arcade') {
  const c = config || {};
  const mode = CHANNEL_MODES.includes(channelMode) ? channelMode : 'web-arcade';
  const allowCta = isPartnerCtaAllowed(mode);
  const rawCta = c.partnerCTA || {};
  const rawAssets = c.assetsOverride || {};
  return {
    channelMode: mode,
    brand: {
      name: (c.brand && c.brand.name) || 'TinyFizz',
      logoUrl: (c.brand && c.brand.logoUrl) || '',
      primaryColor: (c.brand && c.brand.primaryColor) || '#FF6B35',
    },
    assetsOverride: {
      items: rawAssets.items ? { ...rawAssets.items } : {},
      mascot: rawAssets.mascot || '',
    },
    partnerCTA: allowCta
      ? {
          enabled: true,
          headline: rawCta.headline || '',
          couponCode: rawCta.couponCode || '',
          qrCodeUrl: rawCta.qrCodeUrl || '',
          externalUrl: rawCta.externalUrl || '',
        }
      : {
          enabled: false,
          headline: '',
          couponCode: '',
          qrCodeUrl: '',
          externalUrl: '',
        },
  };
}

export function createAdsClient(host, options = {}) {
  const adUnitIds = options.adUnitIds || {};
  let busy = false;

  return {
    get isSupported() {
      return Boolean(host && host.ads && typeof host.ads.showRewardedVideo === 'function');
    },
    async showRewardedVideo(placement = 'default') {
      if (busy) return { rewarded: false, reason: 'busy' };
      if (!this.isSupported) return { rewarded: false, reason: 'unavailable' };
      busy = true;
      try {
        const adUnitId = adUnitIds[placement] || adUnitIds.default || '';
        const res = await host.ads.showRewardedVideo({ placement, adUnitId });
        if (typeof res === 'boolean') return { rewarded: res };
        return {
          rewarded: Boolean(res && res.rewarded),
          reason: res && res.reason ? res.reason : undefined,
        };
      } catch (err) {
        return { rewarded: false, reason: err && err.message ? err.message : 'error' };
      } finally {
        busy = false;
      }
    },
  };
}
