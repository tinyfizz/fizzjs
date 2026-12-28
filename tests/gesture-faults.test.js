import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from 'fizzjs/core';
import { Node2D, Rect2D, Scene2D } from 'fizzjs/2d';
import { createDropZone, makeDraggable } from 'fizzjs/dnd';
import { createHeadlessHost, getNodeCenterScreen } from 'fizzjs/host/headless';

function fixture(t) {
  const host = createHeadlessHost({ width: 720, height: 900, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 900 });
  t.after(() => app.destroy());
  const scene = new Scene2D();
  app.mount(scene);
  const card = new Rect2D({ x: 270, y: 450, width: 60, height: 60, anchor: 'center' });
  const slot = new Rect2D({ x: 480, y: 450, width: 64, height: 64, anchor: 'center' });
  scene.add(card, slot);
  const point = (node) => getNodeCenterScreen(app, node);
  const send = (type, { x, y } = point(card)) => host.simulatePointer(type, x, y);
  return { app, scene, card, slot, point, send };
}

test('A release without move can settle a drop only once and never also scores a tap', (t) => {
  const { card, slot, send, point } = fixture(t);
  const outcomes = [];
  card.onTap(() => outcomes.push('tap'));
  makeDraggable(card, { zones: [createDropZone(slot, { onDrop: () => outcomes.push('drop') })] });
  send('down');
  send('up', point(slot));
  send('up', point(slot));
  assert.deepEqual(outcomes, ['drop']);
});

test('Tap and swipe thresholds include final movement and keep a claimed swipe exclusive', (t) => {
  const { card, send } = fixture(t);
  const outcomes = [];
  card.onTap(() => outcomes.push('tap')).onSwipe(({ direction }) => outcomes.push(direction), 10);
  send('down');
  send('up', { x: 275, y: 450 });
  send('down');
  send('move', { x: 282, y: 450 });
  send('up');
  send('down');
  send('move', { x: 269, y: 450 });
  send('up', { x: -40, y: -40 });
  assert.deepEqual(outcomes, ['tap', 'right', 'up']);
});

test('A final step beyond tap tolerance rejects a tap even with no swipe handler', (t) => {
  const { card, send } = fixture(t);
  let taps = 0;
  card.onTap(() => taps++);
  send('down');
  send('move', { x: 294, y: 450 });
  send('up', { x: 295, y: 450 });
  send('down');
  send('up', { x: -40, y: -40 });
  assert.equal(taps, 0);
});

test('A swipe that cancels input on release cannot dispatch stale drag or tap handlers', (t) => {
  const { card, send, scene } = fixture(t);
  const outcomes = [];
  card.onSwipe(() => scene.cancelPointers(true));
  card.onDrag(() => outcomes.push('drag'));
  card.onPointerUp((event) => outcomes.push(event.cancelled ? 'cancel' : 'up'));
  card.onTap(() => outcomes.push('tap'));
  send('down');
  send('up', { x: 480, y: 450 });
  assert.deepEqual(outcomes, ['cancel']);
});

for (const from of ['world', 'hud']) {
  for (const to of ['world', 'hud']) {
    test('Camera transforms during a nested drag from ' + from + ' to ' + to, (t) => {
      const { app, scene, card, slot, send, point } = fixture(t);
      const place = (layer, node) => {
        const group = new Node2D({ x: node.x, y: node.y, rotation: 0.3, scaleX: -0.8 });
        node.x = node.y = 0;
        group.add(node);
        (layer === 'world' ? scene : scene.hud).add(group);
      };
      place(from, card);
      place(to, slot);
      const events = [];
      const zone = createDropZone(slot, {
        onEnter: () => events.push('enter'),
        onLeave: () => events.push('leave'),
        onDrop: () => events.push('drop'),
      });
      makeDraggable(card, { zones: [zone] });
      Object.assign(scene.camera, { zoom: 2, offsetX: -18, offsetY: 31 });
      scene.camera.shake(9, 200);
      app.step(16);
      send('down');
      send('move', point(slot));
      assert.deepEqual(events, ['enter']);
      scene.camera.zoom = 1.5;
      app.step(16);
      const dest = point(slot);
      send('up', { x: dest.x + 9, y: dest.y });
      assert.deepEqual(events, ['enter', 'leave', 'drop']);
      assert.ok(Math.hypot(point(card).x - dest.x, point(card).y - dest.y) < 1e-6);
    });
  }
}

for (const fault of ['remove', 'destroy', 'reparent', 'leave']) {
  test('A stale drop zone rejects settlement after ' + fault, (t) => {
    const { card, slot, send, point } = fixture(t);
    const dest = point(slot);
    const events = [];
    const zone = createDropZone(slot, {
      onLeave: () => { if (fault === 'leave') slot.remove(); },
      onDrop: () => events.push('drop'),
    });
    makeDraggable(card, { zones: [zone], onCancel: () => events.push('cancel') });
    send('down');
    send('move', dest);
    if (fault === 'remove') slot.remove();
    if (fault === 'destroy') slot.destroy();
    if (fault === 'reparent') {
      const other = new Scene2D();
      t.after(() => other.dispose());
      other.add(slot);
    }
    send('up', dest);
    assert.deepEqual(events, ['cancel']);
    assert.equal(card.x, 270);
  });
}

for (const action of ['reset', 'destroy']) {
  test('Drag ' + action + ' cancels only its own return tween', (t) => {
    const { scene, card, send } = fixture(t);
    const drag = makeDraggable(card, { tweens: scene.tweens });
    const fade = scene.tweens.to(card, { alpha: 0.25 }, 200);
    send('down');
    send('up', { x: 400, y: 450 });
    scene.tweens.update(16);
    assert.ok(card.x > 270);
    drag[action]();
    const expected = action === 'reset' ? 270 : card.x;
    scene.tweens.update(16);
    assert.equal(card.x, expected);
    assert.ok(fade.active);
    scene.tweens.update(200);
    assert.equal(card.alpha, 0.25);
    if (action === 'reset') {
      card.x = 315;
      send('down');
      send('up', { x: 400, y: 450 });
      scene.tweens.update(200);
      assert.equal(card.x, 315);
    }
  });
}

test('Camera movement cannot hide release displacement from tap and swipe detection', (t) => {
  const { card, send, scene } = fixture(t);
  const outcomes = [];
  card.onTap(() => outcomes.push('tap')).onSwipe(({ direction }) => outcomes.push(direction));
  send('down');
  scene.camera.offsetX = 80;
  send('up', { x: 350, y: 450 });
  assert.deepEqual(outcomes, ['right']);
});

test('An accepted short drop takes precedence over a tap within the tap tolerance', (t) => {
  const { card, slot, send } = fixture(t);
  const outcomes = [];
  slot.x = card.x + 20;
  card.zIndex = 1;
  card.onTap(() => outcomes.push('tap'));
  makeDraggable(card, { zones: [createDropZone(slot, { onDrop: () => outcomes.push('drop') })] });
  send('down');
  send('up', { x: slot.x, y: slot.y });
  assert.deepEqual(outcomes, ['drop']);
});
