// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp, SafeLayout, TimerManager, TweenManager } from 'fizzjs/core';
import { Button2D, Circle2D, Grid2D, NineSlice, Node2D, SafeBox2D, Scene2D, Stack2D, Text2D } from 'fizzjs/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { IconButton2D } from 'fizzjs/ui';
import { createHitStop } from '@tinyfizz/fizzjs-effects';

test('manual clock ownership also applies to zero ticks and pause preserves accumulated steps', () => {
  const app = createApp({ host: createHeadlessHost(), fixedStepMs: 10 });
  app.once('afterFixedUpdate', app.pause);
  app.update(40);
  assert.equal(app.droppedMs, 0);
  app.resume();
  app.update(0);
  assert.equal(app.tickCount, 4);
  app.start();
  assert.throws(() => app.advanceTicks(0), /busy/);
  app.destroy();
});

test('invalid dimensions cannot enter the layout transform', () => {
  for (const size of [0, -1, NaN, Infinity]) {
    assert.throws(() => new SafeLayout(size, 20), RangeError);
    assert.throws(() => new SafeLayout(20, size), RangeError);
  }
});

test('invalid schedules and deltas cannot corrupt subsequent updates', () => {
  const tweens = new TweenManager();
  const timers = new TimerManager();
  const target = { x: 0 };
  assert.equal(timers.every(1, assert.fail, NaN).active, false);
  assert.equal(tweens.to(target, { x: 1 }, NaN).active, false);
  tweens.to(target, { x: 10 }, 10);
  let fired = 0;
  timers.after(10, () => fired++);
  for (const dt of [NaN, Infinity, undefined, 10]) {
    timers.update(dt);
    tweens.update(dt);
  }
  assert.equal(target.x, 10);
  assert.equal(fired, 1);
});

for (const direction of ['row', 'column', 'overlay']) {
  test(direction + ' stretch measures flex text at the assigned width and keeps the allocated box', () => {
    const ctx = createHeadlessHost().canvas.getContext('2d');
    const text = new Text2D({ text: 'abcdefghijklmnopqrstuvwxyz', fontSize: 16, flex: 1, wrap: true });
    const box = new Stack2D({ direction, align: 'stretch', width: 51, height: 160 }).add(text);
    box.updateLayout(ctx);
    text._drawSelf(ctx);
    assert.ok(text.lines.length > 1);
    assert.deepEqual([text.width, text.height], [51, 160]);
  });
}

test('text keeps the last width across implicit measurements and accepts an explicit reset', () => {
  const text = new Text2D({ text: 'abcdefghijklmno', fontSize: 16, wrap: true });
  text._measure(null, 35);
  text._measure(null);
  text.text += 'p';
  text._measure(null);
  assert.ok(text.lines.length > 1);
  text._measure(null, 0);
  assert.equal(text.lines.length, 1);
});

test('auto grid retains column widths, while an assigned width makes equal tracks', () => {
  const left = new Node2D({ width: 20, height: 10 });
  const right = new Node2D({ width: 100, height: 10 });
  const grid = new Grid2D({ columns: 2, gap: 5 }).add(left, right);
  grid.updateLayout();
  assert.deepEqual([grid.width, left.width, right.x, right.width], [125, 20, 25, 100]);
  new Stack2D({ width: 205, align: 'stretch' }).add(grid).updateLayout();
  assert.deepEqual([left.width, right.width], [100, 100]);
});

test('reused pointer id cancels the original target even when the new down misses', () => {
  const scene = new Scene2D();
  const button = new Button2D({ x: 60, y: 30, width: 100, height: 50 });
  scene.add(button);
  const ups = [];
  button.onPointerUp((evt) => ups.push(evt.cancelled));
  scene.handlePointer('down', 60, 30, 4);
  scene.handlePointer('down', 800, 800, 4);
  assert.deepEqual(ups, [true]);
  assert.equal(button._pressed, false);
});

test('pointer callbacks can unsubscribe themselves without skipping the next listener', () => {
  const scene = new Scene2D();
  const node = new Node2D({ width: 100, height: 100 });
  scene.add(node);
  const calls = [];
  for (const name of ['PointerDown', 'Drag', 'Swipe', 'PointerUp', 'Tap']) {
    const remove = () => node['off' + name](remove);
    node['on' + name](remove)['on' + name](() => calls.push(name));
  }
  scene.handlePointer('down', 1, 1);
  scene.handlePointer('up', 1, 1);
  scene.handlePointer('down', 1, 1);
  scene.handlePointer('up', 50, 1);
  assert.deepEqual(calls, ['PointerDown', 'PointerUp', 'Tap', 'PointerDown', 'Swipe', 'Drag', 'PointerUp']);
});

test('tap requires a visible attached target after the up handler', () => {
  for (const change of [(node) => node.remove(), (node) => { node.visible = false; }]) {
    const scene = new Scene2D();
    const parent = new Node2D();
    const node = new Node2D({ width: 20, height: 20 });
    scene.add(parent.add(node.onPointerUp(() => change(parent)).onTap(assert.fail)));
    scene.handlePointer('down', 2, 2);
    scene.handlePointer('up', 2, 2);
  }
});

test('circle radius matches drawn geometry after stretch, including zero', () => {
  assert.equal(new Circle2D({ radius: 0 }).radius, 0);
  const circle = new Circle2D({ radius: 12 });
  new Stack2D({ width: 10, align: 'stretch' }).add(circle).updateLayout();
  assert.equal(circle.radius, 5);
});

test('nine slice never samples outside small images', () => {
  let area = 0;
  new NineSlice({ texture: { width: 6, height: 4 }, width: 30, height: 20 })._drawSelf({
    drawImage(img, x, y, w, h, dx, dy, width, height) {
      assert.ok(x >= 0 && y >= 0 && x + w <= img.width && y + h <= img.height);
      area += width * height;
    },
  });
  assert.equal(area, 30 * 20);
});

test('clean safe boxes and button badges reuse measurements until their inputs change', () => {
  const layout = new SafeLayout(300, 300);
  const ctx = createHeadlessHost().canvas.getContext('2d');
  let reads = 0;
  const measure = ctx.measureText.bind(ctx);
  ctx.measureText = (value) => { reads++; return measure(value); };
  const resolve = layout.getSafeRect.bind(layout);
  layout.getSafeRect = () => { reads++; return resolve(); };
  const button = new Button2D({ trailingBadge: 'A' });
  const box = new SafeBox2D().add(button);
  box.updateLayout(ctx, layout);
  button._drawSelf(ctx);
  reads = 0;
  box.updateLayout(ctx, layout);
  button._drawSelf(ctx);
  assert.equal(reads, 0);
  layout.updateSafeArea({ safeArea: { left: 10, top: 0, right: 300, bottom: 300 } });
  box.updateLayout(ctx, layout);
  assert.equal(box.x, 10);
  button.trailingBadge = 'Longer';
  button._drawSelf(ctx);
  assert.ok(reads >= 2);
});

test('reusing a pointer on a parent leaves a different pointer on its child active', () => {
  const scene = new Scene2D();
  const a = new Node2D({ width: 100, height: 100 });
  const b = new Node2D({ x: 50, width: 50, height: 100 });
  const log = [];
  scene.add(a.add(b));
  a.onPointerUp((event) => log.push(['parent', event.cancelled]));
  b.onPointerUp((event) => log.push(['child', event.cancelled]));
  scene.handlePointer('down', 1, 1, 1);
  scene.handlePointer('down', 60, 1, 2);
  scene.handlePointer('down', 60, 1, 1);
  scene.handlePointer('up', 60, 1, 2);
  assert.deepEqual(log, [['parent', true], ['child', undefined]]);
});

test('flex text with an initial width uses the final width for wrapping', () => {
  const text = new Text2D({ width: 500, text: 'abcdefghijklmnopqrstuvwxyz', flex: 1, wrap: true });
  const box = new Stack2D({ direction: 'row', width: 60, height: 200, align: 'stretch' }).add(text);
  box.updateLayout();
  assert.equal(text.width, 60);
  assert.ok(text.lines.length > 1);
});

test('zero effective time scale defers queued ticks until the freeze ends', (t) => {
  const app = createApp({ host: createHeadlessHost(), fixedStepMs: 10 });
  t.after(() => app.destroy());
  const stop = createHitStop(app);
  app.once('afterFixedUpdate', app.pause);
  app.update(40);
  stop.trigger(100, 0);
  app.resume();
  app.update(10);
  assert.equal(app.tickCount, 1);
  assert.equal(stop.remainingMs, 90);
  app.update(90);
  assert.equal(app.tickCount, 1);
  assert.equal(app.droppedMs, 0);
  app.update(0);
  assert.equal(app.tickCount, 4);
});

for (const mode of ['pause', 'unsafe']) {
  test('reused down releases only its previous owner on ' + mode, (t) => {
    const host = createHeadlessHost({ width: 300, height: 300 });
    const app = createApp({ host, designWidth: 300, designHeight: 300 });
    t.after(() => app.destroy());
    app.layout.updateSafeArea({ safeArea: { left: 0, top: 50, right: 300, bottom: 300 } });
    const scene = new Scene2D();
    const log = [];
    const old = new Button2D({ x: 50, y: 60, width: 60, height: 30 });
    const next = new Button2D({ x: 150, y: 60, width: 60, height: 30 });
    old.onPointerUp((event) => {
      log.push(event.cancelled ? 'cancel' : 'up');
      if (mode === 'pause') app.pause();
    }).onTap(() => log.push('stale'));
    next.onPointerDown(() => log.push('down')).onTap(() => log.push('tap'));
    app.mount(scene.add(old, next));
    host.simulatePointer('down', 50, 55, 1);
    for (const type of ['down', 'up']) {
      if (mode === 'pause') host.simulatePointer(type, 150, 55, 1);
      else host.simulatePointer(type, 50, 49, 1);
    }
    assert.deepEqual(log, ['cancel']);
    app.resume();
    host.simulateTap(150, 60, 2);
    assert.deepEqual(log, ['cancel', 'down', 'tap']);
  });
}

test('nested stretch reflows text before allocating the remaining column height', () => {
  const text = new Text2D({ text: 'abcdefghijklmnopqrstuvwxyz', fontSize: 16, wrap: true });
  const header = new Stack2D({ width: 500 }).add(text);
  const body = new Node2D({ flex: 1 });
  const box = new Stack2D({ width: 500, height: 200, align: 'stretch' }).add(header, body);
  for (const width of [500, 80, 500]) {
    box.width = width;
    box.updateLayout();
    assert.equal(header.height, text.height);
    assert.equal(body.y, text.height);
    assert.equal(body.y + body.height, 200);
  }
});

for (const Type of [Button2D, IconButton2D]) {
  test(Type.name + ' invalidates cached metrics when the same font finishes loading', () => {
    let width = 30;
    const ctx = { measureText: (text) => ({ width: text === 'notice' ? width : 10 }) };
    const create = () => new Type({ title: 'notice', trailingBadge: 'notice' }).updateLayout(ctx);
    const node = create();
    const initial = node.width;
    width = 180;
    node.markLayoutDirty();
    node.updateLayout(ctx);
    assert.ok(node.width > initial);
    assert.equal(node.width, create().width);
  });
}

test('a freeze triggered within a live tick suspends catch-up without discarding time', (t) => {
  const app = createApp({ host: createHeadlessHost(), fixedStepMs: 10 });
  t.after(() => app.destroy());
  app.once('afterFixedUpdate', () => { app.timeScale = 0; });
  app.update(30);
  assert.equal(app.tickCount, 1);
  app.timeScale = 1;
  app.update(0);
  assert.equal(app.tickCount, 3);
});

test('host cancellation keeps final pointer coordinates without dispatching a drag', () => {
  const scene = new Scene2D();
  const node = new Node2D({ width: 100, height: 100 });
  const points = [];
  scene.add(node.onDrag(assert.fail).onPointerUp((e) => points.push([e.x, e.y, e.immediate])));
  scene.handlePointer('down', 20, 30, 7);
  scene.handlePointer('cancel', 25, 40, 7);
  assert.deepEqual(points, [[25, 40, true]]);
});

test('non-finite timer delays do not schedule work, including before minimum clamping', () => {
  const timers = new TimerManager();
  for (const delay of [NaN, Infinity, -Infinity]) {
    assert.equal(timers.after(delay, assert.fail).active, false);
    assert.equal(timers.every(delay, assert.fail).active, false);
  }
  assert.equal(timers.count, 0);
  let calls = 0;
  timers.after(-1, () => calls++);
  timers.every(0, () => calls++);
  timers.update(2);
  assert.equal(calls, 3);
});

for (const direction of ['column', 'overlay', 'grid']) {
  test(direction + ' stretch reflows explicit text even when the parent constraint stays fixed', () => {
    for (const wrap of [true, false]) {
      const props = { text: 'aabbccddeeff', fontSize: 20, wrap };
      const label = new Text2D({ ...props, width: 200 });
      const expected = new Text2D({ ...props, width: 80 }).updateLayout();
      const box = direction === 'grid'
        ? new Grid2D({ columns: 1, width: 80, justify: 'center' })
        : new Stack2D({ direction, width: 80, align: 'center' });
      box.add(label).updateLayout();
      assert.equal(label.height, 25);
      if (direction === 'grid') box.justify = 'stretch';
      else box.align = 'stretch';
      box.updateLayout();
      assert.deepEqual(label.lines, expected.lines);
      assert.equal(label.height, expected.height);
      assert.equal(box.height, expected.height);
    }
  });
}

test('safe boxes refresh mutable layout providers without a revision counter', () => {
  let left = 0;
  const layout = { getSafeRect: () => ({ left, top: 0, width: 200 - left, height: 100 }) };
  const box = new SafeBox2D().updateLayout(null, layout);
  left = 25;
  box.updateLayout(null, layout);
  assert.deepEqual([box.x, box.width], [25, 175]);
});

test('auto-width stacks propagate assigned widths before allocating sibling space', () => {
  for (const direction of ['column', 'overlay']) {
    const label = new Text2D({ width: 200, text: 'aabbccddeeff', fontSize: 20, wrap: true });
    const header = new Stack2D({ direction, align: 'stretch' }).add(label);
    const body = new Node2D({ flex: 1 });
    const box = new Stack2D({ height: 200, align: 'stretch' }).add(header, body);
    for (const width of [200, 80, 200]) {
      box.width = width;
      box.updateLayout();
      assert.equal(label.height, width === 80 ? 50 : 25);
      assert.equal(header.height, label.height);
      assert.equal(body.y, label.height);
      assert.equal(body.y + body.height, 200);
    }
  }
});

test('empty labels clear measured lines while retaining explicit dimensions', () => {
  for (const wrap of [true, false]) {
    for (const width of [0, 80]) {
      const label = new Text2D({ text: 'abc', width, wrap }).updateLayout();
      label.text = '';
      label.updateLayout();
      assert.deepEqual([label.lines, label.width, label.height], [[], width, 0]);
      label.text = 'abc';
      label.updateLayout();
      assert.deepEqual(label.lines, ['abc']);
    }
  }
});

test('a flex row measures wrapped text before positioning its siblings', () => {
  const label = new Text2D({ text: 'abcdefghijklmnopqrstuvwxyz', fontSize: 20, flex: 1, wrap: true, margin: [2, 5] });
  const row = new Stack2D({ direction: 'row', gap: 10, padding: 5 }).add(new Node2D({ width: 30 }), label);
  const below = new Node2D({ height: 20 });
  const root = new Stack2D({ align: 'stretch' }).add(row, below);
  for (const width of [400, 140, 400]) {
    root.width = width;
    root.updateLayout();
    assert.equal(label.width, width - 60);
    assert.equal(label.height, width === 140 ? 100 : 25);
    assert.equal(row.height, label.height + 14);
    assert.equal(below.y, row.height);
  }
});

test('a grid preserves the height assigned by a flex or overlay parent', () => {
  for (const direction of ['column', 'overlay']) {
    const grid = new Grid2D({ columns: 1, flex: 1, anchor: 'center' }).add(new Node2D({ width: 20, height: 10 }));
    new Stack2D({ direction, width: 100, height: 100, align: 'stretch' }).add(grid).updateLayout();
    assert.deepEqual([grid.height, grid.y], [100, 50]);
  }
});

test('release handlers cannot tap a disabled or invisible target', () => {
  for (const change of [(node) => { node.disabled = true; }, (node) => { node.alpha = 0; }, (node) => { node.scaleX = 0; }]) {
    const scene = new Scene2D();
    const button = new Button2D({ width: 100, height: 50 });
    scene.add(button.onPointerUp(() => change(button)).onTap(assert.fail));
    scene.handlePointer('down', 0, 0);
    scene.handlePointer('up', 0, 0);
  }
});

test('icon button content and typography changes resize the enclosing layout', () => {
  const button = new IconButton2D({ title: 'Play' });
  const box = new Stack2D().add(button).updateLayout();
  for (const [key, value] of [['title', 'Play again'], ['fontSize', 32], ['icon', 'play'], ['iconSize', 56]]) {
    const before = box.width;
    button[key] = value;
    box.updateLayout();
    assert.ok(box.width > before, key);
  }
  const before = box.height;
  button.subtitle = 'Level one';
  button.iconSize = 140;
  box.updateLayout();
  assert.ok(box.height >= 140);
  button.iconSize = 56;
  button.subtitleFontSize = 48;
  box.updateLayout();
  assert.ok(box.height > before);
});

test('width clamps remeasure automatic container heights before placing siblings', () => {
  class CustomStack extends Stack2D {
    _measure(ctx, maxWidth) { return super._measure(ctx, maxWidth); }
  }
  for (const box of [
    new CustomStack({ direction: 'row', maxWidth: 80 }),
    new Stack2D({ direction: 'row', maxWidth: 80 }),
    new Stack2D({ align: 'stretch', maxWidth: 80 }),
    new Grid2D({ columns: 1, maxWidth: 80 }),
  ]) {
    const label = new Text2D({ text: 'abcdefghijklmnopqrstuvwxyz', fontSize: 20, width: 300, flex: 1, wrap: true });
    const below = new Node2D({ height: 10 });
    new Stack2D().add(box.add(label), below).updateLayout();
    assert.deepEqual([box.width, box.height, label.height, below.y], [80, 100, 100, 100]);
  }
});

test('grid cell dimension changes invalidate the surrounding layout', () => {
  const grid = new Grid2D({ columns: 2, cellWidth: 20, cellHeight: 10 }).add(new Node2D(), new Node2D());
  const next = new Node2D({ height: 5 });
  const parent = new Stack2D().add(grid, next).updateLayout();
  grid.cellWidth = 40;
  parent.updateLayout();
  assert.equal(parent.width, 80);
  grid.cellHeight = 30;
  parent.updateLayout();
  assert.equal(next.y, 30);
});

test('nonfinite grid column counts use a finite default', () => {
  const grid = new Grid2D({ columns: Infinity }).add(new Node2D({ width: 20, height: 10 }));
  grid.updateLayout();
  assert.equal(grid.columns, 2);
  grid.columns = Infinity;
  grid.updateLayout();
  assert.equal(grid.height, 10);
});

test('wrapping and truncation keep supplementary characters intact', () => {
  const wrapped = new Text2D({ text: '🚀🚀', width: 12, wrap: true, fontSize: 20 }).updateLayout();
  assert.deepEqual(wrapped.lines, ['🚀', '🚀']);
  const truncated = new Text2D({ text: '🚀🚀', width: 24, wrap: true, maxLines: 1, fontSize: 20, ellipsis: '.' }).updateLayout();
  assert.deepEqual(truncated.lines, ['.']);
});

test('fractional line limits use whole lines', () => {
  const label = new Text2D({ text: 'a\nb', maxLines: 0.5, wrap: true, width: 80 });
  label.updateLayout();
  assert.deepEqual(label.lines, ['a', 'b']);
  label.maxLines = 1.5;
  label.updateLayout();
  assert.equal(label.lines.length, 1);
});
