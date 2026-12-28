// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createApp } from 'fizzjs/core';
import {
  Button2D,
  CustomNode2D,
  Node2D,
  SafeBox2D,
  Scene2D,
  Stack2D,
  Text2D,
} from 'fizzjs/2d';
import { Badge2D, Modal2D, RichText2D, Toast2D } from 'fizzjs/ui';
import { createDropZone, makeDraggable } from 'fizzjs/dnd';
import { resolveCircleCollision, stepBody } from 'fizzjs/physics';
import { GridBoard } from 'fizzjs/grid';
import { createInput } from 'fizzjs/input';
import { DPad2D, VirtualJoystick2D } from 'fizzjs/input/2d';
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
import {
  BlinkController,
  createJumpClip,
  createRigFromManifest,
  createRunClip,
  createStrikeClip,
  createWalkClip,
} from '@tinyfizz/fizzjs-rig';
import { createStagePad } from './stage-controls.js';
import { createFizzMascot } from './fizz-mascot.js';

// ---------- Feature Catalog (10 live interactive demos across ALL FizzJS modules!) ----------
const FEATURES = [
  {
    id: 'motion',
    group: 'motion',
    accent: '#a78bfa',
    glow: 'rgba(167, 139, 250, 0.42)',
    api: '@tinyfizz/fizzjs-motion · SpringManager + Paperdoll2D',
  },
  {
    id: 'rig',
    group: 'motion',
    accent: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.46)',
    api: '@tinyfizz/fizzjs-rig · Rig2D + PosePlayer + UnifiedOutline',
  },
  {
    id: 'liquid',
    group: 'vfx',
    accent: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.42)',
    api: '@tinyfizz/fizzjs-effects · LiquidSurface2D (zero ctx.clip)',
  },
  {
    id: 'particles',
    group: 'vfx',
    accent: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.42)',
    api: '@tinyfizz/fizzjs-effects · SpriteParticlePool (flip3d)',
  },
  {
    id: 'shocktrail',
    group: 'vfx',
    accent: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.42)',
    api: '@tinyfizz/fizzjs-effects · Shockwave2D + Trail2D',
  },
  {
    id: 'finale',
    group: 'vfx',
    accent: '#fb923c',
    glow: 'rgba(251, 146, 60, 0.48)',
    api: 'HitStop + SpeedLines2D + LightBurst2D + Camera2D',
  },
  {
    id: 'dnd',
    group: 'gameplay',
    accent: '#34d399',
    glow: 'rgba(52, 211, 153, 0.42)',
    api: 'fizzjs/dnd · makeDraggable + createDropZone',
  },
  {
    id: 'physics',
    group: 'gameplay',
    accent: '#22d3ee',
    glow: 'rgba(34, 211, 238, 0.42)',
    api: 'fizzjs/physics · stepBody + resolveCircleCollision',
  },
  {
    id: 'grid',
    group: 'gameplay',
    accent: '#facc15',
    glow: 'rgba(250, 204, 21, 0.42)',
    api: 'fizzjs/grid · GridBoard (match + gravity)',
  },
  {
    id: 'input',
    group: 'gameplay',
    accent: '#10b981',
    glow: 'rgba(16, 185, 129, 0.42)',
    api: 'fizzjs/input + fizzjs/input/2d · Joystick + DPad',
  },
  {
    id: 'fsm_audio',
    group: 'system',
    accent: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.42)',
    api: 'fizzjs/fsm + fizzjs/audio-synth',
  },
  {
    id: 'ui_i18n',
    group: 'system',
    accent: '#60a5fa',
    glow: 'rgba(96, 165, 250, 0.42)',
    api: 'fizzjs/ui + fizzjs/i18n',
  },
];

const GROUPS = [
  { id: 'motion', zh: '角色与动效', en: 'Motion & Animation' },
  { id: 'vfx', zh: '视觉特效', en: 'VFX & Shaders' },
  { id: 'gameplay', zh: '玩法与物理', en: 'Gameplay & Physics' },
  { id: 'system', zh: 'UI、音效与系统', en: 'UI, Audio & Systems' },
];

const CORE_PALETTES = [
  [
    { color: '#0369a1', colorTop: '#0284c7', ratio: 0.3, waveScale: 0.4 },
    { color: '#0ea5e9', colorTop: '#7dd3fc', ratio: 0.5, waveScale: 0.65 },
    { color: '#e0f2fe', colorTop: '#ffffff', ratio: 0.2, foam: true, waveScale: 1.0 },
  ],
  [
    { color: '#581c87', colorTop: '#7e22ce', ratio: 0.3, waveScale: 0.4 },
    { color: '#c084fc', colorTop: '#f5d0fe', ratio: 0.5, waveScale: 0.65 },
    { color: '#fdf4ff', colorTop: '#ffffff', ratio: 0.2, foam: true, waveScale: 1.0 },
  ],
  [
    { color: '#b45309', colorTop: '#d97706', ratio: 0.3, waveScale: 0.4 },
    { color: '#f59e0b', colorTop: '#fde68a', ratio: 0.5, waveScale: 0.65 },
    { color: '#fffbeb', colorTop: '#ffffff', ratio: 0.2, foam: true, waveScale: 1.0 },
  ],
];

const i18n = createI18n({
  locale: 'zh-CN',
  messages: {
    'zh-CN': {
      badge: '✦ FIZZJS 官方形象 · FIZZY',
      title: 'FizzJS 精灵秀场',
      langSwitch: 'EN',
      prev: '◀ 上一项',
      next: '下一项 ▶',
      autoPlay: '▶ 自动',
      autoStop: '⏸ 暂停',
      catalogBtn: '☰ 功能目录',
      catalogTitle: 'FizzJS 功能目录',
      catalogClose: '关闭',
      feat_motion: '弹性换装',
      feat_rig: '2D 骨骼动画',
      feat_liquid: '核心液面',
      feat_particles: '粒子翻片',
      feat_shocktrail: '光环光轨',
      feat_dnd: '投喂拖拽',
      feat_physics: '物理碰撞',
      feat_grid: '消除网格',
      feat_input: '输入与摇杆',
      feat_fsm_audio: '状态与音效',
      feat_ui_i18n: 'UI 与多语言',
      feat_finale: '终极爆发',
      hint_motion: '点击 Fizzy 弹性起跳 · 按钮切换 Paperdoll2D 装扮',
      hint_rig: '连点「表情」切 6 套微表情 · 点击舞台跳跃 · 拖动指针让 Fizzy 追焦眨眼',
      hint_liquid: '左右拖动 Fizzy 晃动肚子里的能量液 · 无 ctx.clip()',
      hint_particles: '点击或滑动天空任意位置，让 Fizzy 施法喷射粒子',
      hint_shocktrail: '点击舞台放发光波纹 · 让 Fizzy 冲刺拖出双层光轨',
      hint_dnd: '把两侧星果拖进 Fizzy 怀里投喂，触发磁吸与欢呼！',
      hint_physics: '点击投放弹力球，体验重力、反弹与球体碰撞解算！',
      hint_grid: '5×5 晶体消除板：一键匹配消除 + 重力下落填充！',
      hint_input: '支持键盘 WASD / 方向键、虚拟摇杆与十字键操控 Fizzy！',
      hint_fsm_audio: '状态机流转驱动 Fizzy 情绪 + 纯代码合成音效！',
      btnCenterFizzy: '🎯 复位到中心',
      hint_ui_i18n: '零 DOM 组件预览：徽章 / 富文本 / Toast / 实时多语言',
      hint_finale: '点击大按钮，看 Fizzy 引爆全套商业手游级打击感！',
      btnSpawnBall: '🔮 投放弹球',
      btnClearBalls: '🧹 清空',
      btnMatch: '💎 消除匹配',
      btnShuffle: '🔀 洗牌',
      btnNextState: '🔄 切换状态',
      btnSynthPop: '🔊 Pop',
      btnSynthCoin: '🪙 Coin',
      btnSynthWin: '🏆 Win',
      btnToast: '💬 弹出 Toast',
      btnToggleLang: '🌐 切换中/EN',
      btnJump: '🦘 弹性起跳',
      btnOutfit: '👑 换装槽',
      btnRigWalk: '🤪 顺拐走',
      btnRigRun: '🏃 跑步',
      btnRigStop: '⏹ 停下',
      btnRigStrike: '👊 出拳顿帧',
      btnRigOutline: '✨ 融合描边',
      btnRigSkin: '🎨 换肤',
      btnRigSourceHd: '🖼️ 原画版',
      btnRigSourceVec: '🎨 矢量版',
      btnRigExpr: '😜 表情',
      btnSurge: '⚡ 注入能量',
      btnSplash: '🌊 摇晃溅浪',
      btnColor: '🎨 切换核心色',
      btnSparkle: '✨ 星光',
      btnDroplet: '💧 水滴',
      btnMist: '☁️ 云雾',
      btnFlip3d: '🎊 3D彩带',
      btnPulse: '⭕ 冲击波',
      btnDash: '🌀 环绕冲刺',
      btnFinale: '💥 引爆 Fizzy 终极爆发！',
      toastFed: '😋 能量满满！',
      toastFinale: '💥 FIZZ SUPERNOVA!',
    },
    en: {
      badge: '✦ OFFICIAL MASCOT · FIZZY',
      title: 'FizzJS Showcase',
      langSwitch: '中文',
      prev: '◀ Prev',
      next: 'Next ▶',
      autoPlay: '▶ Auto',
      autoStop: '⏸ Stop',
      catalogBtn: '☰ Catalog',
      catalogTitle: 'FizzJS Features',
      catalogClose: 'Close',
      feat_motion: 'Motion',
      feat_rig: '2D Rig',
      feat_liquid: 'Liquid Core',
      feat_particles: 'Particles',
      feat_shocktrail: 'Shockwave',
      feat_dnd: 'DnD Feed',
      feat_physics: 'Physics',
      feat_grid: 'Grid Match',
      feat_input: 'Input & Pad',
      feat_fsm_audio: 'FSM & Audio',
      feat_ui_i18n: 'UI & i18n',
      feat_finale: 'HitStop',
      hint_motion: 'Tap Fizzy to bounce · Cycle Paperdoll2D outfits',
      hint_rig: 'Tap Face to cycle 6 moods · Tap stage to jump · Drag for LookAt2D',
      hint_liquid: 'Drag Fizzy to slosh its crystal liquid core (zero clip)',
      hint_particles: 'Tap or drag anywhere to cast zero-GC particles',
      hint_shocktrail: 'Tap for glow rings · Dash Fizzy for dual-pass Trail2D',
      hint_dnd: 'Drag glowing star treats into Fizzy to feed & snap!',
      hint_physics: 'Drop bouncy orbs with real gravity & circle collisions!',
      hint_grid: 'Live 5×5 GridBoard: match-3 detection + gravity collapse!',
      hint_input: 'Move Fizzy with WASD / Arrows, VirtualJoystick2D, or DPad2D!',
      hint_fsm_audio: 'FSM state drives Fizzy mood + procedural Web Audio synth!',
      btnCenterFizzy: '🎯 Reset Center',
      hint_ui_i18n: 'Zero-DOM UI kit: Badge, RichText, Toast & live locales',
      hint_finale: 'Unleash Fizzy’s full HitStop + SpeedLines + Burst combo!',
      btnSpawnBall: '🔮 Drop Orb',
      btnClearBalls: '🧹 Clear',
      btnMatch: '💎 Match & Drop',
      btnShuffle: '🔀 Shuffle',
      btnNextState: '🔄 Next State',
      btnSynthPop: '🔊 Pop',
      btnSynthCoin: '🪙 Coin',
      btnSynthWin: '🏆 Win',
      btnToast: '💬 Show Toast',
      btnToggleLang: '🌐 Switch Lang',
      btnJump: '🦘 Bounce',
      btnOutfit: '👑 Outfit',
      btnRigWalk: '🤪 Walk',
      btnRigRun: '🏃 Run',
      btnRigStop: '⏹ Stop',
      btnRigStrike: '👊 Strike',
      btnRigOutline: '✨ Unified Ink',
      btnRigSkin: '🎨 Skin',
      btnRigSourceHd: '🖼️ HD Art',
      btnRigSourceVec: '🎨 Vector',
      btnRigExpr: '😜 Face',
      btnSurge: '⚡ Charge',
      btnSplash: '🌊 Splash',
      btnColor: '🎨 Color',
      btnSparkle: '✨ Sparkle',
      btnDroplet: '💧 Droplet',
      btnMist: '☁️ Mist',
      btnFlip3d: '🎊 Flip 3D',
      btnPulse: '⭕ Shockwave',
      btnDash: '🌀 Orbit Dash',
      btnFinale: '💥 Fizzy Supernova Combo!',
      toastFed: '😋 YUMMY BOOST!',
      toastFinale: '💥 FIZZ SUPERNOVA!',
    },
  },
});

// ---------- Procedural Offscreen Sprites ----------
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
    g.addColorStop(0.6, 'rgba(251,191,36,0.28)');
    g.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(c, c - 38); ctx.quadraticCurveTo(c + 5, c - 5, c + 38, c);
    ctx.quadraticCurveTo(c + 5, c + 5, c, c + 38); ctx.quadraticCurveTo(c - 5, c + 5, c - 38, c);
    ctx.quadraticCurveTo(c - 5, c - 5, c, c - 38); ctx.closePath(); ctx.fill();
  });
  const droplet = makeSprite(host, 64, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c - 5, c + 5, 2, c, c + 4, 24);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#e0f2fe');
    g.addColorStop(0.76, '#38bdf8'); g.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(c, 6); ctx.quadraticCurveTo(c + 20, 34, c, 58);
    ctx.quadraticCurveTo(c - 20, 34, c, 6); ctx.closePath(); ctx.fill();
  });
  const mist = makeSprite(host, 96, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 4, c, c, c);
    g.addColorStop(0, 'rgba(255,252,248,0.52)');
    g.addColorStop(0.48, 'rgba(224,231,255,0.2)');
    g.addColorStop(1, 'rgba(224,231,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, c, 0, Math.PI * 2); ctx.fill();
  });
  const bokeh = makeSprite(host, 96, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, c * 0.25, c, c, c);
    g.addColorStop(0, 'rgba(255,252,240,0.42)');
    g.addColorStop(0.74, 'rgba(125,211,252,0.22)');
    g.addColorStop(0.9, 'rgba(255,255,255,0.34)');
    g.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, c, 0, Math.PI * 2); ctx.fill();
  });
  return { star, droplet, mist, bokeh };
}

// ---------- App Setup ----------
const canvas = document.createElement('canvas');
const stageWrap = document.getElementById('stage-wrap') || document.body;
stageWrap.appendChild(canvas);

const host = createWebHost({ canvas });
const app = createApp({ host, designWidth: 720, designHeight: 1280, seed: 20261227 });
const audio = app.track(createAudioSynth());
const sprites = createSprites(host);
const springs = createSpringManager();
const hitStop = app.track(createHitStop(app));

const scene = new Scene2D({
  background: {
    type: 'linear',
    stops: [
      { offset: 0, color: '#0e1738' },
      { offset: 0.48, color: '#1e2758' },
      { offset: 0.78, color: '#1c1d3d' },
      { offset: 1, color: '#090b18' },
    ],
  },
});

// ---------- State ----------
let featIdx = 0;
let autoTour = false;
let autoTimer = 0;
let autoStepIdx = 0;
let activeActions = [];
let globalTime = 0;
let particleMode = 'sparkle';
let outfitIdx = 1;
let paletteIdx = 0;
let dashActive = false;
let dashTimer = 0;
let bokehTimer = 0;
let dndHover = false;
let blinkTimer = 0;
let isBlinking = false;
let happyTimer = 0;

const HOME_X = 360;
const HOME_Y = 582;
const GRID_Y = 368;
const GRID_SCALE = 0.52;
const curFeat = () => FEATURES[featIdx];

// Pre-generated distant stars (deterministic)
const STARS = [];
for (let i = 0; i < 42; i++) {
  STARS.push({
    x: ((i * 197 + 43) % 700) + 10,
    y: ((i * 113 + 29) % 520) + 20,
    r: 1.2 + (i % 3) * 0.9,
    phase: i * 1.4,
  });
}

// ---------- Rich 3D Floating Island World Backdrop ----------
function drawFluffyCloud(ctx, cx, cy, scale, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(cx, cy - 36 * scale, cx, cy + 22 * scale);
  g.addColorStop(0, 'rgba(224, 231, 255, 0.55)');
  g.addColorStop(1, 'rgba(71, 85, 105, 0.08)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx - 52 * scale, cy + 4 * scale, 26 * scale, 0, Math.PI * 2);
  ctx.arc(cx - 18 * scale, cy - 12 * scale, 36 * scale, 0, Math.PI * 2);
  ctx.arc(cx + 22 * scale, cy - 6 * scale, 30 * scale, 0, Math.PI * 2);
  ctx.arc(cx + 56 * scale, cy + 6 * scale, 22 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrystalCluster(ctx, x, y, scale, accent, invert = false) {
  const dir = invert ? 1 : -1;
  const shards = [
    { dx: -11 * scale, h: 26 * scale, w: 7 * scale, tilt: -0.24 },
    { dx: 0, h: 40 * scale, w: 10 * scale, tilt: 0.03 },
    { dx: 12 * scale, h: 22 * scale, w: 6.5 * scale, tilt: 0.26 },
  ];
  for (const s of shards) {
    ctx.save();
    ctx.translate(x + s.dx, y);
    ctx.rotate(invert ? -s.tilt : s.tilt);
    // Soft glow at crystal tip
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tg = ctx.createRadialGradient(0, dir * s.h * 0.65, 1, 0, dir * s.h * 0.65, s.h * 0.72);
    tg.addColorStop(0, `${accent}48`);
    tg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(0, dir * s.h * 0.65, s.h * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Smooth translucent lit left facet
    const lg = ctx.createLinearGradient(-s.w, 0, 0, dir * s.h);
    lg.addColorStop(0, 'rgba(248, 250, 252, 0.32)');
    lg.addColorStop(1, 'rgba(255, 255, 255, 0.88)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(-s.w, 0); ctx.lineTo(0, dir * s.h); ctx.lineTo(0, 0);
    ctx.closePath(); ctx.fill();
    // Smooth deep-to-bright right facet
    const rg = ctx.createLinearGradient(0, 0, s.w, dir * s.h);
    rg.addColorStop(0, 'rgba(30, 41, 59, 0.72)');
    rg.addColorStop(0.55, accent);
    rg.addColorStop(1, '#f8fafc');
    ctx.fillStyle = rg;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, dir * s.h); ctx.lineTo(s.w, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

const worldBackdrop = new CustomNode2D({
  width: 720,
  height: 1280,
  anchor: 'top-left',
  draw(ctx) {
    const f = curFeat();
    const t = globalTime * 0.001;

    // Soft layered aurora nebula behind the island (full-bleed, zero hard rect seam!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aurora = ctx.createRadialGradient(360, 520, 20, 360, 520, 360);
    aurora.addColorStop(0, f.glow);
    aurora.addColorStop(0.5, 'rgba(56, 189, 248, 0.10)');
    aurora.addColorStop(0.85, 'rgba(99, 102, 241, 0.03)');
    aurora.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 0, 720, 1280);
    ctx.restore();

    // Twinkling multi-size stars
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      const tw = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.0 + s.phase));
      ctx.globalAlpha = tw;
      ctx.fillStyle = i % 5 === 0 ? '#fef08a' : '#e0f2fe';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Fluffy layered clouds (parallax drift)
    drawFluffyCloud(ctx, ((t * 9 + 140) % 920) - 100, 320, 1.05, 0.22);
    drawFluffyCloud(ctx, ((t * 14 + 540) % 920) - 100, 425, 0.85, 0.18);
    drawFluffyCloud(ctx, ((t * 6 + 340) % 920) - 100, 620, 1.2, 0.12);

    // Sculpted distant floating side islands with faceted rock + crystals + hanging pebbles
    for (const side of [-1, 1]) {
      const ix = 360 + side * 268;
      const iy = 515 + Math.sin(t * 1.15 + side) * 9 + (side === 1 ? -34 : 18);
      // Soft halo under mini-island
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mg = ctx.createRadialGradient(ix, iy + 26, 4, ix, iy + 26, 68);
      mg.addColorStop(0, `${f.accent}30`);
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(ix, iy + 26, 68, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Faceted rock underside
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(ix - 56, iy); ctx.lineTo(ix + 56, iy);
      ctx.lineTo(ix + 34, iy + 40); ctx.lineTo(ix - 2, iy + 62);
      ctx.lineTo(ix - 38, iy + 36); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(ix - 56, iy); ctx.lineTo(ix + 2, iy + 14);
      ctx.lineTo(ix - 2, iy + 62); ctx.lineTo(ix - 38, iy + 36); ctx.closePath(); ctx.fill();
      // Moss cap
      ctx.fillStyle = '#0d9488';
      ctx.beginPath(); ctx.ellipse(ix, iy, 58, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath(); ctx.ellipse(ix - 8, iy - 3, 42, 7, 0, 0, Math.PI * 2); ctx.fill();
      // Crystal cluster
      drawCrystalCluster(ctx, ix + side * 14, iy - 4, 0.72, f.accent, false);
      // Floating mini pebble below
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.arc(ix + side * 12, iy + 84 + Math.sin(t * 1.8 + side) * 4, 6, 0, Math.PI * 2); ctx.fill();
    }

    // Volumetric sweeping stage spotlights (feathered horizontal falloff — zero hard polygon edges!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const spotConfigs = [
      { ox: 120, baseAngle: 0.30, sweep: 0.14, speed: 0.55, phase: 0.0, width: 220, len: 860, alpha: 0.22 },
      { ox: 360, baseAngle: 0.00, sweep: 0.09, speed: 0.42, phase: 1.7, width: 260, len: 820, alpha: 0.16 },
      { ox: 600, baseAngle: -0.30, sweep: 0.14, speed: 0.50, phase: 3.1, width: 220, len: 860, alpha: 0.22 },
    ];
    const spotPoolHits = [];
    for (let i = 0; i < spotConfigs.length; i++) {
      const sc = spotConfigs[i];
      const ang = sc.baseAngle + Math.sin(t * sc.speed + sc.phase) * sc.sweep;
      const hitX = sc.ox + Math.sin(ang) * 720;
      spotPoolHits.push({ x: hitX, alpha: sc.alpha });

      ctx.save();
      ctx.translate(sc.ox, -28);
      ctx.rotate(-ang);

      // Draw 3 concentric feathered beam slices so left/right edges dissolve smoothly like concert fog
      const slices = [
        { scaleW: 1.0, a: sc.alpha * 0.35 },
        { scaleW: 0.62, a: sc.alpha * 0.52 },
        { scaleW: 0.30, a: sc.alpha * 0.65 },
      ];
      for (const sl of slices) {
        const topW = 14 * sl.scaleW;
        const botW = sc.width * sl.scaleW;
        const bg = ctx.createLinearGradient(0, 0, 0, sc.len);
        bg.addColorStop(0, `rgba(224, 242, 254, ${sl.a.toFixed(3)})`);
        bg.addColorStop(0.28, `${f.accent}${Math.round(sl.a * 190).toString(16).padStart(2, '0')}`);
        bg.addColorStop(0.75, `${f.accent}${Math.round(sl.a * 65).toString(16).padStart(2, '0')}`);
        bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(-topW, 0);
        ctx.lineTo(topW, 0);
        ctx.lineTo(botW, sc.len);
        ctx.lineTo(-botW, sc.len);
        ctx.closePath();
        ctx.fill();
      }

      // Soft top ceiling emitter lens glow
      const lg = ctx.createRadialGradient(0, 12, 2, 0, 18, 68);
      lg.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
      lg.addColorStop(0.4, `${f.accent}44`);
      lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(0, 18, 68, 0, Math.PI * 2);
      ctx.fill();

      // Subtle floating dust motes illuminated inside the spotlight beam
      ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
      for (let m = 0; m < 4; m++) {
        const mp = (t * 0.14 + i * 0.31 + m * 0.25) % 1;
        const my = 120 + mp * 540;
        const mx = Math.sin(t * 1.1 + m * 2.3 + i) * (24 + mp * 58);
        const mr = (1.1 + (m % 2) * 0.8) * Math.sin(mp * Math.PI);
        if (mr > 0.2) {
          ctx.beginPath();
          ctx.arc(mx, my, mr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();

    // ---------- Sculpted 3D Floating Island Pedestal ----------
    const iy = 708 + Math.sin(t * 1.35) * 4;

    // Ambient energy aura beneath island
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const underAura = ctx.createRadialGradient(360, iy + 110, 12, 360, iy + 110, 180);
    underAura.addColorStop(0, `${f.accent}36`);
    underAura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = underAura;
    ctx.beginPath(); ctx.ellipse(360, iy + 110, 180, 76, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Floating rock debris crumbs orbiting slowly below the island
    for (let p = 0; p < 5; p++) {
      const px = 210 + p * 76 + Math.sin(t * 1.2 + p * 1.7) * 8;
      const py = iy + 150 + (p % 2 === 0 ? 14 : -8) + Math.cos(t * 1.5 + p * 2.3) * 6;
      ctx.fillStyle = p % 2 === 0 ? '#475569' : '#334155';
      ctx.beginPath();
      ctx.moveTo(px - 8, py); ctx.lineTo(px + 2, py - 7); ctx.lineTo(px + 10, py + 2); ctx.lineTo(px - 2, py + 8);
      ctx.closePath(); ctx.fill();
    }

    // Thick chiseled multi-facet rock underside
    const rockGrad = ctx.createLinearGradient(126, iy + 16, 594, iy + 158);
    rockGrad.addColorStop(0, '#475569');
    rockGrad.addColorStop(0.4, '#1e293b');
    rockGrad.addColorStop(1, '#090f1d');
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.moveTo(124, iy + 14);
    ctx.lineTo(596, iy + 14);
    ctx.lineTo(552, iy + 92);
    ctx.lineTo(448, iy + 138);
    ctx.lineTo(360, iy + 158);
    ctx.lineTo(254, iy + 134);
    ctx.lineTo(164, iy + 84);
    ctx.closePath();
    ctx.fill();

    // Sculpted rock facets (strong directional lighting from top-left)
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.beginPath();
    ctx.moveTo(124, iy + 14); ctx.lineTo(285, iy + 48); ctx.lineTo(254, iy + 134); ctx.lineTo(164, iy + 84);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = 'rgba(100, 116, 139, 0.14)';
    ctx.beginPath();
    ctx.moveTo(285, iy + 48); ctx.lineTo(418, iy + 52); ctx.lineTo(360, iy + 158); ctx.lineTo(254, iy + 134);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
    ctx.beginPath();
    ctx.moveTo(596, iy + 14); ctx.lineTo(418, iy + 52); ctx.lineTo(448, iy + 138); ctx.lineTo(552, iy + 92);
    ctx.closePath(); ctx.fill();

    // Hanging faceted rune crystals under island
    drawCrystalCluster(ctx, 224, iy + 88, 0.65, f.accent, true);
    drawCrystalCluster(ctx, 360, iy + 138, 0.85, f.accent, true);
    drawCrystalCluster(ctx, 496, iy + 86, 0.65, f.accent, true);

    // Thick emerald mossy rim lip with top-lit bevel
    const rimGrad = ctx.createLinearGradient(0, iy - 12, 0, iy + 36);
    rimGrad.addColorStop(0, '#2dd4bf');
    rimGrad.addColorStop(0.45, '#0d9488');
    rimGrad.addColorStop(1, '#115e59');
    ctx.fillStyle = rimGrad;
    ctx.beginPath(); ctx.ellipse(360, iy + 14, 244, 48, 0, 0, Math.PI * 2); ctx.fill();

    // Stone stage deck surface with soft sheen
    const deckGrad = ctx.createRadialGradient(340, iy - 14, 18, 360, iy, 234);
    deckGrad.addColorStop(0, '#475569');
    deckGrad.addColorStop(0.65, '#1e293b');
    deckGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = deckGrad;
    ctx.beginPath(); ctx.ellipse(360, iy - 2, 226, 40, 0, 0, Math.PI * 2); ctx.fill();

    // Dynamic spotlight pools gliding across the floating stage deck
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const hit of spotPoolHits) {
      const clampedX = Math.max(195, Math.min(525, hit.x));
      const pg = ctx.createRadialGradient(clampedX, iy - 2, 6, clampedX, iy - 2, 92);
      pg.addColorStop(0, `rgba(224, 242, 254, ${(hit.alpha * 0.72).toFixed(3)})`);
      pg.addColorStop(0.5, `${f.accent}24`);
      pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(clampedX, iy - 2, 92, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Side crystal clusters perched on the island rim
    drawCrystalCluster(ctx, 168, iy + 2, 0.68, f.accent, false);
    drawCrystalCluster(ctx, 552, iy - 2, 0.62, f.accent, false);

    // Delicate luminous rune ring inlaid into the deck
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = dndHover ? '#6ee7b7' : f.accent;
    ctx.lineWidth = dndHover ? 7 : 4.5;
    ctx.globalAlpha = 0.28;
    ctx.beginPath(); ctx.ellipse(360, iy - 2, dndHover ? 176 : 158, dndHover ? 30 : 26, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.62;
    ctx.stroke();
    ctx.restore();

    // 3D orbiting firefly satellites (back arc drawn behind Fizzy on deck depth)
    for (let i = 0; i < 3; i++) {
      const a = t * (0.95 + i * 0.2) + i * ((Math.PI * 2) / 3);
      if (Math.sin(a) >= 0) continue; // front half drawn in foreground node
      const sx = 360 + Math.cos(a) * (162 + i * 18);
      const sy = HOME_Y + Math.sin(a) * 34 + Math.sin(t * 2.2 + i) * 14;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 14);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.45, f.accent);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sx, sy, 14, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Soft glowing floor bounce light under Fizzy
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bounce = ctx.createRadialGradient(360, iy - 2, 10, 360, iy - 2, 155);
    bounce.addColorStop(0, f.glow);
    bounce.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bounce;
    ctx.beginPath(); ctx.ellipse(360, iy - 2, 155, 32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Dark grounded contact shadow under Fizzy (scales with jump height!)
    const heightOff = Math.max(0, HOME_Y - fizzy.y);
    const shScale = Math.max(0.45, 1 - heightOff * 0.004);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath(); ctx.ellipse(fizzy.x, iy - 2, 88 * shScale, 18 * shScale, 0, 0, Math.PI * 2); ctx.fill();

    // Soft floating translucent bottom glass card (sleek compact height for 2 rows!)
    const panelY = 1044;
    const panelGrad = ctx.createLinearGradient(0, panelY, 0, 1280);
    panelGrad.addColorStop(0, 'rgba(15, 23, 42, 0.62)');
    panelGrad.addColorStop(1, 'rgba(9, 13, 28, 0.90)');
    ctx.fillStyle = panelGrad;
    ctx.beginPath();
    ctx.moveTo(46, panelY);
    ctx.lineTo(674, panelY);
    ctx.quadraticCurveTo(698, panelY, 698, panelY + 24);
    ctx.lineTo(698, 1280);
    ctx.lineTo(22, 1280);
    ctx.lineTo(22, panelY + 24);
    ctx.quadraticCurveTo(22, panelY, 46, panelY);
    ctx.closePath();
    ctx.fill();

    const lineGrad = ctx.createLinearGradient(60, panelY, 660, panelY);
    lineGrad.addColorStop(0, 'rgba(255,255,255,0)');
    lineGrad.addColorStop(0.5, `${f.accent}cc`);
    lineGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(56, panelY + 1);
    ctx.lineTo(664, panelY + 1);
    ctx.stroke();
  },
});
scene.add(worldBackdrop);

// ---------- VFX World Layers ----------
const lightBurst = new LightBurst2D({
  x: HOME_X,
  y: HOME_Y - 12,
  rayCount: 12,
  innerRadius: 34,
  outerRadius: 270,
  color: FEATURES[0].accent,
  basePower: 0.13,
  zIndex: 4,
});
const backParticles = new SpriteParticlePool({ max: 140, zIndex: 6 });
const shockwaves = new Shockwave2D({ max: 24, zIndex: 24 });
const frontParticles = new SpriteParticlePool({ max: 320, zIndex: 30 });
const trailA = new Trail2D({ maxPoints: 26, lifeMs: 360, lineWidth: 16, color: FEATURES[0].accent, coreColor: '#ffffff', zIndex: 34 });
const trailB = new Trail2D({ maxPoints: 22, lifeMs: 300, lineWidth: 12, color: '#ffffff', coreColor: '#fef08a', zIndex: 35 });

// Foreground 3D orbiting firefly satellites (crosses in front of Fizzy!)
const frontSatellites = new CustomNode2D({
  width: 720,
  height: 1280,
  anchor: 'top-left',
  blendMode: 'lighter',
  zIndex: 22,
  draw(ctx) {
    const f = curFeat();
    const t = globalTime * 0.001;
    for (let i = 0; i < 3; i++) {
      const a = t * (0.95 + i * 0.2) + i * ((Math.PI * 2) / 3);
      if (Math.sin(a) < 0) continue; // back half already rendered behind Fizzy
      const sx = 360 + Math.cos(a) * (162 + i * 18);
      const sy = HOME_Y + Math.sin(a) * 34 + Math.sin(t * 2.2 + i) * 14;
      const depthScale = 0.8 + Math.sin(a) * 0.45;
      const r = 16 * depthScale;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.45, f.accent);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    }
  },
});

scene.add(lightBurst, backParticles, shockwaves, frontSatellites, frontParticles, trailA, trailB);

// ---------- OFFICIAL MASCOT: "FIZZY" (One Hero Performs EVERY Feature!) ----------
const fizzy = new Node2D({ x: HOME_X, y: HOME_Y, width: 250, height: 260, anchor: 'center', interactive: true, zIndex: 15 });

// Circular/bubble crystal belly mask for LiquidSurface2D (ZERO ctx.clip!)
function drawFizzyCoreMask(ctx, w, h) {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.52, w * 0.44, h * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
}

const fizzyCoreLiquid = new LiquidSurface2D({
  host,
  width: 220,
  height: 220,
  y: 8,
  fill: 0.44,
  layers: CORE_PALETTES[0],
  drawCupMask: drawFizzyCoreMask,
  waveAmplitude: 5.5,
  waveSpeed: 0.004,
  segments: 28,
  volumeShade: true,
  meniscusDepth: 11,
  bubbleCount: 16,
  zIndex: 2,
});

// Outer translucent bubble ears, glass sheen, arms & expressive blinking face
const fizzyShell = new CustomNode2D({
  width: 260,
  height: 260,
  anchor: 'top-left',
  zIndex: 3,
  draw(ctx) {
    const t = globalTime * 0.003;
    const earWiggle = Math.sin(t) * 0.06;
    const accent = curFeat().accent;

    // Soft ambient glow halo behind Fizzy matching active feature color
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const outerHalo = ctx.createRadialGradient(0, 10, 48, 0, 10, 152);
    outerHalo.addColorStop(0, `${accent}48`);
    outerHalo.addColorStop(0.55, `${accent}18`);
    outerHalo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = outerHalo;
    ctx.beginPath(); ctx.arc(0, 10, 152, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Sculpted organic rounded cat/sprite ears (NO harsh white oval outline!)
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 62, -52);
      ctx.rotate(s * (0.28 + earWiggle));

      // Outer soft ear silhouette blending smoothly from head
      const eg = ctx.createLinearGradient(0, -48, 0, 20);
      eg.addColorStop(0, '#f8fafc');
      eg.addColorStop(0.45, accent);
      eg.addColorStop(1, 'rgba(51, 65, 85, 0.35)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.moveTo(-26, 16);
      ctx.bezierCurveTo(-30, -18, -14, -46, 0, -48);
      ctx.bezierCurveTo(14, -46, 30, -18, 26, 16);
      ctx.closePath();
      ctx.fill();

      // Delicate glowing inner ear gradient (soft translucent rose/light)
      const ig = ctx.createLinearGradient(0, -34, 0, 10);
      ig.addColorStop(0, 'rgba(255, 228, 230, 0.85)');
      ig.addColorStop(0.6, 'rgba(251, 113, 133, 0.38)');
      ig.addColorStop(1, 'rgba(251, 113, 133, 0.0)');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.moveTo(-13, 8);
      ctx.bezierCurveTo(-15, -14, -6, -32, 0, -34);
      ctx.bezierCurveTo(6, -32, 15, -14, 13, 8);
      ctx.closePath();
      ctx.fill();

      // Subtle razor-thin rim catchlight along outer ear tip only
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-19, -8);
      ctx.bezierCurveTo(-16, -30, -6, -45, 0, -47);
      ctx.bezierCurveTo(6, -45, 16, -30, 19, -8);
      ctx.stroke();
      ctx.restore();
    }

    // Soft translucent teardrop arms (NO thick white border!)
    for (const s of [-1, 1]) {
      const armWave = Math.sin(t * 1.4 + s) * 5;
      ctx.save();
      ctx.translate(s * 100, 26 + armWave);
      ctx.rotate(s * 0.42);
      const ag = ctx.createRadialGradient(-3, -4, 2, 0, 0, 20);
      ag.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
      ag.addColorStop(0.6, 'rgba(224, 231, 255, 0.55)');
      ag.addColorStop(1, 'rgba(148, 163, 184, 0.12)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Translucent crystal bubble body (smooth Fresnel glass shading — NO thick sticker outline!)
    const sg = ctx.createRadialGradient(-32, -44, 10, 0, 12, 112);
    sg.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
    sg.addColorStop(0.32, 'rgba(224, 231, 255, 0.12)');
    sg.addColorStop(0.76, 'rgba(148, 163, 184, 0.06)');
    sg.addColorStop(0.92, `${accent}36`);
    sg.addColorStop(1, 'rgba(255, 255, 255, 0.52)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 12, 102, 98, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft glowing outer Fresnel rim (1.5px razor-thin — replaces harsh 4.5px border!)
    ctx.save();
    ctx.strokeStyle = dndHover ? '#6ee7b7' : 'rgba(255, 255, 255, 0.46)';
    ctx.lineWidth = dndHover ? 3.2 : 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 12, 102, 98, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle colored inner caustic bounce arc along bottom-right
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `${accent}66`;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, 12, 95, 91, 0, 0.35, 1.45);
    ctx.stroke();

    // Soft bottom-left rim reflection arc
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 12, 94, 90, 0, 1.85, 2.75);
    ctx.stroke();
    ctx.restore();

    // Organic feathered crescent glass specular sheen (replaces flat white sticker oval!)
    ctx.save();
    const specG = ctx.createRadialGradient(-44, -44, 2, -40, -38, 46);
    specG.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
    specG.addColorStop(0.42, 'rgba(255, 255, 255, 0.28)');
    specG.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = specG;
    ctx.beginPath();
    ctx.arc(-42, -40, 44, 0, Math.PI * 2);
    ctx.fill();
    // Tiny crisp dewdrop specular dot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(-62, -24, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Expressive eyes (blink + happy smile!)
    const isHappy = happyTimer > 0 || dndHover;
    for (const s of [-1, 1]) {
      const ex = s * 30;
      const ey = -12;
      if (isHappy) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex, ey + 4, 12, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else if (isBlinking) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 10, ey);
        ctx.lineTo(ex + 10, ey);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(ex, ey, 11, 13.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 3.8, ey - 4.8, 4.6, 0, Math.PI * 2);
        ctx.arc(ex + 3.8, ey + 4.8, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Feathered rosy cheeks (radial gradient — no flat sticker oval!)
    for (const s of [-1, 1]) {
      const cg = ctx.createRadialGradient(s * 54, 8, 2, s * 54, 8, 18);
      cg.addColorStop(0, 'rgba(251, 113, 133, 0.58)');
      cg.addColorStop(1, 'rgba(251, 113, 133, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(s * 54, 8, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cute mouth
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isHappy) {
      ctx.fillStyle = '#fb7185';
      ctx.arc(0, 6, 14, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.arc(0, 4, 11.5, 0.16, Math.PI - 0.16);
      ctx.stroke();
    }
  },
});

// Paperdoll2D outfit slots worn directly by Fizzy!
const outfits = new Paperdoll2D({ slots: ['back', 'top', 'front'], zIndex: 4 });
const crownSlot = new CustomNode2D({
  width: 110, height: 60, y: -96, anchor: 'top-left',
  draw(ctx) {
    // Soft shadow cast onto Fizzy's forehead
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath(); ctx.ellipse(0, 20, 38, 7, 0, 0, Math.PI * 2); ctx.fill();
    const cg = ctx.createLinearGradient(0, -28, 0, 18);
    cg.addColorStop(0, '#fef08a');
    cg.addColorStop(0.55, '#f59e0b');
    cg.addColorStop(1, '#b45309');
    ctx.fillStyle = cg;
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-40, 18); ctx.lineTo(-46, -16); ctx.lineTo(-18, 2);
    ctx.lineTo(0, -28); ctx.lineTo(18, 2); ctx.lineTo(46, -16); ctx.lineTo(40, 18);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Center ruby jewel + side pearls
    ctx.fillStyle = '#fb7185';
    ctx.beginPath(); ctx.arc(0, 8, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff1f2';
    ctx.beginPath(); ctx.arc(-1.8, 6.2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath(); ctx.arc(-22, 10, 3.5, 0, Math.PI * 2); ctx.arc(22, 10, 3.5, 0, Math.PI * 2); ctx.fill();
  },
});
const haloSlot = new CustomNode2D({
  width: 180, height: 50, y: -116, anchor: 'top-left', blendMode: 'lighter',
  draw(ctx) {
    // Wide soft outer golden aura
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 10; ctx.globalAlpha = 0.24;
    ctx.beginPath(); ctx.ellipse(0, 0, 62, 12, 0, 0, Math.PI * 2); ctx.stroke();
    // Mid warm glow
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.globalAlpha = 0.62;
    ctx.stroke();
    // Delicate razor-thin bright core
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.globalAlpha = 0.92;
    ctx.stroke();
    // Tiny orbiting sparkle dots
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-62, 0, 2.5, 0, Math.PI * 2); ctx.arc(62, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  },
});
const wingsSlot = new CustomNode2D({
  width: 280, height: 120, y: 12, anchor: 'top-left',
  draw(ctx) {
    ctx.fillStyle = 'rgba(224,231,255,0.88)'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 84, -8);
      ctx.quadraticCurveTo(s * 158, -64, s * 144, 14);
      ctx.quadraticCurveTo(s * 124, 52, s * 82, 30);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  },
});
const bowSlot = new CustomNode2D({
  width: 100, height: 46, y: 76, anchor: 'top-left',
  draw(ctx) {
    ctx.fillStyle = '#fb7185'; ctx.strokeStyle = '#ffe4e6'; ctx.lineWidth = 2.5;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 34, -16); ctx.lineTo(s * 30, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  },
});

const wingsHolder = new Node2D({ zIndex: 1 });
wingsHolder.add(wingsSlot);
fizzy.add(wingsHolder, fizzyCoreLiquid, fizzyShell, outfits);
wingsHolder.visible = false;
outfits.setSlot('top', crownSlot);

const fizzyBreathe = createMicroMotion(fizzy, { mode: 'breathe', amplitude: 0.026, speed: 0.003 });

// Tap & drag interaction directly on Fizzy
fizzy.onTap(() => {
  bounceFizzy();
});
fizzy.onDrag((evt) => {
  const dx = evt.designX - HOME_X;
  fizzyCoreLiquid.tilt(Math.max(-0.4, Math.min(0.4, dx * 0.0016)));
  trailA.color = curFeat().accent;
  trailA.push(evt.designX, evt.designY);
});
fizzy.onPointerUp(() => {
  fizzyCoreLiquid.tilt(0);
});

scene.add(fizzy);

// ---------- 2D Skeletal Rig Mascots (@tinyfizz/fizzjs-rig — HD Art Manifest + Vector) ----------
const RIG_PALETTES = ['soda', 'peach', 'yuzu'];
const RIG_EXPRESSIONS = [
  { id: 'idle', zh: '😊 灵动默认', en: '😊 Happy Idle', btnZh: '😊 表情', btnEn: '😊 Face' },
  { id: 'starry', zh: '🤩 星星眼', en: '🤩 Starry Eyes', btnZh: '🤩 星星', btnEn: '🤩 Star' },
  { id: 'wink', zh: '😉 俏皮 Wink', en: '😉 Playful Wink', btnZh: '😉 Wink', btnEn: '😉 Wink' },
  { id: 'goofy', zh: '🤪 调皮吐舌', en: '🤪 Goofy Tongue', btnZh: '🤪 吐舌', btnEn: '🤪 Goof' },
  { id: 'shy', zh: '🥺 委屈泪眼', en: '🥺 Shy & Teary', btnZh: '🥺 委屈', btnEn: '🥺 Shy' },
  { id: 'angry', zh: '😤 气鼓鼓', en: '😤 Pouty Angry', btnZh: '😤 生气', btnEn: '😤 Mad' },
];
let rigPaletteIdx = 0;
let rigExprIdx = 0;
let rigActionMode = 'idle';
let strikeTimer = null;
let rigRenderSource = 'hd'; // 'hd' (createRigFromManifest PNG art) | 'vector' (pure-curve cel/glass)

const fizzRig = createFizzMascot({
  x: HOME_X,
  y: HOME_Y + 34,
  scale: 1.38,
  zIndex: 15,
});
fizzRig.rig.visible = false;
scene.add(fizzRig.rig);

// Load industry-standard Rig Manifest (rig.manifest.json) + 7 HD rounded-joint transparent PNGs
let fizzyHd = null;
fetch('./assets/fizzy-hd/rig.manifest.json')
  .then((res) => res.json())
  .then(async (manifest) => {
    const images = [];
    const built = createRigFromManifest(
      manifest,
      (def) => {
        const img = new Image();
        img.src = def.image;
        images.push(img.decode());
        const w = def.width || 100;
        const h = def.height || 100;
        const px = def.pivotX ?? 0.5;
        const py = def.pivotY ?? 0.5;
        return new CustomNode2D({
          draw(ctx) {
            if (!img.complete || img.naturalWidth === 0) return;
            ctx.drawImage(img, -w * px, -h * py, w, h);
          },
        });
      },
      { x: HOME_X, y: HOME_Y + 12, zIndex: 15 },
    );
    built.rig.scaleX = 1.06;
    built.rig.scaleY = 1.06;
    built.rig.visible = curFeat().id === 'rig' && rigRenderSource === 'hd';
    built.poses.definePose('idle', {
      body: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
      head: { rotation: 0 },
      leftLeg: { rotation: 0 },
      rightLeg: { rotation: 0 },
      leftArm: { rotation: 0.08 },
      rightArm: { rotation: -0.08 },
      tail: { rotation: 0 },
    });

    // Attach live facial expression + natural BlinkController overlay onto HD artwork head bone!
    const hdBlink = built.rig.use(new BlinkController({ minIntervalMs: 2400, maxIntervalMs: 4500, blinkDurationMs: 135 }));
    const drawStar4 = (ctx, x, y, rO, rI) => {
      ctx.beginPath();
      ctx.moveTo(x, y - rO); ctx.lineTo(x + rI, y - rI);
      ctx.lineTo(x + rO, y); ctx.lineTo(x + rI, y + rI);
      ctx.lineTo(x, y + rO); ctx.lineTo(x - rI, y + rI);
      ctx.lineTo(x - rO, y); ctx.lineTo(x - rI, y - rI);
      ctx.closePath();
    };
    const maskFacePatch = (ctx, x, y, rx, ry) => {
      const mg = ctx.createRadialGradient(x, y, Math.min(rx, ry) * 0.45, x, y, Math.max(rx, ry));
      mg.addColorStop(0, '#CCEEFD');
      mg.addColorStop(0.75, '#C4EAFB');
      mg.addColorStop(1, 'rgba(196, 234, 251, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    const hdFaceOverlay = new CustomNode2D({
      zIndex: 10,
      draw(ctx) {
        const expr = RIG_EXPRESSIONS[rigExprIdx].id;
        const isBlink = hdBlink.isBlinking;
        const t = globalTime * 0.001;
        const lex = -34.5, rex = 34.5, ey = -32.5;
        const mx = 0, my = -4.2;

        // 1. Natural blink on both eyes (or closed happy eyes)
        if (isBlink && expr !== 'starry' && expr !== 'wink') {
          for (const ex of [lex, rex]) {
            maskFacePatch(ctx, ex, ey, 21, 21);
            ctx.strokeStyle = '#1D3557';
            ctx.lineWidth = 3.8;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(ex - 13, ey + 2);
            ctx.quadraticCurveTo(ex, ey - 10, ex + 13, ey + 2);
            ctx.stroke();
          }
          return;
        }

        if (expr === 'starry') {
          // Glowing rotating golden 4-point stars inside BOTH HD painted eyes + aura stars!
          for (const ex of [lex, rex]) {
            ctx.save();
            ctx.translate(ex, ey + 1);
            ctx.rotate(Math.sin(t * 4.5) * 0.24);
            const sg = ctx.createRadialGradient(0, 0, 1, 0, 0, 12);
            sg.addColorStop(0, '#FFFFFF');
            sg.addColorStop(0.5, '#FDE047');
            sg.addColorStop(1, '#D97706');
            drawStar4(ctx, 0, 0, 11.5, 4.0);
            ctx.fillStyle = sg;
            ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = '#FDE047';
          drawStar4(ctx, -68, -62 + Math.sin(t * 5) * 5, 8.5, 2.8); ctx.fill();
          drawStar4(ctx, 68, -56 + Math.cos(t * 5.5) * 5, 7.5, 2.5); ctx.fill();
        } else if (expr === 'wink') {
          // Close right eye into a playful wink + floating rosy heart!
          maskFacePatch(ctx, rex, ey, 22, 22);
          ctx.strokeStyle = '#1D3557';
          ctx.lineWidth = 3.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(rex - 11, ey - 5);
          ctx.quadraticCurveTo(rex + 4, ey + 2, rex - 11, ey + 8);
          ctx.stroke();

          // Cute cat-smile over mouth
          maskFacePatch(ctx, mx, my, 20, 14);
          ctx.strokeStyle = '#1D3557';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(-10, my - 2);
          ctx.quadraticCurveTo(-5, my + 4, 0, my - 1);
          ctx.quadraticCurveTo(5, my + 4, 10, my - 2);
          ctx.stroke();

          // Floating pink heart near right cheek
          const hx = 64, hy = -52 + Math.sin(t * 4.2) * 5;
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.moveTo(hx, hy + 7);
          ctx.bezierCurveTo(hx - 12, hy - 2, hx - 8, hy - 12, hx, hy - 5);
          ctx.bezierCurveTo(hx + 8, hy - 12, hx + 12, hy - 2, hx, hy + 7);
          ctx.fill();
        } else if (expr === 'goofy') {
          // Cheeky pink tongue sticking out + cute playful wink-tilt
          maskFacePatch(ctx, mx, my, 19, 14);
          ctx.strokeStyle = '#1D3557';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(mx, my - 4, 10, 0.18, Math.PI - 0.18);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(mx - 6, my + 2);
          ctx.quadraticCurveTo(mx + 1, my + 18, mx + 8, my + 2);
          ctx.closePath();
          ctx.fillStyle = '#FB7185';
          ctx.fill();
          ctx.stroke();
        } else if (expr === 'shy') {
          // Shimmering watery tear-pools along lower eyes + trembling wavy mouth + sweatdrop!
          for (const ex of [lex, rex]) {
            ctx.fillStyle = 'rgba(224, 249, 255, 0.88)';
            ctx.beginPath();
            ctx.ellipse(ex, ey + 11, 11, 3.6 + Math.sin(t * 7) * 0.7, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          maskFacePatch(ctx, mx, my, 20, 14);
          ctx.strokeStyle = '#1D3557';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-9, my + 1);
          ctx.quadraticCurveTo(-4.5, my - 3.5, 0, my + 1);
          ctx.quadraticCurveTo(4.5, my - 3.5, 9, my + 1);
          ctx.stroke();

          // Animated anime sweatdrop on temple
          const dx = 56, dy = -58 + ((t * 14) % 10);
          ctx.fillStyle = '#7DD3FC';
          ctx.strokeStyle = '#4876B0';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(dx, dy - 9);
          ctx.bezierCurveTo(dx + 6.5, dy, dx + 5, dy + 8, dx, dy + 8);
          ctx.bezierCurveTo(dx - 5, dy + 8, dx - 6.5, dy, dx, dy - 9);
          ctx.fill();
          ctx.stroke();
        } else if (expr === 'angry') {
          // Slanted fierce anime brows + pouting frown + throbbing 💢 pop mark!
          ctx.strokeStyle = '#1D3557';
          ctx.lineWidth = 3.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(lex - 12, ey - 19); ctx.lineTo(lex + 11, ey - 12);
          ctx.moveTo(rex + 12, ey - 19); ctx.lineTo(rex - 11, ey - 12);
          ctx.stroke();

          maskFacePatch(ctx, mx, my, 20, 14);
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(-9, my + 3);
          ctx.quadraticCurveTo(0, my - 5, 9, my + 3);
          ctx.stroke();

          const ax = 52, ay = -66 + Math.sin(t * 14) * 1.5;
          ctx.strokeStyle = '#F43F5E';
          ctx.lineWidth = 3.2;
          for (const [vx, vy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            ctx.beginPath();
            ctx.moveTo(ax + vx * 2.5, ay + vy * 9);
            ctx.quadraticCurveTo(ax + vx * 2.5, ay + vy * 2.5, ax + vx * 9, ay + vy * 2.5);
            ctx.stroke();
          }
        }
      },
    });
    const hdHead = built.rig.getBone('head');
    if (hdHead) hdHead.attach(hdFaceOverlay);
    built.blink = hdBlink;

    await Promise.all(images);
    if (curFeat().id === 'rig') stopRigAction();
    fizzyHd = built;
    scene.add(built.rig);
    syncRigVisibility();
    if (curFeat().id === 'rig') rebuildActions();
  })
  .catch(() => {
    rigRenderSource = 'vector';
    syncRigVisibility();
  });

function syncRigVisibility() {
  const isRig = curFeat().id === 'rig';
  const useHd = isRig && rigRenderSource === 'hd' && Boolean(fizzyHd);
  fizzRig.rig.visible = isRig && !useHd;
  if (fizzyHd) fizzyHd.rig.visible = useHd;
}

function getActiveRigPoses() {
  return (rigRenderSource === 'hd' && fizzyHd) ? fizzyHd.poses : fizzRig.poses;
}

function impulseActiveRig(strength = 1.0) {
  fizzRig.impulseAll(strength);
  if (fizzyHd && fizzyHd.springs && fizzyHd.springs.tail) {
    fizzyHd.springs.tail.impulse({ rotation: 6.2 * strength });
  }
}

function stopRigAction() {
  strikeTimer?.cancel();
  strikeTimer = null;
  getActiveRigPoses().stop();
  rigActionMode = 'idle';
}

function setRigAction(mode) {
  const previous = rigActionMode;
  stopRigAction();
  rigActionMode = mode;
  if (previous === 'goofyWalk' || previous === 'run' || mode === 'goofyWalk' || mode === 'run') {
    rebuildActions();
  }
  const poses = getActiveRigPoses();
  if (mode === 'idle') {
    poses.transitionTo('idle', { durationMs: 180 });
  } else if (mode === 'goofyWalk') {
    poses.defineClip('goofyWalk', createWalkClip({ exaggeration: 1.2, sameSideArms: true, bounce: 10 }));
    poses.play('goofyWalk', { blendMs: 120 });
    impulseActiveRig(0.9);
  } else if (mode === 'run') {
    poses.defineClip('run', createRunClip({ exaggeration: 1.15, sameSideArms: false }));
    poses.play('run', { blendMs: 100 });
  } else if (mode === 'jump') {
    poses.defineClip('jump', createJumpClip({ exaggeration: 1.15, height: 68 }));
    poses.play('jump', {
      blendMs: 60,
      loop: false,
      onComplete: () => {
        impulseActiveRig(1.2);
        frontParticles.sparkle({ x: HOME_X, y: HOME_Y + 112, count: 16, sprite: sprites.star, size: 32 });
        setRigAction('idle');
      },
    });
    impulseActiveRig(1.0);
    audio.playEffect('pop');
  } else if (mode === 'strike') {
    poses.defineClip('strike', createStrikeClip({ exaggeration: 1.25, direction: 1, strikeArm: 'rightArm' }));
    poses.play('strike', { blendMs: 50, loop: false, onComplete: () => setRigAction('idle') });
    strikeTimer = scene.after(Math.round(420 * 0.44), () => {
      const hx = HOME_X + 120;
      const hy = HOME_Y + 10;
      const P = fizzRig.getPalette();
      hitStop.trigger(55, 0);
      shockwaves.emit({ x: hx, y: hy, startRadius: 16, endRadius: 185, color: P.accent, lineWidth: 11, durationMs: 380, blendMode: 'lighter' });
      frontParticles.sparkle({ x: hx, y: hy, count: 24, sprite: sprites.star, speed: 300, size: 42 });
      speedLines.trigger(260, 0.85, 'rgba(56, 189, 248, 0.65)');
      screenFx.flash('#ffffff', 110, 0.22);
      impulseActiveRig(1.5);
      audio.playEffect('win');
    });
  }
}

scene.add(createStagePad({
  feature: () => curFeat().id,
  navigate(delta) {
    audio.playEffect('click');
    selectFeature((featIdx + FEATURES.length + delta) % FEATURES.length);
  },
  aim(x, y) {
    fizzRig.setLookTarget(x, y, true);
    fizzyHd?.gaze?.setTarget(x, y);
  },
  jump() {
    (fizzyHd?.rig.visible ? fizzyHd : fizzRig).blink.triggerBlink();
    setRigAction('jump');
  },
  particles: castParticles,
  shockwave(x, y) {
    shockwaves.emit({ x, y, startRadius: 16, endRadius: 230, color: curFeat().accent, lineWidth: 12, durationMs: 480, blendMode: 'lighter' });
    audio.playEffect('pop');
  },
  trail(x, y) {
    trailA.color = curFeat().accent;
    trailA.push(x, y);
  },
}));

// ---------- DnD Star Treats (fizzjs/dnd — feed directly into Fizzy!) ----------
const fizzyZone = createDropZone(fizzy, {
  id: 'fizzy-belly',
  onEnter() { dndHover = true; },
  onLeave() { dndHover = false; },
  onDrop() {
    dndHover = false;
    happyTimer = 950;
    audio.playEffect('coin');
    toast.show(i18n.t('toastFed'), 1100);
    fizzyCoreLiquid.splash(2.4);
    fizzyCoreLiquid.setFill(Math.min(0.92, fizzyCoreLiquid.targetFill + 0.14));
    squashStretch(fizzy, springs, { scaleX: 1.26, scaleY: 0.76, stiffness: 360, damping: 10 });
    shockwaves.emit({ x: fizzy.x, y: fizzy.y, startRadius: 20, endRadius: 240, color: '#34d399', lineWidth: 12, durationMs: 440, blendMode: 'lighter' });
    frontParticles.sparkle({ x: fizzy.x, y: fizzy.y, count: 24, sprite: sprites.star, size: 46 });
  },
});

const treats = [];
for (let i = 0; i < 2; i++) {
  const col = i === 0 ? '#34d399' : '#fde047';
  const treat = new Node2D({ x: i === 0 ? 132 : 588, y: 610, width: 92, height: 92, anchor: 'center', interactive: true, visible: false, zIndex: 28 });
  const tv = new CustomNode2D({
    width: 92, height: 92, anchor: 'top-left',
    draw(ctx) {
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -18); ctx.quadraticCurveTo(3, -3, 18, 0);
      ctx.quadraticCurveTo(3, 3, 0, 18); ctx.quadraticCurveTo(-3, 3, -18, 0);
      ctx.quadraticCurveTo(-3, -3, 0, -18); ctx.closePath(); ctx.fill();
    },
  });
  treat.add(tv);
  treat.onDrag((evt) => {
    trailA.color = col;
    trailA.push(evt.designX, evt.designY);
  });
  makeDraggable(treat, { data: { i }, zones: [fizzyZone], tweens: scene.tweens });
  treats.push(treat);
  scene.add(treat);
}

// ---------- HUD ----------
const speedLines = new SpeedLines2D({ lineCount: 28, innerRatio: 0.44 });
const screenFx = new ScreenFX2D();
const toast = new Toast2D({ x: 360, y: 270 });
scene.hud.add(speedLines, screenFx, toast);

// Sleek airy top header (extra top breathing room, crisp modern typography, no heavy cartoon stroke)
const headerBox = new SafeBox2D({
  mode: 'safe', direction: 'column', align: 'center', justify: 'start', padding: [46, 24, 0, 24], gap: 10,
});
const topKicker = new Text2D({
  text: i18n.t('badge'), fontSize: 16, fontWeight: 'bold', fill: 'rgba(186, 230, 253, 0.85)',
});
const titleText = new Text2D({
  text: i18n.t('title'), fontSize: 38, fontWeight: 'bold', fill: '#f8fafc',
});
const featTitleText = new Text2D({
  text: i18n.t('feat_motion'), fontSize: 22, fontWeight: 'bold', fill: FEATURES[0].accent,
});
const apiBadge = new Badge2D({
  text: FEATURES[0].api,
  fill: 'rgba(15, 23, 42, 0.62)',
  stroke: 'rgba(148, 163, 184, 0.3)',
  fontSize: 14,
  gloss: 0.08,
});
headerBox.add(topKicker, titleText, featTitleText, apiBadge);
scene.hud.add(headerBox);

const langBox = new SafeBox2D({ mode: 'safe', direction: 'row', align: 'start', justify: 'end', padding: [42, 24, 0, 24] });
const langBtn = new Button2D({
  text: i18n.t('langSwitch'), width: 72, height: 38, fontSize: 16, fill: 'rgba(30,41,59,0.78)', radius: 19, depth: 0,
  onTap: () => {
    audio.playEffect('click');
    i18n.setLocale(i18n.locale === 'zh-CN' ? 'en' : 'zh-CN');
    refreshLabels();
  },
});
langBox.add(langBtn);
scene.hud.add(langBox);

// ---------- Scalable Bottom Console (only 2 clean rows! Scales to 50+ features!) ----------
const consoleBox = new SafeBox2D({
  mode: 'safe', direction: 'column', align: 'center', justify: 'end', padding: [0, 22, 34, 22], gap: 16,
});
const hintText = new Text2D({ text: i18n.t('hint_motion'), fontSize: 17, fill: 'rgba(203,213,225,0.88)' });
const actionRow = new Stack2D({ direction: 'row', gap: 12, align: 'center', justify: 'center' });

// Compact Carousel Nav Bar: Prev | Catalog Drawer | Auto | Next
const navRow = new Stack2D({ direction: 'row', gap: 10, align: 'center', justify: 'center' });
const prevBtn = new Button2D({
  text: '◀', width: 64, height: 54, fontSize: 22, fill: 'rgba(30,41,59,0.88)', radius: 18, depth: 3,
  onTap: () => { audio.playEffect('click'); selectFeature((featIdx + FEATURES.length - 1) % FEATURES.length); },
});
const catalogBtn = new Button2D({
  text: `☰  1 / ${FEATURES.length} · ${i18n.t('feat_motion')}`,
  width: 266, height: 54, fontSize: 19, fill: 'rgba(30,41,59,0.92)', radius: 18, depth: 3,
  onTap: () => { audio.playEffect('click'); openCatalog(); },
});
const autoBtn = new Button2D({
  text: i18n.t('autoPlay'), width: 112, height: 54, fontSize: 18, fill: '#4f46e5', radius: 18, depth: 3,
  onTap: () => {
    audio.playEffect('click');
    autoTour = !autoTour;
    autoTimer = 0;
    autoStepIdx = 0;
    autoBtn.text = i18n.t(autoTour ? 'autoStop' : 'autoPlay');
    autoBtn.fill = autoTour ? '#e11d48' : '#4f46e5';
    if (autoTour) {
      stepAutoTour();
    } else {
      clearAutoHighlights();
    }
    syncSidebar();
  },
});
const nextBtn = new Button2D({
  text: '▶', width: 64, height: 54, fontSize: 22, fill: 'rgba(30,41,59,0.88)', radius: 18, depth: 3,
  onTap: () => { audio.playEffect('click'); selectFeature((featIdx + 1) % FEATURES.length); },
});
navRow.add(prevBtn, catalogBtn, autoBtn, nextBtn);

consoleBox.add(hintText, actionRow, navRow);
scene.hud.add(consoleBox);

// ---------- NEW: Physics Bouncy Orbs Stage (fizzjs/physics) ----------
const physBalls = [];
const PHYS_COLORS = ['#22d3ee', '#38bdf8', '#fde047', '#f472b6', '#34d399', '#a78bfa'];
function spawnPhysicsBall(x = 360 + (app.rng.next() - 0.5) * 200, y = 320) {
  if (physBalls.length >= 14) physBalls.shift();
  physBalls.push({
    x, y,
    vx: (app.rng.next() - 0.5) * 260,
    vy: -40 + app.rng.next() * 60,
    r: 20 + app.rng.int(0, 10),
    color: PHYS_COLORS[physBalls.length % PHYS_COLORS.length],
  });
  audio.playEffect('pop');
}
const physicsLayer = new CustomNode2D({
  width: 720, height: 1280, anchor: 'top-left', zIndex: 20, visible: false,
  draw(ctx) {
    for (let i = 0; i < physBalls.length; i++) {
      const b = physBalls[i];
      const g = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 2, b.x, b.y, b.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, b.color);
      g.addColorStop(1, 'rgba(15,23,42,0.85)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2; ctx.stroke();
    }
  },
});
scene.add(physicsLayer);

// ---------- NEW: Mini 5×5 GridBoard Match Stage (fizzjs/grid) ----------
const GEM_COLORS = ['#fbbf24', '#38bdf8', '#f472b6', '#34d399', '#a78bfa'];
const randGem = () => app.rng.int(0, GEM_COLORS.length - 1);
const gridBoard = new GridBoard(5, 5, () => randGem());
const gridView = new CustomNode2D({
  x: 360, y: 635, width: 320, height: 320, anchor: 'top-left', zIndex: 21, visible: false,
  draw(ctx) {
    const cell = 54;
    const gap = 5;
    const total = 5 * cell + 4 * gap;
    const ox = -total * 0.5;
    const oy = -total * 0.5;
    const pad = 12;
    const rx = ox - pad;
    const ry = oy - pad;
    const rw = total + pad * 2;
    const rh = total + pad * 2;
    const rad = 18;
    // Soft rounded glass board frame (contract-safe quadraticCurveTo)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx + rad, ry);
    ctx.lineTo(rx + rw - rad, ry);
    ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rad);
    ctx.lineTo(rx + rw, ry + rh - rad);
    ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rad, ry + rh);
    ctx.lineTo(rx + rad, ry + rh);
    ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rad);
    ctx.lineTo(rx, ry + rad);
    ctx.quadraticCurveTo(rx, ry, rx + rad, ry);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const val = gridBoard.get(r, c);
        if (val === null || val === undefined) continue;
        const px = ox + c * (cell + gap) + cell * 0.5;
        const py = oy + r * (cell + gap) + cell * 0.5;
        const col = GEM_COLORS[val % GEM_COLORS.length];
        const g = ctx.createRadialGradient(px - 6, py - 6, 3, px, py, 22);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, col); g.addColorStop(1, 'rgba(15,23,42,0.5)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px, py, 21, 0, Math.PI * 2); ctx.fill();
      }
    }
  },
});
scene.add(gridView);

function triggerGridMatch() {
  const matches = gridBoard.findMatches(3);
  if (matches.length === 0) {
    // Force a celebratory center row match so users always see live collapse!
    gridBoard.set(2, 1, 0); gridBoard.set(2, 2, 0); gridBoard.set(2, 3, 0);
  }
  const found = gridBoard.findMatches(3);
  for (let i = 0; i < found.length; i++) {
    gridBoard.set(found[i].r, found[i].c, null);
  }
  gridBoard.collapseGravity(undefined, () => randGem());
  audio.playEffect('coin');
  frontParticles.sparkle({ x: 360, y: 635, count: 22, sprite: sprites.star, size: 42 });
  shockwaves.emit({ x: 360, y: 635, startRadius: 20, endRadius: 210, color: '#facc15', lineWidth: 10, durationMs: 380, blendMode: 'lighter' });
}

const input = app.track(createInput(app.host, { deadZone: 0.15 }));
const joystick = new VirtualJoystick2D({
  x: 150, y: 865, radius: 68, knobRadius: 28, visible: false, zIndex: 40,
});
const dpad = new DPad2D({
  x: 570, y: 865, size: 152, activeFill: '#10b981', visible: false, zIndex: 40,
});
const inputBadge = new Badge2D({
  x: 360, y: 392, text: 'Input: idle', fill: 'rgba(15,23,42,0.82)', stroke: '#10b981', fontSize: 16, visible: false, zIndex: 25,
});
scene.hud.add(joystick, dpad, inputBadge);

// ---------- NEW: FSM + Audio Synth Controller (fizzjs/fsm) ----------
const demoFsm = createStateMachine({
  initial: 'IDLE',
  states: {
    IDLE: { allow: ['CHARGED'] },
    CHARGED: { allow: ['FEVER'] },
    FEVER: { allow: ['VICTORY'] },
    VICTORY: { allow: ['IDLE'] },
  },
});
const FSM_ORDER = ['IDLE', 'CHARGED', 'FEVER', 'VICTORY'];
const fsmBadge = new Badge2D({ x: 360, y: 392, text: 'FSM: IDLE', fill: 'rgba(15,23,42,0.82)', stroke: '#c084fc', fontSize: 18, visible: false, zIndex: 25 });
scene.hud.add(fsmBadge);

// ---------- NEW: UI & i18n Live Showcase Card (fizzjs/ui + fizzjs/i18n) ----------
const uiShowcase = new Stack2D({
  x: 360, y: 392, direction: 'row', gap: 12, align: 'center', justify: 'center', visible: false, zIndex: 25,
});
const uiChip = new Badge2D({ text: 'Badge2D', fill: 'rgba(59,130,246,0.32)', stroke: '#60a5fa', fontSize: 16 });
const uiRich = new RichText2D({
  segments: [
    { text: 'Score ', color: '#cbd5e1' },
    { text: '+999', color: '#fde047', bold: true },
  ],
});
uiShowcase.add(uiChip, uiRich);
scene.hud.add(uiShowcase);

// ---------- Scalable Feature Directory Drawer Modal (all 10 features for Mobile!) ----------
const catalogModal = new Modal2D({ closeOnBackdrop: true });
const catalogTitle = new Text2D({ text: i18n.t('catalogTitle'), fontSize: 24, fontWeight: 'bold', fill: '#f8fafc' });
const catalogRows = [
  new Stack2D({ direction: 'row', gap: 8, align: 'center', justify: 'center' }),
  new Stack2D({ direction: 'row', gap: 8, align: 'center', justify: 'center' }),
  new Stack2D({ direction: 'row', gap: 8, align: 'center', justify: 'center' }),
  new Stack2D({ direction: 'row', gap: 8, align: 'center', justify: 'center' }),
];
const catalogBtns = [];
for (let i = 0; i < FEATURES.length; i++) {
  const f = FEATURES[i];
  const btn = new Button2D({
    text: i18n.t(`feat_${f.id}`), width: 158, height: 46, fontSize: 16,
    fill: i === 0 ? f.accent : 'rgba(30,41,59,0.9)', radius: 13, depth: 2,
    onTap: () => {
      audio.playEffect('click');
      catalogModal.visible = false;
      selectFeature(i);
    },
  });
  catalogBtns.push(btn);
  catalogRows[Math.floor(i / 3)].add(btn);
}
const catalogCloseBtn = new Button2D({
  text: i18n.t('catalogClose'), width: 200, height: 44, fontSize: 17, fill: '#334155', radius: 13, depth: 2,
  onTap: () => { audio.playEffect('click'); catalogModal.visible = false; },
});
catalogModal.addContent(catalogTitle, ...catalogRows, catalogCloseBtn);
catalogModal.visible = false;
scene.hud.add(catalogModal);

function openCatalog() {
  for (let i = 0; i < catalogBtns.length; i++) {
    catalogBtns[i].text = i18n.t(`feat_${FEATURES[i].id}`);
    catalogBtns[i].fill = i === featIdx ? FEATURES[i].accent : 'rgba(30,41,59,0.9)';
  }
  catalogModal.visible = true;
}

// ---------- Actions (ALL performed by Fizzy!) ----------
function bounceFizzy() {
  happyTimer = 550;
  const inGrid = curFeat().id === 'grid';
  const restY = inGrid ? GRID_Y : HOME_Y;
  const restScale = inGrid ? GRID_SCALE : 1;
  fizzy.y = restY - 62 * restScale;
  squashStretch(fizzy, springs, {
    scaleX: 1.24 * restScale, scaleY: 0.78 * restScale,
    restScaleX: restScale, restScaleY: restScale, stiffness: 360, damping: 10,
  });
  springs.to(fizzy, { y: restY }, { stiffness: 260, damping: 12 });
  fizzyCoreLiquid.splash(2.2);
  audio.playEffect('jump');
  shockwaves.emit({ x: fizzy.x, y: 706, startRadius: 18, endRadius: 190, color: curFeat().accent, lineWidth: 9, durationMs: 380, blendMode: 'lighter' });
  frontParticles.sparkle({ x: fizzy.x, y: fizzy.y, count: 14, sprite: sprites.star, size: 42 });
}

function cycleOutfit() {
  outfitIdx = (outfitIdx + 1) % 4;
  outfits.clearSlot('top');
  outfits.clearSlot('front');
  wingsHolder.visible = false;
  if (outfitIdx === 1) outfits.setSlot('top', crownSlot);
  else if (outfitIdx === 2) outfits.setSlot('top', haloSlot);
  else if (outfitIdx === 3) {
    wingsHolder.visible = true;
    outfits.setSlot('front', bowSlot);
  }
  happyTimer = 600;
  squashStretch(fizzy, springs, { scaleX: 1.16, scaleY: 0.86 });
  audio.playEffect('pop');
  frontParticles.sparkle({ x: fizzy.x, y: fizzy.y - 30, count: 16, sprite: sprites.star, size: 46 });
}

function castParticles(x, y, light = false) {
  if (particleMode === 'sparkle') {
    frontParticles.sparkle({ x, y, count: light ? 4 : 20, sprite: sprites.star, size: 48 });
  } else if (particleMode === 'droplet') {
    frontParticles.splash({ x, y, count: light ? 4 : 20, sprite: sprites.droplet, size: 28 });
  } else if (particleMode === 'mist') {
    backParticles.steam({ x, y, count: light ? 1 : 6, sprite: sprites.mist, size: 84, startAlpha: 0.5 });
  } else {
    frontParticles.emit({
      x, y, count: light ? 4 : 28, speed: 360, gravity: 470, drag: 0.97,
      size: 18, flip3d: true, flipSpeed: 12, vrotSpread: 6, lifeMs: 1250,
      colors: ['#fde047', '#f472b6', '#38bdf8', '#a78bfa', '#34d399', '#ffffff'],
    });
  }
  if (!light) {
    happyTimer = 380;
    audio.playEffect('pop');
  }
}

function triggerFinale() {
  happyTimer = 1400;
  fizzyCoreLiquid.setFill(0.92);
  fizzyCoreLiquid.splash(3.8);
  hitStop.trigger(72, 0.03);
  speedLines.trigger(480, 0.92, '#fbbf24');
  lightBurst.color = '#fb923c';
  lightBurst.pulse(1.45, 1.7);
  scene.camera.shake(20, 320);
  scene.camera.zoom = 1.08;
  springs.to(scene.camera, { zoom: 1.0 }, { stiffness: 200, damping: 12 });
  screenFx.flash('#fffbeb', 230, 0.58);
  screenFx.vignette({ color: 'rgba(251,146,60,0.45)', strength: 0.65 });
  scene.after(850, () => screenFx.vignette(null));

  squashStretch(fizzy, springs, { scaleX: 1.32, scaleY: 0.72, stiffness: 390, damping: 9 });
  toast.show(i18n.t('toastFinale'), 1200);
  audio.playEffect('win');

  shockwaves.emit({ x: HOME_X, y: HOME_Y, startRadius: 24, endRadius: 360, color: '#fb923c', lineWidth: 16, durationMs: 560, blendMode: 'lighter', easing: 'expoOut' });
  scene.after(80, () => shockwaves.emit({ x: HOME_X, y: HOME_Y, startRadius: 16, endRadius: 280, color: '#ffffff', lineWidth: 10, durationMs: 420, blendMode: 'lighter' }));
  scene.after(160, () => shockwaves.emit({ x: HOME_X, y: HOME_Y, startRadius: 30, endRadius: 430, color: '#fde047', lineWidth: 12, durationMs: 620, blendMode: 'lighter', easing: 'expoOut' }));

  frontParticles.sparkle({ x: HOME_X, y: HOME_Y, count: 38, sprite: sprites.star, speed: 360, size: 58, lifeMs: 900 });
  frontParticles.emit({
    x: HOME_X, y: HOME_Y - 20, count: 40, speed: 440, gravity: 470, drag: 0.97,
    size: 18, flip3d: true, flipSpeed: 12, vrotSpread: 6, lifeMs: 1450,
    colors: ['#fde047', '#f472b6', '#38bdf8', '#a78bfa', '#34d399', '#ffffff'],
  });
  dashActive = true;
  dashTimer = 0;
}

function clearAutoHighlights() {
  for (let i = 0; i < activeActions.length; i++) {
    const a = activeActions[i];
    if (a.btn && !a.btn.destroyed) {
      a.btn.fill = a.baseFill;
      a.btn.stroke = null;
      a.btn.strokeWidth = 0;
    }
  }
}

function stepAutoTour() {
  clearAutoHighlights();
  if (activeActions.length === 0) {
    // Demonstrate DnD treat feed on Fizzy during auto tour
    if (curFeat().id === 'dnd' && autoStepIdx === 0) {
      happyTimer = 950;
      audio.playEffect('coin');
      toast.show(i18n.t('toastFed'), 1000);
      fizzyCoreLiquid.splash(2.4);
      squashStretch(fizzy, springs, { scaleX: 1.24, scaleY: 0.78, stiffness: 360, damping: 10 });
      shockwaves.emit({ x: fizzy.x, y: fizzy.y, startRadius: 20, endRadius: 230, color: '#34d399', lineWidth: 12, durationMs: 440, blendMode: 'lighter' });
      frontParticles.sparkle({ x: fizzy.x, y: fizzy.y, count: 22, sprite: sprites.star, size: 46 });
      autoStepIdx = 1;
      autoTimer = 0;
      return;
    }
    autoStepIdx = 0;
    selectFeature((featIdx + 1) % FEATURES.length);
    return;
  }

  if (autoStepIdx >= activeActions.length) {
    autoStepIdx = 0;
    selectFeature((featIdx + 1) % FEATURES.length);
    return;
  }

  const current = activeActions[autoStepIdx];
  const runIdx = autoStepIdx;
  autoStepIdx += 1;
  autoTimer = 0;
  if (current && current.btn && !current.btn.destroyed) {
    current.btn.fill = curFeat().accent;
    current.btn.stroke = '#ffffff';
    current.btn.strokeWidth = 3;
    squashStretch(current.btn, springs, { scaleX: 1.09, scaleY: 0.92, stiffness: 380, damping: 12 });
    current.run();
    // Re-apply highlight if the action rebuilt actionRow (e.g. particle mode pills)
    const afterBtn = activeActions[runIdx] && activeActions[runIdx].btn;
    if (afterBtn && afterBtn !== current.btn && !afterBtn.destroyed) {
      afterBtn.fill = curFeat().accent;
      afterBtn.stroke = '#ffffff';
      afterBtn.strokeWidth = 3;
    }
  }
}

function rebuildActions() {
  actionRow.clear();
  activeActions = [];
  const id = curFeat().id;
  const mk = (text, fill, onTap, w = 188) => {
    const btn = new Button2D({
      text, width: w, height: 52, fontSize: 20, fill, radius: 16, depth: 4,
      onTap: () => {
        clearAutoHighlights();
        onTap();
      },
    });
    activeActions.push({ btn, run: onTap, baseFill: fill });
    return btn;
  };

  if (id === 'motion') {
    actionRow.add(mk(i18n.t('btnJump'), '#7c3aed', bounceFizzy, 224), mk(i18n.t('btnOutfit'), '#a21caf', cycleOutfit, 224));
  } else if (id === 'rig') {
    const isHd = rigRenderSource === 'hd' && Boolean(fizzyHd);
    const movement = rigActionMode === 'goofyWalk' ? 'btnRigRun' : rigActionMode === 'run' ? 'btnRigStop' : 'btnRigWalk';
    const curExp = RIG_EXPRESSIONS[rigExprIdx];
    const exprLabel = `${i18n.locale === 'zh-CN' ? curExp.btnZh : curExp.btnEn} ${rigExprIdx + 1}/${RIG_EXPRESSIONS.length}`;
    actionRow.add(
      mk(i18n.t(isHd ? 'btnRigSourceHd' : 'btnRigSourceVec'), isHd ? '#0284c7' : '#0d9488', () => {
        if (!fizzyHd) {
          toast.show(i18n.locale === 'zh-CN' ? '原画暂不可用' : 'HD art unavailable', 1100);
          return;
        }
        stopRigAction();
        rigRenderSource = isHd ? 'vector' : 'hd';
        syncRigVisibility();
        setRigAction('idle');
        impulseActiveRig(0.9);
        frontParticles.sparkle({ x: HOME_X, y: HOME_Y, count: 16, sprite: sprites.star, size: 34 });
        audio.playEffect('coin');
        rebuildActions();
      }, 116),
      mk(exprLabel, '#ec4899', () => {
        rigExprIdx = (rigExprIdx + 1) % RIG_EXPRESSIONS.length;
        const exp = RIG_EXPRESSIONS[rigExprIdx];
        fizzRig.setExpression(exp.id);
        impulseActiveRig(0.85);
        toast.show(`${i18n.locale === 'zh-CN' ? exp.zh : exp.en} (${rigExprIdx + 1}/${RIG_EXPRESSIONS.length})`, 1100);
        audio.playEffect('pop');
        rebuildActions();
      }, 134),
      mk(i18n.t(movement), movement !== 'btnRigWalk' ? '#9333ea' : '#4f46e5', () => {
        setRigAction(rigActionMode === 'goofyWalk' ? 'run' : (rigActionMode === 'run' ? 'idle' : 'goofyWalk'));
        audio.playEffect('pop');
      }, 116),
      mk(i18n.t('btnRigStrike'), '#ea580c', () => {
        setRigAction('strike');
      }, 116),
      isHd
        ? mk(i18n.t('btnJump'), '#0f766e', () => setRigAction('jump'), 108)
        : mk(i18n.t('btnRigSkin'), '#0f766e', () => {
            rigPaletteIdx = (rigPaletteIdx + 1) % RIG_PALETTES.length;
            fizzRig.setPalette(RIG_PALETTES[rigPaletteIdx]);
            fizzRig.impulseAll(1.0);
            frontParticles.sparkle({ x: HOME_X, y: HOME_Y, count: 18, sprite: sprites.star, size: 36 });
            audio.playEffect('coin');
          }, 108),
    );
  } else if (id === 'liquid') {
    actionRow.add(
      mk(i18n.t('btnSurge'), '#0284c7', () => {
        fizzyCoreLiquid.setFill(fizzyCoreLiquid.targetFill >= 0.88 ? 0.34 : Math.min(0.92, fizzyCoreLiquid.targetFill + 0.22));
        fizzyCoreLiquid.splash(1.8);
        audio.playEffect('pop');
      }, 178),
      mk(i18n.t('btnSplash'), '#0891b2', () => {
        fizzyCoreLiquid.splash(3.2);
        squashStretch(fizzy, springs, { scaleX: 1.16, scaleY: 0.86 });
        frontParticles.splash({ x: fizzy.x, y: fizzy.y, count: 20, sprite: sprites.droplet, size: 28 });
        audio.playEffect('coin');
      }, 178),
      mk(i18n.t('btnColor'), '#6d28d9', () => {
        paletteIdx = (paletteIdx + 1) % CORE_PALETTES.length;
        fizzyCoreLiquid.setLayers(CORE_PALETTES[paletteIdx]);
        fizzyCoreLiquid.splash(1.6);
        audio.playEffect('click');
      }, 178),
    );
  } else if (id === 'particles') {
    for (const [m, key, col] of [
      ['sparkle', 'btnSparkle', '#ca8a04'],
      ['droplet', 'btnDroplet', '#0284c7'],
      ['mist', 'btnMist', '#475569'],
      ['confetti', 'btnFlip3d', '#db2777'],
    ]) {
      actionRow.add(mk(i18n.t(key), particleMode === m ? col : '#1e293b', () => {
        particleMode = m;
        castParticles(fizzy.x, fizzy.y);
        rebuildActions();
      }, 148));
    }
  } else if (id === 'shocktrail') {
    actionRow.add(
      mk(i18n.t('btnPulse'), '#d97706', () => {
        shockwaves.emit({ x: fizzy.x, y: fizzy.y, startRadius: 18, endRadius: 290, color: '#fbbf24', lineWidth: 14, durationMs: 500, blendMode: 'lighter', easing: 'expoOut' });
        scene.after(70, () => shockwaves.emit({ x: fizzy.x, y: fizzy.y, startRadius: 12, endRadius: 210, color: '#ffffff', lineWidth: 8, durationMs: 360, blendMode: 'lighter' }));
        audio.playEffect('pop');
      }, 224),
      mk(i18n.t('btnDash'), '#7c3aed', () => {
        dashActive = true;
        dashTimer = 0;
        audio.playEffect('coin');
      }, 224),
    );
  } else if (id === 'physics') {
    actionRow.add(
      mk(i18n.t('btnSpawnBall'), '#0284c7', () => spawnPhysicsBall(), 210),
      mk(i18n.t('btnClearBalls'), '#334155', () => { physBalls.length = 0; audio.playEffect('click'); }, 160),
    );
  } else if (id === 'grid') {
    actionRow.add(
      mk(i18n.t('btnMatch'), '#ca8a04', triggerGridMatch, 220),
      mk(i18n.t('btnShuffle'), '#475569', () => {
        for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) gridBoard.set(r, c, randGem());
        audio.playEffect('pop');
      }, 160),
    );
  } else if (id === 'input') {
    actionRow.add(
      mk(i18n.t('btnCenterFizzy'), '#059669', () => {
        springs.to(fizzy, { x: HOME_X, y: HOME_Y }, { stiffness: 260, damping: 14 });
        audio.playEffect('pop');
      }, 240),
    );
  } else if (id === 'fsm_audio') {
    actionRow.add(
      mk(i18n.t('btnNextState'), '#7c3aed', () => {
        const cur = FSM_ORDER.indexOf(demoFsm.state);
        const next = FSM_ORDER[(cur + 1) % FSM_ORDER.length];
        demoFsm.transition(next);
        fsmBadge.text = `FSM: ${demoFsm.state}`;
        happyTimer = 500;
        squashStretch(fizzy, springs, { scaleX: 1.18, scaleY: 0.84 });
        audio.playEffect(next === 'VICTORY' ? 'win' : 'coin');
        shockwaves.emit({ x: fizzy.x, y: fizzy.y, startRadius: 16, endRadius: 210, color: '#c084fc', lineWidth: 10, durationMs: 400, blendMode: 'lighter' });
      }, 190),
      mk(i18n.t('btnSynthPop'), '#334155', () => audio.playEffect('pop'), 112),
      mk(i18n.t('btnSynthCoin'), '#0f766e', () => audio.playEffect('coin'), 112),
      mk(i18n.t('btnSynthWin'), '#b45309', () => audio.playEffect('win'), 112),
    );
  } else if (id === 'ui_i18n') {
    actionRow.add(
      mk(i18n.t('btnToast'), '#2563eb', () => { toast.show(i18n.t('toastFed'), 1300); audio.playEffect('pop'); }, 210),
      mk(i18n.t('btnToggleLang'), '#4f46e5', () => {
        i18n.setLocale(i18n.locale === 'zh-CN' ? 'en' : 'zh-CN');
        refreshLabels();
      }, 210),
    );
  } else if (id === 'finale') {
    actionRow.add(mk(i18n.t('btnFinale'), { type: 'linear', stops: [{ offset: 0, color: '#fbbf24' }, { offset: 1, color: '#ea580c' }] }, triggerFinale, 490));
  }
  consoleBox.markLayoutDirty();
}

function selectFeature(idx) {
  if (curFeat().id === 'rig') stopRigAction();
  featIdx = Math.max(0, Math.min(FEATURES.length - 1, idx));
  dashActive = false;
  autoTimer = 0;
  autoStepIdx = 0;
  const f = curFeat();

  const isRig = f.id === 'rig';
  fizzy.visible = !isRig;
  syncRigVisibility();
  if (isRig) setRigAction('idle');

  for (let i = 0; i < treats.length; i++) treats[i].visible = f.id === 'dnd';
  physicsLayer.visible = f.id === 'physics';
  gridView.visible = f.id === 'grid';
  joystick.visible = f.id === 'input';
  dpad.visible = f.id === 'input';
  inputBadge.visible = f.id === 'input';
  fsmBadge.visible = f.id === 'fsm_audio';
  uiShowcase.visible = f.id === 'ui_i18n';
  if (f.id === 'physics' && physBalls.length === 0) {
    spawnPhysicsBall(270, 320);
    spawnPhysicsBall(450, 360);
    spawnPhysicsBall(360, 280);
  }
  // Move Fizzy happily above the 5×5 GridBoard when in 'grid' mode so nothing overlaps!
  if (f.id === 'grid') {
    springs.killOf(fizzy);
    springs.to(fizzy, { x: HOME_X, y: GRID_Y, scaleX: GRID_SCALE, scaleY: GRID_SCALE }, { stiffness: 280, damping: 16 });
  } else {
    squashStretch(fizzy, springs, { scaleX: 1.15, scaleY: 0.87, stiffness: 320, damping: 12 });
    springs.to(fizzy, { x: HOME_X, y: HOME_Y }, { stiffness: 260, damping: 16 });
  }
  lightBurst.color = f.accent;
  lightBurst.pulse(0.75, 2.2);
  trailA.color = f.accent;
  happyTimer = 420;
  shockwaves.emit({ x: HOME_X, y: 706, startRadius: 20, endRadius: 220, color: f.accent, lineWidth: 8, durationMs: 380, blendMode: 'lighter' });

  refreshLabels();
}

function refreshLabels() {
  const f = curFeat();
  topKicker.text = i18n.t('badge');
  titleText.text = i18n.t('title');
  featTitleText.text = i18n.t(`feat_${f.id}`);
  featTitleText.fill = f.accent;
  apiBadge.text = f.api;
  hintText.text = i18n.t(`hint_${f.id}`);
  langBtn.text = i18n.t('langSwitch');
  catalogTitle.text = i18n.t('catalogTitle');
  catalogCloseBtn.text = i18n.t('catalogClose');
  catalogBtn.text = `☰  ${featIdx + 1} / ${FEATURES.length} · ${i18n.t(`feat_${f.id}`)}`;
  autoBtn.text = i18n.t(autoTour ? 'autoStop' : 'autoPlay');
  for (let i = 0; i < catalogBtns.length; i++) {
    catalogBtns[i].text = i18n.t(`feat_${FEATURES[i].id}`);
    catalogBtns[i].fill = i === featIdx ? FEATURES[i].accent : 'rgba(30,41,59,0.9)';
  }
  rebuildActions();
  headerBox.markLayoutDirty();
  syncSidebar();
}

// ---------- Desktop Sidebar Sync (keeps wide webpage showing ALL 10 features!) ----------
const sbGroupsEl = document.getElementById('sb-groups');
const sbLangBtn = document.getElementById('sb-lang');
const sbAutoBtn = document.getElementById('sb-auto');
const sbSubEl = document.getElementById('sb-sub');
const homeLabel = document.getElementById('home-label');

function syncSidebar() {
  if (!sbGroupsEl) return;
  const isZh = i18n.locale === 'zh-CN';
  homeLabel.textContent = isZh ? '返回 FizzJS 首页' : 'Back to FizzJS home';
  homeLabel.lang = i18n.locale;
  if (sbSubEl) sbSubEl.textContent = isZh ? '零 DOM 2D 游戏引擎功能浏览器' : 'Zero-DOM 2D Engine Explorer';
  if (sbLangBtn) sbLangBtn.textContent = i18n.t('langSwitch');
  if (sbAutoBtn) {
    sbAutoBtn.textContent = i18n.t(autoTour ? 'autoStop' : 'autoPlay');
    sbAutoBtn.classList.toggle('running', autoTour);
  }
  sbGroupsEl.innerHTML = '';
  for (const grp of GROUPS) {
    const title = document.createElement('div');
    title.className = 'sb-group-title';
    title.textContent = isZh ? grp.zh : grp.en;
    sbGroupsEl.appendChild(title);

    const list = document.createElement('div');
    list.className = 'sb-list';
    for (let i = 0; i < FEATURES.length; i++) {
      const f = FEATURES[i];
      if (f.group !== grp.id) continue;
      const btn = document.createElement('button');
      btn.className = `sb-item${i === featIdx ? ' active' : ''}`;
      btn.style.setProperty('--accent', f.accent);
      btn.innerHTML = `<span class="sb-item-name"><span class="sb-dot" style="background:${f.accent}"></span>${i18n.t(`feat_${f.id}`)}</span><span class="sb-item-api">${f.api}</span>`;
      btn.onclick = () => {
        audio.playEffect('click');
        selectFeature(i);
      };
      list.appendChild(btn);
    }
    sbGroupsEl.appendChild(list);
  }
}

if (sbLangBtn) {
  sbLangBtn.onclick = () => {
    audio.playEffect('click');
    i18n.setLocale(i18n.locale === 'zh-CN' ? 'en' : 'zh-CN');
    refreshLabels();
  };
}
if (sbAutoBtn) {
  sbAutoBtn.onclick = () => {
    audio.playEffect('click');
    autoTour = !autoTour;
    autoTimer = 0;
    autoStepIdx = 0;
    autoBtn.text = i18n.t(autoTour ? 'autoStop' : 'autoPlay');
    autoBtn.fill = autoTour ? '#e11d48' : '#4f46e5';
    if (autoTour) stepAutoTour();
    else clearAutoHighlights();
    syncSidebar();
  };
}

let fizzBubbleTimer = 0;

// ---------- Frame Loop (continuous living figure-8 float + velocity liquid slosh!) ----------
scene.onUpdate = (dtMs) => {
  globalTime += dtMs;
  const t = globalTime * 0.001;
  // Fizzy micro-breathe only when at full stage scale
  if (curFeat().id === 'rig') {
    fizzRig.updateDetails(dtMs, rigActionMode === 'idle');
    if (fizzyHd && rigRenderSource === 'hd' && rigActionMode === 'idle' && !fizzyHd.poses.isPlaying) {
      const b = Math.sin(t * 2.4);
      const hb = fizzyHd.rig.getBone('body');
      if (hb) {
        hb.scaleX = 1 - b * 0.012;
        hb.scaleY = 1 + b * 0.016;
      }
    }
  } else if (curFeat().id !== 'grid') {
    fizzyBreathe.update(dtMs);
  }
  springs.update(dtMs);

  // Continuous living motion when not dashing: graceful figure-8 hover + banking tilt + liquid slosh!
  if (curFeat().id === 'input') {
    const kb = input.read();
    let dx = (kb.x || 0) + (joystick.vectorX || 0);
    let dy = (kb.y || 0) + (joystick.vectorY || 0);
    if (dpad.direction === 'left') dx -= 1;
    else if (dpad.direction === 'right') dx += 1;
    else if (dpad.direction === 'up') dy -= 1;
    else if (dpad.direction === 'down') dy += 1;
    const ix = Math.max(-1, Math.min(1, dx));
    const iy = Math.max(-1, Math.min(1, dy));
    const speed = 340 * (Math.min(dtMs, 50) * 0.001);
    fizzy.x = Math.max(120, Math.min(600, fizzy.x + ix * speed));
    fizzy.y = Math.max(330, Math.min(710, fizzy.y + iy * speed));
    fizzy.rotation = ix * 0.22;
    fizzyCoreLiquid.tilt(ix * 0.28);
    if (Math.abs(ix) > 0.05 || Math.abs(iy) > 0.05) {
      trailA.color = '#10b981';
      trailA.push(fizzy.x, fizzy.y);
      const src = joystick.active ? 'joystick' : (dpad.direction ? `dpad:${dpad.direction}` : (kb.direction || 'key'));
      inputBadge.text = `x:${ix.toFixed(1)} y:${iy.toFixed(1)} · ${src}`;
    } else {
      inputBadge.text = 'WASD / Arrows / Joystick / DPad';
    }
  } else if (curFeat().id === 'grid') {
    const hoverX = HOME_X + Math.sin(t * 1.4) * 26;
    fizzy.x += (hoverX - fizzy.x) * Math.min(1, dtMs * 0.008);
    fizzy.rotation = Math.cos(t * 1.4) * 0.06;
  } else if (!dashActive && !dndHover) {
    const idleX = HOME_X + Math.sin(t * 1.15) * 34;
    const idleY = HOME_Y + Math.sin(t * 2.3) * 14;
    const vx = Math.cos(t * 1.15) * 34;
    fizzy.x += (idleX - fizzy.x) * Math.min(1, dtMs * 0.008);
    if (Math.abs(fizzy.y - HOME_Y) < 42) {
      fizzy.y += (idleY - fizzy.y) * Math.min(1, dtMs * 0.01);
    }
    fizzy.rotation = (vx / 34) * 0.075;
    if (curFeat().id !== 'liquid') {
      fizzyCoreLiquid.tilt((vx / 34) * 0.14);
    }
  } else if (dndHover) {
    fizzy.rotation *= 0.85;
  }

  // Step live physics balls (fizzjs/physics stepBody + resolveCircleCollision)
  if (physicsLayer.visible && physBalls.length > 0) {
    const stepMs = Math.min(dtMs, 50);
    for (let i = 0; i < physBalls.length; i++) {
      const b = physBalls[i];
      stepBody(b, stepMs, {
        gravity: 880,
        bounce: 0.78,
        radius: b.r,
        bounds: { left: 130, right: 590, top: 200, bottom: 702 },
      });
      // Bounce off Fizzy's round body!
      const fBody = { x: fizzy.x, y: fizzy.y + 8, r: 96, static: true };
      if (resolveCircleCollision(b, fBody, 0.9)) {
        fizzyCoreLiquid.splash(0.8);
      }
    }
    for (let i = 0; i < physBalls.length; i++) {
      const a = physBalls[i];
      for (let j = i + 1; j < physBalls.length; j++) {
        const b = physBalls[j];
        resolveCircleCollision(a, b, 0.88);
      }
    }
  }

  // Gentle ambient fizzy bubbles drifting off Fizzy's body
  fizzBubbleTimer += dtMs;
  if (fizzBubbleTimer >= 360) {
    fizzBubbleTimer = 0;
    frontParticles.emit({
      x: fizzy.x, y: fizzy.y - 40, count: 1, sprite: sprites.droplet,
      angle: -Math.PI / 2, spread: 0.9, speed: 55, gravity: -68,
      size: 16, startScale: 0.4, endScale: 0.95, startAlpha: 0.65, endAlpha: 0,
      fadeIn: 0.2, jitter: 72, lifeMs: 1200, blendMode: 'lighter',
    });
  }

  // Periodic natural eye blink
  blinkTimer += dtMs;
  if (blinkTimer > 3200) {
    isBlinking = true;
    if (blinkTimer > 3360) {
      isBlinking = false;
      blinkTimer = 0;
    }
  }
  if (happyTimer > 0) happyTimer = Math.max(0, happyTimer - dtMs);

  // Auto-tour mode: step through & light up each action button before advancing!
  if (autoTour) {
    autoTimer += dtMs;
    const stepWait = curFeat().id === 'finale' ? 2200 : 1450;
    if (autoTimer >= stepWait) {
      stepAutoTour();
    }
  }

  // Orbiting dash motion leaving dual-pass glowing trails
  if (dashActive) {
    dashTimer += dtMs;
    const angle = dashTimer * 0.014;
    if (dashTimer <= 860) {
      const tx = HOME_X + Math.cos(angle) * 165;
      const ty = HOME_Y + Math.sin(angle * 2) * 58;
      fizzy.x = tx;
      fizzy.y = ty;
      trailA.push(tx, ty);
      trailB.push(HOME_X + Math.cos(angle + Math.PI) * 175, HOME_Y + Math.sin(angle + Math.PI) * 95);
    } else {
      dashActive = false;
      springs.to(fizzy, { x: HOME_X, y: HOME_Y }, { stiffness: 220, damping: 14 });
    }
  }

  // Ambient floating bokeh
  bokehTimer += dtMs;
  if (bokehTimer >= 520) {
    bokehTimer = 0;
    backParticles.emit({
      x: 360, y: 820, count: 1, sprite: sprites.bokeh,
      angle: -Math.PI / 2, spread: 1.2, speed: 40, gravity: -22,
      size: 62, startScale: 0.4, endScale: 1.25, startAlpha: 0.42, endAlpha: 0,
      fadeIn: 0.3, jitter: 310, lifeMs: 2800, blendMode: 'lighter',
    });
  }
};

selectFeature(0);
app.mount(scene);
app.start();

const bootLoader = document.getElementById('boot-loader');
if (bootLoader) {
  requestAnimationFrame(() => {
    bootLoader.classList.add('is-hidden');
    setTimeout(() => bootLoader.remove(), 400);
  });
}
