// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import { Circle2D, Scene2D } from 'fizzjs/2d';
import { stepBody } from 'fizzjs/physics';

/**
 * Application recipe. Callbacks belong to the caller and can survive a remount.
 * @param {{ advance?: typeof stepBody, playBounce?: () => void }} [options]
 */
export function createBounceScene({ advance = stepBody, playBounce } = {}) {
  if (typeof advance !== 'function') throw new TypeError('advance must implement stepBody');
  if (playBounce !== undefined && typeof playBounce !== 'function') {
    throw new TypeError('playBounce must be a function');
  }
  const scene = new Scene2D();
  const ball = new Circle2D({ x: 100, y: 80, radius: 12, anchor: 'center' });
  const options = { gravity: 980, bounce: 0.8, radius: ball.radius, bounds: { bottom: 320 } };
  const sound = playBounce ?? (() => scene.app?.host.audio?.playSfx('bounce'));
  scene.add(ball);
  scene.onUpdate = (dtMs) => {
    const result = advance(ball, dtMs, options);
    if (typeof result?.grounded !== 'boolean' || typeof result.bounced !== 'boolean' ||
        typeof /** @type {any} */ (result).then === 'function') {
      throw new TypeError('advance must synchronously return boolean grounded and bounced flags');
    }
    if (result.bounced) sound();
  };
  return scene;
}
