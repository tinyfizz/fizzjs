// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createApp } from 'fizzjs/core';
import {
  Button2D,
  CustomNode2D,
  Node2D,
  ProgressBar2D,
  SafeBox2D,
  Scene2D,
  Stack2D,
  Text2D,
} from 'fizzjs/2d';
import { Badge2D, Modal2D, RichText2D, Toast2D } from 'fizzjs/ui';
import { createDropZone, makeDraggable } from 'fizzjs/dnd';
import { createStateMachine } from 'fizzjs/fsm';
import { createI18n } from 'fizzjs/i18n';
import { createAudioSynth } from 'fizzjs/audio-synth';
import { createWebHost } from 'fizzjs/host/web';
import {
  createHitStop,
  LightBurst2D,
  LiquidSurface2D,
  ScreenFX2D,
  Shockwave2D,
  SpeedLines2D,
  SpriteParticlePool,
  Trail2D,
} from '@tinyfizz/fizzjs-effects';
import {
  createMicroMotion,
  createSpringManager,
  Paperdoll2D,
  squashStretch,
} from '@tinyfizz/fizzjs-motion';

// ---------- Flavor presets (pure FizzJS identity) ----------
const INGREDIENTS = [
  {
    id: 'lemon',
    label: '🍋 柠檬光珠',
    short: '柠檬',
    color: '#fbbf24',
    charge: 28,
    fillAdd: 0.16,
    layers: [
      { color: '#b45309', colorTop: '#f59e0b', ratio: 0.25, waveScale: 0.35 },
      { color: '#eab308', colorTop: '#fef08a', ratio: 0.55, waveScale: 0.6 },
      { color: '#fffbeb', colorTop: '#ffffff', ratio: 0.2, foam: true, waveScale: 1.0 },
    ],
    splashColors: ['#fef08a', '#fde047', '#fb923c', '#ffffff'],
    accent: '#fde047',
    floorGlow: 'rgba(250, 204, 21, 0.48)',
    tone: 'E5',
  },
  {
    id: 'berry',
    label: '🍇 星紫晶果',
    short: '星紫',
    color: '#c084fc',
    charge: 30,
    fillAdd: 0.16,
    layers: [
      { color: '#4c1d95', colorTop: '#7c3aed', ratio: 0.26, waveScale: 0.35 },
      { color: '#a855f7', colorTop: '#f0abfc', ratio: 0.52, waveScale: 0.62 },
      { color: '#fdf4ff', colorTop: '#ffffff', ratio: 0.22, foam: true, waveScale: 1.0 },
    ],
    splashColors: ['#f5d0fe', '#e879f9', '#c084fc', '#ffffff'],
    accent: '#e879f9',
    floorGlow: 'rgba(216, 180, 254, 0.48)',
    tone: 'G5',
  },
  {
    id: 'frost',
    label: '🧊 冰晶方块',
    short: '冰晶',
    color: '#38bdf8',
    charge: 24,
    fillAdd: 0.12,
    layers: [
      { color: '#0369a1', colorTop: '#0284c7', ratio: 0.26, waveScale: 0.38 },
      { color: '#0ea5e9', colorTop: '#bae6fd', ratio: 0.52, waveScale: 0.68 },
      { color: '#f0f9ff', colorTop: '#ffffff', ratio: 0.22, foam: true, waveScale: 1.0 },
    ],
    splashColors: ['#e0f2fe', '#7dd3fc', '#38bdf8', '#ffffff'],
    accent: '#7dd3fc',
    floorGlow: 'rgba(56, 189, 248, 0.48)',
    tone: 'A5',
  },
  {
    id: 'nova',
    label: '✨ 爆珠星核',
    short: '星核',
    color: '#fb7185',
    charge: 40,
    fillAdd: 0.18,
    layers: [
      { color: '#9f1239', colorTop: '#e11d48', ratio: 0.25, waveScale: 0.4 },
      { color: '#f43f5e', colorTop: '#fda4af', ratio: 0.53, waveScale: 0.72 },
      { color: '#fff1f2', colorTop: '#ffffff', ratio: 0.22, foam: true, waveScale: 1.0 },
    ],
    splashColors: ['#ffe4e6', '#fda4af', '#fbbf24', '#ffffff'],
    accent: '#fb7185',
    floorGlow: 'rgba(251, 113, 133, 0.5)',
    tone: 'C6',
  },
];

// ---------- Procedural offscreen sprite generator ----------
function makeSprite(host, size, drawFn) {
  const c = host.createOffscreenCanvas(size, size);
  drawFn(c.getContext('2d'), size);
  return c;
}

function createSprites(host) {
  const star = makeSprite(host, 96, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.24, 'rgba(254,240,138,0.92)');
    g.addColorStop(0.58, 'rgba(251,191,36,0.28)');
    g.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(c, c - 38);
    ctx.quadraticCurveTo(c + 5, c - 5, c + 38, c);
    ctx.quadraticCurveTo(c + 5, c + 5, c, c + 38);
    ctx.quadraticCurveTo(c - 5, c + 5, c - 38, c);
    ctx.quadraticCurveTo(c - 5, c - 5, c, c - 38);
    ctx.closePath();
    ctx.fill();
  });

  const droplet = makeSprite(host, 64, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c - 5, c + 5, 2, c, c + 4, 24);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.42, '#e0f2fe');
    g.addColorStop(0.76, '#38bdf8');
    g.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(c, 6);
    ctx.quadraticCurveTo(c + 20, 34, c, 58);
    ctx.quadraticCurveTo(c - 20, 34, c, 6);
    ctx.closePath();
    ctx.fill();
  });

  const bokeh = makeSprite(host, 96, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, c * 0.25, c, c, c);
    g.addColorStop(0, 'rgba(255,250,235,0.42)');
    g.addColorStop(0.74, 'rgba(167,139,250,0.22)');
    g.addColorStop(0.88, 'rgba(255,255,255,0.34)');
    g.addColorStop(1, 'rgba(167,139,250,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.fill();
  });

  const steam = makeSprite(host, 96, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 4, c, c, c);
    g.addColorStop(0, 'rgba(255,252,248,0.52)');
    g.addColorStop(0.48, 'rgba(224,231,255,0.2)');
    g.addColorStop(1, 'rgba(224,231,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.fill();
  });

  return { star, droplet, bokeh, steam };
}

// ---------- App & Audio setup ----------
const canvas = document.createElement('canvas');
document.body.appendChild(canvas);

const host = createWebHost({ canvas });
const app = createApp({
  host,
  designWidth: 720,
  designHeight: 1280,
  seed: 20261227,
});

const audio = app.track(createAudioSynth());
const sprites = createSprites(host);
const springs = createSpringManager();
const hitStop = app.track(createHitStop(app));

const scene = new Scene2D({
  background: {
    type: 'radial',
    cx: 360,
    cy: 470,
    r: 900,
    stops: [
      { offset: 0, color: '#2b2458' },
      { offset: 0.48, color: '#14132d' },
      { offset: 1, color: '#070814' },
    ],
  },
});

// ---------- Workshop state ----------
let activeFlavor = INGREDIENTS[0];
let charge = 0;
let addedList = [];
let charmIndex = 0;
let globalTime = 0;
let steamTimer = 0;
let bokehTimer = 0;
let iceBounce = 0;
let iceVel = 0;
let orbitActive = false;
let orbitTimer = 0;
let dropHover = false;

const CHARM_KEYS = ['charmNone', 'charmCrown', 'charmHalo', 'charmRibbon'];

// ---------- i18n (fizzjs/i18n) ----------
const i18n = createI18n({
  locale: 'zh-CN',
  messages: {
    'zh-CN': {
      badge: '✨ FIZZJS 官方演示',
      title: 'FizzJS 星光汽水',
      subtitleTitle: '零 DOM · 零 ctx.clip() · 纯 Canvas 2D 旗舰特效',
      subtitleCraft: '拖入原料蓄力 · 瓶饰可换装',
      startBtn: '🚀 开始调制',
      charmBtn: '瓶饰: {name}',
      charmNone: '无',
      charmCrown: '星冠',
      charmHalo: '光环',
      charmRibbon: '蝴蝶结',
      trayHint: '拖拽或点击原料投入瓶中（拖动瓶身可摇晃液面）',
      burstBtn: '💥 开盖爆发！(满蓄力更炫)',
      fullChargeToast: '✨ 蓄力已满！点击爆发！',
      burstToast: '💥 FIZZ MAX!',
      modalBadge: '🏆 调制完成',
      modalRecipe: '特调配方：',
      modalMeta: '瓶饰：{charm} · 能量 {charge}%',
      replayBtn: '🔄 再调一杯',
      langSwitch: 'EN',
      ing_lemon: '柠檬',
      ing_berry: '星紫',
      ing_frost: '冰晶',
      ing_nova: '星核',
    },
    en: {
      badge: '✨ FIZZJS OFFICIAL SHOWCASE',
      title: 'FizzJS Starlight',
      subtitleTitle: 'Zero-DOM · Zero ctx.clip() · Pure Canvas 2D VFX',
      subtitleCraft: 'Drop ingredients to charge · Swap vessel charms',
      startBtn: '🚀 Start Crafting',
      charmBtn: 'Charm: {name}',
      charmNone: 'None',
      charmCrown: 'Crown',
      charmHalo: 'Halo',
      charmRibbon: 'Ribbon',
      trayHint: 'Drag or tap ingredients into the vessel (drag vessel to slosh)',
      burstBtn: '💥 Pop & Burst!',
      fullChargeToast: '✨ Full charge! Tap to burst!',
      burstToast: '💥 FIZZ MAX!',
      modalBadge: '🏆 FIZZ MASTER',
      modalRecipe: 'Custom Blend: ',
      modalMeta: 'Charm: {charm} · Charge {charge}%',
      replayBtn: '🔄 Craft Again',
      langSwitch: '中文',
      ing_lemon: 'Lemon',
      ing_berry: 'Berry',
      ing_frost: 'Frost',
      ing_nova: 'Nova',
    },
  },
});

const getCharmLabel = () => i18n.t(CHARM_KEYS[charmIndex]);
const getIngredientLabel = (id) => i18n.t(`ing_${id}`);

// ---------- Backdrop with god-rays & pedestal ----------
const backdrop = new CustomNode2D({
  width: 720,
  height: 1280,
  anchor: 'top-left',
  draw(ctx) {
    // Diagonal cosmic skylight shafts
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const sway = Math.sin(globalTime * 0.0006 + i * 2.2) * 32;
      const xTop = 40 + i * 195 + sway;
      const rg = ctx.createLinearGradient(xTop, 0, xTop + 210, 920);
      rg.addColorStop(0, 'rgba(224,231,255,0.09)');
      rg.addColorStop(0.5, 'rgba(167,139,250,0.04)');
      rg.addColorStop(1, 'rgba(167,139,250,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(xTop, 0);
      ctx.lineTo(xTop + 120, 0);
      ctx.lineTo(xTop + 340, 920);
      ctx.lineTo(xTop + 145, 920);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Workshop pedestal floor
    const floorGrad = ctx.createLinearGradient(0, 742, 0, 1280);
    floorGrad.addColorStop(0, '#2e2956');
    floorGrad.addColorStop(0.05, '#1b1838');
    floorGrad.addColorStop(0.42, '#0e0e22');
    floorGrad.addColorStop(1, '#060711');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 742, 720, 538);

    // Pedestal bevel highlight
    const bevel = ctx.createLinearGradient(0, 742, 720, 742);
    bevel.addColorStop(0, 'rgba(255,255,255,0)');
    bevel.addColorStop(0.5, 'rgba(224,231,255,0.42)');
    bevel.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bevel;
    ctx.fillRect(0, 742, 720, 4);

    // Pedestal disc + drop-zone hover ring + recipe caustic glow
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(360, 796, 165, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const caustic = ctx.createRadialGradient(360, 790, 12, 360, 790, dropHover ? 205 : 155);
    caustic.addColorStop(0, activeFlavor.floorGlow);
    caustic.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = caustic;
    ctx.beginPath();
    ctx.ellipse(360, 790, dropHover ? 205 : 155, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (dropHover) {
      ctx.strokeStyle = activeFlavor.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(360, 790, 178, 38, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  },
});
scene.add(backdrop);

// ---------- VFX World Layers ----------
const lightBurst = new LightBurst2D({
  x: 360,
  y: 560,
  rayCount: 14,
  innerRadius: 26,
  outerRadius: 340,
  color: activeFlavor.accent,
  basePower: 0.24,
  zIndex: 4,
});
const backParticles = new SpriteParticlePool({ max: 140, zIndex: 6 });
const vesselGroup = new Node2D({ x: 360, y: 598, width: 320, height: 420, anchor: 'center', zIndex: 12 });
const shockwaves = new Shockwave2D({ max: 24, zIndex: 22 });
const frontParticles = new SpriteParticlePool({ max: 300, zIndex: 28 });
const trailA = new Trail2D({ maxPoints: 26, lifeMs: 360, lineWidth: 16, color: activeFlavor.accent, coreColor: '#ffffff', zIndex: 34 });
const trailB = new Trail2D({ maxPoints: 22, lifeMs: 300, lineWidth: 12, color: '#ffffff', coreColor: '#fef08a', zIndex: 35 });

scene.add(lightBurst, backParticles, vesselGroup, shockwaves, frontParticles, trailA, trailB);

// ---------- 3D Glass Fizz Vessel + Paperdoll2D Cosmetic Slots ----------
const CUP_W = 290;
const CUP_H = 390;

const backRim = new CustomNode2D({
  width: CUP_W,
  height: CUP_H,
  anchor: 'top-left',
  draw(ctx) {
    const rx = (CUP_W * 0.84) * 0.5 + 8;
    const topY = -CUP_H * 0.5 + CUP_H * 0.04;
    ctx.beginPath();
    ctx.ellipse(0, topY, rx, 19, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.stroke();
  },
});

const liquid = new LiquidSurface2D({
  host,
  width: CUP_W,
  height: CUP_H,
  fill: 0.42,
  layers: activeFlavor.layers,
  waveAmplitude: 5.5,
  waveSpeed: 0.0038,
  segments: 30,
  volumeShade: true,
  meniscusDepth: 16,
  bubbleCount: 18,
});

const iceLayer = new CustomNode2D({
  width: CUP_W,
  height: CUP_H,
  anchor: 'top-left',
  draw(ctx) {
    const surfaceY = (CUP_H * 0.5) - CUP_H * liquid.fill;
    const cubes = [
      { x: -46, dy: 28, rot: -0.24, s: 34 },
      { x: 14, dy: 34, rot: 0.16, s: 38 },
      { x: 58, dy: 24, rot: -0.34, s: 28 },
    ];
    for (let i = 0; i < cubes.length; i++) {
      const c = cubes[i];
      const bob = Math.sin(globalTime * 0.0034 + i * 2.1) * 5 + iceBounce * (i % 2 === 0 ? 1 : 0.72);
      ctx.save();
      ctx.translate(c.x, surfaceY + c.dy + bob);
      ctx.rotate(c.rot + Math.sin(globalTime * 0.002 + i) * 0.08 + liquid.tiltAngle * 0.6);
      const half = c.s * 0.5;
      const ig = ctx.createLinearGradient(-half, -half, half, half);
      ig.addColorStop(0, 'rgba(255,255,255,0.75)');
      ig.addColorStop(0.5, 'rgba(186,230,253,0.34)');
      ig.addColorStop(1, 'rgba(56,189,248,0.2)');
      ctx.fillStyle = ig;
      ctx.fillRect(-half, -half, c.s, c.s);
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-half, -half, c.s, c.s);
      ctx.restore();
    }
  },
});

const glassShell = new CustomNode2D({
  width: CUP_W,
  height: CUP_H,
  anchor: 'top-left',
  draw(ctx) {
    const w = CUP_W;
    const h = CUP_H;
    const ox = -w * 0.5;
    const oy = -h * 0.5;
    const topLeftX = ox + w * 0.08;
    const topRightX = ox + w - w * 0.08;
    const bottomLeftX = ox + w * 0.19;
    const bottomRightX = ox + w - w * 0.19;
    const topY = oy + h * 0.04;
    const bottomY = oy + h - h * 0.04;
    const radius = Math.min(w * 0.09, h * 0.07);

    ctx.beginPath();
    ctx.moveTo(topLeftX, topY);
    ctx.lineTo(topRightX, topY);
    ctx.lineTo(bottomRightX + radius * 0.2, bottomY - radius);
    ctx.quadraticCurveTo(bottomRightX, bottomY, bottomRightX - radius, bottomY);
    ctx.lineTo(bottomLeftX + radius, bottomY);
    ctx.quadraticCurveTo(bottomLeftX, bottomY, bottomLeftX - radius * 0.2, bottomY - radius);
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.strokeStyle = dropHover ? activeFlavor.accent : 'rgba(255,255,255,0.78)';
    ctx.stroke();

    // Thick glass bottom glint
    ctx.beginPath();
    ctx.ellipse(0, bottomY - 5, (bottomRightX - bottomLeftX) * 0.42, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fill();

    // Specular strips
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(topLeftX + 20, topY + 34);
    ctx.lineTo(bottomLeftX + 14, bottomY - 38);
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(topLeftX + 14, topY + 42);
    ctx.lineTo(bottomLeftX + 9, bottomY - 54);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(topRightX - 18, topY + 48);
    ctx.lineTo(bottomRightX - 12, bottomY - 46);
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(224,231,255,0.28)';
    ctx.stroke();
    ctx.restore();

    // Front rim lip
    const rx = (topRightX - topLeftX) * 0.5 + 8;
    ctx.beginPath();
    ctx.ellipse(0, topY, rx, 19, 0, 0, Math.PI);
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.stroke();
  },
});

// Paperdoll2D cosmetic slots (top accessory / front charm)
const cosmetics = new Paperdoll2D({ slots: ['aura', 'top', 'front'] });
const crownNode = new CustomNode2D({
  width: 110,
  height: 60,
  y: -CUP_H * 0.5 - 16,
  anchor: 'top-left',
  draw(ctx) {
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-42, 18);
    ctx.lineTo(-48, -16);
    ctx.lineTo(-20, 2);
    ctx.lineTo(0, -26);
    ctx.lineTo(20, 2);
    ctx.lineTo(48, -16);
    ctx.lineTo(42, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
});
const haloNode = new CustomNode2D({
  width: 170,
  height: 44,
  y: -CUP_H * 0.5 - 32,
  anchor: 'top-left',
  blendMode: 'lighter',
  draw(ctx) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 8;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.92;
    ctx.stroke();
  },
});
const ribbonNode = new CustomNode2D({
  width: 100,
  height: 50,
  y: 44,
  anchor: 'top-left',
  draw(ctx) {
    ctx.fillStyle = '#fb7185';
    ctx.strokeStyle = '#ffe4e6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-36, -18);
    ctx.lineTo(-32, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(36, -18);
    ctx.lineTo(32, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
  },
});

vesselGroup.add(backRim, liquid, iceLayer, glassShell, cosmetics);
const breathe = createMicroMotion(vesselGroup, { mode: 'breathe', amplitude: 0.015, speed: 0.0022 });

// ---------- HUD Overlays ----------
const speedLines = new SpeedLines2D({ lineCount: 28, innerRatio: 0.44 });
const screenFx = new ScreenFX2D();
const toast = new Toast2D({ x: 360, y: 270 });
scene.hud.add(speedLines, screenFx, toast);

// Title Header
const headerBox = new SafeBox2D({
  mode: 'safe',
  direction: 'column',
  align: 'center',
  justify: 'start',
  padding: 26,
  gap: 8,
});
const titleBadge = new Badge2D({ text: i18n.t('badge'), gloss: 0.2 });
const titleText = new Text2D({
  text: i18n.t('title'),
  fontSize: 44,
  fontWeight: 'bold',
  fill: '#f8fafc',
  stroke: '#1e1b4b',
  strokeWidth: 7,
});
const subtitleText = new Text2D({
  text: i18n.t('subtitleTitle'),
  fontSize: 20,
  fill: 'rgba(224,231,255,0.78)',
});
headerBox.add(titleBadge, titleText, subtitleText);
scene.hud.add(headerBox);

// Language toggle (top-right inside safe area)
const langBox = new SafeBox2D({
  mode: 'safe',
  direction: 'row',
  align: 'start',
  justify: 'end',
  padding: 24,
});
const langBtn = new Button2D({
  text: i18n.t('langSwitch'),
  width: 78,
  height: 44,
  fontSize: 18,
  fill: 'rgba(30, 41, 59, 0.82)',
  radius: 14,
  depth: 3,
  onTap: () => {
    audio.playEffect('click');
    i18n.setLocale(i18n.locale === 'zh-CN' ? 'en' : 'zh-CN');
    applyLocale();
  },
});
langBox.add(langBtn);
scene.hud.add(langBox);

// Act 1 Overlay (Title Start Button)
const titleControls = new SafeBox2D({
  mode: 'safe',
  direction: 'column',
  align: 'center',
  justify: 'end',
  padding: 46,
  gap: 16,
});
const startBtn = new Button2D({
  text: i18n.t('startBtn'),
  width: 360,
  height: 82,
  fontSize: 30,
  fill: { type: 'linear', stops: [{ offset: 0, color: '#818cf8' }, { offset: 1, color: '#6366f1' }] },
  radius: 26,
  depth: 7,
  onTap: () => {
    audio.playEffect('click');
    fsm.transition('crafting');
  },
});
titleControls.add(startBtn);
scene.hud.add(titleControls);

// Act 2 Controls (Crafting HUD: Charge Bar + Drag Tray + Charm Cycle + Burst Button)
const craftingHud = new SafeBox2D({
  mode: 'safe',
  direction: 'column',
  align: 'center',
  justify: 'end',
  padding: 22,
  gap: 14,
  visible: false,
});

const meterRow = new Stack2D({ direction: 'row', gap: 14, align: 'center', justify: 'center' });
const chargeBar = new ProgressBar2D({
  width: 420,
  height: 28,
  value: 0,
  trackFill: 'rgba(15,23,42,0.85)',
  stroke: 'rgba(148,163,184,0.5)',
  strokeWidth: 2,
  fill: { type: 'linear', stops: [{ offset: 0, color: '#fbbf24' }, { offset: 1, color: '#f43f5e' }] },
  radius: -1,
});
const charmBtn = new Button2D({
  text: i18n.t('charmBtn', { name: getCharmLabel() }),
  width: 176,
  height: 50,
  fontSize: 20,
  fill: '#334155',
  radius: 16,
  depth: 4,
  onTap: () => {
    charmIndex = (charmIndex + 1) % 4;
    cosmetics.clearSlot('top');
    cosmetics.clearSlot('front');
    if (charmIndex === 1) cosmetics.setSlot('top', crownNode);
    else if (charmIndex === 2) cosmetics.setSlot('top', haloNode);
    else if (charmIndex === 3) cosmetics.setSlot('front', ribbonNode);
    charmBtn.text = i18n.t('charmBtn', { name: getCharmLabel() });
    squashStretch(vesselGroup, springs, { scaleX: 1.09, scaleY: 0.92 });
    audio.playEffect('pop');
    frontParticles.sparkle({ x: 360, y: 420, count: 12, sprite: sprites.star, size: 38 });
  },
});
meterRow.add(chargeBar, charmBtn);

const trayHint = new Text2D({
  text: i18n.t('trayHint'),
  fontSize: 18,
  fill: 'rgba(224,231,255,0.76)',
});

const traySpacer = new Node2D({ width: 640, height: 108 });

const burstBtn = new Button2D({
  text: i18n.t('burstBtn'),
  width: 626,
  height: 76,
  fontSize: 26,
  fill: { type: 'linear', stops: [{ offset: 0, color: '#fbbf24' }, { offset: 1, color: '#ea580c' }] },
  radius: 22,
  depth: 6,
  onTap: () => {
    if (fsm.state === 'crafting') fsm.transition('burst');
  },
});

craftingHud.add(meterRow, trayHint, traySpacer, burstBtn);
scene.hud.add(craftingHud);

// Drop zone over the vessel (fizzjs/dnd)
const vesselZone = createDropZone(vesselGroup, {
  id: 'vessel',
  onEnter() { dropHover = true; },
  onLeave() { dropHover = false; },
  onDrop(payload) {
    dropHover = false;
    applyIngredient(payload.data);
  },
});

// Draggable ingredient orbs positioned cleanly inside traySpacer row
const orbNodes = [];
let orbsDragging = 0;
for (let i = 0; i < INGREDIENTS.length; i++) {
  const ing = INGREDIENTS[i];
  const baseX = 135 + i * 150;
  const baseY = 1098;
  const orb = new Node2D({ x: baseX, y: baseY, width: 124, height: 96, anchor: 'center', interactive: true, visible: false, zIndex: 50 });
  const orbVisual = new CustomNode2D({
    width: 124,
    height: 96,
    anchor: 'top-left',
    draw(ctx) {
      // Soft glow aura
      const g = ctx.createRadialGradient(0, -6, 6, 0, -6, 48);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.38, ing.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -6, 44, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -6, 30, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(getIngredientLabel(ing.id), 0, 36);
    },
  });
  orb.add(orbVisual);
  orb.onPointerDown(() => { orbsDragging += 1; });
  orb.onPointerUp(() => { orbsDragging = Math.max(0, orbsDragging - 1); });
  orb.onDrag((evt) => {
    trailA.color = ing.accent;
    trailA.push(evt.designX, evt.designY);
  });
  orb.onTap(() => {
    if (fsm.state === 'crafting') applyIngredient(ing);
  });
  makeDraggable(orb, {
    data: ing,
    zones: [vesselZone],
    tweens: scene.tweens,
  });
  orbNodes.push(orb);
  scene.hud.add(orb);
}

// Vessel drag-to-tilt gesture
const tiltDrag = new Node2D({ x: 360, y: 598, width: 320, height: 420, anchor: 'center', interactive: true, zIndex: 18 });
tiltDrag.onDrag((evt) => {
  if (fsm.state !== 'crafting') return;
  const dx = evt.designX - 360;
  liquid.tilt(Math.max(-0.36, Math.min(0.36, dx * 0.0014)));
  trailA.push(evt.designX, evt.designY);
});
tiltDrag.onPointerUp(() => {
  liquid.tilt(0);
});
scene.add(tiltDrag);

// ---------- Act 3 Result Modal (fizzjs/ui Modal2D + RichText2D + Badge2D) ----------
const resultModal = new Modal2D({ closeOnBackdrop: false });
const modalBadge = new Badge2D({ text: i18n.t('modalBadge'), gloss: 0.22 });
const modalSummary = new RichText2D({
  segments: [{ text: i18n.t('modalRecipe'), color: '#f8fafc', bold: true }],
});
const replayBtn = new Button2D({
  text: i18n.t('replayBtn'),
  width: 280,
  height: 68,
  fontSize: 26,
  fill: { type: 'linear', stops: [{ offset: 0, color: '#38bdf8' }, { offset: 1, color: '#6366f1' }] },
  radius: 20,
  depth: 5,
  onTap: () => {
    audio.playEffect('click');
    resultModal.visible = false;
    fsm.transition('crafting');
  },
});
resultModal.addContent(modalBadge, modalSummary, replayBtn);
resultModal.visible = false;
scene.hud.add(resultModal);

function updateModalSummary() {
  const recipeLabel = addedList.length > 0
    ? addedList.slice(-3).map((id) => getIngredientLabel(id)).join(' + ')
    : getIngredientLabel(activeFlavor.id);
  modalSummary.segments = [
    { text: i18n.t('modalRecipe'), color: '#cbd5e1' },
    { text: `${recipeLabel}  ·  `, color: activeFlavor.accent, bold: true },
    { text: i18n.t('modalMeta', { charm: getCharmLabel(), charge: Math.round(charge) }), color: '#e2e8f0' },
  ];
  modalSummary.markLayoutDirty();
}

function applyLocale() {
  titleBadge.text = i18n.t('badge');
  titleText.text = i18n.t('title');
  subtitleText.text = fsm.state === 'title' ? i18n.t('subtitleTitle') : i18n.t('subtitleCraft');
  langBtn.text = i18n.t('langSwitch');
  startBtn.text = i18n.t('startBtn');
  charmBtn.text = i18n.t('charmBtn', { name: getCharmLabel() });
  trayHint.text = i18n.t('trayHint');
  burstBtn.text = i18n.t('burstBtn');
  modalBadge.text = i18n.t('modalBadge');
  replayBtn.text = i18n.t('replayBtn');
  if (fsm.state === 'result') updateModalSummary();
  headerBox.markLayoutDirty();
}

// ---------- Ingredient Reaction ----------
function applyIngredient(ing) {
  if (!ing || fsm.state !== 'crafting') return;
  activeFlavor = ing;
  addedList.push(ing.id);
  charge = Math.min(100, charge + ing.charge);
  chargeBar.value = charge / 100;

  liquid.setLayers(ing.layers);
  liquid.setFill(Math.min(0.9, liquid.targetFill + ing.fillAdd));
  liquid.splash(ing.id === 'frost' ? 3.0 : 2.1);
  if (ing.id === 'frost') iceVel = 300;

  lightBurst.color = ing.accent;
  lightBurst.pulse(0.65);
  trailA.color = ing.accent;

  squashStretch(vesselGroup, springs, { scaleX: 1.14, scaleY: 0.87, stiffness: 350, damping: 11 });
  scene.camera.shake(9, 150);
  audio.tone(ing.tone, { type: 'triangle', durationMs: 160 });

  frontParticles.splash({
    x: 360,
    y: 440,
    count: 18,
    sprite: sprites.droplet,
    colors: ing.splashColors,
    speed: 320,
    size: 26,
  });
  frontParticles.sparkle({
    x: 360,
    y: 540,
    count: 14,
    sprite: sprites.star,
    size: 42,
  });
  shockwaves.emit({
    x: 360,
    y: 510,
    startRadius: 20,
    endRadius: 230,
    color: ing.accent,
    lineWidth: 10,
    durationMs: 420,
    blendMode: 'lighter',
  });

  if (charge >= 100) {
    toast.show(i18n.t('fullChargeToast'), 1400);
  }
}

// ---------- Burst Finale Combo ----------
function playBurstFinale() {
  const f = activeFlavor;
  liquid.setFill(0.94);
  liquid.splash(3.8);
  iceVel = 420;
  lightBurst.color = f.accent;
  lightBurst.pulse(1.35, 1.8);

  // HitStop + SpeedLines + Camera Zoom Punch + Shake
  hitStop.trigger(72, 0.03);
  speedLines.trigger(440, 0.92, f.accent);
  scene.camera.shake(20, 320);
  scene.camera.zoom = 1.08;
  springs.to(scene.camera, { zoom: 1.0 }, { stiffness: 200, damping: 12 });

  // Screen flash + warm radial vignette
  screenFx.flash('#fffbeb', 240, 0.6);
  screenFx.vignette({ color: f.floorGlow, strength: 0.72 });
  scene.after(900, () => screenFx.vignette(null));

  squashStretch(vesselGroup, springs, { scaleX: 1.28, scaleY: 0.76, stiffness: 380, damping: 9 });
  toast.show(i18n.t('burstToast'), 1200);
  audio.playEffect('win');

  // Staggered 3-pass glowing shockwaves
  shockwaves.emit({ x: 360, y: 560, startRadius: 26, endRadius: 370, color: f.accent, lineWidth: 16, durationMs: 560, blendMode: 'lighter', easing: 'expoOut' });
  scene.after(80, () => {
    shockwaves.emit({ x: 360, y: 560, startRadius: 18, endRadius: 290, color: '#ffffff', lineWidth: 10, durationMs: 420, blendMode: 'lighter' });
  });
  scene.after(160, () => {
    shockwaves.emit({ x: 360, y: 560, startRadius: 30, endRadius: 430, color: f.accent, lineWidth: 12, durationMs: 620, blendMode: 'lighter', easing: 'expoOut' });
  });

  // Dense multi-type particle explosion (sparkles + droplets + 3D flipping confetti + bokeh)
  frontParticles.sparkle({ x: 360, y: 540, count: 38, sprite: sprites.star, speed: 360, size: 58, lifeMs: 900 });
  frontParticles.splash({ x: 360, y: 440, count: 28, sprite: sprites.droplet, colors: f.splashColors, speed: 440, size: 28 });
  frontParticles.emit({
    x: 360,
    y: 520,
    count: 34,
    speed: 420,
    gravity: 480,
    drag: 0.97,
    size: 18,
    flip3d: true,
    flipSpeed: 12,
    vrotSpread: 6,
    startScale: 1.15,
    endScale: 0.5,
    lifeMs: 1450,
    colors: ['#fde047', '#f472b6', '#38bdf8', '#a78bfa', '#ffffff'],
  });
  backParticles.emit({
    x: 360,
    y: 560,
    count: 16,
    sprite: sprites.bokeh,
    speed: 200,
    gravity: -55,
    size: 80,
    startScale: 0.4,
    endScale: 1.6,
    startAlpha: 0.78,
    endAlpha: 0,
    lifeMs: 1150,
    blendMode: 'lighter',
  });

  orbitActive = true;
  orbitTimer = 0;
  scene.after(1400, () => {
    if (fsm.state === 'burst') fsm.transition('result');
  });
}

// ---------- State Machine (fizzjs/fsm) ----------
const fsm = createStateMachine({
  initial: 'title',
  states: {
    title: {
      allow: ['crafting'],
      onEnter() {
        titleControls.visible = true;
        craftingHud.visible = false;
        resultModal.visible = false;
        for (let i = 0; i < orbNodes.length; i++) orbNodes[i].visible = false;
      },
    },
    crafting: {
      allow: ['burst'],
      onEnter() {
        titleControls.visible = false;
        craftingHud.visible = true;
        resultModal.visible = false;
        charge = 0;
        addedList = [];
        chargeBar.value = 0;
        liquid.setFill(0.42);
        for (let i = 0; i < orbNodes.length; i++) orbNodes[i].visible = true;
        subtitleText.text = i18n.t('subtitleCraft');
      },
    },
    burst: {
      allow: ['result'],
      onEnter() {
        craftingHud.visible = false;
        for (let i = 0; i < orbNodes.length; i++) orbNodes[i].visible = false;
        playBurstFinale();
      },
    },
    result: {
      allow: ['crafting'],
      onEnter() {
        updateModalSummary();
        resultModal.visible = true;
      },
    },
  },
});

// ---------- Frame Update Loop ----------
scene.onUpdate = (dtMs) => {
  const dt = Math.min(dtMs, 64) * 0.001;
  globalTime += dtMs;
  springs.update(dtMs);
  breathe.update(dtMs);
  fsm.update(dtMs);

  // Ice spring bounce
  const iceAcc = -140 * iceBounce - 8 * iceVel;
  iceVel += iceAcc * dt;
  iceBounce += iceVel * dt;

  // Ambient drifting bokeh
  bokehTimer += dtMs;
  if (bokehTimer >= 440) {
    bokehTimer = 0;
    backParticles.emit({
      x: 360,
      y: 790,
      count: 1,
      sprite: sprites.bokeh,
      angle: -Math.PI / 2,
      spread: 1.2,
      speed: 44,
      gravity: -26,
      size: 68,
      startScale: 0.4,
      endScale: 1.35,
      startAlpha: 0.46,
      endAlpha: 0,
      fadeIn: 0.3,
      jitter: 290,
      lifeMs: 2800,
      blendMode: 'lighter',
    });
  }

  // Gentle fizz mist
  steamTimer += dtMs;
  if (steamTimer >= 260) {
    steamTimer = 0;
    backParticles.steam({
      x: 360,
      y: 380,
      count: 1,
      sprite: sprites.steam,
      size: 86,
      lifeMs: 1600,
      jitter: 64,
      startAlpha: 0.32,
    });
  }

  // Keep resting ingredient orbs synced to traySpacer center across all viewports
  if (fsm.state === 'crafting' && orbsDragging === 0) {
    const slot = traySpacer.getGlobalPosition();
    if (slot.y > 0) {
      const centerX = slot.x + traySpacer.width * 0.5;
      const centerY = slot.y + traySpacer.height * 0.5;
      for (let i = 0; i < orbNodes.length; i++) {
        orbNodes[i].x = centerX - 225 + i * 150;
        orbNodes[i].y = centerY + 2;
      }
    }
  }

  // Double-helix orbiting trails during Burst Finale
  if (orbitActive) {
    orbitTimer += dtMs;
    const angle = orbitTimer * 0.016;
    if (orbitTimer <= 680) {
      trailA.push(360 + Math.cos(angle) * 215, 560 + Math.sin(angle) * 130);
      trailB.push(360 + Math.cos(angle + Math.PI) * 190, 560 + Math.sin(angle + Math.PI) * 112);
    } else {
      orbitActive = false;
    }
  }
};

app.mount(scene);
app.start();
