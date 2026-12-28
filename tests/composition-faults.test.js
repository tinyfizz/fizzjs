// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from 'fizzjs/core';
import { Node2D, Scene2D, Rect2D } from 'fizzjs/2d';
import { createMountScope, createSimulationStep } from 'fizzjs/extensions';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createHitStop, LiquidSurface2D } from '@tinyfizz/fizzjs-effects';
import { Paperdoll2D } from '@tinyfizz/fizzjs-motion';
import { Rig2D, SpringFollow, LookAt2D } from '@tinyfizz/fizzjs-rig';
import { createGame } from '../skills/fizzjs/assets/platform-game/canvas.mjs';
import { createViewGame } from '../skills/fizzjs/assets/platform-game/game.mjs';

const manual = (fixedStepMs = 10) => createApp({ host: {}, renderer: 'none', fixedStepMs });

test('cancel callbacks see a detached node and cannot create cycles or steal a later move', () => {
  for (const action of ['remove', 'reverse', 'move']) {
    const scene = new Scene2D();
    const a = new Node2D({ width: 90, height: 90 });
    const b = new Node2D();
    scene.add(a, b);
    let detached;
    a.onPointerUp(({ cancelled }) => {
      if (!cancelled) return;
      detached = a.parent === null;
      if (action === 'remove') a.remove();
      if (action === 'reverse') a.add(b);
      if (action === 'move') scene.add(a);
    });
    scene.handlePointer('down', 5, 5);
    if (action === 'reverse') assert.throws(() => b.add(a), /cycle/i);
    else b.add(a);
    assert.equal(detached, true);
    assert.ok(a.parent === (action === 'remove' ? b : action === 'move' ? scene : null));
    assert.ok(b.parent === (action === 'reverse' ? a : scene));
    scene.dispose();
  }
});

test('a rejected batch cannot partially commit a node or stale cached child order', () => {
  const s = new Scene2D().add(new Node2D({ zIndex: 2 }), new Node2D({ zIndex: 1 }));
  const c = new Node2D();
  let steps = 0;
  c.onUpdate = () => steps++;
  s.update(1);
  s.getRenderChildren();
  assert.throws(() => s.add(c, s), /cycle/i);
  assert.equal(c.parent, null);
  assert.equal(s.children.length, 2);
  s.add(c);
  s.update(1);
  assert.equal(steps, 1);
  assert.equal(s.getRenderChildren().length, 3);
  s.dispose();
});

test('scene disposal and replacement both close extensions, including late and duplicate ownership', () => {
  for (const mode of ['dispose', 'destroy', 'replace']) {
    const app = createApp({ host: createHeadlessHost(), fixedStepMs: 10 });
    const s = new Scene2D();
    app.mount(s);
    const scope = createMountScope(s);
    const log = [];
    const item = {};
    scope.own(app.on('afterFixedUpdate', () => log.push('stale')), (off) => off());
    scope.own(item, () => log.push('item'));
    scope.own(item, () => log.push('duplicate'));
    s.trackMount(() => s.trackMount(() => log.push('late')));
    if (mode === 'replace') app.replaceScene(null);
    else s[mode]();
    app.advanceTicks(1);
    assert.equal(app.scene, null);
    assert.equal(scope.isCurrent(), false);
    assert.deepEqual(log.sort(), ['item', 'late']);
    app.destroy();
  }
});

test('mounting and unmounting cannot drive an incomplete simulation', () => {
  const app = manual();
  const check = () => {
    for (const drive of [() => app.advanceTicks(1), () => app.update(10), () => app.step(10), app.start]) {
      assert.throws(drive, /clock/);
    }
  };
  app.mount({ onMount: check, onUnmount: check });
  app.mount(null);
  assert.equal(app.tickCount, 0);
  assert.throws(app.start, /clock/);
  app.advanceTicks(1);
  assert.equal(app.tickCount, 1);
  app.destroy();
});

test('secondary cleanup and deferred mount faults preserve the primary error', (t) => {
  const errors = t.mock.method(console, 'error', () => {});
  const app = manual();
  app.mount({ update() {
    app.mount({ onMount() { throw Error('mount'); } });
    throw Error('simulation');
  } });
  assert.throws(() => app.advanceTicks(1), /simulation/);
  assert.equal(app.scene, null);
  app.destroy();
  assert.throws(() => createViewGame({ dispose() { throw Error('cleanup'); } },
    () => { throw Error('webgl'); }), /webgl/);
  assert.equal(errors.mock.callCount(), 2);
});

test('fixed steps at 60 Hz are invariant across live partitions below catch-up limits', () => {
  for (const frames of [20, 30, 40, 60, 100, 120]) {
    const app = manual(1000 / 60);
    for (let i = 0; i < frames; i++) app.update(1000 / frames);
    assert.equal(app.tickCount, 60, String(frames));
    assert.equal(app.droppedMs, 0);
    app.destroy();
  }
  const app = manual(10);
  app.update(9.999999);
  assert.equal(app.tickCount, 0);
  app.update(50.000001);
  assert.equal(app.tickCount, 5);
  assert.equal(app.droppedMs, 10);
  app.destroy();
});

test('hit stop always restores its cap on an exceptional final frame', () => {
  for (const fault of [false, true]) {
    const app = manual(0);
    const stop = createHitStop(app);
    const deltas = [];
    app.mount({ update(dt) {
      deltas.push(dt);
      if (fault && !dt) throw Error('interrupted');
    } });
    stop.trigger(10, 0);
    if (fault) assert.throws(() => app.update(10), /interrupted/);
    else app.update(10);
    assert.equal(app.timeScale, 1);
    stop.dispose();
    app.update(10);
    assert.deepEqual(deltas, [0, 10]);
    app.destroy();
  }
});

test('a mask factory can declare unsupported with null but cannot silently hide faults', () => {
  for (const mode of ['unsupported', 'invalid', 'throw']) {
    const app = createApp({ host: createHeadlessHost() });
    let attempts = 0;
    app.mount(new Scene2D().add(new LiquidSurface2D({ createMask() {
      attempts++;
      if (mode === 'throw') throw Error('mask');
      return mode === 'invalid' ? false : null;
    } })));
    for (let i = 0; i < 2; i++) {
      if (mode === 'unsupported') app.render();
      else assert.throws(app.render, /mask/i);
    }
    assert.equal(attempts, mode === 'unsupported' ? 1 : 2);
    app.destroy();
  }
});

test('subtree cleanup survives extension failure without skipping sibling or ancestor resources', () => {
  for (const fault of [false, true]) {
    const app = createApp({ host: createHeadlessHost() });
    const s = new Scene2D();
    const sibling = new Node2D();
    const node = new LiquidSurface2D({ createMask() {
      return { apply() { return {}; }, dispose() { if (fault) throw Error('release'); } };
    } });
    let released = 0;
    for (const n of [node, sibling, s]) n.track(() => released++);
    app.mount(s.add(sibling, node));
    app.render();
    if (fault) assert.throws(app.destroy, /release/);
    app.destroy();
    assert.equal(released, 3);
    assert.ok(s.destroyed && node.destroyed && sibling.destroyed);
  }
});

test('mixed constraints reset in order and bone detach cannot remove a bone or a foreign node', () => {
  const rig = new Rig2D({ bones: [{ name: 'head' }, { name: 'other' }] });
  const head = rig.getBone('head');
  const other = rig.getBone('other');
  const hat = new Node2D();
  head.attach(hat);
  other.attach(hat);
  assert.equal(head.attachments.length, 0);
  head.detach(hat, { destroy: true });
  assert.ok(!hat.destroyed && hat.parent === other);
  other.detach(hat);
  assert.equal(hat.parent, null);
  assert.ok(other.parent === rig);
  head.attach(hat);
  hat.remove();
  assert.deepEqual(head.attachments, []);
  const spring = rig.use(new SpringFollow(head, { stiffness: 0, damping: 0, inertiaGain: 0 }));
  spring.impulse({ x: 100 });
  rig.use(new LookAt2D(head, { smoothSpeed: 100, maxOffsetX: 8 }).setTarget(260, 0));
  rig.tick(20);
  assert.equal(head.x, 10);
  spring.reset();
  assert.equal(head.x, 8);
  rig.tick(20);
  assert.equal(head.x, 8);
  rig.destroy();
  assert.equal(head.x, 0);
});

test('invalid cross-app transfers leave both paperdoll slots intact', () => {
  const a = createApp({ host: createHeadlessHost() });
  const b = createApp({ host: createHeadlessHost() });
  const source = new Paperdoll2D();
  const dest = new Paperdoll2D();
  a.mount(new Scene2D().add(source));
  b.mount(new Scene2D().add(dest));
  const x = new Node2D();
  const y = new Node2D();
  source.setSlot('hat', x);
  dest.setSlot('hat', y);
  assert.throws(() => dest.setSlot('hat', x, { destroyPrevious: true }), /detach/i);
  assert.ok(source.getSlot('hat') === x && dest.getSlot('hat') === y && !y.destroyed);
  a.destroy();
  b.destroy();
});

test('HUD consumes a gesture before the game command for both legal coordinate shapes', () => {
  for (const xy of [true, false]) {
    const host = createHeadlessHost({ width: 96, height: 96 });
    const register = host.onPointer;
    host.onPointer = (fn) => register((event) => fn(xy
      ? { type: event.type, x: event.clientX, y: event.clientY } : event));
    const game = createGame(host);
    let taps = 0;
    const hit = new Rect2D({ x: 30, y: 30, width: 36, height: 36 }).onTap(() => taps++);
    game.app.scene.hud.add(hit);
    game.frame(0);
    host.simulateTap(48, 48);
    assert.equal(taps, 1);
    assert.equal(game.state.chosen, -1);
    hit.remove();
    host.simulateTap(48, 48);
    assert.equal(game.state.chosen, 1);
    game.dispose();
  }
});

test('a gameplay command, physics and score resolve in one tick before recording', () => {
  const run = (frames, inSeconds) => {
    const app = manual();
    const history = [];
    let x = 0, velocity, command, score;
    const world = inSeconds ? (seconds) => { x += velocity * seconds * 1000; }
      : (ms) => { x += velocity * ms; };
    app.mount({ update: createSimulationStep({
      present: () => history.push([x, score]),
      resolve: () => { score = x >= 30; },
      physics: (dtMs) => world(inSeconds ? dtMs / 1000 : dtMs),
      decide: () => { velocity = command; },
      input: () => { command = app.tickCount; },
    }) });
    app.on('afterFixedUpdate', () => history.push(score));
    for (const ms of frames) app.update(ms);
    app.destroy();
    return history;
  };
  const expected = [[10, false], false, [30, true], true, [60, true], true];
  assert.deepEqual(run([10, 10, 10], false), expected);
  assert.deepEqual(run([5, 25], true), expected);
  assert.throws(() => createSimulationStep({ collide() {} }), /phase/);
  assert.throws(() => createSimulationStep({ physics: 2 }), /phase/);
  assert.throws(() => createSimulationStep({ decide: async () => {} })(1), /synchronous/);
  let resolved = false;
  assert.throws(() => createSimulationStep({
    physics() { throw Error('provider'); }, resolve() { resolved = true; },
  })(10), /provider/);
  assert.equal(resolved, false);
});

test('late worker and WASM results cannot outlive a remounted scene', async () => {
  const app = manual();
  const scene = {};
  app.mount(scene);
  const lifetime = createMountScope(scene);
  const late = WebAssembly.instantiate(Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0));
  const releases = [];
  const worker = { terminate() { releases.push('worker'); } };
  lifetime.own(worker, (value) => value.terminate());
  app.mount(null);
  app.mount(scene);
  const { instance } = await late;
  const result = lifetime.own(instance, (value) => {
    assert.equal(value, instance);
    releases.push('wasm');
  });
  assert.equal(result, null);
  assert.ok(createMountScope(scene).isCurrent());
  app.destroy();
  assert.deepEqual(releases, ['worker', 'wasm']);
});

test('release callbacks cannot recursively register themselves or suppress the first error', (t) => {
  const app = manual();
  const errors = [];
  t.mock.method(console, 'error', (...args) => errors.push(args.at(-1).message));
  app.mount({ update() { throw Error('step'); } });
  app.on('tickEnd', () => { throw Error('end'); });
  assert.throws(() => app.update(10), /step/);
  const log = [];
  function close() {
    log.push('self');
    if (log.length < 4) app.track(close);
    app.track(() => log.push('late'));
  }
  app.track(close);
  app.destroy();
  assert.deepEqual(log, ['self', 'late']);
  assert.deepEqual(errors, ['end']);
});

test('a faulty tickEnd observer cannot delay another owner’s cleanup by one frame', () => {
  const app = manual();
  const deltas = [];
  app.mount({ update(dt) { deltas.push(dt); } });
  app.once('tickEnd', () => { throw Error('observer'); });
  const stop = app.track(createHitStop(app));
  stop.trigger(10, 0);
  assert.throws(() => app.update(10), /observer/);
  assert.equal(app.timeScale, 1);
  app.update(10);
  assert.deepEqual(deltas, [10]);
  app.destroy();
});

test('invalid hit stop hosts fail before registration or mutation', () => {
  const host = { timeScale: 1, on() { assert.fail('must not subscribe'); } };
  assert.throws(() => createHitStop(host), /setTimeScaleLimit/);
  assert.equal(host.timeScale, 1);
});

test('hit stop rolls back partial subscriptions and can retry with the same controller', (t) => {
  const errors = t.mock.method(console, 'error', () => {});
  let fail = true;
  const active = new Set();
  const app = {
    baseTimeScale: 1, setTimeScaleLimit() {},
    on(type, fn) {
      if (fail && type === 'tickEnd') throw Error('subscription');
      active.add(fn);
      return () => {
        active.delete(fn);
        if (fail) throw Error('cleanup');
      };
    },
  };
  const stop = createHitStop(app);
  assert.throws(() => stop.trigger(), /subscription/);
  assert.equal(errors.mock.callCount(), 1);
  assert.equal(active.size, 0);
  assert.equal(stop.active, false);
  fail = false;
  stop.trigger();
  assert.equal(active.size, 2);
  stop.dispose();
  assert.equal(active.size, 0);
});
