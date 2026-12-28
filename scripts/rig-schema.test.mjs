// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { Circle2D } from 'fizzjs/2d';
import {
  createRigFromManifest,
  createWalkClip,
  createRunClip,
  createJumpClip,
  createStrikeClip,
} from '@tinyfizz/fizzjs-rig';
import { validateRig } from '../skills/fizzjs/scripts/validate-rig.mjs';

const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const json = (file) => JSON.parse(read(file));
const demo = json('examples/fizz-runway/assets/fizzy-hd/rig.manifest.json');
const character = json('skills/fizzjs/assets/character.json');
const nod = json('skills/fizzjs/assets/nod.json');

test('The demo manifest resolves its declared artwork and preset actions', () => {
  validateRig(demo);
  const { rig, poses, springs, gaze } = createRigFromManifest(demo, (def) => {
    assert.ok(read('examples/fizz-runway/' + def.image).length);
    return new Circle2D({ radius: 5 });
  });
  assert.deepEqual(rig.boneNames, demo.parts);
  assert.ok(springs.tail && gaze);
  for (const name of ['walk', 'run', 'jump', 'strike']) {
    assert.ok(poses.play(name));
    rig.tick(30);
    for (const bone of rig.boneNames) assert.ok(Number.isFinite(rig.getBone(bone).rotation));
  }
  rig.destroy();
});

test('All built-in clips and custom non-looping keyframes validate and play', () => {
  for (const clip of [createWalkClip(), createRunClip(), createJumpClip(), createStrikeClip(), nod]) {
    validateRig(clip, 'clip');
    validateRig({ ...demo, clips: { action: clip } });
  }
  const manifest = { ...character, clips: { nod } };
  validateRig(manifest);
  const { rig, poses, blink, gaze, springs } = createRigFromManifest(manifest);
  assert.ok(gaze && springs.tail);
  assert.ok(poses.transitionTo('curious', { durationMs: 0 }));
  assert.equal(rig.getBone('head').rotation, 0.12);
  assert.ok(poses.play('nod', { blendMs: 0 }));
  blink.triggerBlink();
  assert.ok(rig.getBone('eyes').scaleY < 1);
  rig.tick(200);
  assert.equal(rig.getBone('head').rotation, 0.2);
  rig.tick(200);
  assert.equal(poses.isPlaying, false);
  assert.equal(rig.getBone('head').rotation, 0);
  assert.equal(rig.getBone('eyes').scaleY, 1);
  rig.destroy();
});

test('Malformed clips fail standalone and nested validation', () => {
  const frame = (t) => ({ t, bones: {} });
  for (const patch of [
    { durationMs: 0 }, { loop: 1 }, { keyframes: [] },
    { keyframes: [frame(-1)] }, { keyframes: [frame(1.1)] },
    { keyframes: [frame(0.5), frame(0.4)] }, { keyframes: [frame(0), frame(0)] },
    { keyframes: [{ t: 0, bones: { head: { angle: 2 } } }] },
    { keyframes: [{ t: 0, bones: { head: { rotation: '90deg' } } }] },
  ]) {
    const action = { ...nod, ...patch };
    assert.throws(() => validateRig(action, 'clip'), /durationMs|loop|keyframes/);
    assert.throws(() => validateRig({ ...character, clips: { action } }), /clips\/action/);
  }
});

test('Reject invalid layers, missing controllers and references ignored by permissive playback', () => {
  for (const [patch, error] of [
    [{ skeleton: [] }, /skeleton/],
    [{ skeleton: [{ name: ' ' }] }, /name/],
    [{ skeleton: [{ name: 'a', children: [{ name: 'a' }] }] }, /duplicate bone/],
    [{ skeleton: [{ name: 'body', pivotX: 1.1 }] }, /pivotX/],
    [{ bones: 99 }, /bones expected/],
    [{ parts: 7 }, /parts/],
    [{ features: ['typo'] }, /features/],
    [{ skeleton: [{ name: 'body' }], poses: {}, features: ['blink'] }, /unknown bone eyes/],
    [{ poses: { wave: { hand: { x: 1 } } } }, /unknown bone hand/],
    [{ controllers: { lookAt: { bone: 'missing' } } }, /unknown bone missing/],
    [{ controllers: { springs: [{ bone: 'missing' }] } }, /unknown bone missing/],
    [{ controllers: { blink: { minIntervalMs: 500, maxIntervalMs: 100 } } }, /minimum interval/],
    [{ features: [], poses: {}, controllers: {}, skeleton: [{ name: 'body' }], clips: { nod } }, /unknown bone head/],
  ]) assert.throws(() => validateRig({ ...character, ...patch }), error);
});

test('Schema property names follow serializable Rig declarations', () => {
  const manifest = json('schemas/rig-manifest.schema.json');
  const clip = json('schemas/animation-clip.schema.json');
  const declarations = ts.createSourceFile('index.d.ts', read('packages/rig/src/index.d.ts'), ts.ScriptTarget.Latest);
  const members = (name) => declarations.statements
    .find((node) => ts.isInterfaceDeclaration(node) && node.name.text === name)
    .members.map((member) => member.name.text);
  const check = (schema, fields) => assert.deepEqual(Object.keys(schema.properties).sort(), fields.sort());
  check(manifest, members('RigManifest'));
  const boneFields = new Set([...members('BoneDef'), ...members('ManifestBoneDef')]);
  boneFields.delete('attachment');
  check(manifest.definitions.bone, [...boneFields]);
  check(clip, members('PoseClipDef'));
  check(clip.properties.keyframes.items, members('PoseKeyframe'));
  check(clip.definitions.pose.additionalProperties, members('BoneDelta'));
  const controls = manifest.properties.controllers.properties;
  check(controls.springs.items, ['bone', ...members('SpringFollowOptions')]);
  check(controls.lookAt, ['bone', ...members('LookAt2DOptions')]);
  check(controls.blink, ['bone', ...members('BlinkControllerOptions').filter((key) => !['rng', 'eyeNode', 'openNode', 'closedNode'].includes(key))]);
});

test('Authoring CLI reports failure to automation and identifies the input file', () => {
  const run = (kind, file) => spawnSync(process.execPath, ['skills/fizzjs/scripts/validate-rig.mjs', kind, file], { encoding: 'utf8' });
  const file = 'skills/fizzjs/assets/nod.json';
  assert.equal(run('clip', file).status, 0);
  assert.equal(run('manifest', 'skills/fizzjs/assets/character.json').status, 0);
  const invalid = run('manifest', file);
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /nod.json.*skeleton/);
});
