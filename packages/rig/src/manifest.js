// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Rig2D } from './bone.js';
import { BlinkController, LookAt2D, SpringFollow } from './constraints.js';
import { PosePlayer } from './pose-player.js';
import { createJumpClip, createRunClip, createStrikeClip, createWalkClip } from './presets.js';

/**
 * Build a Rig2D and auto-wire its controllers directly from an industry-standard Rig Manifest:
 * `{ id, lod, bones, parts, features, skeleton, controllers }`.
 *
 * @param {object} manifest - Declarative Rig Manifest JSON
 * @param {(partDef: object, bone: import('./bone.js').Bone2D) => any} [resolvePart]
 *   Optional factory returning a Node2D visual for each bone that declares `part` or `image`.
 * @param {object} [options] - Optional Rig2D position/zIndex overrides (`x`, `y`, `zIndex`, `rng`)
 */
export function createRigFromManifest(manifest, resolvePart = null, options = {}) {
  if (!manifest || typeof manifest !== 'object') {
    throw new Error('FizzJS Rig: createRigFromManifest requires a manifest object');
  }

  const ctrlCfg = (manifest.controllers && typeof manifest.controllers === 'object') ? manifest.controllers : {};

  const springDefs = Array.isArray(ctrlCfg.springs) ? ctrlCfg.springs : [];
  const targets = new Set();
  for (const def of springDefs) {
    if (!def?.bone) continue;
    if (targets.has(def.bone)) throw new Error(`FizzJS Rig: duplicate spring target ${def.bone}`);
    targets.add(def.bone);
  }

  const rig = new Rig2D({
    x: options.x !== undefined ? options.x : (manifest.x || 0),
    y: options.y !== undefined ? options.y : (manifest.y || 0),
    zIndex: options.zIndex !== undefined ? options.zIndex : (manifest.zIndex || 0),
    bones: Array.isArray(manifest.skeleton) ? manifest.skeleton : [],
  });

  try {
    return configureRig(rig, manifest, resolvePart, options, ctrlCfg, springDefs);
  } catch (error) {
    try { rig.destroy(); } catch (cleanup) { console.error('Rig rollback failed', cleanup); }
    throw error;
  }
}

function configureRig(rig, manifest, resolvePart, options, ctrlCfg, springDefs) {
  // Walk skeleton defs to attach visual nodes via resolvePart
  if (typeof resolvePart === 'function' && Array.isArray(manifest.skeleton)) {
    const attachRecursive = (defs) => {
      for (let i = 0; i < defs.length; i++) {
        const def = defs[i];
        if (!def || !def.name) continue;
        const bone = rig.getBone(def.name);
        if (bone && (def.part || def.image)) {
          const visual = resolvePart(def, bone);
          if (visual) bone.attach(visual);
        }
        if (Array.isArray(def.children)) {
          attachRecursive(def.children);
        }
      }
    };
    attachRecursive(manifest.skeleton);
  }

  const features = new Set(Array.isArray(manifest.features) ? manifest.features : []);
  // 1. Springs (secondary inertia follow-through)
  const springs = Object.create(null);
  for (let i = 0; i < springDefs.length; i++) {
    const sd = springDefs[i];
    const targetBone = sd && sd.bone ? rig.getBone(sd.bone) : null;
    if (targetBone) {
      springs[sd.bone] = rig.use(new SpringFollow(targetBone, sd));
    }
  }
  if (features.has('springTail') && !springs.tail && rig.getBone('tail')) {
    springs.tail = rig.use(new SpringFollow(rig.getBone('tail'), { stiffness: 170, damping: 10, inertiaGain: 0.45 }));
  }

  // 2. LookAt2D (smooth gaze / head tilt)
  let gaze = null;
  if (features.has('lookAt') || ctrlCfg.lookAt) {
    const la = ctrlCfg.lookAt || {};
    const lookBone = rig.getBone(la.bone || 'head') || rig.getBone('body');
    if (lookBone) {
      gaze = rig.use(new LookAt2D(lookBone, {
        ...la,
        originX: la.originX !== undefined ? la.originX : rig.x,
        originY: la.originY !== undefined ? la.originY : (rig.y - 100),
      }));
    }
  }

  // 3. BlinkController (natural randomized eye blink)
  let blink = null;
  if (features.has('blink') || ctrlCfg.blink) {
    const bl = ctrlCfg.blink || {};
    const eyeNode = bl.eyeNode || rig.getBone(bl.bone || 'eyes');
    if (eyeNode || bl.openNode || bl.closedNode) {
      blink = rig.use(new BlinkController({
        ...bl,
        eyeNode,
        rng: options.rng || bl.rng,
      }));
    }
  }

  // 4. PosePlayer with feature-declared preset clips
  const clips = { ...(manifest.clips || {}) };
  if (features.has('walk') && !clips.walk) clips.walk = createWalkClip();
  if (features.has('run') && !clips.run) clips.run = createRunClip();
  if (features.has('jump') && !clips.jump) clips.jump = createJumpClip();
  if (features.has('strike') && !clips.strike) clips.strike = createStrikeClip();

  const poses = rig.use(new PosePlayer(rig, {
    poses: {
      idle: { body: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } },
      ...(manifest.poses || {}),
    },
    clips,
  }));

  return {
    rig,
    manifest,
    poses,
    gaze,
    blink,
    springs,
    features,
  };
}
