// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { HostAdapter } from '../core/index.js';

export type ChannelMode = 'douyin-minigame' | 'wechat-minigame' | 'web-arcade' | 'web-h5-partner';

export declare const CHANNEL_MODES: readonly ChannelMode[];

export interface RawChannelConfig {
  brand?: { name?: string; logoUrl?: string; primaryColor?: string };
  assetsOverride?: { items?: Record<string, string>; mascot?: string };
  partnerCTA?: {
    enabledOnlyInWebPartner?: boolean;
    headline?: string;
    couponCode?: string;
    qrCodeUrl?: string;
    externalUrl?: string;
  };
}

export interface ResolvedChannelConfig {
  channelMode: ChannelMode;
  brand: { name: string; logoUrl: string; primaryColor: string };
  assetsOverride: { items: Record<string, string>; mascot: string };
  partnerCTA: {
    enabled: boolean;
    headline: string;
    couponCode: string;
    qrCodeUrl: string;
    externalUrl: string;
  };
}

export interface RewardedAdResult {
  rewarded: boolean;
  reason?: string;
}

export interface AdsClient {
  readonly isSupported: boolean;
  showRewardedVideo(placement?: string): Promise<RewardedAdResult>;
}

export declare function isPartnerCtaAllowed(channelMode: string): boolean;
export declare function resolveChannelConfig(config?: RawChannelConfig, channelMode?: ChannelMode): ResolvedChannelConfig;
export declare function createAdsClient(
  host: HostAdapter | null | undefined,
  options?: { adUnitIds?: Record<string, string> },
): AdsClient;
