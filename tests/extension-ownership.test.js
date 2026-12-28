// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from 'fizzjs/core';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createAudioSynth } from 'fizzjs/audio-synth';
import { createBounceScene } from '../skills/fizzjs/assets/bounce-scene.mjs';

import { createMountScope } from 'fizzjs/extensions';
import { CustomNode2D, Scene2D } from 'fizzjs/2d';
import { Rig2D } from '@tinyfizz/fizzjs-rig';

function fixture(t, scene) {
  const host = createHeadlessHost();
  const sounds = [];
  host.audio.playSfx = (name) => sounds.push(name);
  const app = createApp({ host, fixedStepMs: 10 });
  t.after(() => app.destroy());
  app.mount(scene);
  return { app, sounds };
}

test('explicit callbacks replace only their scene defaults, once per scaled simulation step', (t) => {
  const events = [];
  const custom = createBounceScene({
    advance(ball, dtMs) {
      events.push(dtMs);
      return { bounced: true, grounded: false };
    },
    playBounce() { events.push('custom'); },
  });
  const standard = createBounceScene();
  const a = fixture(t, custom);
  const b = fixture(t, standard);
  a.app.timeScale = 0.5;
  a.app.step(40);
  assert.deepEqual(events, [10, 'custom', 10, 'custom']);
  assert.equal(custom.children[0].y, 80);
  assert.deepEqual(a.sounds, []);
  for (let i = 0; i < 15; i++) b.app.step(50);
  assert.deepEqual(b.sounds, ['bounce']);
  assert.equal(events.length, 4);
  b.app.host.audio = undefined;
  assert.doesNotThrow(() => {
    for (let i = 0; i < 25; i++) b.app.step(50);
  });
});

test('invalid explicit callbacks fail before mounting', () => {
  assert.throws(() => createBounceScene({ advance: null }), /advance/);
  assert.throws(() => createBounceScene({ playBounce: false }), /playBounce/);
});

test('mount resources are released once and borrowed audio stays open across remounts', (t) => {
  const scene = createBounceScene();
  const { app } = fixture(t, scene);
  const log = [];
  const audioContext = { close: () => log.push('closed') };
  function attach() {
    const synth = scene.trackMount(createAudioSynth({ audioContext }));
    scene.trackMount(() => log.push('released'));
    scene.trackMount(app.on('afterFixedUpdate', () => log.push(synth.isSupported)));
    return synth;
  }
  const first = attach();
  app.step(10);
  app.mount(null);
  assert.equal(first.isSupported, false);
  app.step(10);
  app.mount(scene);
  attach();
  app.step(10);
  app.destroy();
  assert.deepEqual(log, [true, 'released', true, 'released']);
});

test('late resources are released even if the same scene has mounted again', async (t) => {
  const scene = new Scene2D();
  assert.throws(() => createMountScope(scene), /mounted/);
  const { app } = fixture(t, scene);
  const log = [];
  const scope = createMountScope(scene);
  const late = Promise.resolve({ close: () => log.push('late') }).then((value) =>
    scope.own(value, (resource) => resource.close()));
  scope.own(app.on('afterFixedUpdate', () => log.push('step')), (off) => off());
  scope.own({}, () => log.push('released'));
  app.step(10);
  app.mount(null);
  app.mount(scene);
  const next = createMountScope(scene);
  assert.equal(await late, null);
  assert.equal(scope.isCurrent(), false);
  assert.equal(next.isCurrent(), true);
  next.own({}, () => log.push('next'));
  next.dispose();
  next.dispose();
  app.step(10);
  app.destroy();
  assert.deepEqual(log, ['step', 'released', 'late', 'next']);
});

test('bad simulation results fail without sound or automatic fallback', (t) => {
  for (const result of [{}, null, Promise.resolve({ bounced: true }), { grounded: false, bounced: 'false' }]) {
    const scene = createBounceScene({ advance: () => result });
    const { app, sounds } = fixture(t, scene);
    assert.throws(() => app.step(10), /synchronously/);
    assert.deepEqual(sounds, []);
    assert.equal(scene.children[0].y, 80);
  }
});

test('an interrupted fixed step is consumed exactly once, including afterFixedUpdate faults', (t) => {
  for (const phase of ['scene', 'afterFixedUpdate']) {
    const scene = new Scene2D();
    const { app } = fixture(t, scene);
    let count = 0;
    scene.onUpdate = () => {
      count++;
      if (count === 1 && phase === 'scene') throw new Error('simulation');
    };
    if (phase === 'afterFixedUpdate') app.once(phase, () => { throw new Error('simulation'); });
    assert.throws(() => app.step(10), /simulation/);
    app.step(10);
    assert.equal(count, 2);
  }
});

test('custom drawing and rig outlines unwind canvas state after failures', (t) => {
  for (const layer of ['world', 'hud', 'outline']) {
    const scene = new Scene2D();
    const { app } = fixture(t, scene);
    const ctx = app.ctx;
    let depth = 0;
    ctx.save = () => { depth++; };
    ctx.restore = () => { assert.ok(depth > 0); depth--; };
    let fail = true;
    const draw = () => { if (fail) throw new Error('draw failure'); };
    const node = new CustomNode2D({ draw });
    if (layer === 'outline') {
      node.drawOutline = draw;
      scene.add(new Rig2D({ unifiedOutline: true }).add(node));
    } else (layer === 'hud' ? scene.hud : scene).add(node);
    assert.throws(() => app.render(), /draw failure/);
    assert.equal(depth, 0);
    fail = false;
    app.render();
    assert.equal(depth, 0);
  }
});

test('borrowed render order is stable for ties and invalidates on edits', () => {
  const parent = new Scene2D();
  const a = new CustomNode2D({ zIndex: 1 });
  const b = new CustomNode2D();
  parent.add(a, b);
  assert.deepEqual(parent.getRenderChildren(), [b, a]);
  b.zIndex = 1;
  assert.deepEqual(parent.getRenderChildren(), [a, b]);
  a.remove();
  assert.deepEqual(parent.getRenderChildren(), [b]);
});

test('a simulation-only host never needs a canvas and can follow an external clock', (t) => {
  const host = createHeadlessHost();
  delete host.canvas;
  host.getCanvas = () => assert.fail('unexpected external canvas access');
  host.requestFrame = () => assert.fail('unexpected second frame loop');
  const app = createApp({ host, renderer: 'none', fixedStepMs: 10 });
  t.after(() => app.destroy());
  const updates = [];
  app.on('afterFixedUpdate', (dtMs) => updates.push(dtMs));
  app.update(20);
  app.pause();
  app.update(20);
  app.resume();
  app.update(10);
  assert.deepEqual(updates, [10, 10, 10]);
  assert.equal(app.ctx, null);
});

test('mount requests survive an interrupted simulation or draw without updating a stale scene', (t) => {
  for (const phase of ['update', 'draw']) {
    const original = new Scene2D();
    const next = new Scene2D();
    const { app } = fixture(t, original);
    const fail = () => {
      app.mount(next);
      throw new Error('provider failed');
    };
    if (phase === 'draw') original.add(new CustomNode2D({ draw: fail }));
    else original.onUpdate = fail;
    assert.throws(() => app.step(10), /provider failed/);
    assert.equal(app.scene, next);
    app.step(10);
  }
});
