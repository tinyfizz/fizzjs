// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Resolve the development tool from the authoring project, even for a linked SDK.
const require = createRequire(resolve('package.json'));

const load = (name) => JSON.parse(readFileSync(new URL(`../assets/schemas/${name}.schema.json`, import.meta.url), 'utf8'));
let validators;
function getValidators() {
  if (!validators) {
    const Ajv = require('ajv');
    const ajv = new Ajv({ strict: true, allErrors: true, ownProperties: true });
    const clip = load('animation-clip');
    ajv.addSchema(clip);
    validators = { clip: ajv.getSchema(clip.$id), manifest: ajv.compile(load('rig-manifest')) };
  }
  return validators;
}

function invalid(path, message) {
  const issues = [{ path, keyword: 'validation', message }];
  throw Object.assign(new Error(path + ' ' + message), { issues });
}

const token = (key) => key.replaceAll('~', '~0').replaceAll('/', '~1');

function checkFrames(value, path, checkPose) {
  let previous = -1;
  for (const [index, frame] of value.keyframes.entries()) {
    const at = `${path}/keyframes/${index}`;
    if (frame.t <= previous) invalid(`${at}/t`, 'must increase strictly');
    previous = frame.t;
    checkPose?.(frame.bones, `${at}/bones`);
  }
}

export function validateRig(value, kind = 'manifest') {
  const validators = getValidators();
  const validate = validators[kind];
  if (!Object.hasOwn(validators, kind)) throw new Error('Expected manifest or clip');
  if (!validate(value)) {
    const issues = validate.errors.map(({ instancePath, keyword, message, params }) =>
      ({ path: instancePath, keyword, message, params }));
    throw Object.assign(new Error(issues.map((e) => e.path + ' ' + e.message).join('\n')), { issues });
  }
  if (kind === 'clip') return checkFrames(value, '');

  const names = new Set();
  function walk(bones, path) {
    for (const [index, bone] of bones.entries()) {
      const at = `${path}/${index}`;
      if (names.has(bone.name)) invalid(`${at}/name`, `duplicate bone ${bone.name}`);
      names.add(bone.name);
      if (bone.children) walk(bone.children, `${at}/children`);
    }
  }
  walk(value.skeleton, '/skeleton');
  if (value.bones !== undefined && value.bones !== names.size) {
    invalid('/bones', `expected ${names.size}`);
  }
  function checkBone(name, path) {
    if (!names.has(name)) invalid(path, `unknown bone ${name}`);
  }
  function checkPose(pose, path) {
    for (const name of Object.keys(pose)) checkBone(name, `${path}/${token(name)}`);
  }
  for (const [name, pose] of Object.entries(value.poses || {})) checkPose(pose, `/poses/${token(name)}`);
  for (const [name, action] of Object.entries(value.clips || {})) checkFrames(action, `/clips/${token(name)}`, checkPose);
  const { lookAt, blink, springs = [] } = value.controllers || {};
  const features = new Set(value.features);
  const targets = new Set();
  for (const [index, spring] of springs.entries()) {
    const path = `/controllers/springs/${index}/bone`;
    checkBone(spring.bone, path);
    if (targets.has(spring.bone)) invalid(path, `duplicate spring target ${spring.bone}`);
    targets.add(spring.bone);
  }
  const featurePath = (name) => '/features/' + value.features.indexOf(name);
  if (features.has('springTail')) checkBone('tail', featurePath('springTail'));
  if (lookAt || features.has('lookAt')) {
    checkBone(lookAt?.bone ?? (names.has('head') ? 'head' : 'body'),
      lookAt ? (lookAt.bone ? '/controllers/lookAt/bone' : '/controllers/lookAt') : featurePath('lookAt'));
  }
  if (blink || features.has('blink')) {
    checkBone(blink?.bone ?? 'eyes',
      blink ? (blink.bone ? '/controllers/blink/bone' : '/controllers/blink') : featurePath('blink'));
    if ((blink?.minIntervalMs ?? 2200) > (blink?.maxIntervalMs ?? 4600)) {
      invalid('/controllers/blink', 'minimum interval exceeds maximum');
    }
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const [kind, file, ...extra] = args.filter((arg) => arg !== '--json');
  try {
    if (!file || extra.length) throw new Error('Usage: validate-rig.mjs <manifest|clip> <file.json> [--json]');
    validateRig(JSON.parse(readFileSync(file, 'utf8')), kind);
    console.log(json ? JSON.stringify({ ok: true, kind, file, issues: [] }) : `Valid ${kind}: ${file}`);
  } catch (error) {
    const issues = error.issues || [{
      path: '',
      keyword: error.code || (error instanceof SyntaxError ? 'syntax' : 'validation'),
      message: error.message,
    }];
    if (json) console.log(JSON.stringify({ ok: false, kind, file, issues }));
    else console.error(`${file || 'Rig'}: ${error.message}`);
    process.exitCode = 1;
  }
}
