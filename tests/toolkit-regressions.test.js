// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Node2D, Scene2D } from '../src/2d/index.js';
import { createAudioSynth, createMetronome } from '../src/audio-synth/index.js';
import { createStateMachine } from '../src/fsm/index.js';
import { createHeadlessHost } from '../src/host/headless.js';
import { createI18n } from '../src/i18n/index.js';
import { createInput } from '../src/input/index.js';
import { DPad2D, VirtualJoystick2D } from '../src/input/controls.js';
import { createJuice } from '../src/juice/index.js';
import { resolveCircleCollision } from '../src/physics/index.js';
import { IconButton2D, RichText2D } from '../src/ui/index.js';

for (const Control of [VirtualJoystick2D, DPad2D]) {
  test(`${Control.name} follows local coordinates through nested transforms`, () => {
    const scene = new Scene2D();
    const parent = new Node2D({ x: 30, y: 40, scaleX: 3, scaleY: 2, rotation: Math.PI / 4 });
    const control = new Control({ x: 10, y: 30, scaleX: 0.5, rotation: Math.PI / 2 });
    scene.hud.add(parent);
    parent.add(control);
    const origin = control.localToGlobal(0, 0);
    assert.ok(scene.handlePointer('down', origin.x, origin.y, 5));
    parent.x += 25;
    const point = control.localToGlobal(40, 0);
    scene.handlePointer('move', point.x, point.y, 5);
    if (Control === DPad2D) assert.equal(control.direction, 'right');
    else {
      assert.ok(Math.abs(control.knobX - 40) < 1e-8);
      assert.ok(Math.abs(control.knobY) < 1e-8);
    }
    scene.dispose();
  });
}

test('touch controls respect explicit null strokes', () => {
  const { ctx } = createHeadlessHost();
  new DPad2D({ stroke: null })._drawSelf(ctx);
  new VirtualJoystick2D({ baseStroke: null })._drawSelf(ctx);
  assert.ok(!ctx.ops.some(({ op }) => op === 'stroke'));
});

test('nonfinite gamepad axes are neutral', () => {
  const input = createInput({ getGamepad: () => ({ connected: true, axes: [NaN, Infinity] }) });
  const { direction, x, y } = input.read();
  assert.deepEqual([direction, x, y], [null, 0, 0]);
  input.dispose();
});

test('a metronome ignores nonfinite frame deltas without losing its place', () => {
  const metronome = createMetronome(120);
  metronome.update(250);
  for (const dtMs of [NaN, undefined, Infinity]) assert.equal(metronome.update(dtMs), false);
  assert.equal(metronome.phase, 0.5);
  assert.equal(metronome.update(250), true);
});

test('tone scheduling rejects invalid inputs and keeps attack before release', () => {
  const times = [];
  const gain = {
    setValueAtTime() {},
    linearRampToValueAtTime(value, time) { times.push(time); },
    exponentialRampToValueAtTime(value, time) { times.push(time); },
  };
  const synth = createAudioSynth({ audioContext: {
    currentTime: 3,
    createOscillator: () => ({ frequency: gain, connect() {}, start() {}, stop() {} }),
    createGain: () => ({ gain, connect() {} }),
  } });
  for (const options of [{ volume: 0 }, { volume: -1 }, { volume: NaN }, { endFreq: NaN },
    { durationMs: Infinity }, { attackMs: NaN }]) {
    assert.equal(synth.tone(440, options), false);
  }
  assert.equal(synth.tone(NaN), false);
  assert.equal(synth.tone(440, { attackMs: 200, durationMs: 100 }), true);
  assert.equal(times.length, 2);
  assert.ok(3 < times[0] && times[0] < times[1]);
  assert.equal(times[1], 3.1);
  synth.dispose();
});

test('synth disposal handles failed closes and permanently releases its context', () => {
  let created = 0;
  let handled = 0;
  class AudioContext {
    constructor() { created++; }
    close() { return { catch() { handled++; } }; }
  }
  const synth = createAudioSynth({ AudioContext });
  synth.unlock();
  synth.dispose();
  synth.dispose();
  synth.unlock();
  assert.equal(synth.isSupported, false);
  assert.equal(synth.playEffect('pop'), false);
  assert.equal(created, 1);
  assert.equal(handled, 1);
});

test('dictionary, locale and template variable lookup ignore inherited keys', () => {
  const i18n = createI18n({ locale: 'en-GB', messages: { en: { text: '{constructor} {id}' } } });
  assert.equal(i18n.has('toString'), false);
  assert.equal(i18n.t('text', { id: 1 }), '{constructor} 1');
  i18n.addMessages('__proto__', { constructor: 'valid' });
  i18n.setLocale('__proto__');
  assert.equal(i18n.t('constructor'), 'valid');
  assert.equal(i18n.has('toString'), false);
});

test('only declared own states can be entered', () => {
  assert.throws(() => createStateMachine({ initial: 'constructor', states: {} }), /initial/);
  const machine = createStateMachine({ initial: 'ready', states: { ready: {}, constructor: {} } });
  assert.equal(machine.transition('toString'), false);
  assert.equal(machine.transition('__proto__'), false);
  assert.equal(machine.transition('constructor'), true);
});

test('invalid collision mass cannot corrupt either body', () => {
  const a = { x: 0, y: 0, r: 5, mass: NaN };
  const b = { x: 2, y: 2, r: 5 };
  const originals = [{ ...a }, { ...b }];
  assert.equal(resolveCircleCollision(a, b), false);
  assert.deepEqual([a, b], originals);
});

test('shake uses the new position after cancellation and tolerates missing tweens', () => {
  const scene = new Scene2D();
  const juice = createJuice(scene);
  const node = new Node2D({ x: 70 });
  scene.add(node);
  for (const phase of [0, 1, 2]) {
    juice.shake(node, 10, 100);
    for (let i = 0; i < phase; i++) scene.tweens.update(100);
    scene.tweens.killOf(node);
    node.x = 200 + phase;
    juice.shake(node, 10, 100);
    for (let i = 0; i < 3; i++) scene.tweens.update(100);
    assert.equal(node.x, 200 + phase);
  }
  createJuice(new Node2D()).shake(node);
  scene.dispose();
});

test('icon callbacks cannot leak drawing state, even on throw', () => {
  const { ctx } = createHeadlessHost();
  const button = new IconButton2D({
    width: 140, height: 60, fill: null, stroke: null,
    icon(context) { context.translate(30, 40); throw new Error('icon'); },
  });
  assert.throws(() => button._drawSelf(ctx), /icon/);
  assert.deepEqual(ctx.ops.map(({ op }) => op), ['save', 'translate', 'restore']);
});

test('icon buttons can suppress the pressed and disabled fills', () => {
  const { ctx } = createHeadlessHost();
  const scene = new Scene2D();
  const button = new IconButton2D({
    width: 140, height: 60, stroke: null, pressedFill: null, disabledFill: null,
  });
  scene.add(button);
  scene.handlePointer('down', 0, 0, 1);
  button._drawSelf(ctx);
  button.disabled = true;
  button._drawSelf(ctx);
  assert.ok(!ctx.ops.some(({ op }) => op === 'fill'));
  scene.dispose();
});

test('icon button text metrics are reused until text or font changes', () => {
  const { ctx } = createHeadlessHost();
  let calls = 0;
  ctx.measureText = () => ({ width: ++calls * 10 });
  const button = new IconButton2D({ title: 'Play', subtitle: 'Go', badge: 3 });
  button.updateLayout(ctx);
  button._drawSelf(ctx);
  const first = calls;
  assert.equal(first, 3);
  button._drawSelf(ctx);
  assert.equal(calls, first);
  button.badge = 4;
  button._drawSelf(ctx);
  assert.equal(calls, first + 1);
  button.fontFamily = 'serif';
  button._drawSelf(ctx);
  assert.equal(calls, first + 4);
});

test('rich text font changes invalidate segment widths and parent layout', () => {
  const { ctx } = createHeadlessHost();
  ctx.measureText = () => ({ width: parseFloat(ctx.font.split(' ')[1]) * (ctx.font.endsWith(' monospace') ? 2 : 1) });
  const parent = new Node2D();
  const rich = new RichText2D({ fontSize: 10, segments: [{ text: 'A' }, { text: 'B' }] });
  parent.add(rich).updateLayout(ctx);
  assert.equal(rich.width, 20);
  rich.fontSize = 14;
  parent.updateLayout(ctx);
  assert.equal(rich.width, 28);
  rich.fontFamily = 'monospace';
  rich._drawSelf(ctx);
  assert.equal(rich.width, 56);
});

test('negative dead zones cannot move a neutral gamepad', () => {
  const input = createInput({ getGamepad: () => ({ connected: true, axes: [0, 0] }) }, { deadZone: -1 });
  const { direction, x, y } = input.read();
  assert.deepEqual([direction, x, y], [null, 0, 0]);
  input.dispose();
});
