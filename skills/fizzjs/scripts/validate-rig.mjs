// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Resolve the development tool from the authoring project, even for a linked SDK.
const require = createRequire(resolve('package.json'));
const Ajv = require('ajv');
const ajv = new Ajv({ strict: true, allErrors: true, ownProperties: true });
const load = (name) => JSON.parse(readFileSync(new URL(`../../../schemas/${name}.schema.json`, import.meta.url), 'utf8'));
const clip = load('animation-clip');
const manifest = load('rig-manifest');
ajv.addSchema(clip);
const validators = { clip: ajv.getSchema(clip.$id), manifest: ajv.compile(manifest) };

function checkFrames(value, path, checkPose) {
  let previous = -1;
  for (const [index, frame] of value.keyframes.entries()) {
    const at = `${path}/keyframes/${index}`;
    if (frame.t <= previous) throw new Error(`${at}/t must increase strictly`);
    previous = frame.t;
    checkPose?.(frame.bones, `${at}/bones`);
  }
}

export function validateRig(value, kind = 'manifest') {
  const validate = validators[kind];
  if (!Object.hasOwn(validators, kind)) throw new Error('Expected manifest or clip');
  if (!validate(value)) throw new Error(ajv.errorsText(validate.errors, { separator: '\n' }));
  if (kind === 'clip') return checkFrames(value, '');

  const names = new Set();
  function walk(bones, path) {
    for (const [index, bone] of bones.entries()) {
      const at = `${path}/${index}`;
      if (names.has(bone.name)) throw new Error(`${at}/name duplicate bone ${bone.name}`);
      names.add(bone.name);
      if (bone.children) walk(bone.children, `${at}/children`);
    }
  }
  walk(value.skeleton, '/skeleton');
  if (value.bones !== undefined && value.bones !== names.size) {
    throw new Error(`/bones expected ${names.size}`);
  }
  function checkBone(name, path) {
    if (!names.has(name)) throw new Error(`${path} unknown bone ${name}`);
  }
  function checkPose(pose, path) {
    for (const name of Object.keys(pose)) checkBone(name, path);
  }
  for (const [name, pose] of Object.entries(value.poses || {})) checkPose(pose, `/poses/${name}`);
  for (const [name, action] of Object.entries(value.clips || {})) checkFrames(action, `/clips/${name}`, checkPose);
  const { lookAt, blink, springs = [] } = value.controllers || {};
  const features = new Set(value.features);
  for (const [index, spring] of springs.entries()) checkBone(spring.bone, `/controllers/springs/${index}/bone`);
  if (features.has('springTail')) checkBone('tail', '/features/springTail');
  if (lookAt || features.has('lookAt')) {
    checkBone(lookAt?.bone ?? (names.has('head') ? 'head' : 'body'), '/controllers/lookAt/bone');
  }
  if (blink || features.has('blink')) {
    checkBone(blink?.bone ?? 'eyes', '/controllers/blink/bone');
    if ((blink?.minIntervalMs ?? 2200) > (blink?.maxIntervalMs ?? 4600)) {
      throw new Error('/controllers/blink minimum interval exceeds maximum');
    }
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , kind, file] = process.argv;
  try {
    if (!file) throw new Error('Usage: validate-rig.mjs <manifest|clip> <file.json>');
    validateRig(JSON.parse(readFileSync(file, 'utf8')), kind);
    console.log(`Valid ${kind}: ${file}`);
  } catch (error) {
    console.error(`${file || 'Rig'}: ${error.message}`);
    process.exitCode = 1;
  }
}
