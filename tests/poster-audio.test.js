// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMinigameHost } from '../packages/host-minigame/src/index.js';
import { createAudioSynth, createMetronome, noteToFreq } from '../src/audio-synth/index.js';

test('host.exportImage delegates to canvasToTempFilePath on minigame host', async () => {
  const mgHost = createMinigameHost({
    api: {
      createCanvas: () => ({ width: 390, height: 844, getContext: () => ({}) }),
      getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
      canvasToTempFilePath: ({ success }) => success({ tempFilePath: 'wxfile://tmp/poster.png' }),
    },
  });
  const path = await mgHost.exportImage({ type: 'image/png' });
  assert.equal(path, 'wxfile://tmp/poster.png');
  mgHost.dispose();
});

test('fizzjs/audio-synth computes note frequencies, plays presets on mock AudioContext, and runs BPM metronome', () => {
  assert.ok(Math.abs(noteToFreq('A4') - 440) < 0.01);
  assert.ok(Math.abs(noteToFreq('C5') - 523.25) < 0.1);

  const started = [];
  const mockAc = {
    currentTime: 0,
    state: 'running',
    destination: {},
    createOscillator() {
      return {
        type: 'sine',
        frequency: {
          setValueAtTime: (f) => started.push(f),
          exponentialRampToValueAtTime() {},
        },
        connect() {},
        start() {},
        stop() {},
      };
    },
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
    },
    close() {},
  };

  const synth = createAudioSynth({ audioContext: mockAc });
  assert.equal(synth.isSupported, true);
  assert.equal(synth.playEffect('coin'), true);
  assert.ok(started.length === 1);
  synth.setMuted(true);
  assert.equal(synth.playEffect('pop'), false);
  synth.dispose();

  const beats = [];
  const metro = createMetronome(120, (b) => beats.push(b)); // 500ms per beat
  assert.equal(metro.beatMs, 500);
  assert.equal(metro.update(250), false);
  assert.ok(Math.abs(metro.phase - 0.5) < 0.001);
  assert.equal(metro.update(260), true);
  assert.deepEqual(beats, [1]);
  metro.reset();
  assert.equal(metro.beat, 0);
});
