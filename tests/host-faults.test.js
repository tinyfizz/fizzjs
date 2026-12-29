// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from 'fizzjs/core';
import { Rect2D, Scene2D } from 'fizzjs/2d';
import { createInput } from 'fizzjs/input';
import { createWebHost } from 'fizzjs/host/web';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createStorage } from 'fizzjs/storage';
import { createMinigameHost } from '@tinyfizz/fizzjs-host-minigame';
import { createDouyinStationHost, createStationBridgeHost } from '@tinyfizz/fizzjs-host-minigame/douyin-station';

for (const dpr of [2, 3, 3.5]) {
  test('Station bridge keeps device metrics independent of the backing buffer at DPR ' + dpr, (t) => {
    const device = { canvas: createHeadlessHost().canvas, dpr, w: 390 };
    device.canvas.width = 390 * dpr;
    device.canvas.height = 844 * dpr;
    const host = createStationBridgeHost(device, { window: null });
    const app = createApp({ host });
    t.after(() => app.destroy());
    const scene = new Scene2D();
    let taps = 0;
    scene.hud.add(new Rect2D({ x: 300, y: 710, width: 120, height: 140, interactive: true }).onTap(() => taps++));
    app.mount(scene);
    for (const [w, h] of [[390, 844], [844, 390], [390, 844]]) {
      if (device.w !== w) Object.assign(device, { w, h });
      for (let i = 0; i < 4; i++) {
        host.syncLayout();
        assert.deepEqual(host.getViewport(), { width: w, height: h, dpr });
        assert.deepEqual([app.layout.logicalWidth, app.layout.logicalHeight], [w, h]);
        assert.deepEqual([device.canvas.width, device.canvas.height], [w * 2, h * 2]);
      }
      app.render();
      for (const type of ['down', 'up']) host.forwardPointer(type, { x: 360, y: 780 });
    }
    assert.equal(taps, 3);
  });
}

test('Station native surfaces never probe DOM APIs for automatic or supplied canvases', () => {
  for (const supplied of [false, true]) {
    const canvas = {
      get addEventListener() { throw Error('native listener'); },
      get getBoundingClientRect() { throw Error('native bounds'); },
      get clientWidth() { throw Error('native width'); },
      width: 390, height: 844,
    };
    let touch;
    const dy = {
      createCanvas: () => canvas,
      onTouchStart(fn) { touch = fn; },
      offTouchStart(fn) { assert.equal(fn, touch); touch = null; },
    };
    const host = createDouyinStationHost({ dy, window: null, document: null, canvas: supplied ? canvas : undefined });
    assert.equal(host.getViewport().width, 390);
    let count = 0;
    host.onPointer(() => count++);
    touch({ changedTouches: [{ clientX: 12, clientY: 4 }] });
    assert.equal(count, 1);
    host.dispose();
    assert.equal(touch, null);
  }
});

const nativeHosts = [
  ['minigame', (api) => createMinigameHost({ api })],
  ['station', (dy) => createDouyinStationHost({ dy, window: null, document: null })],
];

for (const [name, make] of nativeHosts) {
  test(name + ' unwinds every listener after setup and teardown failures and keeps the first error', () => {
    for (const failure of ['none', 'setup', 'dispose', 'both']) {
      const events = new Map();
      const api = { createCanvas: () => ({}) };
      for (const event of ['TouchStart', 'TouchMove', 'TouchEnd']) {
        api['on' + event] = (callback) => {
          events.set(event, callback);
          if (event === 'TouchEnd' && ['setup', 'both'].includes(failure)) throw Error('setup fault');
        };
        api['off' + event] = (callback) => {
          assert.equal(events.get(event), callback);
          events.delete(event);
          if (event === 'TouchMove' && ['dispose', 'both'].includes(failure)) throw Error('dispose fault');
        };
      }
      if (['setup', 'both'].includes(failure)) assert.throws(() => make(api), /setup fault/);
      else {
        const host = make(api);
        assert.equal(events.size, 3);
        if (failure === 'dispose') assert.throws(() => host.dispose(), /dispose fault/);
        else host.dispose();
        host.dispose();
      }
      assert.equal(events.size, 0);
    }
  });
}

for (const [name, make] of [...nativeHosts, ['bridge', (dy) => createStationBridgeHost({ canvas: {} }, { dy, window: null })]]) {
  test(name + ' preserves empty and escaped saves across instances without crossing namespaces', () => {
    const map = new Map();
    const api = {
      createCanvas: () => ({}),
      getStorageSync: (key) => map.get(key) ?? '',
      setStorageSync: (key, value) => map.set(key, value),
      removeStorageSync: (key) => map.delete(key),
    };
    const writer = make(api);
    const client = (host, namespace) => createStorage(host, { namespace });
    const values = ['', '~', '~hello', '0', 'null', '~~', '{}', '你好'];
    values.forEach((value, i) => client(writer, 'one').set(String(i), value));
    client(writer, 'two').set('0', '');
    writer.dispose();
    const reader = make(api);
    const saved = client(reader, 'one');
    values.forEach((value, i) => assert.equal(saved.get(String(i), 'missing'), value));
    saved.clear();
    assert.equal(saved.get('0', 'missing'), 'missing');
    assert.equal(client(reader, 'two').get('0', 'missing'), '');
    reader.dispose();
  });
}

test('WebHost rolls back the current and preceding bindings when failing midway', () => {
  for (const fail of ['none', 'setup', 'teardown']) {
    const events = new Map();
    const win = {
      addEventListener(name, fn) {
        events.set(name, fn);
        if (name === 'keydown' && fail === 'setup') throw Error('bind fault');
      },
      removeEventListener(name, fn) {
        assert.equal(events.get(name), fn);
        events.delete(name);
        if (name === 'keydown' && fail === 'teardown') throw Error('unbind fault');
      },
    };
    const build = () => createWebHost({ canvas: {}, window: win });
    if (fail === 'setup') assert.throws(build, /bind fault/);
    else {
      const host = build();
      if (fail === 'teardown') assert.throws(() => host.dispose(), /unbind fault/);
      else host.dispose();
      host.dispose();
    }
    assert.equal(events.size, 0);
  }
});

test('input initialization and teardown errors leave no stale subscribers', () => {
  for (const fail of ['none', 'setup', 'teardown']) {
    const listeners = new Set();
    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
    const host = {
      onBlur: subscribe,
      onFocus: subscribe,
      onVisibilityChange: subscribe,
      onKey(fn) {
        if (fail === 'setup') throw Error('setup');
        const off = subscribe(fn);
        return () => { off(); if (fail === 'teardown') throw Error('teardown'); };
      },
    };
    if (fail === 'setup') assert.throws(() => createInput(host), /setup/);
    else {
      const input = createInput(host);
      assert.equal(listeners.size, 4);
      if (fail === 'teardown') assert.throws(() => input.dispose(), /teardown/);
      else input.dispose();
      input.dispose();
    }
    assert.equal(listeners.size, 0);
  }
});

test('focus and visibility independently gate gamepad sampling and held buttons do not retrigger', (t) => {
  const win = new EventTarget();
  const doc = new EventTarget();
  const pad = { connected: true, axes: [1, 0], buttons: [{ pressed: true }] };
  let polls = 0;
  win.navigator = { getGamepads() { polls++; return [pad]; } };
  const host = createWebHost({ canvas: {}, window: win, document: doc });
  const input = createInput(host);
  t.after(() => { input.dispose(); host.dispose(); });
  assert.equal(input.read().confirmJustPressed, true);
  assert.equal(input.read().confirmJustPressed, false);
  win.dispatchEvent(new Event('blur'));
  assert.equal(input.read().x, 0);
  doc.visibilityState = 'hidden';
  doc.dispatchEvent(new Event('visibilitychange'));
  win.dispatchEvent(new Event('focus'));
  assert.equal(input.read().confirm, false);
  assert.equal(polls, 2);
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  const snap = input.read();
  assert.equal(snap.x, 1);
  assert.equal(snap.confirm, true);
  assert.equal(snap.confirmJustPressed, false);
  pad.buttons[0].pressed = false;
  input.read();
  pad.buttons[0].pressed = true;
  assert.equal(input.read().confirmJustPressed, true);
  input.dispose();
  assert.equal(input.read().x, 0);
});

test('gamepad permissions never disable keyboard input', (t) => {
  const win = new EventTarget();
  win.navigator = { getGamepads() { throw new DOMException('denied', 'SecurityError'); } };
  const host = createWebHost({ canvas: {}, window: win });
  const input = createInput(host);
  t.after(() => { input.dispose(); host.dispose(); });
  win.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyD' }));
  assert.equal(input.read().x, 1);
  assert.equal(input.read().gamepadConnected, false);
});

test('native teardown detaches retained callbacks and releases subscriptions without an off method', () => {
  let retained;
  let unsubscribed = 0;
  let reads = 0;
  const api = {
    createCanvas: () => ({}),
    getWindowInfo() { reads++; return { windowWidth: 390, windowHeight: 844 }; },
    onWindowResize(fn) { retained = fn; },
    offWindowResize() { throw Error('refused removal'); },
    onShow() { return { unsubscribe() { unsubscribed++; } }; },
    onHide() { return () => unsubscribed++; },
  };
  const host = createMinigameHost({ api });
  retained();
  assert.equal(reads, 2);
  assert.throws(() => host.dispose(), /refused removal/);
  retained();
  assert.equal(reads, 2);
  assert.equal(unsubscribed, 2);
});

test('Station rollback releases the safe-area subscription after a later setup failure', () => {
  let subscriptions = 0;
  const dy = {
    createCanvas: () => ({}),
    watchSafeArea() {
      subscriptions++;
      return { unsubscribe() { subscriptions--; } };
    },
    onTouchStart() { throw Error('touch setup'); },
  };
  assert.throws(() => createDouyinStationHost({ dy, window: null, document: null }), /touch setup/);
  assert.equal(subscriptions, 0);
});

test('WebHost unwinds a failing ResizeObserver and earlier listeners in reverse order', () => {
  const trace = [];
  const win = {
    addEventListener(name) { trace.push('bind ' + name); },
    removeEventListener(name) { trace.push('remove ' + name); },
    ResizeObserver: class {
      observe() { trace.push('observe'); throw Error('observer failed'); }
      disconnect() { trace.push('disconnect'); }
    },
  };
  assert.throws(() => createWebHost({ window: win, canvas: { nodeType: 1 } }), /observer failed/);
  assert.deepEqual(trace, ['bind resize', 'observe', 'disconnect', 'remove resize']);
});

test('Station prioritizes native input when a container presents a canvas constructor shim', () => {
  class Canvas {
    get addEventListener() { throw Error('no DOM in the native container'); }
  }
  let touch;
  const dy = {
    createCanvas: () => new Canvas(),
    onTouchStart(fn) { touch = fn; },
    offTouchStart() { touch = null; },
  };
  const host = createDouyinStationHost({ dy, window: { HTMLCanvasElement: Canvas }, document: null });
  assert.equal(typeof touch, 'function');
  host.dispose();
  assert.equal(touch, null);
});

for (const [name, make] of [...nativeHosts, ['bridge', (dy) => createStationBridgeHost({ canvas: {} }, { dy, window: null })]]) {
  test(name + ' adopts known 0.8 saves and preserves literal tildes and unrelated keys', (t) => {
    const map = new Map([
      ['level', '17'], ['foreign', '22'], ['demo:name', '~hero'], ['demo:literal', '~~'],
      ['demo:level', '5'], ['demo:new', '1'], ['demo:', '["demo:new"]'], ['other:level', '2'],
    ]);
    const api = {
      createCanvas: () => ({}),
      getStorageSync: (key) => map.get(key) ?? '',
      setStorageSync: (key, value) => map.set(key, value),
      removeStorageSync: (key) => map.delete(key),
    };
    const host = make(api);
    t.after(() => host.dispose());
    assert.equal(createStorage(host).get('level'), null);
    const legacyKeys = ['level', 'level'];
    assert.equal(createStorage(host, { legacyKeys }).getJSON('level'), 17);
    assert.equal(createStorage(host).get('level'), '17');
    createStorage(host).clear();
    assert.equal(createStorage(host, { legacyKeys }).get('level'), null);
    const demo = createStorage(host, { namespace: 'demo', legacyKeys: ['name', 'literal', 'level'] });
    assert.equal(demo.get('name'), '~hero');
    assert.equal(demo.get('literal'), '~~');
    createStorage(host, { namespace: 'demo' }).clear();
    assert.deepEqual([...map], [['foreign', '22'], ['other:level', '2']]);
  });
}
