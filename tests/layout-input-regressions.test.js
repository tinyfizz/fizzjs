// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp, SafeLayout, TimerManager, TweenManager } from 'fizzjs/core';
import { Button2D, Circle2D, Grid2D, NineSlice, Node2D, SafeBox2D, Scene2D, Stack2D, Text2D } from 'fizzjs/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';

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
