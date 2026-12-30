// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Parametric anime proportion rig (head-height canonical unit H) and built-in cel/manga palettes.

function clamp(value, minVal, maxVal) {
  return value < minVal ? minVal : value > maxVal ? maxVal : value;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

export const HEAD_LANDMARKS = Object.freeze({
  viewBox: [220, 240],
  centerX: 110,
  crownY: 34,
  hairlineY: 66,
  browY: 101,
  eyeY: 121,
  eyeOffsetX: 24,
  noseY: 141,
  mouthY: 155,
  chinY: 173,
  earY: 128,
  neckPivot: [110, 186],
});

export const BODY_PRESETS = Object.freeze({
  chibi: Object.freeze({
    headRatio: 2.5,
    age: 0.1,
    genderBias: -0.2,
    shoulderRatio: 0.74,
    waistRatio: 0.60,
    hipRatio: 0.72,
    bust: Object.freeze({ size: 0.1, lift: 0.2 }),
    hips: Object.freeze({ width: 0.9, waistTaper: 0.85, posture: 'standing' }),
    legSplit: 0.40,
    torsoSplit: 0.60,
  }),
  moe: Object.freeze({
    headRatio: 5.5,
    age: 0.32,
    genderBias: -0.55,
    shoulderRatio: 1.18,
    waistRatio: 0.70,
    hipRatio: 1.12,
    bust: Object.freeze({ size: 0.42, lift: 0.35 }),
    hips: Object.freeze({ width: 1.0, waistTaper: 0.72, posture: 'standing' }),
    legSplit: 0.50,
    torsoSplit: 0.50,
  }),
  glamour: Object.freeze({
    headRatio: 6.5,
    age: 0.82,
    genderBias: -0.78,
    shoulderRatio: 1.24,
    waistRatio: 0.64,
    hipRatio: 1.28,
    bust: Object.freeze({ size: 0.78, lift: 0.45 }),
    hips: Object.freeze({ width: 1.16, waistTaper: 0.64, posture: 'standing' }),
    legSplit: 0.52,
    torsoSplit: 0.48,
  }),
  manga: Object.freeze({
    headRatio: 7.5,
    age: 0.72,
    genderBias: 0.65,
    shoulderRatio: 1.56,
    waistRatio: 0.92,
    hipRatio: 1.14,
    bust: Object.freeze({ size: 0.12, lift: 0.15 }),
    hips: Object.freeze({ width: 0.96, waistTaper: 0.84, posture: 'standing' }),
    legSplit: 0.53,
    torsoSplit: 0.47,
  }),
});

export const ANIME_PALETTES = Object.freeze({
  midnight: Object.freeze({
    $skin: '#fff1e8',
    $skinShadow: '#f2c6b8',
    $skinShadow2: '#e2a398',
    $skinLine: '#5c343d',
    $blush: '#ff8da1',
    $hair: '#3e4c80',
    $hairMid: '#313b6b',
    $hairShadow: '#232852',
    $hairBack: '#282f5c',
    $hairHi: '#9cb7ff',
    $hairLine: '#1b1d3d',
    $sclera: '#ffffff',
    $scleraShadow: '#cfd7ee',
    $irisDark: '#7a3519',
    $iris: '#eb9628',
    $irisGlow: '#ffd466',
    $irisBounce: '#fff6b8',
    $irisPupil: '#2e1620',
    $lash: '#24182c',
    $lip: '#f06b85',
    $lipDark: '#b83755',
    $lipHi: '#ffd9e3',
    $mouthInner: '#a84255',
    $tongue: '#f58296',
    $cloth: '#29335c',
    $clothShadow: '#1c2240',
    $clothAccent: '#d93855',
    $clothLine: '#1b1d3d',
    $line: '#1b1d3d',
    $acc: '#ffd452',
    $accShadow: '#d99826',
  }),
  sakura: Object.freeze({
    $skin: '#fff2ec',
    $skinShadow: '#f4c5bc',
    $skinShadow2: '#e39e98',
    $skinLine: '#633741',
    $blush: '#ff7e9b',
    $hair: '#f29bb8',
    $hairMid: '#e37ea3',
    $hairShadow: '#bd5984',
    $hairBack: '#cc6892',
    $hairHi: '#ffe5f0',
    $hairLine: '#662b4a',
    $sclera: '#ffffff',
    $scleraShadow: '#d9d8ed',
    $irisDark: '#125963',
    $iris: '#2bbf9f',
    $irisGlow: '#7af0d0',
    $irisBounce: '#d9fff6',
    $irisPupil: '#142f3b',
    $lash: '#3b2136',
    $lip: '#f26b8d',
    $lipDark: '#ba3a5e',
    $lipHi: '#ffe0eb',
    $mouthInner: '#b54860',
    $tongue: '#ff8ca4',
    $cloth: '#3d3357',
    $clothShadow: '#28213b',
    $clothAccent: '#f5b841',
    $clothLine: '#382442',
    $line: '#3b2136',
    $acc: '#78e6cc',
    $accShadow: '#3ba896',
  }),
  silver: Object.freeze({
    $skin: '#fdf2ee',
    $skinShadow: '#ebd1cc',
    $skinShadow2: '#d9b3b0',
    $skinLine: '#523642',
    $blush: '#ff96ad',
    $hair: '#dcd9ee',
    $hairMid: '#c4c0de',
    $hairShadow: '#9693bd',
    $hairBack: '#aba7cf',
    $hairHi: '#ffffff',
    $hairLine: '#3d3a5c',
    $sclera: '#ffffff',
    $scleraShadow: '#d8d5eb',
    $irisDark: '#6e112d',
    $iris: '#d93255',
    $irisGlow: '#ff7895',
    $irisBounce: '#ffd1dc',
    $irisPupil: '#2b0d1b',
    $lash: '#2d233b',
    $lip: '#e35d7b',
    $lipDark: '#9e2645',
    $lipHi: '#ffdbe4',
    $mouthInner: '#9c3b50',
    $tongue: '#f27993',
    $cloth: '#2a263d',
    $clothShadow: '#1b1829',
    $clothAccent: '#5294e2',
    $clothLine: '#1d1a30',
    $line: '#2d233b',
    $acc: '#e63956',
    $accShadow: '#9e1c36',
  }),
  scarlet: Object.freeze({
    $skin: '#fff1ea',
    $skinShadow: '#ecc0b4',
    $skinShadow2: '#d89b94',
    $skinLine: '#5c2e38',
    $blush: '#ff7d96',
    $hair: '#8c223c',
    $hairMid: '#6b162e',
    $hairShadow: '#450c21',
    $hairBack: '#541027',
    $hairHi: '#ff8da6',
    $hairLine: '#2b0817',
    $sclera: '#ffffff',
    $scleraShadow: '#cfd6eb',
    $irisDark: '#124a42',
    $iris: '#2ab88e',
    $irisGlow: '#82f0c4',
    $irisBounce: '#e8ffcf',
    $irisPupil: '#14262b',
    $lash: '#240f1d',
    $lip: '#e04868',
    $lipDark: '#9e2340',
    $lipHi: '#ffd6e0',
    $mouthInner: '#9e2e49',
    $tongue: '#f57d98',
    $cloth: '#23192b',
    $clothShadow: '#140d1a',
    $clothAccent: '#9c1c3b',
    $clothLine: '#1a0b17',
    $line: '#2b0817',
    $acc: '#ffd666',
    $accShadow: '#c78c20',
  }),
  mangaBw: Object.freeze({
    $skin: '#ffffff',
    $skinShadow: '#e0e0e0',
    $skinShadow2: '#b8b8b8',
    $skinLine: '#111111',
    $blush: '#d4d4d4',
    $hair: '#171717',
    $hairMid: '#242424',
    $hairShadow: '#0a0a0a',
    $hairBack: '#121212',
    $hairHi: '#ffffff',
    $hairLine: '#080808',
    $sclera: '#ffffff',
    $scleraShadow: '#d8d8d8',
    $irisDark: '#121212',
    $iris: '#3b3b3b',
    $irisGlow: '#8c8c8c',
    $irisBounce: '#ededed',
    $irisPupil: '#080808',
    $lash: '#080808',
    $lip: '#2e2e2e',
    $lipDark: '#111111',
    $lipHi: '#ffffff',
    $mouthInner: '#1c1c1c',
    $tongue: '#999999',
    $cloth: '#222222',
    $clothShadow: '#0d0d0d',
    $clothAccent: '#ffffff',
    $clothLine: '#0a0a0a',
    $line: '#0d0d0d',
    $acc: '#ffffff',
    $accShadow: '#999999',
  }),
});

/**
 * Create a canonical anime body proportion rig anchored to head height `H`.
 * Supports presets (`chibi`, `moe`, `glamour`, `manga`) and orthogonal anatomical knobs:
 * `headRatio`, `age`, `yaw`, `weight` (realistic fat distribution preserving wrist/ankle bones),
 * `muscle`, `genderBias`, `bust`, and `hips`.
 */
export function createBodyRig(bodySpec = {}) {
  const presetKey = Object.hasOwn(BODY_PRESETS, bodySpec.preset) ? bodySpec.preset : 'moe';
  const preset = BODY_PRESETS[presetKey];

  const headHeight = Math.max(20, Number.isFinite(bodySpec.headHeight) ? bodySpec.headHeight : 64);
  const headRatio = clamp(Number.isFinite(bodySpec.headRatio) ? bodySpec.headRatio : preset.headRatio, 2.0, 9.0);
  const age = clamp(Number.isFinite(bodySpec.age) ? bodySpec.age : preset.age, 0, 1);
  const yaw = clamp(Number.isFinite(bodySpec.yaw) ? bodySpec.yaw : 0, -0.6, 0.6);
  const weight = clamp(Number.isFinite(bodySpec.weight) ? bodySpec.weight : 0, -1, 1);
  const muscle = clamp(Number.isFinite(bodySpec.muscle) ? bodySpec.muscle : 0.15, 0, 1);
  const genderBias = clamp(Number.isFinite(bodySpec.genderBias) ? bodySpec.genderBias : preset.genderBias, -1, 1);

  const bustInput = bodySpec.bust || {};
  const bustSize = clamp(Number.isFinite(bustInput.size) ? bustInput.size : preset.bust.size, 0, 1.3);
  const bustLift = clamp(Number.isFinite(bustInput.lift) ? bustInput.lift : preset.bust.lift, -0.5, 1);

  const hipsInput = bodySpec.hips || {};
  const hipWidthMul = clamp(Number.isFinite(hipsInput.width) ? hipsInput.width : preset.hips.width, 0.65, 1.5);
  const waistTaper = clamp(Number.isFinite(hipsInput.waistTaper) ? hipsInput.waistTaper : preset.hips.waistTaper, 0.45, 1.25);
  const posture = ['standing', 'seated', 'side34'].includes(hipsInput.posture) ? hipsInput.posture : preset.hips.posture;
  const spineBend = clamp(Number.isFinite(bodySpec.spineBend) ? bodySpec.spineBend : 0, -1, 1);
  const shoulderTilt = clamp(Number.isFinite(bodySpec.shoulderTilt) ? bodySpec.shoulderTilt : 0, -0.45, 0.45);
  const hipTilt = clamp(Number.isFinite(bodySpec.hipTilt) ? bodySpec.hipTilt : 0, -0.45, 0.45);

  const origin = Array.isArray(bodySpec.origin) ? bodySpec.origin : [160, 28];
  const cx = Number(origin[0]) || 160;
  const crownY = Number(origin[1]) || 28;
  const H = headHeight;
  const totalHeight = H * headRatio;

  // Head & facial landmarks (age shifts eyes higher & lengthens lower face; yaw shifts centerline)
  const faceWidth = H * lerp(0.84, 0.72, age) * (1 + weight * 0.09);
  const faceCenterX = cx + yaw * faceWidth * 0.34;
  const eyeY = crownY + H * lerp(0.61, 0.54, age);
  const browY = eyeY - H * lerp(0.14, 0.16, age);
  const noseY = eyeY + H * lerp(0.14, 0.20, age);
  const mouthY = eyeY + H * lerp(0.24, 0.31, age);
  const chinY = crownY + H;
  const earY = eyeY + H * 0.06;

  const baseEyeOffset = faceWidth * 0.27;
  const absYaw = Math.abs(yaw);
  const eyeScaleNear = 1 + absYaw * 0.04;
  const eyeScaleFar = 1 - absYaw * 0.32;
  const eyeOffsetNear = baseEyeOffset * (1 + absYaw * 0.05);
  const eyeOffsetFar = baseEyeOffset * (1 - absYaw * 0.34);

  // Vertical body landmarks driven by H and headRatio
  const bodySpan = Math.max(H * 1.2, totalHeight - H);
  const neckLen = H * lerp(0.16, 0.30, clamp((headRatio - 2.5) / 5.0, 0, 1));
  const neckY = chinY + neckLen * 0.45;
  const shoulderY = chinY + neckLen;
  const torsoLen = bodySpan * preset.torsoSplit;
  const legLen = bodySpan * preset.legSplit;

  const chestY = shoulderY + torsoLen * 0.30;
  const underBustY = shoulderY + torsoLen * 0.46;
  const waistY = shoulderY + torsoLen * 0.66;
  const pelvisY = shoulderY + torsoLen;

  // Realistic fat-mask & muscle distribution:
  // Bony landmarks (wrist, ankle, clavicle) stay nearly invariant with `weight`,
  // while waist, hips, thighs, and upper arms respond strongly to `weight`.
  const yawCompress = 1 - absYaw * 0.22;
  const shoulderWidth = H * (preset.shoulderRatio + genderBias * 0.14 + muscle * 0.18 + weight * 0.05) * yawCompress;
  const chestWidth = shoulderWidth * lerp(0.84, 0.90, (genderBias + 1) * 0.5) * (1 + weight * 0.12 + muscle * 0.08);
  const waistWidth = H * preset.waistRatio * waistTaper * (1 + weight * 0.26 + Math.max(0, genderBias) * 0.12) * yawCompress;
  const seatedSpread = posture === 'seated' ? 1.14 : 1.0;
  const hipWidth = H * preset.hipRatio * hipWidthMul * seatedSpread *
    (1 + weight * 0.22 - Math.max(0, genderBias) * 0.10) * yawCompress;

  const neckRadius = H * lerp(0.14, 0.17, (genderBias + 1) * 0.5) * (1 + muscle * 0.12 + weight * 0.06);
  const thighRadius = H * lerp(0.24, 0.29, clamp((headRatio - 2.5) / 4.5, 0, 1)) *
    (1 + weight * 0.28 + muscle * 0.10) * (posture === 'seated' ? 1.08 : 1);
  const calfRadius = thighRadius * 0.64 * (1 + muscle * 0.10);
  const ankleRadius = H * 0.082 * (1 + weight * 0.03 + muscle * 0.03); // Bony landmark: nearly invariant!
  const upperArmRadius = H * 0.135 * (1 + weight * 0.22 + muscle * 0.18);
  const forearmRadius = upperArmRadius * 0.78;
  const wristRadius = H * 0.064 * (1 + weight * 0.03 + muscle * 0.03); // Bony landmark: nearly invariant!

  const shoulderHalf = shoulderWidth * 0.5;
  const hipHalf = hipWidth * 0.5;
  const waistHalf = waistWidth * 0.5;
  const chestHalf = chestWidth * 0.5;

  const upperArmLen = torsoLen * 0.58;
  const forearmLen = torsoLen * 0.50;
  const thighLen = legLen * 0.50;
  const shinLen = legLen * 0.50;

  const sCurveShift = posture === 'standing' ? -hipHalf * 0.06 : (posture === 'side34' ? -hipHalf * 0.14 : 0);
  const bendSpan = H * 0.34 * spineBend;
  const chestCenterX = cx + bendSpan * 0.42;
  const underBustCenterX = cx + bendSpan * 0.68;
  const waistCenterX = cx + bendSpan * 0.92;
  const hipCenterX = cx + sCurveShift - bendSpan * 0.35;

  const shoulderDy = Math.sin(shoulderTilt) * shoulderHalf;
  const hipDy = Math.sin(hipTilt) * hipHalf;

  const shoulderL = [round2(cx - shoulderHalf), round2(shoulderY - shoulderDy)];
  const shoulderR = [round2(cx + shoulderHalf), round2(shoulderY + shoulderDy)];
  const elbowL = [round2(shoulderL[0] - H * 0.12), round2(shoulderL[1] + upperArmLen)];
  const elbowR = [round2(shoulderR[0] + H * 0.12), round2(shoulderR[1] + upperArmLen)];
  const wristL = [round2(elbowL[0] - H * 0.05), round2(elbowL[1] + forearmLen)];
  const wristR = [round2(elbowR[0] + H * 0.05), round2(elbowR[1] + forearmLen)];

  const hipL = [round2(hipCenterX - hipHalf * 0.52), round2(pelvisY - hipDy * 0.52)];
  const hipR = [round2(hipCenterX + hipHalf * 0.52), round2(pelvisY + hipDy * 0.52)];

  let kneeL;
  let kneeR;
  let ankleL;
  let ankleR;
  if (posture === 'seated') {
    kneeL = [round2(hipL[0] - H * 0.24), round2(pelvisY + thighLen * 0.52)];
    kneeR = [round2(hipR[0] + H * 0.34), round2(pelvisY + thighLen * 0.44)];
    ankleL = [round2(kneeL[0] + H * 0.10), round2(kneeL[1] + shinLen * 0.92)];
    ankleR = [round2(kneeR[0] - H * 0.12), round2(kneeR[1] + shinLen * 0.92)];
  } else {
    kneeL = [round2(hipL[0] + H * 0.04), round2(pelvisY + thighLen)];
    kneeR = [round2(hipR[0] - H * 0.04), round2(pelvisY + thighLen)];
    ankleL = [round2(kneeL[0] - H * 0.02), round2(pelvisY + legLen)];
    ankleR = [round2(kneeR[0] + H * 0.02), round2(pelvisY + legLen)];
  }

  // Garment anchor curves (for seamless dress/top/pleatedSkirt placement)
  const neckline = [
    [round2(cx - shoulderHalf * 0.58), round2(shoulderY - shoulderDy * 0.58 + H * 0.04)],
    [round2(cx), round2(shoulderY + H * 0.22)],
    [round2(cx + shoulderHalf * 0.58), round2(shoulderY + shoulderDy * 0.58 + H * 0.04)],
  ];
  const underBustLine = [
    [round2(underBustCenterX - chestHalf * 0.88), round2(underBustY - shoulderDy * 0.35)],
    [round2(underBustCenterX), round2(underBustY + H * 0.05)],
    [round2(underBustCenterX + chestHalf * 0.88), round2(underBustY + shoulderDy * 0.35)],
  ];
  const waistLine = [
    [round2(waistCenterX - waistHalf), round2(waistY - hipDy * 0.4)],
    [round2(waistCenterX), round2(waistY + H * 0.04)],
    [round2(waistCenterX + waistHalf), round2(waistY + hipDy * 0.4)],
  ];
  const hipContour = [
    [round2(hipCenterX - hipHalf), round2(pelvisY - hipDy - H * 0.06)],
    [round2(hipCenterX - hipHalf * 0.55), round2(pelvisY - hipDy * 0.55 + H * 0.14)],
    [round2(hipCenterX), round2(pelvisY + H * 0.18)],
    [round2(hipCenterX + hipHalf * 0.55), round2(pelvisY + hipDy * 0.55 + H * 0.14)],
    [round2(hipCenterX + hipHalf), round2(pelvisY + hipDy - H * 0.06)],
  ];

  return {
    preset: presetKey,
    headHeight: H,
    headRatio,
    totalHeight: round2(totalHeight),
    params: {
      age,
      yaw,
      weight,
      muscle,
      genderBias,
      spineBend,
      shoulderTilt,
      hipTilt,
      bust: { size: bustSize, lift: bustLift },
      hips: { width: hipWidthMul, waistTaper, posture },
    },
    head: {
      centerX: round2(cx),
      faceCenterX: round2(faceCenterX),
      crownY: round2(crownY),
      hairlineY: round2(crownY + H * 0.22),
      browY: round2(browY),
      eyeY: round2(eyeY),
      noseY: round2(noseY),
      mouthY: round2(mouthY),
      chinY: round2(chinY),
      earY: round2(earY),
      faceWidth: round2(faceWidth),
      eyeOffsetNear: round2(eyeOffsetNear),
      eyeOffsetFar: round2(eyeOffsetFar),
      eyeScaleNear: round2(eyeScaleNear),
      eyeScaleFar: round2(eyeScaleFar),
      neckPivot: [round2(cx), round2(neckY)],
    },
    joints: {
      neck: [round2(cx), round2(neckY)],
      clavicle: [round2(cx), round2(shoulderY)],
      shoulderL,
      shoulderR,
      elbowL,
      elbowR,
      wristL,
      wristR,
      chest: [round2(chestCenterX), round2(chestY)],
      underBust: [round2(underBustCenterX), round2(underBustY)],
      waist: [round2(waistCenterX), round2(waistY)],
      pelvis: [round2(hipCenterX), round2(pelvisY)],
      hipL,
      hipR,
      kneeL,
      kneeR,
      ankleL,
      ankleR,
    },
    radii: {
      neck: round2(neckRadius),
      upperArm: round2(upperArmRadius),
      forearm: round2(forearmRadius),
      wrist: round2(wristRadius),
      thigh: round2(thighRadius),
      calf: round2(calfRadius),
      ankle: round2(ankleRadius),
      shoulderWidth: round2(shoulderWidth),
      chestWidth: round2(chestWidth),
      waistWidth: round2(waistWidth),
      hipWidth: round2(hipWidth),
    },
    lengths: {
      upperArm: round2(upperArmLen),
      forearm: round2(forearmLen),
      thigh: round2(thighLen),
      shin: round2(shinLen),
      torso: round2(torsoLen),
    },
    garment: {
      neckline,
      underBustLine,
      waistLine,
      hipContour,
    },
  };
}
