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

  return {
    particles,

    pop(node, opts = {}) {
      if (!node || !scene.tweens) return;
      const peakX = opts.scaleX !== undefined ? opts.scaleX : (opts.scale || 1.14);
      const peakY = opts.scaleY !== undefined ? opts.scaleY : (opts.scale ? 2 - opts.scale : 0.88);
      const pressMs = opts.pressMs || 65;
      const recoverMs = opts.durationMs || 240;

      scene.tweens.killOf(node);
      scene.tweens
        .to(node, { scaleX: peakX, scaleY: peakY }, pressMs, Ease.quadOut)
        .onComplete(() => {
          scene.tweens.to(node, { scaleX: 1, scaleY: 1 }, recoverMs, Ease.elasticOut);
        });
    },

    shake(targetOrCamera, intensity = 6, durationMs = 140) {
      if (!targetOrCamera) return;
      if (typeof targetOrCamera.shake === 'function') {
        targetOrCamera.shake(intensity, durationMs);
        return;
      }
      const originX = targetOrCamera.x || 0;
      scene.tweens.killOf(targetOrCamera);
      scene.tweens
        .to(targetOrCamera, { x: originX + intensity }, durationMs * 0.25, Ease.quadOut)
        .onComplete(() => {
          scene.tweens
            .to(targetOrCamera, { x: originX - intensity * 0.7 }, durationMs * 0.35, Ease.quadInOut)
            .onComplete(() => {
              scene.tweens.to(targetOrCamera, { x: originX }, durationMs * 0.4, Ease.quadOut);
            });
        });
    },

    burst(pos, opts = {}) {
      particles.burst({ x: pos.x, y: pos.y, ...opts });
    },

    floatText(pos, text, opts = {}) {
      particles.floatText({ x: pos.x, y: pos.y, text, ...opts });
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
