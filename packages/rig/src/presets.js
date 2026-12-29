// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

const DEFAULT_BONES = {
  body: 'body',
  head: 'head',
  leftLeg: 'leftLeg',
  rightLeg: 'rightLeg',
  leftArm: 'leftArm',
  rightArm: 'rightArm',
  tail: 'tail',
};

function resolveBones(custom) {
  return custom ? { ...DEFAULT_BONES, ...custom } : DEFAULT_BONES;
}

function num(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Biomechanically coordinated walk cycle with cartoon comedy controls.
 * - Default (`sameSideArms: false`): natural opposite arm-to-leg phase & double-frequency torso bounce.
 * - Comedy (`sameSideArms: true`): synchronized same-side arm-and-leg march.
 * - `exaggeration`: scales stride, bounce, arm swing, and head/tail swagger cleanly.
 */
export function createWalkClip(options = {}) {
  const b = resolveBones(options.bones);
  const ex = Math.max(0.1, num(options.exaggeration, 1));
  const durationMs = Math.max(120, num(options.durationMs, 640));
  const stride = num(options.stride, 0.34) * ex;
  const armSwing = num(options.armSwing, 0.28) * ex;
  const bounce = num(options.bounce, 6) * ex;
  const lean = num(options.lean, 0.04) * ex;
  const headTilt = num(options.headTilt, 0.045) * ex;
  const tailSwing = num(options.tailSwing, 0.16) * ex;
  const armSign = options.sameSideArms ? 1 : -1;

  return {
    durationMs,
    loop: options.loop !== undefined ? Boolean(options.loop) : true,
    keyframes: [
      {
        t: 0,
        bones: {
          [b.body]: { y: 0, rotation: lean },
          [b.head]: { rotation: -headTilt },
          [b.leftLeg]: { rotation: stride },
          [b.rightLeg]: { rotation: -stride },
          [b.leftArm]: { rotation: armSwing * armSign },
          [b.rightArm]: { rotation: -armSwing * armSign },
          [b.tail]: { rotation: tailSwing },
        },
      },
      {
        t: 0.25,
        bones: {
          [b.body]: { y: -bounce, rotation: lean * 0.7 },
          [b.head]: { rotation: 0 },
          [b.leftLeg]: { rotation: 0 },
          [b.rightLeg]: { rotation: 0 },
          [b.leftArm]: { rotation: 0 },
          [b.rightArm]: { rotation: 0 },
          [b.tail]: { rotation: 0 },
        },
      },
      {
        t: 0.5,
        bones: {
          [b.body]: { y: 0, rotation: lean },
          [b.head]: { rotation: headTilt },
          [b.leftLeg]: { rotation: -stride },
          [b.rightLeg]: { rotation: stride },
          [b.leftArm]: { rotation: -armSwing * armSign },
          [b.rightArm]: { rotation: armSwing * armSign },
          [b.tail]: { rotation: -tailSwing },
        },
      },
      {
        t: 0.75,
        bones: {
          [b.body]: { y: -bounce, rotation: lean * 0.7 },
          [b.head]: { rotation: 0 },
          [b.leftLeg]: { rotation: 0 },
          [b.rightLeg]: { rotation: 0 },
          [b.leftArm]: { rotation: 0 },
          [b.rightArm]: { rotation: 0 },
          [b.tail]: { rotation: 0 },
        },
      },
    ],
  };
}

/**
 * High-energy run cycle with forward torso lean, airborne lift, and comedy controls
 * (`sameSideArms: true` for goofy frantic sprint, negative `lean` for dramatic panic lean-back).
 */
export function createRunClip(options = {}) {
  const b = resolveBones(options.bones);
  const ex = Math.max(0.1, num(options.exaggeration, 1));
  const durationMs = Math.max(100, num(options.durationMs, 380));
  const stride = num(options.stride, 0.58) * ex;
  const armSwing = num(options.armSwing, 0.52) * ex;
  const bounce = num(options.bounce, 14) * ex;
  const lean = num(options.lean, 0.16) * ex;
  const headCounter = -lean * 0.45;
  const headTilt = num(options.headTilt, 0.04) * ex;
  const tailSwing = num(options.tailSwing, 0.28) * ex;
  const armSign = options.sameSideArms ? 1 : -1;

  return {
    durationMs,
    loop: options.loop !== undefined ? Boolean(options.loop) : true,
    keyframes: [
      {
        t: 0,
        bones: {
          [b.body]: { y: 2, rotation: lean, scaleX: 1.04, scaleY: 0.96 },
          [b.head]: { rotation: headCounter - headTilt },
          [b.leftLeg]: { rotation: stride },
          [b.rightLeg]: { rotation: -stride },
          [b.leftArm]: { rotation: armSwing * armSign },
          [b.rightArm]: { rotation: -armSwing * armSign },
          [b.tail]: { rotation: -0.25 + tailSwing },
        },
      },
      {
        t: 0.25,
        bones: {
          [b.body]: { y: -bounce, rotation: lean * 1.15, scaleX: 0.94, scaleY: 1.07 },
          [b.head]: { rotation: headCounter },
          [b.leftLeg]: { rotation: 0.12 * ex },
          [b.rightLeg]: { rotation: -0.12 * ex },
          [b.leftArm]: { rotation: 0 },
          [b.rightArm]: { rotation: 0 },
          [b.tail]: { rotation: -0.35 },
        },
      },
      {
        t: 0.5,
        bones: {
          [b.body]: { y: 2, rotation: lean, scaleX: 1.04, scaleY: 0.96 },
          [b.head]: { rotation: headCounter + headTilt },
          [b.leftLeg]: { rotation: -stride },
          [b.rightLeg]: { rotation: stride },
          [b.leftArm]: { rotation: -armSwing * armSign },
          [b.rightArm]: { rotation: armSwing * armSign },
          [b.tail]: { rotation: -0.25 - tailSwing },
        },
      },
      {
        t: 0.75,
        bones: {
          [b.body]: { y: -bounce, rotation: lean * 1.15, scaleX: 0.94, scaleY: 1.07 },
          [b.head]: { rotation: headCounter },
          [b.leftLeg]: { rotation: -0.12 * ex },
          [b.rightLeg]: { rotation: 0.12 * ex },
          [b.leftArm]: { rotation: 0 },
          [b.rightArm]: { rotation: 0 },
          [b.tail]: { rotation: -0.35 },
        },
      },
    ],
  };
}

/**
 * 3-beat physical jump clip:
 * 1) Anticipation crouch squash -> 2) Airborne stretch & raised paws -> 3) Landing impact squash -> 4) Settle.
 */
export function createJumpClip(options = {}) {
  const b = resolveBones(options.bones);
  const ex = Math.max(0.1, num(options.exaggeration, 1));
  const durationMs = Math.max(180, num(options.durationMs, 560));
  const height = num(options.height, 58) * ex;
  const squash = Math.min(0.28, num(options.anticipation, 0.14) * ex);

  return {
    durationMs,
    loop: options.loop !== undefined ? Boolean(options.loop) : false,
    keyframes: [
      {
        t: 0,
        bones: {
          [b.body]: { y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
          [b.head]: { rotation: 0 },
          [b.leftArm]: { rotation: 0 },
          [b.rightArm]: { rotation: 0 },
          [b.leftLeg]: { rotation: 0 },
          [b.rightLeg]: { rotation: 0 },
          [b.tail]: { rotation: 0 },
        },
      },
      {
        t: 0.18,
        bones: {
          [b.body]: { y: 6 * ex, scaleX: 1 + squash, scaleY: 1 - squash, rotation: 0.05 * ex },
          [b.head]: { rotation: 0.06 * ex },
          [b.leftArm]: { rotation: -0.35 * ex },
          [b.rightArm]: { rotation: -0.35 * ex },
          [b.leftLeg]: { rotation: 0.18 * ex },
          [b.rightLeg]: { rotation: -0.18 * ex },
          [b.tail]: { rotation: -0.25 * ex },
        },
      },
      {
        t: 0.52,
        bones: {
          [b.body]: { y: -height, scaleX: 1 - squash * 0.65, scaleY: 1 + squash * 0.85, rotation: -0.04 * ex },
          [b.head]: { rotation: -0.08 * ex },
          [b.leftArm]: { rotation: 0.75 * ex },
          [b.rightArm]: { rotation: 0.75 * ex },
          [b.leftLeg]: { rotation: -0.25 * ex },
          [b.rightLeg]: { rotation: 0.25 * ex },
          [b.tail]: { rotation: 0.35 * ex },
        },
      },
      {
        t: 0.84,
        bones: {
          [b.body]: { y: 5 * ex, scaleX: 1 + squash * 0.9, scaleY: 1 - squash * 0.85, rotation: 0.03 * ex },
          [b.head]: { rotation: 0.05 * ex },
          [b.leftArm]: { rotation: -0.2 * ex },
          [b.rightArm]: { rotation: -0.2 * ex },
          [b.leftLeg]: { rotation: 0.1 * ex },
          [b.rightLeg]: { rotation: -0.1 * ex },
          [b.tail]: { rotation: -0.2 * ex },
        },
      },
      {
        t: 1,
        bones: {
          [b.body]: { y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
          [b.head]: { rotation: 0 },
          [b.leftArm]: { rotation: 0 },
          [b.rightArm]: { rotation: 0 },
          [b.leftLeg]: { rotation: 0 },
          [b.rightLeg]: { rotation: 0 },
          [b.tail]: { rotation: 0 },
        },
      },
    ],
  };
}

/**
 * 3-beat combat / slap / pounce strike clip:
 * 1) Wind-up pull-back -> 2) Core-leads-limb snap strike -> 3) Overshoot follow-through -> 4) Recovery.
 */
export function createStrikeClip(options = {}) {
  const b = resolveBones(options.bones);
  const ex = Math.max(0.1, num(options.exaggeration, 1));
  const dir = options.direction === -1 ? -1 : 1;
  const durationMs = Math.max(150, num(options.durationMs, 420));
  const strikeBone = options.strikeArm === 'leftArm' ? b.leftArm : b.rightArm;
  const offBone = options.strikeArm === 'leftArm' ? b.rightArm : b.leftArm;
  const lunge = num(options.lunge, 16) * ex * dir;

  return {
    durationMs,
    loop: options.loop !== undefined ? Boolean(options.loop) : false,
    keyframes: [
      {
        t: 0,
        bones: {
          [b.body]: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
          [b.head]: { rotation: 0 },
          [strikeBone]: { rotation: 0 },
          [offBone]: { rotation: 0 },
          [b.tail]: { rotation: 0 },
        },
      },
      {
        t: 0.24,
        bones: {
          // Wind-up pull-back
          [b.body]: { x: -lunge * 0.45, y: 4 * ex, rotation: -0.16 * ex * dir, scaleX: 1.08, scaleY: 0.93 },
          [b.head]: { rotation: 0.08 * ex * dir },
          [strikeBone]: { rotation: -0.85 * ex * dir },
          [offBone]: { rotation: 0.3 * ex * dir },
          [b.tail]: { rotation: 0.35 * ex * dir },
        },
      },
      {
        t: 0.44,
        bones: {
          // Explosive strike snap
          [b.body]: { x: lunge, y: -3 * ex, rotation: 0.20 * ex * dir, scaleX: 1.12, scaleY: 0.92 },
          [b.head]: { rotation: -0.10 * ex * dir },
          [strikeBone]: { rotation: 1.05 * ex * dir },
          [offBone]: { rotation: -0.45 * ex * dir },
          [b.tail]: { rotation: -0.45 * ex * dir },
        },
      },
      {
        t: 0.66,
        bones: {
          // Follow-through overshoot
          [b.body]: { x: lunge * 0.65, y: 2 * ex, rotation: 0.10 * ex * dir, scaleX: 0.97, scaleY: 1.03 },
          [b.head]: { rotation: -0.04 * ex * dir },
          [strikeBone]: { rotation: 0.55 * ex * dir },
          [offBone]: { rotation: -0.2 * ex * dir },
          [b.tail]: { rotation: -0.2 * ex * dir },
        },
      },
      {
        t: 1,
        bones: {
          [b.body]: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
          [b.head]: { rotation: 0 },
          [strikeBone]: { rotation: 0 },
          [offBone]: { rotation: 0 },
          [b.tail]: { rotation: 0 },
        },
      },
    ],
  };
}
