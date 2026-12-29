// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp, createRng } from 'fizzjs/core';
import { Node2D, Scene2D } from 'fizzjs/2d';
import { createMountScope } from 'fizzjs/extensions';
import { ParticlePool } from 'fizzjs/juice';
import { createInput } from 'fizzjs/input';
import { createWebHost } from 'fizzjs/host/web';
import { createHeadlessHost, tapNode } from 'fizzjs/host/headless';
import { createStorage, createMemoryStorage } from 'fizzjs/storage';
import { createDouyinStationHost } from '@tinyfizz/fizzjs-host-minigame/douyin-station';
import { createMinigameHost } from '@tinyfizz/fizzjs-host-minigame';
import { createHitStop, SpriteParticlePool } from '@tinyfizz/fizzjs-effects';
import { Rig2D, LookAt2D, Bone2D } from '@tinyfizz/fizzjs-rig';
import { createGameScene } from '../skills/fizzjs/assets/templates/character.mjs';

function make(t, options = {}) {
  const app = createApp({ host: createHeadlessHost(), fixedStepMs: 10, seed: 42, ...options });
  t.after(() => app.destroy());
  return app;
}

test('presentation and particle quality cannot change the character game or subsequent rolls', (t) => {
  const play = (rig, count, Pool = ParticlePool, renderer = '2d') => {
    const app = make(t, { renderer });
    const game = createGameScene(app);
    app.mount(game.scene);
    app.render();
    if (!rig) game.rig.remove();
    const pool = new Pool();
    game.scene.add(pool);
    if (count) pool.burst({ count });
    const history = [];
    app.on('afterFixedUpdate', () => history.push(game.snapshot()));
    app.advanceTicks(600);
    for (const action of game.snapshot().sequence) tapNode(app, game.buttons[['Jump', 'Blink', 'Wag'].indexOf(action)]);
    assert.equal(game.snapshot().round, 2);
    return [history, game.snapshot(), app.rng.next()];
  };
  const control = play(false, 0);
  assert.deepEqual(play(true, 0), control);
  assert.deepEqual(play(true, 40), control);
  assert.deepEqual(play(true, 40, SpriteParticlePool), control);
  assert.deepEqual(play(true, 40, SpriteParticlePool, 'none'), control);
  const rng = createRng(42);
  const roll = rng.fork('fx').next();
  rng.next();
  assert.equal(roll, rng.fork('fx').next());
  assert.notEqual(roll, rng.fork('other').next());
  rng.reseed(43);
  assert.notEqual(roll, rng.fork('fx').next());
});

test('zero handles, late callbacks, mixed drivers and visibility cannot duplicate simulation', (t) => {
  const host = createHeadlessHost();
  const frames = new Map();
  let id = 0;
  host.requestFrame = (fn) => { frames.set(id, fn); return id++; };
  host.cancelFrame = (key) => frames.delete(key);
  const app = make(t, { host });
  host.setVisible(false);
  app.start();
  assert.equal(app.isPaused, true);
  app.pause();
  host.setVisible(true);
  assert.equal(app.isPaused, true);
  app.resume();
  const old = frames.get(0);
  app.stop();
  assert.equal(frames.size, 0);
  app.start();
  old(10);
  assert.equal(frames.size, 1);
  for (const act of [() => app.update(10), () => app.step(10), () => app.advanceTicks(1)]) {
    assert.throws(act, /clock|driver|running/);
  }
  assert.equal(app.tickCount, 0);
});

test('invalid times never poison the accumulator and strict replay ignores live catch-up limits', (t) => {
  for (const value of [NaN, Infinity, -1]) {
    assert.throws(() => make(t, { fixedStepMs: value }));
    assert.throws(() => make(t, { timeScale: value }));
  }
  const app = make(t, { renderer: 'none', host: {} });
  for (const value of [NaN, Infinity, -1]) {
    assert.throws(() => app.update(value));
    assert.throws(() => { app.timeScale = value; });
    assert.throws(() => app.advanceTicks(value));
  }
  let elapsed = 0;
  app.mount({ update(dtMs) { elapsed += dtMs; } });
  app.update(100);
  assert.equal(app.tickCount, 5);
  assert.equal(app.droppedMs, 50);
  app.advanceTicks(50);
  assert.equal(elapsed, 550);
  assert.throws(() => make(t, { fixedStepMs: 0 }).advanceTicks(1));
});

test('hit stop preserves gameplay scale changes', (t) => {
  const app = make(t);
  app.track(createHitStop(app)).trigger(20, 0);
  app.timeScale = 0.5;
  app.update(20);
  assert.equal(app.timeScale, 0.5);
  app.update(20);
  assert.equal(app.tickCount, 1);
});

test('host registration unwinds and ownership conflicts are rejected before detaching', (t) => {
  let listeners = 0;
  const host = createHeadlessHost();
  host.onResize = () => { listeners++; return () => listeners--; };
  host.onPointer = () => { throw Error('bind failed'); };
  assert.throws(() => make(t, { host }), /bind failed/);
  assert.equal(listeners, 0);
  const a = make(t);
  assert.throws(() => make(t, { host: a.host }), /host/i);
  const b = make(t);
  const s = new Scene2D();
  const other = new Scene2D();
  a.mount(s);
  b.mount(other);
  assert.throws(() => b.replaceScene(s));
  assert.equal(b.scene, other);
  assert.equal(other.destroyed, false);
  a.mount(null);
  b.mount(s);
  assert.equal(s.app, b);
});

test('mount rollback invalidates even custom scene lifetimes, preserving setup errors', (t) => {
  const app = make(t);
  const log = [];
  const errors = t.mock.method(console, 'error', () => {});
  let scope;
  const scene = {
    onMount() {
      scope = createMountScope(scene);
      scope.own('resource', (x) => log.push(x));
      throw Error('setup');
    },
    onUnmount() { throw Error('cleanup'); },
  };
  assert.throws(() => app.mount(scene), /setup/);
  assert.equal(app.scene, null);
  assert.equal(errors.mock.calls[0].arguments[1].message, 'cleanup');
  assert.equal(scope.isCurrent(), false);
  assert.equal(scope.own('late', (x) => log.push(x)), null);
  assert.deepEqual(log, ['resource', 'late']);
  const next = new Scene2D();
  app.mount(next);
  next.trackMount(() => log.push('released'));
  next.cancelPointers = () => { throw Error('pointer'); };
  assert.throws(() => app.mount(null), /pointer/);
  assert.equal(next.app, null);
  assert.equal(log.at(-1), 'released');
});

test('tree mutations cannot introduce cycles, stale taps or double updates', (t) => {
  const app = make(t, { host: createHeadlessHost({ width: 720, height: 1560 }) });
  const s = new Scene2D();
  const a = new Node2D(), b = new Node2D();
  const child = new Node2D({ width: 100, height: 100, x: 360, y: 780, anchor: 'center' });
  let taps = 0, updates = 0;
  child.onTap(() => taps++);
  app.mount(s.add(a.add(child), b));
  assert.throws(() => child.add(a));
  assert.throws(() => a.add(a));
  const other = new Scene2D();
  make(t).mount(other);
  assert.throws(() => other.add(child));
  app.render();
  app.host.simulatePointer('down', 360, 780);
  a.clear().add(child);
  app.host.simulatePointer('up', 360, 780);
  assert.equal(taps, 0);
  app.host.simulateTap(360, 780);
  assert.equal(taps, 1);
  child.onUpdate = () => { if (++updates === 1) b.add(child); };
  app.update(10);
  assert.equal(updates, 1);
  app.update(10);
  assert.equal(updates, 2);
});

test('rig detachment inside pose does not double offset or share controller ownership', () => {
  const rig = new Rig2D(), other = new Rig2D(), bone = new Bone2D();
  const dummy = rig.use({ update() {} });
  assert.throws(() => other.use(dummy));
  let index = 0;
  rig.use({ phase: 'pose', update() { if (++index === 2) rig.unuse(dummy); } });
  for (let i = 0; i < 2; i++) rig.use(new LookAt2D(bone, { smoothSpeed: 100, maxOffsetX: 8 }).setTarget(260, 0));
  for (let i = 0; i < 4; i++) { rig.tick(20); assert.equal(bone.x, 16); }
  other.use(dummy);
  rig.destroy();
  other.destroy();
  assert.equal(bone.x, 0);
});

test('namespaced saves survive client reconstruction and surface failed writes without clearing other games', () => {
  const storage = createMemoryStorage();
  storage.setItem('foreign', 'keep');
  const client = () => createStorage({ storage }, { namespace: 'sample' });
  client().set('score', 42);
  assert.equal(client().get('score'), '42');
  client().clear();
  assert.equal(client().get('score'), null);
  createStorage({ storage }).clear();
  assert.equal(storage.getItem('foreign'), 'keep');
  storage.setItem = () => { throw Error('quota'); };
  assert.throws(() => client().setJSON('save', {}), /quota/);
  assert.equal(createStorage(null).temporary, true);
});

test('focus loss clears held input and keyboard ownership can be disabled', (t) => {
  const app = make(t);
  const input = app.track(createInput(app.host));
  app.host.simulateKey('down', 'KeyD');
  assert.equal(input.read().x, 1);
  app.host.setVisible(false);
  app.host.setVisible(true);
  assert.equal(input.read().x, 0);
  const win = new EventTarget();
  const host = createWebHost({ canvas: {}, window: win, keyboardInput: false });
  let keys = 0;
  host.onKey(() => keys++);
  win.dispatchEvent(new Event('keydown'));
  assert.equal(keys, 0);
  host.dispose();
});

test('fixed replay observes only simulation events and rejects nested drivers', (t) => {
  const app = make(t, { renderer: 'none', host: {}, timeScale: 0 });
  const events = [];
  for (const name of ['beforeTick', 'afterUpdate', 'afterFixedUpdate']) {
    app.on(name, (dtMs) => events.push([name, dtMs]));
  }
  app.mount({ update() {
    events.push(['step', app.tickCount]);
    assert.throws(() => app.update(10), /clock/);
  } });
  app.advanceTicks(2);
  assert.deepEqual(events, [['step', 1], ['afterFixedUpdate', 10], ['step', 2], ['afterFixedUpdate', 10]]);
  app.update(10);
  assert.deepEqual(events.slice(4), [['beforeTick', 10], ['afterUpdate', 0]]);
  assert.throws(() => app.mount(123), /scene/);
  assert.ok(app.scene);
});

test('minigame storage rejects foreign index entries and reports quota errors', (t) => {
  const map = new Map([['other:score', '10']]);
  const api = {
    createCanvas: () => ({}),
    getStorageSync: (key) => map.get(key),
    setStorageSync: (key, value) => map.set(key, value),
    removeStorageSync: (key) => map.delete(key),
  };
  const host = createMinigameHost({ api });
  t.after(() => host.dispose());
  const client = () => createStorage(host, { namespace: 'game' });
  assert.equal(client().temporary, false);
  client().set('score', '7');
  client().clear();
  assert.deepEqual([...map.keys()], ['other:score']);
  map.set('game:', '["other:score"]');
  assert.throws(() => client().clear(), /index/);
  assert.equal(map.get('other:score'), '10');
  map.delete('game:');
  api.setStorageSync = () => { throw Error('quota'); };
  assert.throws(() => client().set('score', '9'), /quota/);
});

test('WebHost releases keyboard state when focus moves away', (t) => {
  const win = new EventTarget();
  const host = createWebHost({ canvas: {}, window: win });
  const input = createInput(host);
  t.after(() => { input.dispose(); host.dispose(); });
  win.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyD', key: 'd' }));
  assert.equal(input.read().x, 1);
  win.dispatchEvent(new Event('blur'));
  assert.equal(input.read().x, 0);
});

test('station input uses native touch without probing DOM APIs on a host surface', (t) => {
  let onStart;
  const canvas = {
    get addEventListener() { throw Error('unsupported listener'); },
    get getBoundingClientRect() { throw Error('unsupported bounds'); },
  };
  const dy = {
    createCanvas: () => canvas,
    onTouchStart(fn) { onStart = fn; },
    offTouchStart(fn) { assert.equal(fn, onStart); onStart = null; },
  };
  const host = createDouyinStationHost({ dy, window: null, document: null });
  t.after(() => host.dispose());
  const events = [];
  host.onPointer((event) => events.push(event));
  onStart({ changedTouches: [{ identifier: 5, clientX: 23, clientY: 46 }] });
  assert.deepEqual(events, [{ type: 'down', id: 5, clientX: 23, clientY: 46 }]);
  host.dispose();
  assert.equal(onStart, null);
});

test('legacy import validates first, retries failed copies and never overwrites a newer save', () => {
  const storage = createMemoryStorage();
  storage.setItem('score', '17');
  const read = (...legacyKeys) => createStorage({ storage }, { legacyKeys });
  assert.throws(() => read('score', 'other:score'), /legacy/i);
  assert.equal(storage.getItem('score'), '17');
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === 'fizzjs:score') throw Error('quota');
    write(key, value);
  };
  assert.throws(() => read('score'), /quota/);
  assert.equal(storage.getItem('score'), '17');
  storage.setItem = write;
  assert.equal(read('score').getJSON('score'), 17);
  storage.setItem('score', 'old');
  read().set('score', '');
  assert.equal(read('score').get('score'), '');
  assert.equal(read().getJSON('missing', undefined), null);
});

test('enumerable storage imports only explicitly listed legacy keys', () => {
  const data = new Map([['farm', '{"trees":3}'], ['another', 'keep']]);
  const storage = {
    get length() { return data.size; },
    key: (index) => [...data.keys()][index],
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
  const store = createStorage({ storage }, { legacyKeys: ['farm'] });
  assert.deepEqual(store.getJSON('farm'), { trees: 3 });
  store.clear();
  assert.deepEqual([...data], [['another', 'keep']]);
});
