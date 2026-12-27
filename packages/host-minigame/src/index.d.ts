// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { CanvasLike, HostAdapter, HostAudioAdapter } from 'fizzjs/core';

export interface MinigameHostOptions {
  /** Minigame global API object (wx, tt, ks, my). Auto-detected if omitted. */
  api?: Record<string, any>;
  /** Optional pre-created main canvas; defaults to api.createCanvas(). */
  canvas?: CanvasLike;
  /** Optional sound key -> MP3 path map for host.audio.playSfx/playBgm. */
  audioMap?: Record<string, string>;
  /** Push safeArea.top below top-right menu capsule when present (default: true). */
  capsuleInsetTop?: boolean;
  /** Maximum cached SFX audio contexts before idle-first eviction (default: 8). */
  maxSfxCache?: number;
  /** Maximum concurrent playing audio instances including BGM (default: 9). */
  maxConcurrentAudio?: number;
}

export interface MinigameHost extends HostAdapter {
  audio: HostAudioAdapter;
}

export declare function createMinigameHost(options?: MinigameHostOptions): MinigameHost;
