// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/core/index.js';
import { createWebHost } from '../src/host/web.js';
import { createHeadlessHost } from '../src/host/headless.js';
import { createMinigameHost } from '../packages/host-minigame/src/index.js';
import { createXiaohongshuHost } from '../packages/host-minigame/src/xiaohongshu.js';

function createMockDocument() {
  const listeners = new Map();
  return {
    visibilityState: 'visible',
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    setVisibility(state) {
      this.visibilityState = state;
      for (const fn of listeners.get('visibilitychange') || []) fn();
    },
  };
}

function createMockAudioClass() {
  const instances = [];
  class MockAudio {
    constructor(src) {
      this.src = src;
      this.paused = true;
      this.currentTime = 0;
      this.loop = false;
      this.volume = 1;
      this.playCalls = 0;
      this.pauseCalls = 0;
      instances.push(this);
    }
    addEventListener() {}
    play() {
      this.paused = false;
      this.playCalls += 1;
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
      this.pauseCalls += 1;
    }
  }
  return { MockAudio, instances };
}

for (const [label, makeHost] of [
  ['WebHost', (canvas, win, doc) => createWebHost({ canvas, window: win, document: doc })],
  ['XiaohongshuHost', (canvas, win, doc) => createXiaohongshuHost({ canvas, window: win, document: doc, xhs: null })],
]) {
  test(`${label} preserves direct host.audio.setMuted(true) across hide/show and duplicate hides`, (t) => {
    const doc = createMockDocument();
    const { MockAudio, instances } = createMockAudioClass();
    const host = makeHost(createHeadlessHost().canvas, { Audio: MockAudio }, doc);
    const app = createApp({ host });
    t.after(() => app.destroy());

    host.audio.playBgm('theme.mp3');
    const bgm = instances[0];
    assert.equal(bgm.playCalls, 1);
    assert.equal(host.audio.isMuted(), false);

    // Direct mute without host.onMuteChange must survive background/foreground cycle.
    host.audio.setMuted(true);
    assert.equal(host.audio.isMuted(), true);
    assert.equal(bgm.paused, true);

    doc.setVisibility('hidden');
    assert.equal(host.audio.isMuted(), true);
    doc.setVisibility('visible');
    assert.equal(host.audio.isMuted(), true, 'manual mute must remain muted on foreground return');
    assert.equal(bgm.playCalls, 1, 'BGM must not resume while manually muted');

    // Direct unmute then hide/show restores unmuted playback.
    host.audio.setMuted(false);
    assert.equal(host.audio.isMuted(), false);
    assert.equal(bgm.playCalls, 2);

    doc.setVisibility('hidden');
    assert.equal(host.audio.isMuted(), true);
    // Duplicate hidden notification must not capture the hide-induced mute as user mute.
    doc.setVisibility('hidden');
    doc.setVisibility('visible');
    assert.equal(host.audio.isMuted(), false, 'duplicate hide must not latch mute on foreground return');
    doc.setVisibility('visible');
    assert.equal(bgm.playCalls, 3);
  });
}

test('MinigameHost preserves manual mute and respects AudioInterruption during hidden state', (t) => {
  const handlers = new Map();
  const bind = (name) => (fn) => {
    if (!handlers.has(name)) handlers.set(name, new Set());
    handlers.get(name).add(fn);
  };
  const unbind = (name) => (fn) => handlers.get(name)?.delete(fn);
  const emit = (name) => {
    for (const fn of handlers.get(name) || []) fn();
  };
  const api = {
    createCanvas: () => createHeadlessHost().canvas,
    createInnerAudioContext: () => ({
      src: '',
      loop: false,
      volume: 1,
      play() {},
      pause() {},
      stop() {},
      destroy() {},
      onEnded() {},
      onError() {},
    }),
    onShow: bind('Show'),
    offShow: unbind('Show'),
    onHide: bind('Hide'),
    offHide: unbind('Hide'),
    onAudioInterruptionBegin: bind('AudioInterruptionBegin'),
    offAudioInterruptionBegin: unbind('AudioInterruptionBegin'),
    onAudioInterruptionEnd: bind('AudioInterruptionEnd'),
    offAudioInterruptionEnd: unbind('AudioInterruptionEnd'),
  };

  const host = createMinigameHost({ api });
  const app = createApp({ host });
  t.after(() => app.destroy());

  // 1. Direct manual mute persists across Hide -> Show.
  host.audio.setMuted(true);
  emit('Hide');
  assert.equal(host.audio.isMuted(), true);
  emit('Show');
  assert.equal(host.audio.isMuted(), true);

  emit('AudioInterruptionBegin');
  emit('Hide');
  emit('Show');
  emit('AudioInterruptionEnd');
  assert.equal(host.audio.isMuted(), true, 'interruption must not erase the user preference');

  // 2. Manual unmute + Hide -> AudioInterruptionBegin -> AudioInterruptionEnd -> Show.
  host.audio.setMuted(false);
  assert.equal(host.audio.isMuted(), false);
  emit('Hide');
  assert.equal(host.audio.isMuted(), true);
  emit('AudioInterruptionBegin');
  assert.equal(host.audio.isMuted(), true);
  emit('AudioInterruptionEnd');
  assert.equal(host.audio.isMuted(), true, 'must remain muted while still hidden');
  emit('Show');
  assert.equal(host.audio.isMuted(), false);

  // 3. Interruption still active when returning to foreground stays muted until interruption ends.
  emit('Hide');
  emit('AudioInterruptionBegin');
  emit('Show');
  assert.equal(host.audio.isMuted(), true);
  emit('AudioInterruptionEnd');
  assert.equal(host.audio.isMuted(), false);
});

test('custom host audio without isMuted() preserves onMuteChange state across visibility changes', (t) => {
  const base = createHeadlessHost();
  const mutedCalls = [];
  const host = {
    ...base,
    audio: {
      setMuted(value) { mutedCalls.push(Boolean(value)); },
    },
  };
  const app = createApp({ host });
  t.after(() => app.destroy());

  base.setVisible(false);
  base.setVisible(true);
  base.setMuted(true);
  base.setVisible(false);
  base.setVisible(true);

  assert.deepEqual(mutedCalls, [true, false, true, true, true]);
});

test('interruptions and visibility preserve one user preference per app', (t) => {
  const a = createHeadlessHost();
  const b = createHeadlessHost();
  const first = createApp({ host: a });
  const second = createApp({ host: b });
  t.after(() => first.destroy());
  t.after(() => second.destroy());
  const events = [];
  first.on('muteChange', (value) => events.push(value));
  a.audio.setMuted(true);
  first.pause();
  for (const host of [a, b]) {
    host.setMuted(true);
    host.setMuted(true);
    host.setVisible(false);
    host.setMuted(false);
    assert.equal(host.audio.isMuted(), true);
    host.setVisible(true);
  }
  assert.deepEqual(events, [true, true, false]);
  assert.equal(a.audio.isMuted(), true);
  assert.equal(b.audio.isMuted(), false);
  assert.equal(first.isPaused, true);
  assert.equal(second.isPaused, false);
  first.resume();
  assert.equal(a.audio.isMuted(), true);
});

test('audio failures do not prevent visibility pause or resume', (t) => {
  const host = createHeadlessHost();
  host.audio.setMuted = () => { throw new Error('audio unavailable'); };
  const app = createApp({ host });
  t.after(() => app.destroy());
  for (const visible of [false, true]) {
    assert.throws(() => host.setVisible(visible), /audio unavailable/);
    assert.equal(app.isPaused, !visible);
  }
});
