// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../src/core/index.js';
import { Scene2D } from '../src/2d/index.js';
import { createHeadlessHost } from '../src/host/headless.js';
import { createMinigameHost } from '../src/host/minigame.js';
import { RadarChart2D, exportCanvasImage } from '../src/poster/index.js';
import { createAudioSynth, createMetronome, noteToFreq } from '../src/audio-synth/index.js';

test('RadarChart2D renders rings, axes, data polygon, dots, and labels without DOM', () => {
  const host = createHeadlessHost({ width: 360, height: 780, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();
  const radar = new RadarChart2D({
    x: 360,
    y: 780,
    size: 320,
    labels: ['反应', '色彩', '乐感', '专注'],
    values: [0.9, 0.7, 0.8, 0.6],
  });
  scene.add(radar);
  app.mount(scene);
  app.start();
  host.advanceFrame(16.67);

  const labelOps = host.ctx.ops.filter((op) => op.op === 'fillText');
  assert.equal(labelOps.length, 4);
  const fillOps = host.ctx.ops.filter((op) => op.op === 'fill');
  assert.ok(fillOps.length >= 5); // 1 area + 4 vertex dots
  app.destroy();
});

test('exportCanvasImage delegates to host.exportImage (minigame) or canvas.toDataURL', async () => {
  const mgHost = createMinigameHost({
    api: {
      createCanvas: () => ({ width: 390, height: 844, getContext: () => ({}) }),
      getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
      canvasToTempFilePath: ({ success }) => success({ tempFilePath: 'wxfile://tmp/poster.png' }),
    },
  });
  const path = await exportCanvasImage(mgHost, { type: 'image/png' });
  assert.equal(path, 'wxfile://tmp/poster.png');
  mgHost.dispose();

  const dataUrl = await exportCanvasImage({
    canvas: { toDataURL: (type) => `data:${type};base64,AAAA` },
  }, { type: 'image/png' });
  assert.equal(dataUrl, 'data:image/png;base64,AAAA');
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
