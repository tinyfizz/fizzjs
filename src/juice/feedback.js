// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Ease } from '../core/ease.js';
import { ParticlePool } from './particles.js';

export function createJuice(scene, options = {}) {
  const particles = new ParticlePool({
    max: options.maxParticles || 120,
    maxTexts: options.maxTexts || 24,
    zIndex: options.zIndex !== undefined ? options.zIndex : 1000,
    rng: options.rng || null,
  });

  const targetLayer = options.layer === 'hud' && scene.hud ? scene.hud : scene;
  targetLayer.add(particles);
  const shakes = new WeakMap();
  const pops = new WeakMap();

  return {
    particles,

    pop(node, options = {}) {
      if (!node || !scene.tweens) return;
      const peakX = options.scaleX !== undefined ? options.scaleX : (options.scale || 1.14);
      const peakY = options.scaleY !== undefined ? options.scaleY : (options.scale ? 2 - options.scale : 0.88);
      const pressMs = options.pressMs || 65;
      const recoverMs = options.durationMs || 240;

      pops.get(node)?.cancel();
      const press = scene.tweens.to(node, { scaleX: peakX, scaleY: peakY }, pressMs, Ease.quadOut);
      pops.set(node, press);
      press.onComplete(() => {
        if (node.destroyed) return;
        const recover = scene.tweens.to(node, { scaleX: 1, scaleY: 1 }, recoverMs, Ease.elasticOut);
        pops.set(node, recover);
        recover.onComplete(() => pops.delete(node));
      });
    },

    shake(target, intensity = 6, durationMs = 140) {
      if (!target) return;
      if (typeof target.shake === 'function') {
        target.shake(intensity, durationMs);
        return;
      }
      if (!scene.tweens || target.destroyed) return;
      const previous = shakes.get(target);
      const origin = previous?.handle?.active ? previous.origin : (target.x || 0);
      previous?.handle.cancel();
      const state = { origin, handle: null };
      shakes.set(target, state);
      const move = (x, fraction, ease, next) => {
        state.handle = scene.tweens.to(target, { x }, durationMs * fraction, ease).onComplete(next);
      };
      move(origin + intensity, 0.25, Ease.quadOut, () => {
        move(origin - intensity * 0.7, 0.35, Ease.quadInOut, () => {
          move(origin, 0.4, Ease.quadOut, () => shakes.delete(target));
        });
      });
    },

    burst(pos, options = {}) {
      particles.burst({ x: pos.x, y: pos.y, ...options });
    },

    confetti(pos, options = {}) {
      particles.confetti({ x: pos.x, y: pos.y, ...options });
    },

    floatText(pos, text, options = {}) {
      particles.floatText({ x: pos.x, y: pos.y, text, ...options });
    },

    countUp(from, to, durationMs, onUpdate) {
      if (typeof onUpdate !== 'function') return null;
      const state = { v: Number(from) || 0 };
      const target = Number(to) || 0;
      const dur = Math.max(16, durationMs || 400);
      if (!scene.tweens) {
        onUpdate(target);
        return null;
      }
      let last = null;
      const emit = (v) => {
        const rounded = Math.round(v);
        if (rounded !== last) {
          last = rounded;
          onUpdate(rounded);
        }
      };
      const proxy = {
        get v() { return state.v; },
        set v(val) {
          state.v = val;
          emit(val);
        },
      };
      return scene.tweens.to(proxy, { v: target }, dur, Ease.quadOut).onComplete(() => emit(target));
    },

    pulse(node, options = {}) {
      if (!node || !scene.tweens) return { cancel() {} };
      const minScale = options.minScale !== undefined ? options.minScale : 0.96;
      const maxScale = options.maxScale !== undefined ? options.maxScale : 1.06;
      const periodMs = Math.max(120, options.periodMs || 700);
      let cancelled = false;
      let handle = null;
      const loopUp = () => {
        if (cancelled || node._destroyed) return;
        handle = scene.tweens.to(node, { scaleX: maxScale, scaleY: maxScale }, periodMs * 0.5, Ease.quadInOut).onComplete(loopDown);
      };
      const loopDown = () => {
        if (cancelled || node._destroyed) return;
        handle = scene.tweens.to(node, { scaleX: minScale, scaleY: minScale }, periodMs * 0.5, Ease.quadInOut).onComplete(loopUp);
      };
      loopUp();
      return {
        cancel() {
          cancelled = true;
          if (handle) handle.cancel();
          node.scaleX = 1;
          node.scaleY = 1;
        },
      };
    },

    combo(count, pos) {
      if (count < 2) return;
      particles.floatText({
        x: pos.x,
        y: pos.y - 24,
        text: `COMBO x${count}!`,
        color: '#fb923c',
        fontSize: Math.min(54, 34 + count * 3),
        durationMs: 780,
      });
      particles.burst({ x: pos.x, y: pos.y, count: Math.min(28, 10 + count * 3) });
      scene.camera.shake(Math.min(12, 4 + count), 150);
    },
  };
}
