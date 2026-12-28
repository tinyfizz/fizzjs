// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Run from a fresh directory with only the published package surfaces installed.
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { Scene2D } from 'fizzjs/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createMountScope, createSimulationStep } from 'fizzjs/extensions';
import { createHitStop } from '@tinyfizz/fizzjs-effects';
import { Rig2D } from '@tinyfizz/fizzjs-rig';
import { Paperdoll2D } from '@tinyfizz/fizzjs-motion';

const app = createApp({ host: createHeadlessHost(), fixedStepMs: 10 });
const scene = new Scene2D();
const rig = new Rig2D();
const doll = new Paperdoll2D();
scene.add(rig, doll);
app.mount(scene);
const scope = createMountScope(scene);
const phases = [];
scope.own(createHitStop(app), (stop) => stop.dispose());
scene.onUpdate = createSimulationStep({
  input: () => phases.push('command'),
  physics: (dtMs) => phases.push(dtMs),
  resolve: () => phases.push('score'),
});
scope.own(app.on('afterFixedUpdate', () => phases.push('record')), (off) => off());
app.step(10);
assert.deepEqual(phases, ['command', 10, 'score', 'record']);
scene.dispose();
assert.equal(scope.isCurrent(), false);
assert.ok(rig.destroyed && doll.destroyed);
app.advanceTicks(1);
assert.equal(phases.length, 4);
app.destroy();
console.log('Installed composition, simulation order and teardown passed.');
