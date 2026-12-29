// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp, createRng } from 'fizzjs/core';
import { Node2D, Rect2D, Scene2D } from 'fizzjs/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';
import {
  Bone2D,
  Rig2D,
  SpringFollow,
  LookAt2D,
  BlinkController,
  PosePlayer,
  createWalkClip,
  createRunClip,
  createJumpClip,
  createStrikeClip,
  createRigFromManifest,
} from '../src/index.js';

test('Rig2D builds declarative Bone2D hierarchy, attaches visuals, and resets poses', () => {
  const headArt = new Rect2D({ width: 40, height: 40 });
  const rig = new Rig2D({
    x: 200,
    y: 400,
    bones: [
      {
        name: 'body',
        y: 0,
        children: [
          { name: 'head', y: -80, attachment: headArt },
          { name: 'tail', x: 40, y: -20 },
        ],
      },
    ],
  });

  assert.ok(rig instanceof Node2D);
  assert.deepEqual(rig.boneNames.sort(), ['body', 'head', 'tail']);
  const head = rig.getBone('head');
  const tail = rig.getBone('tail');
  assert.ok(head instanceof Bone2D);
  assert.equal(head.parent, rig.getBone('body'));
  assert.equal(headArt.parent, head);

  rig.setPose({
    head: { rotation: 0.25, y: -10 },
    tail: { rotation: -0.4 },
  });
  assert.equal(head.rotation, 0.25);
  assert.equal(head.y, -90);
  assert.equal(tail.rotation, -0.4);

  rig.resetPose();
  assert.equal(head.rotation, 0);
  assert.equal(head.y, -80);
  assert.equal(tail.rotation, 0);
});

test('SpringFollow applies impulse bounce and settles cleanly back to rest pose', () => {
  const rig = new Rig2D({
    bones: [{ name: 'body', children: [{ name: 'orange', y: -60 }] }],
  });
  const orange = rig.getBone('orange');
  const spring = rig.use(new SpringFollow(orange, { stiffness: 260, damping: 18 }));

  spring.impulse({ y: -300 });
  rig.tick(16);
  assert.ok(orange.y < -60, 'Impulse should lift orange above rest y');

  for (let i = 0; i < 120; i++) rig.tick(16);
  assert.ok(Math.abs(orange.y - (-60)) < 0.5, `Orange should settle back near -60, got ${orange.y}`);
});

test('LookAt2D smoothly tilts head toward target and relaxes back on clearTarget', () => {
  const rig = new Rig2D({
    bones: [{ name: 'head', y: -80 }],
  });
  const head = rig.getBone('head');
  const gaze = rig.use(new LookAt2D(head, {
    maxRotation: 0.12,
    maxOffsetX: 10,
    maxOffsetY: 6,
    range: 200,
    smoothSpeed: 10,
    originX: 300,
    originY: 300,
  }));

  gaze.setTarget(500, 300);
  for (let i = 0; i < 40; i++) rig.tick(16);
  assert.ok(head.rotation > 0.10 && head.rotation <= 0.121, `Expected rotation near +0.12, got ${head.rotation}`);
  assert.ok(head.x > 8.5 && head.x <= 10.1, `Expected x near +10, got ${head.x}`);

  gaze.clearTarget();
  for (let i = 0; i < 60; i++) rig.tick(16);
  assert.ok(Math.abs(head.rotation) < 0.01, 'Gaze should relax back to 0');
});

test('BlinkController blinks deterministically via eyeNode scaleY and open/closed toggle', () => {
  const eye = new Bone2D({ name: 'eye' });
  const openNode = new Rect2D({ width: 10, height: 10 });
  const closedNode = new Rect2D({ width: 10, height: 2 });
  const blink = new BlinkController({
    eyeNode: eye,
    openNode,
    closedNode,
    minIntervalMs: 500,
    maxIntervalMs: 500,
    blinkDurationMs: 100,
    doubleBlinkChance: 0,
    rng: createRng(42),
  });

  assert.equal(blink.isBlinking, false);
  assert.equal(openNode.visible, true);
  assert.equal(closedNode.visible, false);

  blink.update(510);
  assert.equal(blink.isBlinking, true);
  assert.equal(eye.scaleY, 0.08);
  assert.equal(openNode.visible, false);
  assert.equal(closedNode.visible, true);

  blink.update(110);
  assert.equal(blink.isBlinking, false);
  assert.equal(eye.scaleY, 1);
  assert.equal(openNode.visible, true);
  assert.equal(closedNode.visible, false);
});

test('PosePlayer transitions between static poses and loops walk clips with cross-fade', () => {
  const rig = new Rig2D({
    bones: [
      {
        name: 'body',
        children: [
          { name: 'leftLeg', x: -12, y: 20 },
          { name: 'rightLeg', x: 12, y: 20 },
        ],
      },
    ],
  });
  let completed = null;
  const player = rig.use(new PosePlayer(rig, {
    poses: {
      smug: { body: { y: -8 }, leftLeg: { rotation: 0.2 } },
    },
    clips: {
      walk: {
        durationMs: 400,
        loop: true,
        keyframes: [
          { t: 0, bones: { leftLeg: { rotation: 0.35 }, rightLeg: { rotation: -0.35 } } },
          { t: 0.5, bones: { leftLeg: { rotation: -0.35 }, rightLeg: { rotation: 0.35 } } },
        ],
      },
    },
  }));

  assert.equal(player.transitionTo('smug', { durationMs: 100, onComplete: (n) => { completed = n; } }), true);
  rig.tick(50);
  assert.ok(rig.getBone('body').y < 0 && rig.getBone('body').y > -8);
  rig.tick(60);
  assert.equal(rig.getBone('body').y, -8);
  assert.equal(completed, 'smug');

  assert.equal(player.play('walk', { blendMs: 0 }), true);
  rig.tick(200); // t = 0.5
  assert.ok(rig.getBone('leftLeg').rotation < -0.3);
  assert.ok(rig.getBone('rightLeg').rotation > 0.3);
  rig.tick(200); // wraps back to t = 0
  assert.ok(rig.getBone('leftLeg').rotation > 0.3);
});

test('Rig2D integrates with FizzApp scene lifecycle and respects app.timeScale === 0', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });
  const scene = new Scene2D();
  const rig = new Rig2D({
    bones: [{ name: 'head', y: -50 }],
  });
  const head = rig.getBone('head');
  const spring = rig.use(new SpringFollow(head, { stiffness: 200, damping: 12 }));
  scene.add(rig);
  app.mount(scene);

  spring.impulse({ y: -200 });
  app.timeScale = 0;
  app.step(32);
  assert.equal(head.y, -50, 'Rig2D must stay frozen when app.timeScale === 0');

  app.timeScale = 1;
  app.step(32);
  assert.ok(head.y < -50, 'Rig2D must advance when app.timeScale === 1');

  app.destroy();
  assert.equal(rig.destroyed, true);
  assert.equal(spring.active, false);
});

test('Biomechanical presets support natural coordination and goofy comedy overrides (sameSideArms, exaggeration)', () => {
  const naturalWalk = createWalkClip();
  const goofyWalk = createWalkClip({ sameSideArms: true, exaggeration: 1.8 });

  // Natural walk: leftLeg forward (+), leftArm backward (-)
  assert.ok(naturalWalk.keyframes[0].bones.leftLeg.rotation > 0);
  assert.ok(naturalWalk.keyframes[0].bones.leftArm.rotation < 0);
  // Same-side walk moves the left leg and left arm forward together.
  assert.ok(goofyWalk.keyframes[0].bones.leftLeg.rotation > naturalWalk.keyframes[0].bones.leftLeg.rotation);
  assert.ok(goofyWalk.keyframes[0].bones.leftArm.rotation > 0);

  const run = createRunClip({ lean: -0.1 });
  assert.ok(run.keyframes[0].bones.body.rotation < 0, 'Custom negative lean should allow comic lean-back run');

  const jump = createJumpClip({ height: 80 });
  assert.ok(jump.keyframes[1].bones.body.y > 0, 'Anticipation beat should crouch down first');
  assert.ok(jump.keyframes[2].bones.body.y <= -80, 'Apex beat should reach jump height');

  const strike = createStrikeClip({ direction: -1, strikeArm: 'leftArm', exaggeration: 1.5 });
  assert.ok(strike.keyframes[1].bones.leftArm.rotation > 0, 'Wind-up pulls back opposite to strike direction');
  assert.ok(strike.keyframes[2].bones.leftArm.rotation < 0, 'Snap strike whips forward in direction -1');
});

test('createRigFromManifest builds skeleton, attaches visuals, and auto-wires declared features gracefully', () => {
  const manifest = {
    id: 'goldie',
    lod: 'LOD1',
    bones: 7,
    parts: ['body', 'head', 'tail', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'],
    features: ['lookAt', 'springTail', 'blink', 'walk', 'strike'],
    skeleton: [
      {
        name: 'body',
        part: 'torso',
        children: [
          { name: 'head', part: 'head', y: -80 },
          { name: 'tail', part: 'tail', x: 40, y: 30 },
          { name: 'leftArm', part: 'leftArm', x: -45, y: -25 },
          { name: 'rightArm', part: 'rightArm', x: 45, y: -25 },
          { name: 'leftLeg', part: 'leftLeg', x: -24, y: 40 },
          { name: 'rightLeg', part: 'rightLeg', x: 24, y: 40 },
        ],
      },
    ],
  };

  let attachedCount = 0;
  const built = createRigFromManifest(manifest, () => {
    attachedCount += 1;
    return new Rect2D({ width: 20, height: 20 });
  }, { x: 300, y: 400 });

  assert.equal(attachedCount, 7);
  assert.equal(built.rig.boneNames.length, 7);
  assert.ok(built.gaze, 'lookAt feature should auto-wire LookAt2D');
  assert.ok(built.springs.tail, 'springTail feature should auto-wire SpringFollow');
  assert.equal(built.blink, null, 'blink should gracefully skip when no eyes bone is present');
  assert.equal(built.poses.play('walk'), true, 'walk feature should auto-register walk clip');
  assert.equal(built.poses.play('strike'), true, 'strike feature should auto-register strike clip');

  built.rig.tick(16);
  built.rig.destroy();
});

test('Rig2D unifiedOutline runs Pass 1 drawOutline before Pass 2 child fill render', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });
  const scene = new Scene2D();
  const order = [];

  const part = new Rect2D({ width: 20, height: 20 });
  part.drawOutline = () => order.push('outline');
  const origDraw = part._drawSelf.bind(part);
  part._drawSelf = (ctx) => {
    order.push('fill');
    origDraw(ctx);
  };

  const rig = new Rig2D({
    unifiedOutline: true,
    outlineColor: '#3b2011',
    outlineWidth: 10,
    bones: [{ name: 'body', attachment: part }],
  });
  scene.add(rig);
  app.mount(scene);
  app.step(16);

  assert.deepEqual(order.slice(0, 2), ['outline', 'fill'], 'Outline pass must execute before fill pass');
  app.destroy();
});

test('Manifest constraints layer over clips and transitions without accumulating offsets', () => {
  const { rig, gaze, blink, poses, springs } = createRigFromManifest({
    skeleton: [{ name: 'head' }, { name: 'eyes' }, { name: 'tail' }],
    features: ['lookAt', 'blink', 'springTail', 'walk'],
    controllers: { lookAt: { smoothSpeed: 100, maxOffsetX: 8 } },
  });
  const head = rig.getBone('head');
  const eyes = rig.getBone('eyes');
  const tail = rig.getBone('tail');
  gaze.setTarget(500, -100);
  blink.triggerBlink();
  springs.tail.impulse({ x: 100 });
  poses.play('walk', { blendMs: 0 });
  rig.tick(16);
  assert.equal(eyes.scaleY, 0.08);
  assert.ok(tail.x > 0);
  assert.equal(head.x, 8);

  poses.definePose('lean', { head: { x: 10 }, eyes: { scaleY: 2 } });
  poses.transitionTo('lean', { durationMs: 64 });
  rig.tick(32);
  assert.equal(head.x, 15.5);
  assert.equal(eyes.scaleY, 1.75 * 0.08);
  rig.tick(32);
  assert.equal(head.x, 18);
  assert.equal(eyes.scaleY, 0.16);
  rig.tick(50);
  assert.equal(eyes.scaleY, 2);
  assert.equal(head.x, 18);
});

test('Spring and gaze preserve nonzero ordinary Node2D transforms', () => {
  const node = new Node2D({ x: 20, y: 30, rotation: 0.5 });
  const spring = new SpringFollow(node);
  spring.impulse({ x: 100, y: -50, rotation: 1 });
  for (let i = 0; i < 300; i++) spring.update(16);
  const checkRest = () => {
    assert.ok(Math.abs(node.x - 20) < 1e-6);
    assert.ok(Math.abs(node.y - 30) < 1e-6);
    assert.ok(Math.abs(node.rotation - 0.5) < 1e-6);
  };
  checkRest();
  const gaze = new LookAt2D(node);
  gaze.update(16);
  checkRest();
  gaze.setTarget(500, 500).update(16);
  assert.ok(node.x > 20 && node.y > 30 && node.rotation > 0.5);
  gaze.clearTarget();
  for (let i = 0; i < 200; i++) gaze.update(16);
  checkRest();
});

test('Short one-shot clips reach the final keyframe before completion even at double speed', () => {
  for (const speed of [1, 2]) {
    const rig = new Rig2D({ bones: [{ name: 'body' }] });
    const player = rig.use(new PosePlayer(rig));
    player.defineClip('dash', {
      durationMs: 60,
      loop: false,
      keyframes: [{ t: 0, bones: {} }, { t: 1, bones: { body: { x: 100 } } }],
    });
    const completed = [];
    player.play('dash', { speed, onComplete: () => completed.push(rig.getBone('body').x) });
    rig.tick(60 / speed);
    rig.tick(16);
    assert.deepEqual(completed, [100]);
    assert.equal(rig.getBone('body').x, 100);
  }
});

test('Multiple constraints on one bone unwind in reverse order across instant poses and removal', () => {
  const rig = new Rig2D({ bones: [{ name: 'head', x: 20 }] });
  const head = rig.getBone('head');
  const gaze = rig.use(new LookAt2D(head, { smoothSpeed: 100 }));
  const spring = rig.use(new SpringFollow(head));
  const player = rig.use(new PosePlayer(rig, { poses: { lean: { head: { x: 10 } } } }));
  gaze.setTarget(500, 0);
  spring.impulse({ x: 100 });
  rig.tick(16);
  const offset = head.x - 20;
  assert.ok(offset > 8);
  player.transitionTo('lean', { durationMs: 0 });
  assert.ok(Math.abs(head.x - (30 + offset)) < 1e-6);
  rig.tick(0);
  assert.ok(Math.abs(head.x - (30 + offset)) < 1e-6);
  rig.unuse(gaze);
  assert.ok(Math.abs(head.x - (30 + offset - 8)) < 1e-6);
  for (let i = 0; i < 300; i++) rig.tick(16);
  assert.ok(Math.abs(head.x - 30) < 1e-6);
});

test('One-shot playback holds the first sample until a delayed first keyframe', () => {
  const { rig, poses } = createRigFromManifest({
    skeleton: [{ name: 'body' }],
    clips: { late: { durationMs: 100, loop: false, keyframes: [
      { t: 0.3, bones: { body: { y: 5 } } },
      { t: 0.8, bones: { body: { y: 100 } } },
    ] } },
  });
  poses.play('late', { blendMs: 0 });
  rig.tick(10);
  assert.equal(rig.getBone('body').y, 5);
  rig.tick(80);
  assert.equal(rig.getBone('body').y, 100);
  rig.destroy();
});

test('Duplicate spring targets fail before resolving artwork', () => {
  const manifest = { skeleton: [{ name: 'tail', part: 'tail' }],
    controllers: { springs: [{ bone: 'tail' }, { bone: 'tail', stiffness: 50 }] } };
  assert.throws(() => createRigFromManifest(manifest, () => assert.fail('unexpected resolver')), /duplicate spring.*tail/i);
});

test('Negative speed runs a one-shot backwards and invalid speeds preserve current playback', () => {
  const { rig, poses } = createRigFromManifest({
    skeleton: [{ name: 'body' }],
    clips: { slide: { durationMs: 100, loop: false, keyframes: [
      { t: 0, bones: { body: { y: 10 } } },
      { t: 1, bones: { body: { y: 60 } } },
    ] } },
  });
  const body = rig.getBone('body');
  const completed = [];
  assert.ok(poses.play('slide', { speed: -2, blendMs: 0, onComplete: (name) => completed.push([name, body.y]) }));
  rig.tick(25);
  assert.equal(body.y, 35);
  for (const speed of [0, Infinity, NaN]) assert.equal(poses.play('slide', { speed }), false);
  rig.tick(30);
  rig.tick(60);
  assert.deepEqual(completed, [['slide', 10]]);
  assert.equal(poses.isPlaying, false);
  assert.ok(poses.play('slide', { speed: -1, loop: true, blendMs: 0 }));
  rig.tick(150);
  assert.equal(body.y, 35);
  assert.ok(poses.isPlaying);
  rig.destroy();
});

test('One-shot and loop interpolation preserve sub-micro normalized spans', () => {
  const { rig, poses } = createRigFromManifest({
    skeleton: [{ name: 'body' }],
    clips: { slide: { durationMs: 100, loop: false, keyframes: [
      { t: 0.9999999, bones: { body: { y: 10 } } },
      { t: 1, bones: { body: { y: 60 } } },
    ] }, wrap: { durationMs: 100, keyframes: [
      { t: 0.0000001, bones: { body: { y: 10 } } },
      { t: 0.9999999, bones: { body: { y: 60 } } },
    ] } },
  });
  poses.play('slide');
  rig.tick(100);
  assert.equal(rig.getBone('body').y, 60);
  poses.play('wrap', { blendMs: 0 });
  rig.tick(100);
  assert.ok(Math.abs(rig.getBone('body').y - 35) < 1e-6);
  rig.destroy();
});

test('Fixed-step playback lands exactly on either endpoint and completes once', () => {
  for (const hz of [30, 60, 120]) {
    for (const durationMs of [300, 1000]) {
      for (const speed of [1, -1]) {
        const { rig, poses } = createRigFromManifest({
          skeleton: [{ name: 'body' }],
          clips: { slide: { durationMs, loop: false, keyframes: [
            { t: 0, bones: { body: { y: 10 } } },
            { t: 1, bones: { body: { y: 60 } } },
          ] } },
        });
        const results = [];
        poses.play('slide', { speed, onComplete: () => results.push(rig.getBone('body').y) });
        for (let i = 1; i < hz * durationMs / 1000; i++) rig.tick(1000 / hz);
        assert.ok(poses.isPlaying);
        rig.tick(1000 / hz);
        assert.equal(poses.isPlaying, false, `${hz}Hz ${durationMs}ms speed ${speed}`);
        rig.tick(1000 / hz);
        assert.deepEqual(results, [speed > 0 ? 60 : 10]);
        rig.destroy();
      }
    }
  }
});

test('PosePlayer exposes signed, unwrapped clip time only during clip playback', () => {
  const { poses, rig } = createRigFromManifest({
    skeleton: [{ name: 'body' }],
    clips: { cycle: { durationMs: 100, keyframes: [{ t: 0, bones: {} }, { t: 1, bones: {} }] } },
  });
  assert.equal(poses.clipTimeMs, null);
  poses.play('cycle', { loop: true, speed: 2 });
  rig.tick(75);
  assert.equal(poses.clipTimeMs, 150);
  poses.play('cycle', { loop: true, speed: -1 });
  rig.tick(135);
  assert.equal(poses.clipTimeMs, -135);
  poses.play('cycle', { loop: false, speed: -1 });
  assert.equal(poses.clipTimeMs, 100);
  rig.tick(100);
  assert.equal(poses.clipTimeMs, null);
  rig.destroy();
});

test('controllers honor explicit phases and mutations during a tick', () => {
  const rig = new Rig2D();
  const calls = [];
  const late = { update() { calls.push('late'); } };
  const first = { update() {
    calls.push('first');
    rig.unuse(first);
    rig.unuse(removed);
    rig.use(late);
  } };
  rig.use(first);
  const removed = rig.use({ update() { calls.push('removed'); } });
  rig.use({ update() { calls.push('last'); } });
  rig.use({ phase: 'pose', update() { calls.push('pose'); } });
  rig.tick(10);
  rig.tick(10);
  assert.deepEqual(calls, ['pose', 'first', 'last', 'pose', 'last', 'late']);
  assert.throws(() => rig.use({ phase: 'invalid', update() {} }), /phase/);
  rig.destroy();
});

test('controllers detach without disposal and teardown survives a throwing controller', (t) => {
  const rig = new Rig2D();
  const log = [];
  const saved = console.error;
  console.error = (message, error) => log.push(error.message);
  t.after(() => { console.error = saved; });
  const detached = rig.use({ update() {}, dispose() { log.push('borrowed'); } });
  rig.unuse(detached);
  rig.use({ update() {}, dispose() { throw new Error('broken'); } });
  rig.use({ update() {}, dispose() { log.push('released'); } });
  rig.destroy();
  rig.destroy();
  assert.ok(rig.destroyed);
  assert.deepEqual(log, ['broken', 'released']);
});

test('SpringFollow remains damped through repeated 50ms frames on all channels', () => {
  const bone = new Bone2D();
  const spring = new SpringFollow(bone, { damping: 100, stiffness: 200, gravity: 100 });
  spring.impulse({ x: 200, y: -200, rotation: 4 });
  spring.update(50);
  assert.ok(bone.x > 0 && bone.y < 0 && bone.rotation > 0);
  for (let i = 0; i < 600; i++) spring.update(50);
  assert.ok(Math.abs(bone.x) < 1e-6);
  assert.ok(Math.abs(bone.y - 0.5) < 1e-6);
  assert.ok(Math.abs(bone.rotation) < 1e-6);
});

test('re-registering a bone replaces the old pose target without detaching it', () => {
  const rig = new Rig2D({ bones: [{ name: 'tail' }] });
  const old = rig.getBone('tail');
  old.x = 10;
  const next = new Bone2D({ name: 'tail' });
  rig.registerBone(next).registerBone(next).resetPose().setPose({ tail: { x: 7 } });
  assert.equal(rig.getBone('tail'), next);
  assert.equal(next.x, 7);
  assert.equal(old.parent, rig);
  assert.equal(old.x, 10);
});

test('PosePlayer uses only registered names and supports prototype-like names', () => {
  const rig = new Rig2D({ bones: [{ name: 'body' }] });
  const player = new PosePlayer(rig);
  for (const name of ['constructor', '__proto__', 'toString']) {
    assert.equal(player.transitionTo(name), false);
    assert.equal(player.play(name), false);
    player.definePose(name, { body: { x: 3 } });
    assert.equal(player.transitionTo(name, { durationMs: 0 }), true);
    assert.equal(rig.getBone('body').x, 3);
  }
  assert.equal(player.transitionTo('body'), false);
});

test('manifest blink accepts explicit nodes without an eyes bone', () => {
  const openNode = new Node2D();
  const closedNode = new Node2D();
  const eyeNode = new Node2D();
  for (const options of [{ openNode, closedNode }, { eyeNode }]) {
    const { rig, blink } = createRigFromManifest({ skeleton: [], controllers: { blink: options } });
    assert.ok(blink);
    blink.triggerBlink();
    if (options.eyeNode) assert.equal(eyeNode.scaleY, 0.08);
    else assert.ok(!openNode.visible && closedNode.visible);
    rig.destroy();
  }
});

test('failed part resolution releases attached visuals and preserves the original error', () => {
  const body = new Node2D();
  let released = 0;
  body.onDestroy(() => released++);
  const failure = Error('missing head');
  const skeleton = [{ name: 'body', part: 'body', children: [{ name: 'head', part: 'head' }] }];
  assert.throws(() => createRigFromManifest({ skeleton }, (def) => {
    if (def.name === 'head') throw failure;
    return body;
  }), (error) => error === failure);
  assert.equal(body.parent, null);
  assert.equal(body.destroyed, true);
  assert.equal(released, 1);
});

test('a blend started after gaze during a constraint pass captures only the base pose', () => {
  const { rig, gaze, poses } = createRigFromManifest({
    skeleton: [{ name: 'head' }], controllers: { lookAt: { smoothSpeed: 100, originY: 0 } },
  });
  gaze.setTarget(260, 0);
  const controller = rig.use({ update() {
    poses.transitionTo('idle', { durationMs: 100 });
    rig.unuse(controller);
  } });
  for (const dtMs of [20, 50, 50]) {
    rig.tick(dtMs);
    assert.equal(rig.getBone('head').x, 8);
  }
});

test('run head tilt accepts zero and scales the signed swing independently of lean', () => {
  const rotations = (headTilt) => createRunClip({ headTilt, lean: 0, exaggeration: 2 })
    .keyframes.map((frame) => frame.bones.head.rotation + 0);
  assert.deepEqual(rotations(0), [0, 0, 0, 0]);
  assert.deepEqual(rotations(0.25), [-0.5, 0, 0.5, 0]);
});

test('PosePlayer rejects non-finite timing without interrupting the current clip', () => {
  const rig = new Rig2D({ bones: [{ name: 'head' }] });
  const player = new PosePlayer(rig);
  const keyframes = [{ t: 0, bones: {} }, { t: 1, bones: { head: { x: 10 } } }];
  player.definePose('rest', {});
  player.defineClip('cycle', { durationMs: 100, keyframes });
  assert.ok(player.play('cycle', { blendMs: 0, speed: 2 }));
  player.update(10);
  for (const value of [NaN, Infinity, -Infinity]) {
    player.defineClip('invalid', { durationMs: value, keyframes });
    assert.equal(player.play('invalid'), false);
    assert.equal(player.play('cycle', { blendMs: value }), false);
    assert.equal(player.transitionTo('rest', { durationMs: value }), false);
    player.update(value);
  }
  player.update(Number.MAX_VALUE);
  assert.equal(player.clipTimeMs, 20);
  player.update(15);
  assert.equal(player.clipTimeMs, 50);
  assert.equal(rig.getBone('head').x, 5);
});

test('zero-duration clips use the 16 ms minimum in either direction', () => {
  const rig = new Rig2D({ bones: [{ name: 'head' }] });
  const player = rig.use(new PosePlayer(rig));
  player.defineClip('short', { durationMs: 0, loop: false, keyframes: [
    { t: 0, bones: {} }, { t: 1, bones: { head: { x: 10 } } },
  ] });
  for (const speed of [1, -1]) {
    assert.ok(player.play('short', { speed }));
    rig.tick(16);
    assert.equal(player.isPlaying, false);
    assert.equal(rig.getBone('head').x, speed > 0 ? 10 : 0);
  }
});

test('invalid rig and standalone controller steps preserve applied offsets and blink state', () => {
  const rig = new Rig2D({ bones: [{ name: 'head' }] });
  const head = rig.getBone('head');
  const spring = rig.use(new SpringFollow(head));
  spring.impulse({ y: 200 });
  rig.tick(16);
  const y = head.y;
  assert.ok(y > 0);
  rig.tick(Infinity);
  assert.equal(head.y, y);
  new LookAt2D(head).setTarget(100, 0).update(Infinity);
  assert.equal(head.x, 0);
  const blink = new BlinkController({ eyeNode: head }).triggerBlink();
  blink.update(Infinity);
  assert.equal(blink.isBlinking, true);
});

test('failed skeleton construction releases earlier attachments and leaves the rejected node alone', () => {
  const visual = new Node2D();
  const scene = new Scene2D();
  assert.throws(() => createRigFromManifest({ skeleton: [
    { name: 'first', attachment: visual },
    { name: 'second', attachment: scene.hud },
  ] }), /Detach/);
  assert.equal(visual.parent, null);
  assert.equal(visual.destroyed, true);
  assert.equal(scene.hud.destroyed, false);
});

test('a fractional final step completes a pose transition on schedule', () => {
  const rig = new Rig2D();
  const player = rig.use(new PosePlayer(rig, { poses: { rest: {} } }));
  let completed = 0;
  player.transitionTo('rest', { durationMs: 1000, onComplete: () => completed++ });
  for (let i = 0; i < 60; i++) rig.tick(1000 / 60);
  assert.equal(completed, 1);
});
