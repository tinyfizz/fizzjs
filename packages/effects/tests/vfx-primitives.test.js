// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createApp, createRng } from 'fizzjs/core';
import { Node2D, Scene2D } from 'fizzjs/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';
import {
  createHitStop,
  LightBurst2D,
  LiquidSurface2D,
  Shockwave2D,
  SpeedLines2D,
  ScreenFX2D,
  Trail2D,
  SpriteParticlePool,
} from '../src/index.js';

test('Effect resets preserve children and Node2D.clear detaches them', () => {
  const pool = new SpriteParticlePool();
  const waves = new Shockwave2D();
  const burst = new LightBurst2D();
  const lines = new SpeedLines2D();
  for (const effect of [pool, waves, burst, lines]) effect.add(new Node2D());

  pool.emit();
  waves.emit();
  burst.pulse();
  lines.trigger();
  pool.clearParticles();
  waves.clearRings();
  burst.clearPulse();
  lines.clearLines();
  assert.equal(pool.activeCount, 0);
  assert.equal(waves.activeCount, 0);
  assert.equal(burst.power, burst.basePower);
  assert.equal(lines.active, false);

  for (const effect of [pool, waves, burst, lines]) {
    assert.equal(effect.children.length, 1);
    const child = effect.children[0];
    assert.equal(effect.clear(), effect);
    assert.equal(child.parent, null);
    assert.equal(effect.children.length, 0);
  }
});

test('SpriteParticlePool respects fixed cap, deterministic rng, and convenience emitters', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, seed: 42 });
  const scene = new Scene2D();
  const pool = new SpriteParticlePool({ max: 20 });
  scene.add(pool);
  app.mount(scene);

  assert.equal(pool.maxParticles, 20);
  const s1 = pool.splash({ x: 100, y: 200, count: 8 });
  const s2 = pool.steam({ x: 100, y: 180, count: 6 });
  const s3 = pool.sparkle({ x: 100, y: 200, count: 10 });
  assert.equal(s1, 8);
  assert.equal(s2, 6);
  assert.equal(s3, 6, 'pool clamps spawned count to remaining capacity');
  assert.equal(pool.activeCount, 20);

  // Verify deterministic initial velocities across identical seeds
  const rngA = createRng(999);
  const rngB = createRng(999);
  const pA = new SpriteParticlePool({ max: 16, rng: rngA });
  const pB = new SpriteParticlePool({ max: 16, rng: rngB });
  pA.burst({ x: 50, y: 50, count: 6, speed: 200 });
  pB.burst({ x: 50, y: 50, count: 6, speed: 200 });
  assert.equal(pA._particles[0].vx, pB._particles[0].vx);
  assert.equal(pA._particles[0].vy, pB._particles[0].vy);
  assert.equal(pA._particles[0].maxLife, pB._particles[0].maxLife);

  // Verify fallback dot drawing works without a sprite
  host.ctx.ops.length = 0;
  app.step(16);
  assert.ok(host.ctx.ops.some((o) => o.op === 'arc'), 'draws soft dot fallback when sprite is omitted');

  // Verify expiration clears pool (step in chunks <= 100ms due to App dt clamp)
  for (let i = 0; i < 20; i++) app.step(100);
  assert.equal(pool.activeCount, 0);

  app.destroy();
});

test('SpriteParticlePool draws ready sprites, falls back when unready, and syncs with HitStop', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, seed: 7 });
  const scene = new Scene2D();
  const readySprite = { width: 32, height: 32, complete: true };
  const unreadySprite = { width: 0, height: 0, complete: false };
  const pool = new SpriteParticlePool({ max: 16 });
  scene.add(pool);
  app.mount(scene);

  let drawImageCalls = 0;
  const origDrawImage = host.ctx.drawImage;
  host.ctx.drawImage = (...args) => {
    drawImageCalls += 1;
    if (origDrawImage) origDrawImage.apply(host.ctx, args);
  };

  pool.emit({ x: 100, y: 100, count: 2, sprite: readySprite, lifeMs: 200, rot: 0, vrot: 0 });
  pool.emit({ x: 120, y: 100, count: 2, sprite: unreadySprite, lifeMs: 200 });
  app.step(16);
  assert.equal(drawImageCalls, 2, 'only ready sprites invoke drawImage');

  // HitStop freezes particle aging while timeScale === 0
  const hitStop = app.track(createHitStop(app));
  const lifeBefore = pool._particles[0].life;
  hitStop.trigger(50, 0);
  app.step(40);
  assert.equal(pool._particles[0].life, lifeBefore, 'particle freezes during hitstop');
  app.step(30);
  assert.ok(pool._particles[0].life > lifeBefore, 'particle resumes after hitstop expires');

  // Negative gravity lifts steam upward
  pool.clearParticles();
  pool.steam({ x: 0, y: 100, count: 1, speed: 0, speedSpread: 0, gravity: -100, lifeMs: 1000 });
  const startY = pool._particles[0].y;
  app.step(200);
  assert.ok(pool._particles[0].y < startY, 'negative gravity moves steam upward');

  pool.destroy();
  app.destroy();
});

test('Shockwave2D pools rings, supports easing & lighter blend, and decays cleanly', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });
  const scene = new Scene2D();
  const waves = new Shockwave2D({ max: 2 });
  scene.add(waves);
  app.mount(scene);

  waves.emit({ x: 100, y: 200, startRadius: 10, endRadius: 110, lineWidth: 10, durationMs: 200, blendMode: 'lighter' });
  waves.emit({ x: 120, y: 220, startRadius: 20, endRadius: 120, lineWidth: 8, durationMs: 400, blendMode: 'source-over', easing: 'linear' });
  assert.equal(waves.activeCount, 2);

  // Advance so first ring is older, then emit a 3rd ring to confirm oldest slot recycling
  app.step(100);
  assert.equal(waves._rings[0].life, 100);
  assert.equal(waves._rings[1].life, 100);
  app.step(50);
  host.ctx.ops.length = 0;
  app.step(0);
  assert.ok(host.ctx.ops.some((o) => o.op === 'stroke'), 'Shockwave2D strokes active rings');

  waves.emit({ x: 200, y: 200, startRadius: 5, endRadius: 90, durationMs: 300 });
  assert.equal(waves.activeCount, 2, 'pool never exceeds maxRings');

  // HitStop pauses shockwave progression
  const hitStop = app.track(createHitStop(app));
  const lifeSnap = waves._rings[0].life;
  hitStop.trigger(40, 0);
  app.step(40);
  assert.equal(waves._rings[0].life, lifeSnap);

  // Expire all rings (step in chunks <= 100ms due to App dt clamp)
  for (let i = 0; i < 8; i++) app.step(100);
  assert.equal(waves.activeCount, 0);
  app.destroy();
});

test('LiquidSurface2D masks via destination-in without ctx.clip() and simulates fill/splash/tilt', () => {
  const modes = [];
  let clipCalled = false;
  let disposed = false;

  const mockMaskCtx = {
    save() {},
    restore() {},
    setTransform() {},
    clearRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    closePath() {},
    fill() {},
    fillRect() {},
    stroke() {},
    createLinearGradient() { return { addColorStop() {} }; },
    set globalCompositeOperation(v) { modes.push(v); },
    clip() { clipCalled = true; },
  };

  const fakeHost = {
    createOffscreenCanvas(w, h) {
      return {
        width: w,
        height: h,
        getContext: () => mockMaskCtx,
      };
    },
  };

  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });
  const scene = new Scene2D();
  const liquid = new LiquidSurface2D({
    host: fakeHost,
    width: 160,
    height: 220,
    fill: 0.3,
    layers: [
      { color: '#5c2d16', ratio: 0.3 },
      { color: '#84cc16', colorTop: '#bef264', ratio: 0.5 },
      { color: '#fffbeb', colorTop: '#ffffff', ratio: 0.2, foam: true },
    ],
  });
  scene.add(liquid);
  app.mount(scene);

  // Wrap host.ctx.drawImage so render takes the masked path
  let drewMasked = false;
  host.ctx.drawImage = () => { drewMasked = true; };

  liquid.setFill(0.85);
  liquid.splash(1.5);
  liquid.tilt(0.28);
  assert.ok(liquid.splashEnergy > 0, 'splash injects wave energy');

  app.step(32);
  assert.equal(clipCalled, false, 'must never call ctx.clip()');
  assert.ok(modes.includes('destination-in'), 'uses destination-in offscreen mask');
  assert.equal(drewMasked, true, 'draws masked offscreen canvas to target context');
  assert.ok(liquid.fill > 0.3, 'fill smoothly eases toward target');
  assert.ok(liquid.tiltAngle > 0, 'tilt eases toward target angle');

  // Wave and splash energy decay over time
  const energyAfterImpulse = liquid.splashEnergy;
  for (let i = 0; i < 40; i++) app.step(32);
  assert.ok(liquid.splashEnergy < energyAfterImpulse, 'splash energy damps naturally');
  assert.ok(Math.abs(liquid.fill - 0.85) < 0.01, 'fill settles at target');
  assert.ok(Math.abs(liquid.tiltAngle - 0.28) < 0.01, 'tilt settles at target');

  // Dispose offscreen canvas on destroy
  const maskCanvas = liquid._mask.canvas;
  liquid.destroy();
  assert.equal(maskCanvas.width, 0, 'offscreen mask canvas disposed on destroy');
  app.destroy();
});

test('LiquidSurface2D shades only the liquid below its tilted wave', () => {
  const host = createHeadlessHost();
  const liquid = new LiquidSurface2D({
    width: 180, height: 240, fill: 0.5, tiltAngle: 0.2, bubbleCount: 0,
    layers: [{ color: '#38bdf8', ratio: 1 }],
  });
  const fills = [];
  const { ctx } = host;
  ctx.fill = () => {
    const start = ctx.ops.findLastIndex((op) => op.op === 'beginPath');
    fills.push(ctx.ops.slice(start));
  };
  liquid._drawLiquidLayers(ctx, 180, 240);
  assert.equal(ctx.ops.some((op) => op.op === 'fillRect'), false);
  assert.equal(fills.length, 4);
  assert.deepEqual(fills[2], fills[0]);
  assert.deepEqual(fills[3], fills[0]);
});

test('LiquidSurface2D degrades cleanly without host.createOffscreenCanvas', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  delete host.createOffscreenCanvas;
  const app = createApp({ host });
  const scene = new Scene2D();
  const liquid = new LiquidSurface2D({ width: 120, height: 160, fill: 0.6 });
  scene.add(liquid);
  app.mount(scene);

  host.ctx.ops.length = 0;
  app.step(16);
  assert.ok(host.ctx.ops.some((o) => o.op === 'fill'), 'renders liquid layers directly when mask is unavailable');
  assert.equal(host.ctx.ops.some((o) => o.op === 'clip'), false, 'never falls back to ctx.clip()');

  app.destroy();
});

test('LightBurst2D pulses, counter-rotates, decays, and syncs with HitStop', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });
  const scene = new Scene2D();
  const burst = new LightBurst2D({ rayCount: 12, outerRadius: 240, basePower: 0.2 });
  scene.add(burst);
  app.mount(scene);

  burst.pulse(1.0, 2.5);
  assert.ok(burst.power > 1.0);
  const p0 = burst.power;

  host.ctx.ops.length = 0;
  app.step(50);
  assert.ok(host.ctx.ops.some((o) => o.op === 'fill'), 'LightBurst2D renders rays');
  assert.ok(burst.power < p0, 'pulse power decays smoothly');

  const hitStop = app.track(createHitStop(app));
  const rotSnap = burst._rotationA;
  hitStop.trigger(40, 0);
  app.step(40);
  assert.equal(burst._rotationA, rotSnap, 'LightBurst2D pauses during HitStop');

  burst.clearPulse();
  assert.equal(burst.power, 0.2);
  app.destroy();
});

test('SpeedLines2D triggers, auto-sizes inside scene.hud, renders, and expires', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, designWidth: 390, designHeight: 844 });
  const scene = new Scene2D();
  const lines = new SpeedLines2D({ lineCount: 16 });
  scene.hud.add(lines);
  app.mount(scene);

  assert.equal(lines.active, false);
  lines.trigger(120, 0.9, '#fef08a');
  assert.equal(lines.active, true);

  host.ctx.ops.length = 0;
  app.step(16);
  assert.equal(lines.width, 390);
  assert.equal(lines.height, 844);
  assert.ok(host.ctx.ops.some((o) => o.op === 'fill'), 'SpeedLines2D renders impact triangles');

  for (let i = 0; i < 4; i++) app.step(50);
  assert.equal(lines.active, false);
  app.destroy();
});

test('SpriteParticlePool supports flip3d tumbling particles', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, seed: 123 });
  const scene = new Scene2D();
  const pool = new SpriteParticlePool({ max: 12 });
  scene.add(pool);
  app.mount(scene);

  pool.emit({ x: 100, y: 100, count: 4, flip3d: true, flipSpeed: 10, size: 18, lifeMs: 500 });
  const phase0 = pool._particles[0].flipPhase;

  host.ctx.ops.length = 0;
  app.step(50);
  assert.notEqual(pool._particles[0].flipPhase, phase0, 'flipPhase advances during update');
  assert.ok(host.ctx.ops.some((o) => o.op === 'fillRect'), 'flip3d fallback renders tumbling confetti quads');

  app.destroy();
});

test('effect defaults survive explicitly undefined options', () => {
  for (const Effect of [Trail2D, SpeedLines2D, LightBurst2D]) {
    assert.equal(new Effect({ blendMode: undefined }).blendMode, 'lighter');
    assert.equal(new Effect({ blendMode: 'source-over' }).blendMode, null);
  }
  assert.equal(new SpeedLines2D({ zIndex: undefined }).zIndex, 960);
  assert.equal(new ScreenFX2D({ zIndex: undefined }).zIndex, 980);
  assert.deepEqual(new LiquidSurface2D({ anchor: undefined }).anchor, [0.5, 0.5]);
  for (const method of ['splash', 'steam', 'sparkle']) {
    const a = new SpriteParticlePool();
    const b = new SpriteParticlePool();
    assert.equal(a[method](), b[method]({ count: undefined, gravity: undefined, blendMode: undefined }));
    assert.deepEqual(a._particles[0], b._particles[0]);
  }
});

test('SpeedLines2D rebuilds deterministic geometry when lineCount changes', () => {
  const lines = new SpeedLines2D({ lineCount: 8 });
  lines.trigger();
  for (const lineCount of [30, 12]) {
    lines.lineCount = lineCount;
    const reference = new SpeedLines2D({ lineCount });
    reference.trigger();
    const a = createHeadlessHost().ctx;
    const b = createHeadlessHost().ctx;
    lines._drawSelf(a);
    reference._drawSelf(b);
    assert.deepEqual(a.ops, b.ops);
  }
});

test('LiquidSurface2D refreshes a cached mask after mount, resize and host changes', () => {
  const host = createHeadlessHost();
  const node = new LiquidSurface2D();
  node._drawSelf(host.ctx);
  const app = createApp({ host });
  app.mount(new Scene2D().add(node));
  app.render();
  const first = node._mask?.canvas;
  assert.ok(first);
  app.render();
  assert.equal(node._mask.canvas, first);
  node.width = 116;
  node.height = 155;
  app.render();
  assert.equal(first.width, 0);
  const second = node._mask.canvas;
  assert.equal(second.width, 116);
  assert.equal(second.height, 155);
  node.setHost(createHeadlessHost());
  assert.equal(second.width, 0);
  app.render();
  assert.notEqual(node._mask.canvas, second);
  app.destroy();
});

test('liquid fallback multiplies bubble opacity and shades using inherited alpha', () => {
  const { ctx } = createHeadlessHost();
  ctx.globalAlpha = 0.25;
  const fills = [];
  ctx.fill = () => fills.push(ctx.globalAlpha);
  new LiquidSurface2D({ bubbleCount: 1 })._drawSelf(ctx);
  assert.deepEqual(fills.slice(-3), [0.25 * 0.28, 0.25, 0.25]);
  assert.equal(ctx.globalAlpha, 0.25);
});

test('invalid lifetimes cannot exhaust particle and shockwave slots', () => {
  const pool = new SpriteParticlePool({ max: 8 });
  const waves = new Shockwave2D({ max: 1 });
  for (const value of [NaN, Infinity, -Infinity]) {
    pool.emit({ count: 4, lifeMs: value });
    pool.emit({ count: 4, lifeSpread: value });
    waves.emit({ durationMs: value });
    assert.equal(pool.activeCount, 8);
    assert.equal(waves.activeCount, 1);
    pool._update(1000);
    waves._update(1000);
    assert.equal(pool.activeCount, 0);
    assert.equal(waves.activeCount, 0);
  }
});

test('fractional particle steps keep positions finite for invalid drag', () => {
  const pool = new SpriteParticlePool();
  for (const drag of [-1, NaN, Infinity]) pool.emit({ count: 1, drag });
  pool._update(8);
  for (const particle of pool._particles.filter((p) => p.active)) {
    assert.ok(Number.isFinite(particle.x) && Number.isFinite(particle.y));
  }
});

test('particle presets respect an explicit single color', () => {
  for (const preset of ['splash', 'steam', 'sparkle']) {
    const pool = new SpriteParticlePool();
    pool[preset]({ count: 1, color: '#ff5500' });
    assert.equal(pool._particles[0].color, '#ff5500');
  }
});

test('speed lines honor zero strength and recover from non-finite timing', () => {
  const lines = new SpeedLines2D();
  const ctx = createHeadlessHost().ctx;
  let alpha = 0;
  ctx.fill = () => { alpha += ctx.globalAlpha; };
  lines.trigger(100, 0);
  lines._drawSelf(ctx);
  assert.equal(alpha, 0);
  lines.trigger(Infinity);
  lines._update(1000);
  assert.equal(lines.active, false);
});

test('invalid ray and liquid segment counts never create nonterminating draw loops', () => {
  const burst = new LightBurst2D({ rayCount: Infinity });
  const surface = new LiquidSurface2D({ segments: Infinity });
  for (const value of [Infinity, NaN, -Infinity]) {
    assert.equal(burst.rayCount, 14);
    assert.equal(surface.segments, 24);
    burst.rayCount = surface.segments = value;
  }
  assert.equal(burst.rayCount, 14);
  assert.equal(surface.segments, 24);
});
