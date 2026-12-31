// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { Rig2D } from '@tinyfizz/fizzjs-rig';
import { SpriteParticlePool, ScreenFX2D } from '@tinyfizz/fizzjs-effects';
import {
  parseSvgPath,
  computeParsedBounds,
  buildInkPolygon,
  hachureFill,
  buildScreentoneDots,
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
} from '../src/index.js';
import {
  deriveHueShiftedRamp,
  solveTwoBoneIK,
  spineEnvelope,
  taperBlade,
  fluffContour,
  radialCluster,
} from '../src/organic.js';
import {
  BODY_PRESETS,
  ANIME_PALETTES,
  createBodyRig,
  bustForm,
  hipPelvisForm,
  animeTorso,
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
  rosePetal,
  heartPop,
  sweatDrop,
  angerVein,
  gloomLines,
  shockBolts,
  energySlashAura,
  speedLinesVfx,
} from '../src/anime.js';
import {
  ANIMAL_PALETTES,
  SEASON_PALETTES,
  celAnimalHead,
  animalPaw,
  animalTail,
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
} from '../src/nature.js';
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
} from '../src/props.js';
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
} from '../src/fx.js';

function createInstrumentedHost() {
  const baseHost = createHeadlessHost({ width: 320, height: 320 });
  const calls = [];
  const wrapContext = (ctx) => new Proxy(ctx, {
    get(target, prop) {
      if (prop === 'clip') {
        throw new Error('Forbidden ctx.clip() was invoked');
      }
      const val = target[prop];
      if (typeof val === 'function') {
        return (...args) => {
          calls.push(String(prop));
          return val.apply(target, args);
        };
      }
      return val;
    },
  });

  return {
    host: {
      ...baseHost,
      createOffscreenCanvas(width, height) {
        const canvas = baseHost.createOffscreenCanvas(width, height);
        const origGetContext = canvas.getContext.bind(canvas);
        canvas.getContext = (type) => wrapContext(origGetContext(type));
        return canvas;
      },
    },
    calls,
  };
}

test('Layer 1: validates, compiles SVG, and bakes all 8 node types headlessly without ctx.clip()', () => {
  const { host, calls } = createInstrumentedHost();
  const doc = {
    viewBox: [200, 200],
    pivot: [100, 150],
    palette: {
      $base: '#ffddcc',
      $shadow: '#d9a596',
      $line: '#221820',
      $accent: '#4a90e2',
    },
    layers: [
      { type: 'path', d: 'M 10 10 L 190 10 L 190 190 L 10 190 Z', fill: '$base', stroke: { color: '$line', width: 2 } },
      { type: 'ellipse', cx: 100, cy: 100, rx: 40, ry: 30, fill: '$accent' },
      inkStroke({ points: [[30, 30, 0.5], [100, 50, 1.0], [170, 30, 0.4]], size: 4, fill: '$line' }),
      celShape({
        base: { type: 'ellipse', cx: 100, cy: 100, rx: 32, ry: 32 },
        fill: '$base',
        outline: { color: '$line', width: 2 },
        children: [{ type: 'ellipse', cx: 112, cy: 112, rx: 24, ry: 24, fill: '$shadow' }],
      }),
      {
        type: 'mask',
        mask: { type: 'ellipse', cx: 100, cy: 100, rx: 28, ry: 20 },
        children: [{ type: 'ellipse', cx: 100, cy: 100, rx: 14, ry: 14, fill: '$accent' }],
      },
      mirrorGroup(100, [{ type: 'ellipse', cx: 70, cy: 80, rx: 6, ry: 6, fill: '$line' }]),
      hatchRegion({
        shape: { type: 'path', d: 'M 20 140 L 90 140 L 90 180 L 20 180 Z' },
        crossHatch: true,
        gap: 6,
        color: '$line',
      }),
      screentoneRegion({
        shape: { type: 'ellipse', cx: 145, cy: 155, rx: 25, ry: 20 },
        spacing: 6,
        fade: 'top-to-bottom',
        color: '$line',
      }),
    ],
  };

  const validation = validateVectorDoc(doc);
  assert.equal(validation.valid, true, JSON.stringify(validation.issues));

  const svg = compileVectorDocToSvg(doc, { debugLandmarks: { centerX: 100, eyeY: 95, chinY: 145 } });
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('<clipPath'));
  assert.ok(svg.includes('stroke-dasharray="3 2"'));
  assert.ok(svg.includes('>eye<'));

  const baked = bakeVectorDoc(host, doc, { scale: 2 });
  assert.equal(baked.width, 400);
  assert.equal(baked.height, 400);
  assert.deepEqual(baked.anchor, [0.5, 0.75]);
  assert.ok(calls.length > 0);
  assert.equal(calls.includes('clip'), false);
  baked.dispose();
  assert.equal(baked.canvas.width, 0);
});

test('Layer 1: validateVectorDoc catches unknown palette tokens and invalid paths', () => {
  const bad = validateVectorDoc({
    viewBox: [100, 100],
    palette: { $ok: '#ffffff' },
    layers: [
      { type: 'path', d: 'M 0 0 L 10 10 Z', fill: '$missing' },
      { type: 'path', d: 'INVALID_CMD!!!', fill: '$ok' },
    ],
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.issues.some((issue) => issue.code === 'UNKNOWN_TOKEN'));
  assert.ok(bad.issues.some((issue) => issue.code === 'INVALID_PATH'));
});

test('Layer 1: hachureFill supports concave L-shapes and polygons with holes', () => {
  // Concave L-shape
  const lShape = [[0, 0], [100, 0], [100, 30], [30, 30], [30, 100], [0, 100]];
  const lSegments = hachureFill(lShape, { angle: 0, gap: 10 });
  assert.ok(lSegments.length >= 8);
  // Segments in the bottom-right empty quadrant (y > 35) must not extend past x = 30.5
  for (const [p1, p2] of lSegments) {
    if (p1[1] > 35 && p2[1] > 35) {
      assert.ok(Math.max(p1[0], p2[0]) <= 30.5, `Leaked into concave notch: ${JSON.stringify([p1, p2])}`);
    }
  }

  // Square with inner hole: horizontal scanlines through the hole split into 2 segments!
  const outer = [[0, 0], [100, 0], [100, 100], [0, 100]];
  const hole = [[30, 30], [70, 30], [70, 70], [30, 70]];
  const holedSegs = hachureFill([outer, hole], { angle: 0, gap: 10 });
  const middleRow = holedSegs.filter(([p1]) => Math.abs(p1[1] - 45) < 6);
  assert.ok(middleRow.length >= 2, 'Expected split segments around interior hole');

  const dots = buildScreentoneDots({ x: 0, y: 0, width: 40, height: 40 }, { spacing: 8, fade: 'top-to-bottom' });
  assert.ok(dots.length > 0);
  const parsed = parseSvgPath('M 0 0 A 20 20 0 0 1 40 0 Z');
  const bounds = computeParsedBounds(parsed);
  assert.ok(bounds.width > 35);
  assert.ok(buildInkPolygon([[0, 0, 1], [50, 0, 1]]).length >= 6);
});

test('Layer 1.5: solveTwoBoneIK preserves exact bone lengths and organic primitives compile', () => {
  const root = [10, 20];
  const target = [70, 95];
  const upperLen = 65;
  const lowerLen = 58;
  const solved = solveTwoBoneIK(root, target, upperLen, lowerLen, { bendDirection: 1 });
  const actualUpper = Math.hypot(solved.mid[0] - solved.start[0], solved.mid[1] - solved.start[1]);
  const actualLower = Math.hypot(solved.end[0] - solved.mid[0], solved.end[1] - solved.mid[1]);
  assert.ok(Math.abs(actualUpper - upperLen) < 1e-4);
  assert.ok(Math.abs(actualLower - lowerLen) < 1e-4);
  assert.equal(solved.clamped, false);

  const ramp = deriveHueShiftedRamp('#3e4c80');
  assert.ok(ramp.shadow.startsWith('#'));
  assert.ok(ramp.highlight.startsWith('#'));

  assert.equal(spineEnvelope({ start: [0, 0], mid: [10, 40], end: [5, 80] }).type, 'cel');
  assert.equal(taperBlade({ root: [0, 0], tip: [0, 40], tipShape: 'notched' }).type, 'cel');
  assert.equal(fluffContour({ cx: 50, cy: 50, rx: 30, ry: 20 }).type, 'cel');
  assert.equal(radialCluster({ count: 5, buildItem: ({ x, y }) => ({ type: 'ellipse', cx: x, cy: y, rx: 2, ry: 2 }) }).children.length, 5);
});

test('Layer 2 anime: createBodyRig headRatio, fat-mask invariance on wrist/ankle, and torso anchors', () => {
  assert.equal(BODY_PRESETS.chibi.headRatio, 2.5);
  assert.equal(BODY_PRESETS.moe.headRatio, 5.5);
  assert.equal(BODY_PRESETS.glamour.headRatio, 6.5);
  assert.equal(BODY_PRESETS.manga.headRatio, 7.5);

  const slim = createBodyRig({ preset: 'glamour', headHeight: 60, weight: -0.7 });
  const plush = createBodyRig({ preset: 'glamour', headHeight: 60, weight: 0.7 });

  assert.equal(slim.totalHeight, 390);
  // Waist and thigh scale noticeably with weight
  assert.ok(plush.radii.waistWidth > slim.radii.waistWidth * 1.25);
  assert.ok(plush.radii.thigh > slim.radii.thigh * 1.25);
  // Bony landmarks (wrist and ankle) stay nearly invariant (< 6% delta across full [-0.7, +0.7] range)
  assert.ok(Math.abs(plush.radii.wrist - slim.radii.wrist) / slim.radii.wrist < 0.06);
  assert.ok(Math.abs(plush.radii.ankle - slim.radii.ankle) / slim.radii.ankle < 0.06);

  // Yaw compresses far eye width
  const sideRig = createBodyRig({ preset: 'moe', yaw: 0.5 });
  assert.ok(sideRig.head.eyeScaleFar < sideRig.head.eyeScaleNear);

  // bustForm, hipPelvisForm, and animeTorso expose garment and limb anchors
  const bust = bustForm({ rig: plush });
  assert.equal(bust.anchors.neckline.length, 3);
  assert.equal(bust.anchors.underBustLine.length, 3);

  const hips = hipPelvisForm({ rig: plush, posture: 'seated' });
  assert.equal(hips.anchors.waistLine.length, 3);
  assert.ok(hips.anchors.thighWidthL > 0);

  const torso = animeTorso({ rig: plush });
  assert.ok(Array.isArray(torso.anchors.hipL));

  // Verify all anime components compile into a valid Layer 1 document
  const gestures = ['fist', 'fistSide', 'fistBack', 'open', 'peace', 'point', 'hold', 'relax'];
  const doc = {
    viewBox: [320, 480],
    palette: ANIME_PALETTES.scarlet,
    layers: [
      torso,
      animeLimb({ kind: 'leg', start: torso.anchors.hipL, target: [120, 390], upperLen: 72, lowerLen: 72 }),
      ...gestures.map((gesture, idx) => animeHand({ wrist: [40 + idx * 40, 40], gesture })),
      animeFoot({ ankle: [120, 390], heel: [112, 408], toe: [142, 410], footwear: 'flipFlop' }),
      animeEye({ cx: 140, cy: 70, side: -1, style: 'glamour', mode: 'cat' }),
      animeEyebrow({ cx: 140, cy: 70, side: -1, style: 'glamour', mood: 'smug' }),
      animeNose({ cx: 160, cy: 86, style: 'manga' }),
      animeMouth({ cx: 160, cy: 100, expression: 'mangaGrin' }),
      animeEar({ cx: 120, cy: 40, side: -1, kind: 'cat' }),
      hairClump({ root: [160, 40], tip: [145, 95], style: 'manga' }),
      pleatedSkirt({ waistLine: torso.anchors.waistLine }),
      clothFold({ origin: [140, 160], end: [165, 195], hatch: true }),
      speechBubble({ cx: 240, cy: 60, style: 'shout' }),
      sparkleStar({ cx: 50, cy: 50 }),
      rosePetal({ cx: 60, cy: 90 }),
      heartPop({ cx: 80, cy: 90 }),
      sweatDrop({ cx: 90, cy: 90 }),
      angerVein({ cx: 100, cy: 90 }),
      gloomLines({ cx: 160, cy: 60 }),
      shockBolts({ cx: 160, cy: 70 }),
      energySlashAura({ cx: 160, cy: 200 }),
      speedLinesVfx({ cx: 160, cy: 200, count: 12 }),
    ],
  };

  const check = validateVectorDoc(doc);
  assert.equal(check.valid, true, JSON.stringify(check.issues));
});

test('Layer 2 nature: animals, seasonal trees, flowers, grass, and clouds validate and bake', () => {
  const host = createHeadlessHost({ width: 320, height: 240 });
  const doc = {
    viewBox: [320, 240],
    palette: { ...ANIMAL_PALETTES.orangeTabby, ...SEASON_PALETTES.sakura },
    layers: [
      celCloud({ cx: 90, cy: 45 }),
      celTree({ cx: 220, cy: 210 }),
      celCat({ cx: 90, cy: 165 }),
      celAnimalHead({ cx: 160, cy: 80, eyeStyle: 'bean', markings: 'calico' }),
      animalPaw({ cx: 40, cy: 210 }),
      animalTail({ start: [150, 210], mid: [175, 195], end: [185, 165] }),
      celFlower({ cx: 140, cy: 205, kind: 'sakura' }),
      celFlower({ cx: 180, cy: 205, kind: 'sunflower' }),
      celFlower({ cx: 260, cy: 205, kind: 'rose' }),
      celGrassTuft({ cx: 290, cy: 220 }),
      celRock({ cx: 60, cy: 220, variant: 'peak', snowCap: true }),
      celTerrain({ x: 0, y: 150, width: 320, height: 90, layers: 2 }),
    ],
  };

  const check = validateVectorDoc(doc);
  assert.equal(check.valid, true, JSON.stringify(check.issues));

  const baked = bakeVectorDoc(host, doc, { scale: 1 });
  assert.equal(baked.width, 320);
  baked.dispose();
});

test('Layer 2 props: hard-surface primitives, buildings, vehicles, containers, tools, and furniture', () => {
  const host = createHeadlessHost({ width: 360, height: 280 });
  const box = celBox({ x: 20, y: 40, width: 60, height: 45, hatch: true });
  assert.equal(box.anchors.topCenter.length, 2);
  const sword = celTool({ cx: 280, cy: 80, kind: 'sword' });
  assert.equal(sword.anchors.grip.length, 2);
  const car = celVehicle({ cx: 180, cy: 220, kind: 'car' });
  assert.equal(car.anchors.wheels.length, 2);

  const doc = {
    viewBox: [360, 280],
    palette: PROP_PALETTES.cozyDay,
    layers: [
      box,
      bevelPanel({ x: 100, y: 20, width: 50, height: 34, chamfer: true, inset: 4, glint: true }),
      celCylinder({ cx: 190, cy: 30, rx: 18, height: 40, bulge: 3, bands: [{ t: 0.5 }] }),
      materialPattern({ kind: 'metal', x: 0, y: 0, width: 40, height: 30 }),
      celRoof({ x: 20, y: 120, width: 80, chimney: true }),
      celBuilding({ x: 20, y: 140, width: 86, floors: 2, style: 'shop' }),
      celWheel({ cx: 140, cy: 180, radius: 16, spokes: 6 }),
      car,
      celVehicle({ cx: 280, cy: 220, kind: 'truck' }),
      celVehicle({ cx: 280, cy: 150, kind: 'boat' }),
      celContainer({ cx: 140, cy: 110, kind: 'crate' }),
      celContainer({ cx: 205, cy: 110, kind: 'chest', openness: 0.85 }),
      celContainer({ cx: 265, cy: 110, kind: 'barrel' }),
      sword,
      celTool({ cx: 310, cy: 80, kind: 'hammer' }),
      celTool({ cx: 340, cy: 80, kind: 'pickaxe' }),
      celTool({ cx: 310, cy: 140, kind: 'wrench' }),
      celTool({ cx: 340, cy: 140, kind: 'staff' }),
      celFurniture({ cx: 80, cy: 250, kind: 'table' }),
      celFurniture({ cx: 140, cy: 250, kind: 'chair' }),
      celFurniture({ cx: 190, cy: 250, kind: 'lamp' }),
    ],
  };

  const check = validateVectorDoc(doc);
  assert.equal(check.valid, true, JSON.stringify(check.issues));

  // Verify day -> night hot palette swap bakes cleanly
  const spriteHandle = createVectorSprite(host, doc, { scale: 1 });
  spriteHandle.rebake({ paletteOverrides: PROP_PALETTES.cozyNight });
  spriteHandle.dispose();
});

test('Layer 2 fx: jaggedPath determinism, weather scenes, and SpriteParticlePool stamp integration', () => {
  const host = createHeadlessHost({ width: 320, height: 240 });
  const j1 = jaggedPath([0, 0], [40, 120], { seed: 42, segments: 8 });
  const j2 = jaggedPath([0, 0], [40, 120], { seed: 42, segments: 8 });
  assert.deepEqual(j1.points, j2.points);
  assert.equal(j1.d, j2.d);

  const weatherDoc = {
    viewBox: [320, 240],
    palette: WEATHER_PALETTES.storm,
    layers: [
      celSunMoon({ cx: 50, cy: 45, kind: 'crescent' }),
      celSunMoon({ cx: 120, cy: 45, kind: 'sun' }),
      celRainbow({ cx: 160, cy: 200, radius: 130 }),
      celFogBand({ cx: 160, cy: 195, width: 220 }),
      celLightning({ start: [180, 10], end: [200, 190], seed: 99, branches: 2 }),
      windRibbon({ cx: 160, cy: 110, width: 120 }),
      rainDropStamp({ cx: 60, cy: 120, variant: 'streak' }),
      rainDropStamp({ cx: 80, cy: 120, variant: 'drop' }),
      snowFlakeStamp({ cx: 120, cy: 120, variant: 'crystal' }),
      snowFlakeStamp({ cx: 150, cy: 120, variant: 'puff' }),
      leafPetalStamp({ cx: 220, cy: 120, kind: 'autumn' }),
      flameStamp({ cx: 250, cy: 120 }),
      smokePuffStamp({ cx: 280, cy: 120 }),
      splashStamp({ cx: 80, cy: 180 }),
      magicCircle({ cx: 260, cy: 185, radius: 34 }),
    ],
  };

  const check = validateVectorDoc(weatherDoc);
  assert.equal(check.valid, true, JSON.stringify(check.issues));

  // Bake snowflake stamp and feed directly into @tinyfizz/fizzjs-effects SpriteParticlePool + ScreenFX2D
  const snowDoc = createStampDoc(snowFlakeStamp({ radius: 14 }), { size: 40, palette: WEATHER_PALETTES.snow });
  assert.equal(validateVectorDoc(snowDoc).valid, true);
  const bakedStamp = bakeVectorDoc(host, snowDoc, { scale: 2 });
  const pool = new SpriteParticlePool({ maxParticles: 16, texture: bakedStamp.canvas });
  pool.emit({ x: 100, y: 10, count: 4, speed: 40, lifeMs: 800 });
  assert.equal(pool.activeCount, 4);
  const fx = new ScreenFX2D();
  fx.flash('#e0f2fe', 120, 0.5);
  bakedStamp.dispose();
});

test('Integration: createVectorSprite rebake() hot-swaps palettes and mounts onto Rig2D', () => {
  const host = createHeadlessHost({ width: 320, height: 320 });
  const headDoc = {
    viewBox: [220, 240],
    pivot: [110, 186],
    palette: ANIME_PALETTES.midnight,
    layers: [
      animeEye({ cx: 86, cy: 120, side: -1, style: 'moe' }),
      animeEye({ cx: 134, cy: 120, side: 1, style: 'moe' }),
      animeMouth({ cx: 110, cy: 155, expression: 'happy' }),
    ],
  };

  const handle = createVectorSprite(host, headDoc, { scale: 2 });
  assert.equal(handle.sprite.width, 220);
  assert.equal(handle.sprite.height, 240);
  const originalCanvas = handle.baked.canvas;

  // Hot-swap palette in-place (reuses targetCanvas)
  const rebaked = handle.rebake({ paletteOverrides: ANIME_PALETTES.sakura });
  assert.equal(rebaked.canvas, originalCanvas);
  assert.equal(handle.sprite.texture, originalCanvas);

  // Mount onto @tinyfizz/fizzjs-rig Rig2D bone
  const rig = new Rig2D({
    x: 160,
    y: 220,
    bones: [{ name: 'body', children: [{ name: 'head', y: -80 }] }],
  });
  rig.attach('head', handle.sprite);
  assert.equal(rig.getBone('head').children.includes(handle.sprite), true);

  handle.dispose();
  assert.equal(handle.sprite.texture, null);
});

test('Artistic upgrades: softGlow, tintedOutline, S-curve rig contrapposto, composite hair, and animal fur', () => {
  const glow = softGlow({ cx: 40, cy: 50, rx: 20, ry: 12, color: '#ff96a3', alpha: 0.5 });
  assert.equal(glow.type, 'ellipse');
  assert.equal(glow.fill.type, 'radial');
  assert.equal(glow.fill.stops.length, 4);

  const line = tintedOutline('#99dd9a', { width: 1.1 });
  assert.equal(line.width, 1.1);
  assert.ok(line.color.startsWith('#') && line.color !== '#99dd9a');
  assert.equal(tintedOutline('$hairLine').color, '$hairLine');

  // Contrapposto S-curve rig tilts shoulders and hips asymmetrically while keeping default=0 unchanged
  const straight = createBodyRig({ preset: 'moe', headHeight: 60 });
  const dynamic = createBodyRig({ preset: 'moe', headHeight: 60, spineBend: 0.5, shoulderTilt: -0.25, hipTilt: 0.22 });
  assert.equal(straight.joints.shoulderL[1], straight.joints.shoulderR[1]);
  assert.ok(dynamic.joints.shoulderL[1] > dynamic.joints.shoulderR[1]);
  assert.ok(dynamic.joints.hipL[1] < dynamic.joints.hipR[1]);
  assert.ok(dynamic.joints.waist[0] > straight.joints.waist[0]);

  const head = animeHead({ cx: 160, cy: 90, yaw: -0.2 });
  assert.ok(head.anchors.eyeR[0] > head.anchors.eyeL[0]);
  assert.ok(head.anchors.chin[1] > head.anchors.mouth[1]);

  const host = createHeadlessHost({ width: 320, height: 320 });
  const doc = {
    viewBox: [320, 360],
    palette: { ...ANIME_PALETTES.midnight, ...ANIMAL_PALETTES.orangeTabby },
    layers: [
      hairFlow({ root: [120, 80], tip: [30, 260], bend: -42, curl: 0.45, wisps: true }),
      fluffyTail({ start: [190, 240], mid: [260, 210], end: [280, 140], tipColor: '#ffffff' }),
      animeTorso({ rig: dynamic, outlineWidth: 1.15 }),
      pleatedSkirt({
        waistLine: [[110, 240], [160, 236], [210, 224]],
        hemWidth: 180,
        length: 64,
        pleats: 7,
        flare: 0.45,
        underShadow: true,
        beltClips: [{ t: 0.35, width: 14 }, { t: 0.72, width: 14 }],
      }),
      fluffyEar({ cx: 118, cy: 42, kind: 'cat', rotation: -0.35, furDensity: 1.15, openBase: true }),
      fluffyEar({ cx: 202, cy: 42, kind: 'fox', rotation: 0.25 }),
      furTuft({ cx: 160, cy: 140, spikes: 5, openBase: true }),
      head,
      hairBangs({ cx: 160, cy: 76, style: 'hime', sideLocks: true, sideLength: 56, partX: -0.05 }),
      hairBangs({ cx: 160, cy: 76, style: 'side', halo: false }),
      hairBangs({ cx: 160, cy: 76, style: 'parted', translucency: 0.8 }),
      hairAhoge({ root: [160, 30], height: 30, curl: 18 }),
      outlineGroup({
        outline: { color: '$skinLine', width: 1.2 },
        children: [
          { type: 'ellipse', cx: 60, cy: 60, rx: 14, ry: 12, fill: '$skin' },
          { type: 'ellipse', cx: 72, cy: 64, rx: 10, ry: 9, fill: '$skin' },
        ],
        creases: [{ type: 'path', d: 'M 62 60 Q 68 64 72 66', stroke: { color: '$skinLine', width: 0.6 } }],
      }),
      glow,
    ],
  };

  const check = validateVectorDoc(doc);
  assert.equal(check.valid, true, JSON.stringify(check.issues));
  const baked = bakeVectorDoc(host, doc, { scale: 1 });
  assert.equal(baked.width, 320);
  const svg = compileVectorDocToSvg(doc);
  assert.ok(svg.includes('<radialGradient'));
  assert.ok(svg.includes('stroke-width="2.4"'), 'outlineGroup must emit 2x outer silhouette stroke pass in SVG');
  baked.dispose();
});

test('legacy fringe styles and long hair retain their pre-Pass 9 geometry', () => {
  const layers = [hairBangs(), hairBangs({ style: 'side' }), hairBangs({ style: 'parted' }), hairFlow(), hairFlow({ wisps: false })];
  const hash = createHash('sha256').update(JSON.stringify(layers)).digest('hex');
  assert.equal(hash, 'f804b614f7d077bf17c11f0627336ef9e0a48877b3b5fb0116f6305e4c3d360f');
});

test('hair detail is bounded, deterministic and isolated from extra strand counts', () => {
  const detail = { variation: 1, splitTips: 1, seed: 'silk' };
  for (const build of [hairBangs, hairFlow]) {
    assert.deepEqual(build({ variation: -1, splitTips: NaN, flyaways: Infinity, seed: 42 }), build());
    const base = build(detail);
    assert.notDeepEqual(base, build({ ...detail, seed: 42 }));
    assert.notDeepEqual(base, build({ ...detail, splitTips: 0 }));
    assert.deepEqual(build({ ...detail, flyaways: 3.6 }).children.slice(4), base.children);
    assert.deepEqual(build({ ...detail, flyaways: 100, variation: 2, splitTips: 2 }), build({ ...detail, flyaways: 12 }));
    assert.deepEqual(build(detail), base);
  }
});

test('detailed bangs and angled tails bake and export with finite coordinates', () => {
  const detail = { variation: 0.8, splitTips: 0.7, flyaways: 4, seed: 31 };
  const doc = {
    viewBox: [320, 320],
    palette: ANIME_PALETTES.midnight,
    layers: [
      ...['hime', 'side', 'parted'].map((style) => hairBangs({ ...detail, cx: 160, cy: 110, style })),
      ...[-1, 1].map((side) => hairFlow({
        ...detail, root: [160, 90], tip: [160 + side * 92, 280], bend: -side * 35, wisps: false,
      })),
    ],
  };
  assert.deepEqual(validateVectorDoc(doc).issues, []);
  assert.doesNotMatch(compileVectorDocToSvg(doc), /NaN|Infinity|undefined/);
  const baked = bakeVectorDoc(createHeadlessHost({ width: 320, height: 320 }), doc, { scale: 4 });
  assert.equal(baked.width, 1280);
  baked.dispose();
});
