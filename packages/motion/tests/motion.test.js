// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createApp } from 'fizzjs/core';
import { Rect2D, Scene2D } from 'fizzjs/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';
import {
  createMicroMotion,
  createSpringManager,
  Paperdoll2D,
  SpringManager,
  SpriteAnimator,
  squashStretch,
} from '../src/index.js';

test('SpringManager converges to target, ignores non-finite goals, and squashStretch bounces back', () => {
  const springs = createSpringManager();
  assert.ok(springs instanceof SpringManager);
  const node = { x: 0, scaleX: 1, scaleY: 1 };
  let completed = false;

  springs.to(node, { x: 100, bad: NaN }, { stiffness: 260, damping: 20, onComplete: () => { completed = true; } });
  for (let i = 0; i < 80; i++) springs.update(16);
  assert.equal(completed, true);
  assert.equal(node.x, 100);
  assert.equal(node.bad, undefined);
  assert.equal(springs.count, 0);

  squashStretch(node, springs, { scaleX: 1.25, scaleY: 0.78 });
  for (let i = 0; i < 100; i++) springs.update(16);
  assert.equal(node.scaleX, 1);
  assert.equal(node.scaleY, 1);
  springs.dispose();
});

test('createMicroMotion animates and resets cleanly on dispose', () => {
  const pet = { x: 0, y: 100, scaleX: 1, scaleY: 1, rotation: 0 };
  const breathe = createMicroMotion(pet, { mode: 'breathe', amplitude: 0.08 });
  breathe.update(200);
  assert.notEqual(pet.scaleY, 1);
  breathe.dispose();
  assert.equal(pet.scaleX, 1);
  assert.equal(pet.scaleY, 1);
});

test('SpriteAnimator plays clips and disposes cleanly', () => {
  const anim = new SpriteAnimator({
    jump: { frames: ['j0', 'j1'], fps: 10, loop: false },
  });
  let doneClip = null;
  anim.play('jump', { onComplete: (name) => { doneClip = name; } });
  assert.equal(anim.currentFrame, 'j0');
  anim.update(100);
  assert.equal(anim.currentFrame, 'j1');
  anim.update(100);
  assert.equal(anim.isPlaying, false);
  assert.equal(doneClip, 'jump');
  anim.dispose();
  assert.equal(anim.currentClip, null);
});

test('Paperdoll2D extends Node2D and mounts layered slot children in z-order', () => {
  const doll = new Paperdoll2D({ slots: ['body', 'outfit', 'hat'] });
  const body = new Rect2D({ width: 40, height: 60 });
  const hat1 = new Rect2D({ width: 30, height: 20 });
  const hat2 = new Rect2D({ width: 32, height: 22 });

  doll.setSlot('hat', hat1).setSlot('body', body);
  assert.equal(body.zIndex, 0);
  assert.equal(hat1.zIndex, 2);
  assert.equal(doll.children.length, 2);

  doll.setSlot('hat', hat2, { destroyPrevious: true });
  assert.equal(hat1.destroyed, true);
  assert.equal(doll.getSlot('hat'), hat2);
  assert.equal(doll.children.length, 2);

  doll.clearSlot('body');
  assert.equal(doll.getSlot('body'), null);
  assert.equal(doll.children.length, 1);
  doll.destroy();
  assert.equal(hat2.destroyed, true);
});

test('SpringManager stays numerically stable with small mass and stiff parameters', () => {
  const springs = createSpringManager();
  const target = { x: 0, y: 0, z: 0 };

  // Extreme underdamped (mass: 0.1), critically damped, and overdamped cases
  springs.to(target, { x: 100 }, { mass: 0.1, stiffness: 240, damping: 18 });
  springs.to(target, { y: 100 }, { mass: 0.1, stiffness: 400, damping: 12.64911 });
  springs.to(target, { z: 100 }, { mass: 0.05, stiffness: 500, damping: 80 });

  for (let i = 0; i < 120; i++) {
    springs.update(16);
    assert.ok(Number.isFinite(target.x) && Math.abs(target.x) < 500, `x diverged: ${target.x}`);
    assert.ok(Number.isFinite(target.y) && Math.abs(target.y) < 500, `y diverged: ${target.y}`);
    assert.ok(Number.isFinite(target.z) && Math.abs(target.z) < 500, `z diverged: ${target.z}`);
  }
  assert.equal(target.x, 100);
  assert.equal(target.y, 100);
  assert.equal(target.z, 100);
  springs.dispose();
});

test('Paperdoll2D kills scene/app tweens on destroyPrevious and enforces unique slot ownership', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });
  const scene = new Scene2D();
  const doll = new Paperdoll2D({ slots: ['body', 'hat', 'back'] });
  const hat = new Rect2D({ x: 10, y: 20, width: 30, height: 20 });
  doll.setSlot('hat', hat);
  scene.add(doll);
  app.mount(scene);

  scene.tweens.to(hat, { x: 999 }, 50);
  app.tweens.to(hat, { y: 888 }, 50);
  doll.clearSlot('hat', { destroyPrevious: true });
  app.step(70);

  assert.equal(hat.destroyed, true);
  assert.equal(hat.x, 10, 'scene tween on destroyed slot part must be killed');
  assert.equal(hat.y, 20, 'app tween on destroyed slot part must be killed');

  // Moving the same node to a new slot must detach it from the old slot first
  const prop = new Rect2D({ width: 20, height: 20 });
  doll.setSlot('hat', prop);
  doll.setSlot('back', prop);
  assert.equal(doll.getSlot('hat'), null);
  assert.equal(doll.getSlot('back'), prop);
  doll.clearSlot('hat');
  assert.equal(prop.parent, doll, 'clearing old slot must not remove node from its new slot');

  app.destroy();
});

test('clearing an obsolete slot cannot destroy another owner’s child', () => {
  const a = new Paperdoll2D();
  const b = new Paperdoll2D();
  const node = new Rect2D();
  a.setSlot('hand', node);
  b.setSlot('hand', node);
  assert.equal(a.getSlot('hand'), null);
  a.clearSlot('hand', { destroyPrevious: true });
  assert.equal(node.destroyed, false);
  assert.equal(node.parent, b);
});

test('a spring cancelled inside a setter skips remaining properties', () => {
  const manager = createSpringManager();
  let handle;
  const node = {
    get x() { return 0; },
    set x(value) { handle.cancel(); },
    y: 0,
  };
  handle = manager.to(node, { x: 10, y: 10 });
  manager.update(16);
  assert.equal(node.y, 0);
  assert.equal(manager.count, 0);
});

test('SpringManager.count excludes springs whose target node was destroyed', () => {
  const manager = createSpringManager();
  const node = new Rect2D({ width: 20, height: 20 });
  const handle = manager.to(node, { x: 100 });
  assert.equal(manager.count, 1);
  assert.equal(handle.active, true);
  node.destroy();
  assert.equal(handle.active, false);
  assert.equal(manager.count, 0);
  manager.dispose();
});

test('motion clocks ignore non-finite deltas and continue at the next valid tick', () => {
  const manager = createSpringManager();
  const target = { x: 0, y: 0 };
  manager.to(target, { x: 10 });
  const motion = createMicroMotion(target, { mode: 'bob' });
  const anim = new SpriteAnimator({ run: { frames: [1, 2], fps: 10 } });
  anim.play('run');
  for (const dtMs of [NaN, undefined, Infinity]) {
    manager.update(dtMs);
    motion.update(dtMs);
    assert.deepEqual(target, { x: 0, y: 0 });
    assert.equal(anim.update(dtMs), 1);
  }
  manager.update(16);
  motion.update(16);
  assert.ok(target.x > 0 && target.y > 0);
  assert.equal(anim.update(100), 2);
});

test('non-finite spring parameters use the same defaults as omitted parameters', () => {
  const manager = createSpringManager();
  const target = { x: 0, y: 0 };
  manager.to(target, { x: 10 }, { stiffness: NaN, damping: Infinity, mass: NaN, epsilon: Infinity });
  manager.to(target, { y: 10 });
  manager.update(16);
  assert.equal(target.x, target.y);
  for (let i = 0; i < 120; i++) manager.update(16);
  assert.equal(manager.count, 0);
});

test('SpriteAnimator skips full loops, preserves residual time and completes only once', () => {
  const frames = [1, 2, 3];
  let reads = 0;
  const anim = new SpriteAnimator({ run: {
    get frames() {
      assert.ok(++reads < 100, 'animation must not visit each skipped frame');
      return frames;
    },
    fps: 10,
  } });
  anim.play('run');
  assert.equal(anim.update(NaN), 1);
  assert.equal(anim.update(Infinity), 1);
  assert.equal(anim.update(100), 2);
  assert.equal(anim.update(300000000000050), 2);
  assert.equal(anim.update(50), 3);
  anim.clips.run.fps = Infinity;
  assert.equal(anim.update(100), 1);
  let completed = 0;
  anim.play('run', { loop: false, onComplete() { completed++; } });
  assert.equal(anim.update(1e30), 3);
  assert.equal(anim.update(1e30), 3);
  assert.equal(completed, 1);
});

test('SpriteAnimator hits exact boundaries at fractional frame durations', () => {
  const anim = new SpriteAnimator({ run: { frames: [1, 2], fps: 60 } });
  anim.play('run');
  assert.equal(anim.update(1000), 1);
  anim.play('run', { loop: false });
  anim.update(1000 / 60);
  assert.equal(anim.currentFrame, 2);
  anim.update(1000 / 60);
  assert.equal(anim.isPlaying, false);
});

test('detached visuals cannot be destroyed through a stale slot after reassignment', () => {
  const doll = new Paperdoll2D();
  const node = new Rect2D();
  doll.setSlot('hat', node);
  node.remove();
  doll.setSlot('hand', node);
  doll.clearSlot('hat', { destroyPrevious: true });
  assert.equal(node.destroyed, false);
  assert.equal(doll.getSlot('hand'), node);
});

test('fractional frame periods remain accurate over long exact loops', () => {
  const anim = new SpriteAnimator({ run: { frames: [0, 1, 2, 3, 4], fps: 60 } });
  anim.play('run');
  assert.equal(anim.update(158000), 0);
  assert.equal(anim.update(1000 / 60), 1);
  assert.equal(anim.update(158000 - 0.01), 0);
  assert.equal(anim.update(0.01), 1);
});

test('a finite delta that overflows frame multiplication cannot poison subsequent frames', () => {
  const anim = new SpriteAnimator({ run: { frames: [0, 1, 2], fps: 60 } });
  anim.play('run');
  const frame = anim.update(Number.MAX_VALUE);
  assert.ok([0, 1, 2].includes(frame));
  assert.equal(anim.update(1000 / 60), (frame + 1) % 3);
});

test('micro motion tolerates a missing target and blink resets only vertical scale', () => {
  const missing = createMicroMotion(null);
  missing.update(16);
  missing.dispose();
  const target = { scaleX: 1, scaleY: 2 };
  const blink = createMicroMotion(target, { mode: 'blink' });
  for (const action of ['reset', 'dispose']) {
    target.scaleX = 3;
    blink.update(1900);
    assert.ok(target.scaleY < 2);
    blink[action]();
    assert.deepEqual(target, { scaleX: 3, scaleY: 2 });
  }
});

test('slot replacement respects reassignment during cancellation of the incoming pointer', () => {
  for (const destroyPrevious of [false, true]) {
    const scene = new Scene2D();
    const source = new Paperdoll2D();
    const target = new Paperdoll2D();
    const other = new Paperdoll2D();
    const incoming = new Rect2D({ width: 30, height: 30 });
    const previous = new Rect2D();
    scene.add(source, target, other);
    source.setSlot('hat', incoming);
    target.setSlot('hat', previous);
    incoming.onPointerUp(({ cancelled }) => { if (cancelled) other.setSlot('hat', previous); });
    assert.ok(scene.handlePointer('down', 2, 2, 1));
    target.setSlot('hat', incoming, { destroyPrevious });
    assert.equal(other.getSlot('hat'), previous);
    assert.equal(target.getSlot('hat'), incoming);
    scene.dispose();
  }
});

test('sprite frames are readable for an explicitly registered empty clip name', () => {
  const animator = new SpriteAnimator({ '': { frames: [0, 1], fps: 10 } });
  assert.ok(animator.play(''));
  assert.equal(animator.currentFrame, 0);
  assert.equal(animator.update(100), 1);
});
