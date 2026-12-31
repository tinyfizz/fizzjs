// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import { createHeadlessHost } from 'fizzjs/host/headless';
import {
  bakeVectorDoc,
  createVectorSprite,
  compileVectorDocToSvg,
  validateVectorDoc,
  celShape,
  inkStroke,
  mirrorGroup,
  outlineGroup,
  hatchRegion,
  screentoneRegion,
  softGlow,
  tintedOutline,
  type VectorDoc,
} from '@tinyfizz/fizzjs-vector';
import {
  deriveHueShiftedRamp,
  solveTwoBoneIK,
  spineEnvelope,
  taperBlade,
  fluffContour,
  radialCluster,
} from '@tinyfizz/fizzjs-vector/organic';
import {
  ANIME_PALETTES,
  createBodyRig,
  animeTorso,
  bustForm,
  hipPelvisForm,
  animeLimb,
  animeHand,
  animeFoot,
  animeEye,
  animeEyebrow,
  animeNose,
  animeMouth,
  animeEar,
  animeHead,
  hairClump,
  hairBangs,
  hairFlow,
  hairAhoge,
  pleatedSkirt,
  clothFold,
  speechBubble,
  sparkleStar,
  speedLinesVfx,
} from '@tinyfizz/fizzjs-vector/anime';
import {
  ANIMAL_PALETTES,
  SEASON_PALETTES,
  celCat,
  celTree,
  celFlower,
  celGrassTuft,
  celCloud,
  celRock,
  celTerrain,
  furTuft,
  fluffyEar,
  fluffyTail,
} from '@tinyfizz/fizzjs-vector/nature';
import {
  PROP_PALETTES,
  materialPattern,
  bevelPanel,
  celBox,
  celCylinder,
  celRoof,
  celBuilding,
  celWheel,
  celVehicle,
  celContainer,
  celTool,
  celFurniture,
} from '@tinyfizz/fizzjs-vector/props';
import {
  WEATHER_PALETTES,
  jaggedPath,
  celSunMoon,
  celRainbow,
  celFogBand,
  celLightning,
  windRibbon,
  rainDropStamp,
  snowFlakeStamp,
  leafPetalStamp,
  flameStamp,
  smokePuffStamp,
  splashStamp,
  magicCircle,
  createStampDoc,
} from '@tinyfizz/fizzjs-vector/fx';

const host = createHeadlessHost({ width: 320, height: 320 });
const ramp = deriveHueShiftedRamp('#3e4c80');
const ik = solveTwoBoneIK([0, 0], [50, 80], 60, 60, { bendDirection: 1 });
const rig = createBodyRig({ preset: 'glamour', headHeight: 60, weight: 0.2, yaw: 0.2, spineBend: 0.35, shoulderTilt: -0.18, hipTilt: 0.16 });
const head = animeHead({ cx: 160, cy: 65, yaw: -0.15 });
const lineSpec = tintedOutline('#99dd9a', { width: 1.1 });
const torso = animeTorso({ rig });
const bust = bustForm({ rig });
const hips = hipPelvisForm({ rig, posture: 'seated' });
const box = celBox({ x: 20, y: 20, width: 50, height: 40 });
const tool = celTool({ cx: 100, cy: 100, kind: 'sword' });
const jag = jaggedPath([0, 0], [30, 80], { seed: 7 });
const stampDoc: VectorDoc = createStampDoc(snowFlakeStamp({ radius: 12 }), { size: 36, palette: WEATHER_PALETTES.snow });

const doc: VectorDoc = {
  viewBox: [320, 420],
  pivot: [160, 380],
  palette: {
    ...ANIME_PALETTES.midnight,
    ...ANIMAL_PALETTES.orangeTabby,
    ...SEASON_PALETTES.spring,
    ...PROP_PALETTES.cozyDay,
    ...WEATHER_PALETTES.sunny,
    $custom: ramp.base,
  },
  layers: [
    celCloud({ cx: 80, cy: 40 }),
    celTerrain({ x: 0, y: 280, width: 320, height: 140 }),
    celRock({ cx: 40, cy: 310, variant: 'peak', snowCap: true }),
    celTree({ cx: 240, cy: 260 }),
    celCat({ cx: 70, cy: 280 }),
    furTuft({ cx: 90, cy: 280, openBase: true }),
    fluffyEar({ cx: 120, cy: 40, kind: 'cat', furDensity: 1.1, openBase: true }),
    fluffyTail({ start: [180, 260], mid: [240, 230], end: [260, 170], tipColor: '#ffffff' }),
    celFlower({ cx: 120, cy: 300, kind: 'sakura' }),
    celGrassTuft({ cx: 160, cy: 310 }),
    box,
    bevelPanel({ x: 10, y: 10, width: 30, height: 20, chamfer: true, glint: true }),
    celCylinder({ cx: 50, cy: 50, rx: 12, height: 28 }),
    materialPattern({ kind: 'wood', x: 0, y: 0, width: 30, height: 20 }),
    celRoof({ x: 20, y: 20, width: 50 }),
    celBuilding({ x: 20, y: 120, width: 70, floors: 2, style: 'cottage' }),
    celWheel({ cx: 80, cy: 200, radius: 14 }),
    celVehicle({ cx: 140, cy: 200, kind: 'car' }),
    celContainer({ cx: 200, cy: 200, kind: 'chest', openness: 0.6 }),
    tool,
    celFurniture({ cx: 250, cy: 200, kind: 'lamp' }),
    celSunMoon({ cx: 280, cy: 40, kind: 'sun' }),
    celRainbow({ cx: 160, cy: 180, radius: 100 }),
    celFogBand({ cx: 160, cy: 220 }),
    celLightning({ start: [100, 0], end: [110, 90] }),
    windRibbon({ cx: 120, cy: 80 }),
    rainDropStamp({ cx: 40, cy: 80, variant: 'streak' }),
    leafPetalStamp({ cx: 60, cy: 80, kind: 'sakura' }),
    flameStamp({ cx: 80, cy: 80 }),
    smokePuffStamp({ cx: 100, cy: 80 }),
    splashStamp({ cx: 120, cy: 80 }),
    magicCircle({ cx: 160, cy: 120, radius: 30 }),
    torso,
    bust,
    hips,
    animeLimb({ kind: 'leg', start: torso.anchors.hipL, mid: ik.mid, end: ik.end }),
    animeHand({ wrist: rig.joints.wristL, gesture: 'fistSide', openWrist: true }),
    animeHand({ wrist: rig.joints.wristR, gesture: 'fistBack', openWrist: true }),
    animeHand({ wrist: rig.joints.wristR, gesture: 'fist' }),
    animeFoot({ ankle: rig.joints.ankleL, heel: [130, 380], toe: [155, 382], footwear: 'flipFlop' }),
    animeEye({ cx: 140, cy: 60, side: -1, style: 'glamour', mode: 'starry' }),
    animeEyebrow({ cx: 140, cy: 60, side: -1, mood: 'smug' }),
    animeNose({ cx: 160, cy: 76, style: 'manga' }),
    animeMouth({ cx: 160, cy: 90, expression: 'mangaGrin' }),
    animeEar({ cx: 125, cy: 35, kind: 'cat' }),
    head,
    hairClump({ root: [160, 30], tip: [140, 80] }),
    hairBangs({ cx: 160, cy: 50, style: 'hime', variation: 0.8, splitTips: 0.6, flyaways: 4, seed: 'bangs', sideLocks: true, sideLength: 52, partX: 0 }),
    hairFlow({ root: [130, 80], tip: [40, 240], bend: -35, curl: 0.45, wisps: true, variation: 1, splitTips: 0.7, flyaways: 3, seed: 9 }),
    hairAhoge({ root: [160, 20], height: 28, curl: 18 }),
    softGlow({ cx: 160, cy: 70, rx: 18, ry: 10, color: '$blush', alpha: 0.4 }),
    pleatedSkirt({ waistLine: torso.anchors.waistLine, tilt: -0.1, flare: 0.35, underShadow: true, beltClips: [{ t: 0.35 }] }),
    clothFold({ origin: [140, 160], end: [170, 200], hatch: true }),
    speechBubble({ cx: 240, cy: 60, style: 'oval' }),
    sparkleStar({ cx: 40, cy: 40 }),
    speedLinesVfx({ cx: 160, cy: 160, count: 10 }),
    celShape({ base: { type: 'ellipse', cx: 160, cy: 160, rx: 10, ry: 10 }, fill: '$custom' }),
    inkStroke({ points: [[0, 0, 1], [10, 10, 0.5]], fill: '$line' }),
    mirrorGroup(160, [taperBlade({ root: [150, 10], tip: [140, 40] })]),
    outlineGroup({
      outline: { color: '$skinLine', width: 1.1 },
      children: [
        { type: 'ellipse', cx: 100, cy: 100, rx: 14, ry: 12, fill: '$skin' },
        { type: 'ellipse', cx: 112, cy: 104, rx: 10, ry: 9, fill: '$skin' },
      ],
      creases: [{ type: 'path', d: 'M 102 100 Q 108 104 112 106', stroke: { color: '$skinLine', width: 0.6 } }],
    }),
    hatchRegion({ shape: { type: 'ellipse', cx: 50, cy: 50, rx: 12, ry: 12 }, crossHatch: true }),
    screentoneRegion({ shape: { type: 'ellipse', cx: 80, cy: 50, rx: 12, ry: 12 }, fade: 'top-to-bottom' }),
    spineEnvelope({ start: [0, 0], mid: [0, 20], end: [0, 40] }),
    fluffContour({ cx: 100, cy: 100, rx: 20, ry: 15 }),
    radialCluster({ count: 3, buildItem: ({ x, y }) => ({ type: 'ellipse', cx: x, cy: y, rx: 2, ry: 2 }) }),
  ],
};

const result = validateVectorDoc(doc);
const svg: string = compileVectorDocToSvg(doc);
const baked = bakeVectorDoc(host, doc, { scale: 1 });
const spriteHandle = createVectorSprite(host, doc, { scale: 1 });
spriteHandle.rebake({ paletteOverrides: ANIME_PALETTES.sakura });
spriteHandle.dispose();
baked.dispose();
void result;
void svg;
void jag;
void stampDoc;
void tool.anchors.grip;
void box.anchors.topCenter;
void head.anchors.eyeR;
void lineSpec.width;

function verifyRequiredInputs() {
  // @ts-expect-error A cel needs its base.
  celShape();
  // @ts-expect-error A stroke needs control points.
  inkStroke();
  // @ts-expect-error A hatch needs a shape.
  hatchRegion();
  // @ts-expect-error A tone needs a shape.
  screentoneRegion();
}
void verifyRequiredInputs;

// Type-check the committed cleanup diagnostic without creating a runtime resource.
import type { VectorSpriteOptions } from '@tinyfizz/fizzjs-vector';
const cleanupOptions: VectorSpriteOptions = { onCleanupError(error) { const committed: true = error.committed; void committed; } };
void cleanupOptions;
