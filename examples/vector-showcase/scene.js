// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Zero-DOM interactive showcase for @tinyfizz/fizzjs-vector + Rig2D + SpriteParticlePool + ScreenFX2D.
import { Ease } from 'fizzjs/core';
import {
  Button2D,
  Node2D,
  SafeBox2D,
  Scene2D,
  Stack2D,
  Text2D,
} from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { BlinkController, Rig2D, SpringFollow } from '@tinyfizz/fizzjs-rig';
import { ScreenFX2D, SpriteParticlePool } from '@tinyfizz/fizzjs-effects';
import { bakeVectorDoc, createVectorSprite } from '@tinyfizz/fizzjs-vector';
import {
  ANIME_PALETTES,
  animeEye,
  animeEyebrow,
  animeLimb,
  animeMouth,
  animeNose,
  hairClump,
  pleatedSkirt,
} from '@tinyfizz/fizzjs-vector/anime';
import {
  ANIMAL_PALETTES,
  SEASON_PALETTES,
  celCat,
  celCloud,
  celFlower,
  celGrassTuft,
  celRock,
  celTerrain,
  celTree,
} from '@tinyfizz/fizzjs-vector/nature';
import {
  PROP_PALETTES,
  celBuilding,
  celContainer,
  celVehicle,
  celWheel,
} from '@tinyfizz/fizzjs-vector/props';
import {
  WEATHER_PALETTES,
  celLightning,
  celRainbow,
  celSunMoon,
  createStampDoc,
  leafPetalStamp,
  rainDropStamp,
  snowFlakeStamp,
} from '@tinyfizz/fizzjs-vector/fx';

const NIGHT_SEASON = {
  ...SEASON_PALETTES.summer,
  $leaf: '#285943',
  $leafMid: '#2f6b50',
  $leafHi: '#428766',
  $leafShadow: '#163628',
  $trunk: '#3d2f2d',
  $trunkShadow: '#231918',
  $grass: '#1e4635',
  $grassShadow: '#102a20',
  $hillFar: '#1e3547',
  $hillNear: '#173830',
  $rock: '#4b5563',
  $rockShadow: '#293241',
  $rockHi: '#6b7280',
  $cloud: '#475569',
  $cloudShadow: '#334155',
};

const MANGA_SEASON = {
  $leaf: '#e5e7eb',
  $leafMid: '#d1d5db',
  $leafShadow: '#9ca3af',
  $leafHi: '#ffffff',
  $trunk: '#4b5563',
  $trunkShadow: '#1f2937',
  $flower: '#ffffff',
  $flowerShadow: '#d1d5db',
  $flowerCenter: '#111827',
  $grass: '#d1d5db',
  $grassShadow: '#9ca3af',
  $cloud: '#f3f4f6',
  $cloudShadow: '#9ca3af',
  $rock: '#9ca3af',
  $rockShadow: '#4b5563',
  $rockHi: '#e5e7eb',
  $hillFar: '#d1d5db',
  $hillNear: '#9ca3af',
  $line: '#111827',
};

const MANGA_ANIMAL = {
  $fur: '#f3f4f6',
  $furShadow: '#9ca3af',
  $furDark: '#374151',
  $furBelly: '#ffffff',
  $furSpot: '#4b5563',
  $earInner: '#d1d5db',
  $pawPad: '#6b7280',
  $eye: '#111827',
  $iris: '#374151',
  $blush: '#d1d5db',
  $line: '#111827',
  $collar: '#374151',
  $bell: '#e5e7eb',
};

const MANGA_WEATHER = {
  ...WEATHER_PALETTES.storm,
  $sun: '#ffffff',
  $sunGlow: '#d1d5db',
  $cloud: '#f3f4f6',
  $cloudShadow: '#9ca3af',
  $bolt: '#111827',
  $boltGlow: '#9ca3af',
  $line: '#111827',
};

const THEMES = {
  cozyDay: {
    label: 'Day',
    sky: { type: 'linear', stops: [{ offset: 0, color: '#58b4f5' }, { offset: 0.65, color: '#bae6fd' }, { offset: 1, color: '#fef9c3' }] },
    prop: PROP_PALETTES.cozyDay,
    season: SEASON_PALETTES.spring,
    anime: ANIME_PALETTES.midnight,
    animal: ANIMAL_PALETTES.orangeTabby,
    weather: WEATHER_PALETTES.sunny,
    defaultParticles: 'petals',
    isNight: false,
    showRainbow: false,
    isManga: false,
  },
  cozyNight: {
    label: 'Night',
    sky: { type: 'linear', stops: [{ offset: 0, color: '#0f172a' }, { offset: 0.6, color: '#1e293b' }, { offset: 1, color: '#312e81' }] },
    prop: PROP_PALETTES.cozyNight,
    season: NIGHT_SEASON,
    anime: ANIME_PALETTES.silver,
    animal: ANIMAL_PALETTES.tuxedo,
    weather: WEATHER_PALETTES.night,
    defaultParticles: 'snow',
    isNight: true,
    showRainbow: false,
    isManga: false,
  },
  spring: {
    label: 'Spring',
    sky: { type: 'linear', stops: [{ offset: 0, color: '#60a5fa' }, { offset: 0.6, color: '#bfdbfe' }, { offset: 1, color: '#dcfce7' }] },
    prop: PROP_PALETTES.cozyDay,
    season: SEASON_PALETTES.spring,
    anime: ANIME_PALETTES.midnight,
    animal: ANIMAL_PALETTES.calico,
    weather: WEATHER_PALETTES.sunny,
    defaultParticles: 'petals',
    isNight: false,
    showRainbow: true,
    isManga: false,
  },
  summer: {
    label: 'Summer',
    sky: { type: 'linear', stops: [{ offset: 0, color: '#0284c7' }, { offset: 0.55, color: '#38bdf8' }, { offset: 1, color: '#fef08a' }] },
    prop: PROP_PALETTES.wood,
    season: SEASON_PALETTES.summer,
    anime: ANIME_PALETTES.scarlet,
    animal: ANIMAL_PALETTES.shiba,
    weather: WEATHER_PALETTES.sunny,
    defaultParticles: 'rain',
    isNight: false,
    showRainbow: false,
    isManga: false,
  },
  sakura: {
    label: 'Sakura',
    sky: { type: 'linear', stops: [{ offset: 0, color: '#93c5fd' }, { offset: 0.55, color: '#fbcfe8' }, { offset: 1, color: '#fff1f2' }] },
    prop: PROP_PALETTES.cozyDay,
    season: SEASON_PALETTES.sakura,
    anime: ANIME_PALETTES.sakura,
    animal: ANIMAL_PALETTES.calico,
    weather: WEATHER_PALETTES.sunset,
    defaultParticles: 'petals',
    isNight: false,
    showRainbow: true,
    isManga: false,
  },
  autumn: {
    label: 'Autumn',
    sky: { type: 'linear', stops: [{ offset: 0, color: '#f97316' }, { offset: 0.5, color: '#fdba74' }, { offset: 1, color: '#fef3c7' }] },
    prop: PROP_PALETTES.wood,
    season: SEASON_PALETTES.autumn,
    anime: ANIME_PALETTES.scarlet,
    animal: ANIMAL_PALETTES.orangeTabby,
    weather: WEATHER_PALETTES.sunset,
    defaultParticles: 'autumn',
    isNight: false,
    showRainbow: false,
    isManga: false,
  },
  mangaBw: {
    label: 'Manga B&W',
    sky: { type: 'linear', stops: [{ offset: 0, color: '#e5e7eb' }, { offset: 0.65, color: '#f9fafb' }, { offset: 1, color: '#ffffff' }] },
    prop: PROP_PALETTES.mangaBw,
    season: MANGA_SEASON,
    anime: ANIME_PALETTES.mangaBw,
    animal: MANGA_ANIMAL,
    weather: MANGA_WEATHER,
    defaultParticles: 'rain',
    isNight: false,
    showRainbow: false,
    isManga: true,
  },
};

const WEATHER_MODES = ['petals', 'autumn', 'rain', 'snow'];

function buildCharacterDocs() {
  const backHairDoc = {
    viewBox: [200, 260],
    pivot: [100, 232],
    palette: ANIME_PALETTES.midnight,
    layers: [
      hairClump({ root: [74, 56], tip: [50, 178], bend: -18, widthRoot: 28, widthMid: 24, fill: '$hairBack', outlineColor: '$line', outlineWidth: 2.2 }),
      hairClump({ root: [126, 56], tip: [150, 178], bend: 18, widthRoot: 28, widthMid: 24, fill: '$hairBack', outlineColor: '$line', outlineWidth: 2.2 }),
      {
        type: 'cel',
        base: { type: 'ellipse', cx: 100, cy: 64, rx: 38, ry: 38 },
        fill: '$hair',
        outline: { color: '$line', width: 2.2 },
      },
    ],
  };

  const bodyDoc = {
    viewBox: [200, 260],
    pivot: [100, 232],
    palette: ANIME_PALETTES.midnight,
    layers: [
      // Legs
      animeLimb({ kind: 'leg', start: [88, 176], mid: [86, 206], end: [86, 232], baseRadius: 8.5, outlineWidth: 2.2 }),
      animeLimb({ kind: 'leg', start: [112, 176], mid: [114, 206], end: [114, 232], baseRadius: 8.5, outlineWidth: 2.2 }),
      // Arms
      animeLimb({ kind: 'arm', start: [76, 110], mid: [62, 138], end: [66, 162], baseRadius: 6.5, outlineWidth: 2.2 }),
      animeLimb({ kind: 'arm', start: [124, 110], mid: [138, 138], end: [134, 162], baseRadius: 6.5, outlineWidth: 2.2 }),
      // Pleated Skirt
      pleatedSkirt({
        cx: 100,
        waistY: 146,
        waistWidth: 40,
        hemWidth: 68,
        length: 44,
        pleats: 6,
        fill: '$cloth',
        shadow: '$clothShadow',
        lineColor: '$line',
      }),
      // Cute Anime Sailor Top / Blouse
      {
        type: 'cel',
        base: { type: 'path', d: 'M 74 106 Q 100 98 126 106 L 122 148 Q 100 152 78 148 Z' },
        fill: '#ffffff',
        outline: { color: '$line', width: 2.2 },
        children: [
          { type: 'path', d: 'M 78 108 L 100 128 L 122 108 L 126 116 L 100 136 L 74 116 Z', fill: '$cloth' },
          { type: 'path', d: 'M 94 126 L 106 126 L 104 142 L 100 138 L 96 142 Z', fill: '$clothAccent' },
          { type: 'ellipse', cx: 100, cy: 126, rx: 5, ry: 4, fill: '$clothAccent' },
        ],
      },
      // Neck
      {
        type: 'cel',
        base: { type: 'path', d: 'M 93 92 L 107 92 L 108 106 Q 100 110 92 106 Z' },
        fill: '$skin',
        outline: { color: '$line', width: 2 },
        children: [{ type: 'ellipse', cx: 100, cy: 96, rx: 9, ry: 5, fill: '$skinShadow' }],
      },
      // Head silhouette (warm anime face)
      {
        type: 'cel',
        base: { type: 'ellipse', cx: 100, cy: 64, rx: 32, ry: 33 },
        fill: '$skin',
        outline: { color: '$line', width: 2.3 },
        children: [
          { type: 'ellipse', cx: 81, cy: 74, rx: 6, ry: 3.5, fill: '$blush', alpha: 0.55 },
          { type: 'ellipse', cx: 119, cy: 74, rx: 6, ry: 3.5, fill: '$blush', alpha: 0.55 },
        ],
      },
      animeEyebrow({ cx: 85, cy: 52, side: -1, style: 'moe', scale: 0.68 }),
      animeEyebrow({ cx: 115, cy: 52, side: 1, style: 'moe', scale: 0.68 }),
      animeNose({ cx: 100, cy: 70, style: 'moe', scale: 0.78 }),
      animeMouth({ cx: 100, cy: 81, expression: 'happy', scale: 0.82 }),
    ],
  };

  const eyesOpenDoc = {
    viewBox: [120, 60],
    pivot: [60, 30],
    palette: ANIME_PALETTES.midnight,
    layers: [
      animeEye({ cx: 44, cy: 30, side: -1, style: 'moe', scale: 0.68 }),
      animeEye({ cx: 76, cy: 30, side: 1, style: 'moe', scale: 0.68 }),
    ],
  };

  const eyesClosedDoc = {
    viewBox: [120, 60],
    pivot: [60, 30],
    palette: ANIME_PALETTES.midnight,
    layers: [
      { type: 'path', d: 'M 33 31 Q 44 37 55 31', stroke: { color: '$line', width: 2.8, lineCap: 'round' } },
      { type: 'path', d: 'M 65 31 Q 76 37 87 31', stroke: { color: '$line', width: 2.8, lineCap: 'round' } },
    ],
  };

  const frontHairDoc = {
    viewBox: [160, 120],
    pivot: [80, 34],
    palette: ANIME_PALETTES.midnight,
    layers: [
      hairClump({ root: [50, 28], tip: [44, 86], bend: -8, widthRoot: 14, widthMid: 11, fill: '$hair', outlineColor: '$line', outlineWidth: 2 }),
      hairClump({ root: [110, 28], tip: [116, 86], bend: 8, widthRoot: 14, widthMid: 11, fill: '$hair', outlineColor: '$line', outlineWidth: 2 }),
      hairClump({ root: [78, 18], tip: [64, 44], bend: -6, widthRoot: 16, widthMid: 12, fill: '$hair', outlineColor: '$line', outlineWidth: 2 }),
      hairClump({ root: [82, 18], tip: [96, 44], bend: 6, widthRoot: 16, widthMid: 12, fill: '$hair', outlineColor: '$line', outlineWidth: 2 }),
      hairClump({ root: [80, 16], tip: [80, 40], bend: 2, widthRoot: 12, widthMid: 9, fill: '$hairHi', outlineColor: '$line', outlineWidth: 1.6 }),
    ],
  };

  return { backHairDoc, bodyDoc, eyesOpenDoc, eyesClosedDoc, frontHairDoc };
}

export function createVectorShowcaseScene(app) {
  const visualRng = app.rng.fork('vector-showcase');
  const scene = new Scene2D({ background: THEMES.cozyDay.sky });
  const juice = createJuice(scene, { maxParticles: 96, maxTexts: 16 });
  const screenFx = new ScreenFX2D();

  let currentThemeKey = 'cozyDay';
  let currentWeather = 'petals';
  let elapsedMs = 0;
  let spawnTimerMs = 0;
  let thunderCount = 0;

  // Track baked vector sprites by palette category so rebake() hot-swaps everything cleanly
  const bakedByCategory = {
    prop: [],
    season: [],
    anime: [],
    animal: [],
    weather: [],
  };

  function bakeSprite(category, doc, opts = {}) {
    const handle = createVectorSprite(app.host, doc, { scale: 2, ...opts });
    scene.track(handle);
    bakedByCategory[category].push(handle);
    return handle;
  }

  // 1. Sky elements (Sun/Moon, Rainbow, Drifting Clouds)
  const sunHandle = bakeSprite('weather', {
    viewBox: [160, 160],
    pivot: [80, 80],
    palette: WEATHER_PALETTES.sunny,
    layers: [celSunMoon({ cx: 80, cy: 80, radius: 34, kind: 'sun', rays: true })],
  });
  sunHandle.sprite.x = 815;
  sunHandle.sprite.y = 152;

  const moonHandle = bakeSprite('weather', {
    viewBox: [160, 160],
    pivot: [80, 80],
    palette: WEATHER_PALETTES.night,
    layers: [celSunMoon({ cx: 80, cy: 80, radius: 32, kind: 'crescent' })],
  });
  moonHandle.sprite.x = 815;
  moonHandle.sprite.y = 152;
  moonHandle.sprite.visible = false;

  const rainbowHandle = bakeSprite('weather', {
    viewBox: [560, 280],
    pivot: [280, 260],
    palette: WEATHER_PALETTES.sunny,
    layers: [celRainbow({ cx: 280, cy: 260, radius: 220, bandWidth: 11, alpha: 0.55 })],
  });
  rainbowHandle.sprite.x = 480;
  rainbowHandle.sprite.y = 408;
  rainbowHandle.sprite.visible = false;

  const cloudA = bakeSprite('weather', {
    viewBox: [200, 100],
    pivot: [100, 50],
    palette: WEATHER_PALETTES.sunny,
    layers: [celCloud({ cx: 100, cy: 52, width: 148, height: 54, seed: 7 })],
  });
  cloudA.sprite.x = 220;
  cloudA.sprite.y = 156;

  const cloudB = bakeSprite('weather', {
    viewBox: [180, 90],
    pivot: [90, 45],
    palette: WEATHER_PALETTES.sunny,
    layers: [celCloud({ cx: 90, cy: 48, width: 126, height: 46, seed: 19 })],
  });
  cloudB.sprite.x = 610;
  cloudB.sprite.y = 136;

  // 2. Parallax Terrain + Nature (using canonical SEASON_PALETTES tokens)
  const terrainHandle = bakeSprite('season', {
    viewBox: [960, 240],
    pivot: [480, 240],
    palette: SEASON_PALETTES.spring,
    layers: [
      celTerrain({
        x: 0,
        y: 24,
        width: 960,
        height: 216,
        layers: 3,
        phase: 0.6,
        farColor: '$hillFar',
        nearColor: '$grass',
        rimColor: '$leafHi',
        lineColor: '$line',
      }),
    ],
  });
  terrainHandle.sprite.x = 480;
  terrainHandle.sprite.y = 600;

  const treeLeft = bakeSprite('season', {
    viewBox: [240, 280],
    pivot: [120, 255],
    palette: SEASON_PALETTES.spring,
    layers: [celTree({ cx: 120, cy: 250, scale: 1.15, seed: 11 })],
  });
  treeLeft.sprite.x = 110;
  treeLeft.sprite.y = 488;

  const treeRight = bakeSprite('season', {
    viewBox: [220, 250],
    pivot: [110, 230],
    palette: SEASON_PALETTES.spring,
    layers: [celTree({ cx: 110, cy: 225, scale: 0.92, seed: 29 })],
  });
  treeRight.sprite.x = 865;
  treeRight.sprite.y = 478;

  const rockHandle = bakeSprite('season', {
    viewBox: [140, 90],
    pivot: [70, 74],
    palette: SEASON_PALETTES.spring,
    layers: [celRock({ cx: 70, cy: 66, width: 92, height: 48, variant: 'boulder' })],
  });
  rockHandle.sprite.x = 198;
  rockHandle.sprite.y = 516;

  const flowerA = bakeSprite('season', {
    viewBox: [72, 72],
    pivot: [36, 36],
    palette: SEASON_PALETTES.spring,
    layers: [
      celGrassTuft({ cx: 36, cy: 52, count: 4, height: 22, spread: 24 }),
      celFlower({ cx: 36, cy: 32, kind: 'sakura', radius: 13 }),
    ],
  });
  flowerA.sprite.x = 152;
  flowerA.sprite.y = 532;

  // 3. Props: Cozy Cottage + Treasure Chest + Articulated Rig2D Vehicle with spinning celWheel
  const cottageHandle = bakeSprite('prop', {
    viewBox: [240, 240],
    pivot: [120, 215],
    palette: PROP_PALETTES.cozyDay,
    layers: [celBuilding({ x: 46, y: 84, width: 126, floors: 1, floorHeight: 96, depthX: 28, depthY: -14, style: 'cottage' })],
  });
  cottageHandle.sprite.x = 290;
  cottageHandle.sprite.y = 480;

  const chestHandle = bakeSprite('prop', {
    viewBox: [110, 100],
    pivot: [55, 82],
    palette: PROP_PALETTES.cozyDay,
    layers: [celContainer({ cx: 55, cy: 68, kind: 'chest', size: 54, openness: 0.35 })],
  });
  chestHandle.sprite.x = 582;
  chestHandle.sprite.y = 512;

  // Articulated Vehicle on Rig2D (body + two spinning celWheel bones aligned to vehicle anchors)
  const vehicleScale = 0.92;
  const vehicleNode = celVehicle({ cx: 110, cy: 76, kind: 'car', scale: vehicleScale });
  const vehicleHandle = bakeSprite('prop', {
    viewBox: [220, 130],
    pivot: [110, 76],
    palette: PROP_PALETTES.cozyDay,
    layers: [vehicleNode],
  });
  const wheelDoc = {
    viewBox: [64, 64],
    pivot: [32, 32],
    palette: PROP_PALETTES.cozyDay,
    layers: [celWheel({ cx: 32, cy: 32, radius: 17, spokes: 6 })],
  };
  const wheelFront = bakeSprite('prop', wheelDoc);
  const wheelRear = bakeSprite('prop', wheelDoc);

  const [rearAnchor, frontAnchor] = vehicleNode.anchors.wheels;
  const vehicleRig = new Rig2D({
    x: 735,
    y: 492,
    bones: [
      {
        name: 'chassis',
        zIndex: 1,
        children: [
          { name: 'wheelRear', x: rearAnchor[0] * vehicleScale, y: rearAnchor[1] * vehicleScale, zIndex: 2 },
          { name: 'wheelFront', x: frontAnchor[0] * vehicleScale, y: frontAnchor[1] * vehicleScale, zIndex: 2 },
        ],
      },
    ],
  });
  vehicleRig.attach('chassis', vehicleHandle.sprite);
  vehicleRig.attach('wheelRear', wheelRear.sprite);
  vehicleRig.attach('wheelFront', wheelFront.sprite);

  // 4. Cat Companion
  const catHandle = bakeSprite('animal', {
    viewBox: [140, 140],
    pivot: [70, 122],
    palette: ANIMAL_PALETTES.orangeTabby,
    layers: [celCat({ cx: 70, cy: 102, scale: 0.85, markings: 'tabby', eyeStyle: 'happy' })],
  });
  catHandle.sprite.x = 398;
  catHandle.sprite.y = 532;

  // 5. Articulated Anime Character on Rig2D (BlinkController + SpringFollow hair)
  const { backHairDoc, bodyDoc, eyesOpenDoc, eyesClosedDoc, frontHairDoc } = buildCharacterDocs();
  const charBackHair = bakeSprite('anime', backHairDoc);
  const charBody = bakeSprite('anime', bodyDoc);
  const charEyesOpen = bakeSprite('anime', eyesOpenDoc);
  const charEyesClosed = bakeSprite('anime', eyesClosedDoc);
  const charFrontHair = bakeSprite('anime', frontHairDoc);

  charBackHair.sprite.zIndex = 0;
  charBody.sprite.zIndex = 1;

  const heroRig = new Rig2D({
    x: 488,
    y: 546,
    bones: [
      {
        name: 'root',
        children: [
          {
            name: 'head',
            x: 0,
            y: -168,
            zIndex: 3,
            children: [
              { name: 'eyes', x: 0, y: 0, zIndex: 4 },
              { name: 'hair', x: 0, y: -16, zIndex: 5 },
            ],
          },
        ],
      },
    ],
  });
  heroRig.attach('root', charBackHair.sprite);
  heroRig.attach('root', charBody.sprite);
  heroRig.attach('eyes', charEyesOpen.sprite);
  heroRig.attach('eyes', charEyesClosed.sprite);
  heroRig.attach('hair', charFrontHair.sprite);

  const blinkCtrl = new BlinkController({
    openNode: charEyesOpen.sprite,
    closedNode: charEyesClosed.sprite,
    minIntervalMs: 1900,
    maxIntervalMs: 3600,
    blinkDurationMs: 140,
    rng: visualRng,
  });
  const hairSpring = new SpringFollow(heroRig.getBone('hair'), {
    stiffness: 140,
    damping: 12,
    maxRotation: 0.14,
    maxOffset: 6,
  });
  heroRig.use(blinkCtrl);
  heroRig.use(hairSpring);

  // 6. Baked Weather Particle Stamps for SpriteParticlePool
  const stampHandles = {
    petals: scene.track(bakeVectorDoc(app.host, createStampDoc(leafPetalStamp({ kind: 'sakura', scale: 1.15 }), { size: 44 }), { scale: 2 })),
    autumn: scene.track(bakeVectorDoc(app.host, createStampDoc(leafPetalStamp({ kind: 'autumn', scale: 1.15 }), { size: 44 }), { scale: 2 })),
    rain: scene.track(bakeVectorDoc(app.host, createStampDoc(rainDropStamp({ variant: 'streak', scale: 1.1 }), { size: 44 }), { scale: 2 })),
    snow: scene.track(bakeVectorDoc(app.host, createStampDoc(snowFlakeStamp({ variant: 'crystal', radius: 14 }), { size: 44 }), { scale: 2 })),
  };
  const stamps = {
    petals: stampHandles.petals.canvas,
    autumn: stampHandles.autumn.canvas,
    rain: stampHandles.rain.canvas,
    snow: stampHandles.snow.canvas,
  };

  const weatherPool = new SpriteParticlePool({ max: 140, rng: visualRng, texture: stamps.petals });
  scene.onDestroy(() => {
    weatherPool.clearParticles();
    weatherPool.texture = null;
  });
  const lightningLayer = new Node2D();

  // Assemble world layer in back-to-front order
  scene.add(
    rainbowHandle.sprite,
    sunHandle.sprite,
    moonHandle.sprite,
    cloudA.sprite,
    cloudB.sprite,
    terrainHandle.sprite,
    treeLeft.sprite,
    treeRight.sprite,
    cottageHandle.sprite,
    rockHandle.sprite,
    flowerA.sprite,
    chestHandle.sprite,
    vehicleRig,
    catHandle.sprite,
    heroRig,
    lightningLayer,
    weatherPool,
    screenFx,
  );

  // 7. Theme & Weather Controllers
  const themeButtons = new Map();
  let statusText = null;
  let weatherBtn = null;

  function updateHudStyles() {
    const theme = THEMES[currentThemeKey];
    for (const [key, btn] of themeButtons.entries()) {
      const active = key === currentThemeKey;
      btn.fill = active ? '#6366f1' : (theme.isManga ? '#1f2937' : '#1e293b');
      btn.stroke = active ? '#e0e7ff' : 'rgba(148,163,184,0.35)';
    }
    if (weatherBtn) {
      weatherBtn.text = `Weather: ${currentWeather}`;
    }
    if (statusText) {
      statusText.text = `Theme: ${theme.label} · Weather: ${currentWeather} · Zero-DOM Offscreen Baked`;
      statusText.fill = theme.isManga ? '#111827' : '#f8fafc';
    }
  }

  function setWeather(mode) {
    if (!stamps[mode]) return;
    currentWeather = mode;
    weatherPool.clearParticles();
    weatherPool.texture = stamps[mode];
    updateHudStyles();
  }

  function setTheme(themeKey) {
    const theme = THEMES[themeKey];
    if (!theme) return;
    currentThemeKey = themeKey;
    scene.background = theme.sky;

    for (const h of bakedByCategory.prop) h.rebake({ paletteOverrides: theme.prop });
    for (const h of bakedByCategory.season) h.rebake({ paletteOverrides: theme.season });
    for (const h of bakedByCategory.anime) h.rebake({ paletteOverrides: theme.anime });
    for (const h of bakedByCategory.animal) h.rebake({ paletteOverrides: theme.animal });
    for (const h of bakedByCategory.weather) h.rebake({ paletteOverrides: theme.weather });

    sunHandle.sprite.visible = !theme.isNight;
    moonHandle.sprite.visible = theme.isNight;
    rainbowHandle.sprite.visible = theme.showRainbow;

    setWeather(theme.defaultParticles);
    hairSpring.impulse({ rotation: 0.12 });
    updateHudStyles();
  }

  function triggerThunder() {
    thunderCount += 1;
    const startX = 280 + visualRng.range(0, 420);
    const boltDoc = {
      viewBox: [220, 440],
      pivot: [110, 0],
      palette: THEMES[currentThemeKey].isManga ? MANGA_WEATHER : WEATHER_PALETTES.storm,
      layers: [
        celLightning({
          start: [110, 12],
          end: [110 + visualRng.range(-48, 48), 420],
          seed: thunderCount * 137 + 19,
          segments: 8,
          branches: 3,
          width: 7,
        }),
      ],
    };
    const bolt = createVectorSprite(app.host, boltDoc, { scale: 2 });
    bolt.sprite.x = startX;
    bolt.sprite.y = 48;
    bolt.sprite.onDestroy(() => bolt.dispose());
    lightningLayer.add(bolt.sprite);

    screenFx.flash(THEMES[currentThemeKey].isManga ? '#ffffff' : '#e0f2fe', 260, 0.52);
    scene.camera.shake(9, 220);
    juice.burst({ x: startX, y: 455 }, { count: 14, colors: ['#fef08a', '#bae6fd', '#ffffff'] });
    hairSpring.impulse({ rotation: -0.14 });

    scene.tweens.to(bolt.sprite, { alpha: 0 }, 340, Ease.cubicOut).onComplete(() => {
      bolt.sprite.destroy(scene);
    });
  }

  // 8. Declarative Safe-Area HUD
  const hudBox = new SafeBox2D({
    mode: 'safe',
    direction: 'column',
    padding: 14,
    gap: 8,
    align: 'stretch',
    justify: 'start',
  });

  const headerRow = new Stack2D({
    direction: 'row',
    gap: 10,
    align: 'center',
    justify: 'space-between',
  });

  statusText = new Text2D({
    text: '',
    fontSize: 16,
    fontWeight: '700',
    fill: '#f8fafc',
  });

  const actionsRow = new Stack2D({ direction: 'row', gap: 8, align: 'center' });
  weatherBtn = new Button2D({
    text: 'Weather: petals',
    height: 36,
    fontSize: 13,
    padding: [6, 12],
    radius: 10,
    fill: '#0f766e',
    pressedFill: '#115e59',
    onTap: () => {
      const idx = (WEATHER_MODES.indexOf(currentWeather) + 1) % WEATHER_MODES.length;
      setWeather(WEATHER_MODES[idx]);
    },
  });

  const thunderBtn = new Button2D({
    text: '⚡ Thunder',
    height: 36,
    fontSize: 13,
    padding: [6, 12],
    radius: 10,
    fill: '#d97706',
    pressedFill: '#b45309',
    onTap: () => triggerThunder(),
  });
  actionsRow.add(weatherBtn, thunderBtn);
  headerRow.add(statusText, actionsRow);

  const themeRow = new Stack2D({ direction: 'row', gap: 8, align: 'center', justify: 'start' });
  for (const [key, cfg] of Object.entries(THEMES)) {
    const btn = new Button2D({
      text: cfg.label,
      height: 34,
      fontSize: 13,
      padding: [5, 12],
      radius: 10,
      fill: '#1e293b',
      pressedFill: '#4f46e5',
      onTap: () => setTheme(key),
    });
    themeButtons.set(key, btn);
    themeRow.add(btn);
  }

  hudBox.add(headerRow, themeRow);
  scene.hud.add(hudBox);

  // 9. Frame Animation (Rig2D wheels, hero bobbing, clouds, weather particles)
  scene.onUpdate = (dtMs) => {
    elapsedMs += dtMs;
    const t = elapsedMs / 1000;

    // Drift clouds smoothly across the sky
    cloudA.sprite.x = ((cloudA.sprite.x + dtMs * 0.012 + 120) % 1200) - 120;
    cloudB.sprite.x = ((cloudB.sprite.x + dtMs * 0.008 + 120) % 1200) - 120;

    // Smooth Rig2D wheel rotation + gentle chassis suspension bounce
    const wheelAngle = t * 2.4;
    vehicleRig.getBone('wheelRear').rotation = wheelAngle;
    vehicleRig.getBone('wheelFront').rotation = wheelAngle;
    vehicleRig.getBone('chassis').y = Math.sin(t * 5.2) * 1.8;

    // Hero gentle idle breathing + subtle head sway (drives SpringFollow hair)
    heroRig.getBone('root').y = Math.sin(t * 2.6) * 2.2;
    heroRig.getBone('head').rotation = Math.sin(t * 1.7) * 0.045;

    // Emit weather particles using baked stamps
    spawnTimerMs += dtMs;
    const intervalMs = currentWeather === 'rain' ? 35 : 130;
    while (spawnTimerMs >= intervalMs) {
      spawnTimerMs -= intervalMs;
      if (currentWeather === 'rain') {
        weatherPool.emit({
          x: visualRng.range(-40, 1020),
          y: -16,
          count: 1,
          angle: Math.PI * 0.54,
          spread: 0.04,
          speed: visualRng.range(480, 620),
          gravity: 160,
          lifeMs: 1300,
          size: visualRng.range(18, 24),
          startAlpha: 0.85,
          endAlpha: 0.35,
          texture: stamps.rain,
        });
      } else if (currentWeather === 'snow') {
        weatherPool.emit({
          x: visualRng.range(-20, 980),
          y: -16,
          count: 1,
          angle: Math.PI * 0.52,
          spread: 0.35,
          speed: visualRng.range(50, 95),
          gravity: 12,
          lifeMs: 6500,
          size: visualRng.range(16, 26),
          vrot: visualRng.range(-1.2, 1.2),
          jitter: 18,
          startAlpha: 0.92,
          endAlpha: 0.25,
          texture: stamps.snow,
        });
      } else {
        const tex = currentWeather === 'autumn' ? stamps.autumn : stamps.petals;
        weatherPool.emit({
          x: visualRng.range(-40, 980),
          y: -16,
          count: 1,
          angle: Math.PI * 0.42,
          spread: 0.35,
          speed: visualRng.range(70, 130),
          gravity: 18,
          lifeMs: 5600,
          size: visualRng.range(18, 26),
          vrot: visualRng.range(-2.2, 2.2),
          flip3d: true,
          flipSpeed: 3.2,
          jitter: 24,
          startAlpha: 0.95,
          endAlpha: 0.3,
          texture: tex,
        });
      }
    }
  };

  // Initial sync
  updateHudStyles();

  return {
    scene,
    setTheme,
    setWeather,
    triggerThunder,
    getState: () => ({
      theme: currentThemeKey,
      weather: currentWeather,
      thunderCount,
      wheelRotation: vehicleRig.getBone('wheelFront').rotation,
      bakedSpriteCount: Object.values(bakedByCategory).reduce((sum, list) => sum + list.length, 0),
    }),
  };
}
