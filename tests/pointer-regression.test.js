import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { createHeadlessHost, getNodeCenterScreen } from 'fizzjs/host/headless';
import { createWebHost } from 'fizzjs/host/web';
import { createGameScene } from '../skills/fizzjs/assets/templates/merge.mjs';

function fixture(t, pointer = true, pointerInput) {
  const win = new EventTarget();
  const canvas = new EventTarget();
  const captured = new Set();
  if (pointer) {
    win.PointerEvent = Event;
    canvas.setPointerCapture = (id) => captured.add(id);
    canvas.releasePointerCapture = (id) => captured.delete(id);
  }
  const host = createWebHost({ canvas, window: win, pointerInput });
  t.after(() => host.dispose());
  const events = [];
  host.onPointer((event) => events.push([event.type, event.id]));
  const emit = (type, id, target = canvas) => target.dispatchEvent(Object.assign(new Event(type), {
    pointerId: id, clientX: 100, clientY: 90,
  }));
  return { win, canvas, host, captured, events, emit };
}

test('an external renderer can own input without WebHost capture or delivery', (t) => {
  const { captured, events, emit } = fixture(t, true, false);
  emit('pointerdown', 1);
  emit('pointermove', 1);
  assert.equal(captured.size, 0);
  assert.deepEqual(events, []);
});

test('Web host captures each pointer and handles capture loss, cancellation, blur and disposal once', (t) => {
  const { win, captured, events, emit, host } = fixture(t);
  for (const id of [1, 2, 3, 4]) emit('pointerdown', id);
  assert.deepEqual([...captured], [1, 2, 3, 4]);
  emit('pointerup', 1);
  emit('lostpointercapture', 1);
  emit('lostpointercapture', 2);
  emit('pointercancel', 3);
  emit('blur', undefined, win);
  emit('pointerup', 4);
  assert.deepEqual(events.slice(4), [['up', 1], ['cancel', 2], ['cancel', 3], ['cancel', 4]]);
  assert.equal(captured.size, 0);
  emit('pointerdown', 5);
  host.dispose();
  assert.equal(captured.size, 0);
  emit('pointerdown', 6);
  assert.equal(captured.size, 0);
});

for (const pointer of [true, false]) {
  test('Outside release is delivered without capture for ' + (pointer ? 'pointer' : 'mouse') + ' events', (t) => {
    const { win, canvas, events, emit } = fixture(t, pointer);
    canvas.setPointerCapture = () => { throw new Error('Capture unavailable'); };
    const prefix = pointer ? 'pointer' : 'mouse';
    emit(prefix + 'down');
    emit(prefix + 'move', undefined, win);
    emit(prefix + 'up', undefined, win);
    emit(prefix + 'up', undefined, win);
    assert.deepEqual(events, [['down', 0], ['move', 0], ['up', 0]]);
  });
}

test('Merge checks the release position even when the final move event is missing', (t) => {
  const host = createHeadlessHost({ width: 390, height: 844 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  t.after(() => app.destroy());
  const game = createGameScene(app);
  app.mount(game.scene);
  app.step(16);
  const points = game.tiles.map((tile) => getNodeCenterScreen(app, tile));
  const send = (type, i) => host.simulatePointer(type, points[i].x, points[i].y);
  send('down', 0);
  send('move', 1);
  send('up', 2);
  assert.equal(game.snapshot().moves, 0);
  for (let i = 0; i < 16; i++) app.step(16);
  send('down', 0);
  send('up', 1);
  assert.equal(game.snapshot().moves, 1);
});
