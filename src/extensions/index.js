// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import { createScope, mounts } from '../core/scope.js';

// Capture identity before starting async work. Every mount gets its own cleanup.
export function createMountScope(scene) {
  const mount = mounts.get(scene);
  if (!mount || mount.closing || scene.destroyed) {
    throw new Error('createMountScope requires a mounted scene');
  }
  const scope = createScope('FizzJS extension');
  let active = true;
  const lifetime = {
    isCurrent() {
      return active && mounts.get(scene) === mount && !mount.closing && !scene.destroyed;
    },
    own(resource, release) {
      if (typeof release !== 'function') throw new TypeError('Expected a release function');
      if (!lifetime.isCurrent()) {
        release(resource);
        return null;
      }
      scope.track(resource, () => release(resource));
      return resource;
    },
    dispose() {
      if (!active) return;
      active = false;
      mount.untrack(lifetime);
      scope.flush();
    },
  };
  return mount.track(lifetime);
}

const phases = ['input', 'decide', 'physics', 'resolve', 'present'];

// Compile once per game. Providers adapt their own units at the phase boundary.
export function createSimulationStep(handlers) {
  for (const name of Object.keys(handlers)) {
    if (!phases.includes(name) || typeof handlers[name] !== 'function') {
      throw new TypeError('Invalid simulation phase: ' + name);
    }
  }
  const steps = phases.filter((name) => Object.hasOwn(handlers, name)).map((name) => handlers[name]);
  return (dtMs) => {
    for (const step of steps) {
      const result = step(dtMs);
      if (typeof result?.then === 'function') {
        Promise.resolve(result).catch((error) => console.error('Async simulation failed', error));
        throw new TypeError('Simulation phases must be synchronous');
      }
    }
  };
}
