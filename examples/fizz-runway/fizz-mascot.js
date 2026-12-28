// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// High-craft pure Canvas 2D Crystal-Bubble Fizzy ("Vector Edition")
// Closely matched to Fizzy's HD original artwork: airy pearlescent glacier-cyan
// shading, refined colored ink contour (#4A7AB5), animated swirling galaxy belly
// core, 3D beveled gold halo & bangles, V-cuff crystal boots, and aurora comet tail.

import { CustomNode2D } from 'fizzjs/2d';
import {
  BlinkController,
  LookAt2D,
  PosePlayer,
  Rig2D,
  SpringFollow,
} from '@tinyfizz/fizzjs-rig';

export const FIZZ_PALETTES = {
  soda: {
    name: '极光冰蓝',
    ink: '#4876B0',
    outline: '#4876B0',
    shellHi: '#F4FCFF',
    shellMid: '#BFEAFF',
    shellDeep: '#72C5F0',
    shellEdge: '#549FD6',
    earInnerTop: '#FFD6DF',
    earInnerBot: '#F8A3B8',
    goldHi: '#FFF9D6',
    goldMid: '#FCD34D',
    goldDeep: '#C9821E',
    goldInk: '#8C5818',
    irisTop: '#162447',
    irisMid: '#1D6FA5',
    irisBot: '#7CE4FF',
    cheek: 'rgba(248, 138, 158, 0.48)',
    coreGlow: '#67E8F9',
    coreDeep: '#1E6FA8',
    tailTint: 'rgba(196, 181, 253, 0.32)',
    sparkColors: ['#7DD3FC', '#FDE047', '#E0F2FE', '#FFFFFF'],
  },
  peach: {
    name: '星云蜜桃',
    ink: '#A84B6E',
    outline: '#A84B6E',
    shellHi: '#FFF7F9',
    shellMid: '#FFD2DF',
    shellDeep: '#F59BB6',
    shellEdge: '#D86F91',
    earInnerTop: '#FFF1C9',
    earInnerBot: '#FBC774',
    goldHi: '#F0FDFA',
    goldMid: '#5EEAD4',
    goldDeep: '#0D9488',
    goldInk: '#115E59',
    irisTop: '#3B1248',
    irisMid: '#C0266A',
    irisBot: '#FBCFE8',
    cheek: 'rgba(244, 114, 152, 0.46)',
    coreGlow: '#FDA4AF',
    coreDeep: '#BE185D',
    tailTint: 'rgba(253, 224, 71, 0.28)',
    sparkColors: ['#FDA4AF', '#5EEAD4', '#FFE4E6', '#FFFFFF'],
  },
  yuzu: {
    name: '翡翠极光',
    ink: '#2F7D57',
    outline: '#2F7D57',
    shellHi: '#F4FFF8',
    shellMid: '#BFF5D6',
    shellDeep: '#74D8A3',
    shellEdge: '#47AE7B',
    earInnerTop: '#FEF3C7',
    earInnerBot: '#FCD34D',
    goldHi: '#FFF9D6',
    goldMid: '#FCD34D',
    goldDeep: '#C9821E',
    goldInk: '#8C5818',
    irisTop: '#0B3524',
    irisMid: '#15803D',
    irisBot: '#A7F3D0',
    cheek: 'rgba(251, 146, 108, 0.44)',
    coreGlow: '#6EE7B7',
    coreDeep: '#047857',
    tailTint: 'rgba(125, 211, 252, 0.30)',
    sparkColors: ['#6EE7B7', '#FDE047', '#D1FAE5', '#FFFFFF'],
  },
};

function strokeRefinedOutline(ctx, rig) {
  ctx.save();
  ctx.strokeStyle = rig.outlineColor;
  ctx.lineWidth = rig.outlineWidth * 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

function makePart(drawOutlineFn, drawFillFn) {
  const node = new CustomNode2D({
    draw(ctx) {
      drawFillFn(ctx);
    },
  });
  node.drawOutline = drawOutlineFn;
  return node;
}

// ---------- Sculpted Silhouettes Matched to HD Artwork ----------

function traceHead(ctx) {
  // Pearlescent sprite head with adorable subtle cheek fur-tufts!
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.bezierCurveTo(30, -44, 48, -26, 48, 0);
  // Subtle right cheek tuft
  ctx.lineTo(52, 6);
  ctx.lineTo(47, 11);
  ctx.bezierCurveTo(45, 28, 25, 39, 0, 39);
  ctx.bezierCurveTo(-25, 39, -45, 28, -47, 11);
  // Subtle left cheek tuft
  ctx.lineTo(-52, 6);
  ctx.lineTo(-48, 0);
  ctx.bezierCurveTo(-48, -26, -30, -44, 0, -44);
  ctx.closePath();
}

function traceEar(ctx, side) {
  ctx.beginPath();
  ctx.moveTo(-14 * side, 16);
  ctx.bezierCurveTo(-19 * side, -12, -8 * side, -38, 6 * side, -43);
  ctx.bezierCurveTo(18 * side, -36, 22 * side, -8, 14 * side, 16);
  ctx.closePath();
}

function traceTorso(ctx) {
  // Pear-shaped pearlescent crystal torso with gentle collar neck
  ctx.beginPath();
  ctx.moveTo(-15, -39);
  ctx.quadraticCurveTo(0, -42, 15, -39);
  ctx.bezierCurveTo(28, -32, 39, -6, 39, 18);
  ctx.bezierCurveTo(38, 39, 22, 47, 0, 47);
  ctx.bezierCurveTo(-22, 47, -38, 39, -39, 18);
  ctx.bezierCurveTo(-39, -6, -28, -32, -15, -39);
  ctx.closePath();
}

function traceArm(ctx, side) {
  // Sculpted crystal arm with cute 3-toe scalloped paw!
  ctx.beginPath();
  ctx.moveTo(-6 * side, -7);
  ctx.bezierCurveTo(8 * side, -9, 12 * side, 6, 12 * side, 24);
  ctx.bezierCurveTo(14 * side, 31, 10 * side, 38, 5 * side, 38);
  // Subtle paw toe scallops
  ctx.quadraticCurveTo(2 * side, 40, -1 * side, 38);
  ctx.quadraticCurveTo(-5 * side, 40, -8 * side, 36);
  ctx.bezierCurveTo(-12 * side, 32, -11 * side, 12, -6 * side, -7);
  ctx.closePath();
}

function traceLeg(ctx, side) {
  // Tapered faceted crystal thigh + sleek fantasy V-cuff boot!
  ctx.beginPath();
  ctx.moveTo(-10, -5);
  ctx.lineTo(10, -5);
  ctx.bezierCurveTo(12, 11, 11, 22, 12 + (side > 0 ? 4 : 0), 33);
  ctx.bezierCurveTo(13 + (side > 0 ? 5 : 0), 39, 7, 41, 0, 41);
  ctx.bezierCurveTo(-7, 41, -13 - (side < 0 ? 5 : 0), 39, -12 - (side < 0 ? 4 : 0), 33);
  ctx.bezierCurveTo(-11, 22, -12, 11, -10, -5);
  ctx.closePath();
}

function traceTail(ctx) {
  // Silky sweeping S-curve aurora tail with curled tip
  ctx.beginPath();
  ctx.moveTo(-4, 6);
  ctx.bezierCurveTo(18, 16, 36, 4, 42, -16);
  ctx.bezierCurveTo(46, -30, 58, -32, 62, -20);
  ctx.bezierCurveTo(60, -39, 41, -44, 28, -26);
  ctx.bezierCurveTo(18, -10, 12, -2, -4, -6);
  ctx.closePath();
}

function drawFourPointStar(ctx, x, y, rOuter, rInner) {
  ctx.beginPath();
  ctx.moveTo(x, y - rOuter);
  ctx.lineTo(x + rInner, y - rInner);
  ctx.lineTo(x + rOuter, y);
  ctx.lineTo(x + rInner, y + rInner);
  ctx.lineTo(x, y + rOuter);
  ctx.lineTo(x - rInner, y + rInner);
  ctx.lineTo(x - rOuter, y);
  ctx.lineTo(x - rInner, y - rInner);
  ctx.closePath();
}

export function createFizzMascot(options = {}) {
  const state = {
    paletteKey: options.palette || 'soda',
    expression: 'idle',
    eyeShiftX: 0,
    eyeShiftY: 0,
    clock: 0,
  };

  const getP = () => FIZZ_PALETTES[state.paletteKey] || FIZZ_PALETTES.soda;

  // 1. Silky Aurora Comet Tail + Dangling Golden Star & Teardrop Gem
  const tailPart = makePart(
    (ctx, rig) => {
      traceTail(ctx);
      strokeRefinedOutline(ctx, rig);
    },
    (ctx) => {
      const P = getP();
      const g = ctx.createLinearGradient(-4, 6, 58, -32);
      g.addColorStop(0, P.shellDeep);
      g.addColorStop(0.45, P.shellMid);
      g.addColorStop(0.85, P.shellHi);
      g.addColorStop(1, '#FFFFFF');
      traceTail(ctx);
      ctx.fillStyle = g;
      ctx.fill();

      // Subtle iridescent lavender/aurora shimmer inside tail
      ctx.fillStyle = P.tailTint;
      ctx.beginPath();
      ctx.moveTo(8, 2);
      ctx.bezierCurveTo(24, 6, 36, -6, 42, -24);
      ctx.bezierCurveTo(32, -16, 22, -4, 8, -2);
      ctx.closePath();
      ctx.fill();

      // Luminous white silk ribbon highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.bezierCurveTo(24, -2, 34, -22, 48, -31);
      ctx.stroke();

      // Dangling golden 4-point star + teardrop crystal from curled tail tip!
      const sway = Math.sin(state.clock * 3.0) * 2.5;
      const sx = 62 + sway;
      const sy = -10;

      ctx.strokeStyle = P.goldInk;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(61, -20);
      ctx.lineTo(sx, sy - 6);
      ctx.stroke();

      // 4-point beveled golden star
      const sg = ctx.createLinearGradient(sx, sy - 7, sx, sy + 7);
      sg.addColorStop(0, P.goldHi);
      sg.addColorStop(0.5, P.goldMid);
      sg.addColorStop(1, P.goldDeep);
      drawFourPointStar(ctx, sx, sy, 7.5, 2.5);
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = P.goldInk;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Hanging golden teardrop gem below star
      ctx.beginPath();
      ctx.moveTo(sx, sy + 7);
      ctx.bezierCurveTo(sx + 4.2, sy + 13, sx + 3.2, sy + 18, sx, sy + 18);
      ctx.bezierCurveTo(sx - 3.2, sy + 18, sx - 4.2, sy + 13, sx, sy + 7);
      ctx.closePath();
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.stroke();
    },
  );

  // 2. Faceted Crystal Legs + Sleek V-Cuff Fantasy Boots
  function makeLegPart(side) {
    return makePart(
      (ctx, rig) => {
        traceLeg(ctx, side);
        strokeRefinedOutline(ctx, rig);
      },
      (ctx) => {
        const P = getP();
        // Faceted translucent crystal shin gradient
        const lg = ctx.createLinearGradient(-10, -4, 10, 38);
        lg.addColorStop(0, P.shellHi);
        lg.addColorStop(0.42, P.shellMid);
        lg.addColorStop(0.85, P.shellDeep);
        lg.addColorStop(1, P.shellEdge);
        traceLeg(ctx, side);
        ctx.fillStyle = lg;
        ctx.fill();

        // Subtle diamond crystal facet reflections on thigh
        ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.beginPath();
        ctx.moveTo(-6, 2);
        ctx.lineTo(2, 8);
        ctx.lineTo(-4, 18);
        ctx.lineTo(-9, 10);
        ctx.closePath();
        ctx.fill();

        // Sleek pearlescent white fantasy boot with iconic V-notch cuff!
        const bg = ctx.createLinearGradient(0, 21, 0, 40);
        bg.addColorStop(0, '#FFFFFF');
        bg.addColorStop(0.65, P.shellHi);
        bg.addColorStop(1, P.shellMid);
        ctx.beginPath();
        ctx.moveTo(-10.5, 22);
        ctx.lineTo(0, 27); // Crisp V-notch cuff!
        ctx.lineTo(10.5, 22);
        ctx.bezierCurveTo(12, 29, 14 + (side > 0 ? 4 : 0), 36, 11 + (side > 0 ? 4 : 0), 39);
        ctx.quadraticCurveTo(0, 41.5, -11 - (side < 0 ? 4 : 0), 39);
        ctx.bezierCurveTo(-14 - (side < 0 ? 4 : 0), 36, -12, 29, -10.5, 22);
        ctx.closePath();
        ctx.fillStyle = bg;
        ctx.fill();

        // Delicate V-cuff ink seam
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-10.5, 22);
        ctx.lineTo(0, 27);
        ctx.lineTo(10.5, 22);
        ctx.stroke();

        // Glossy toe highlight dot
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(side * 4, 34, 3.8, 2.0, -0.2 * side, 0, Math.PI * 2);
        ctx.fill();
      },
    );
  }

  // 3. Sculpted Crystal Arms + 3D Beveled Golden Wrist Bangle + Cute Paw
  function makeArmPart(side) {
    return makePart(
      (ctx, rig) => {
        traceArm(ctx, side);
        strokeRefinedOutline(ctx, rig);
      },
      (ctx) => {
        const P = getP();
        const ag = ctx.createRadialGradient(-2 * side, 6, 2, 0, 16, 30);
        ag.addColorStop(0, P.shellHi);
        ag.addColorStop(0.55, P.shellMid);
        ag.addColorStop(1, P.shellDeep);
        traceArm(ctx, side);
        ctx.fillStyle = ag;
        ctx.fill();

        // Glossy highlight strip along outer arm
        ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
        ctx.beginPath();
        ctx.ellipse(4 * side, 10, 2.4, 9.5, -0.1 * side, 0, Math.PI * 2);
        ctx.fill();

        // 3D Beveled Golden Wrist Bangle!
        const gg = ctx.createLinearGradient(-10, 21, 10, 27);
        gg.addColorStop(0, P.goldHi);
        gg.addColorStop(0.5, P.goldMid);
        gg.addColorStop(1, P.goldDeep);
        ctx.beginPath();
        ctx.ellipse(0.5 * side, 23.5, 11.2, 3.8, 0.14 * side, 0, Math.PI * 2);
        ctx.fillStyle = gg;
        ctx.fill();
        ctx.strokeStyle = P.goldInk;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Cute paw toe divider lines
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(2 * side, 34); ctx.lineTo(2.5 * side, 37.5);
        ctx.moveTo(-3 * side, 34); ctx.lineTo(-3.5 * side, 37);
        ctx.stroke();
      },
    );
  }

  // 4. Pearlescent Crystal Torso with Animated Swirling Galaxy Nebula Core!
  const torsoPart = makePart(
    (ctx, rig) => {
      traceTorso(ctx);
      strokeRefinedOutline(ctx, rig);
    },
    (ctx) => {
      const P = getP();
      // Pearlescent airy ice-blue body gradient
      const bg = ctx.createRadialGradient(-12, -16, 4, 0, 8, 54);
      bg.addColorStop(0, P.shellHi);
      bg.addColorStop(0.52, P.shellMid);
      bg.addColorStop(0.88, P.shellDeep);
      bg.addColorStop(1, P.shellEdge);
      traceTorso(ctx);
      ctx.fillStyle = bg;
      ctx.fill();

      // Animated Swirling Spiral Galaxy Nebula Core inside the belly!
      const t = state.clock;
      ctx.save();
      ctx.translate(0, 12);

      // Soft outer nebula halo
      const ng = ctx.createRadialGradient(0, 0, 2, 0, 0, 23);
      ng.addColorStop(0, '#FFFFFF');
      ng.addColorStop(0.35, P.coreGlow);
      ng.addColorStop(0.75, P.coreDeep);
      ng.addColorStop(1, 'rgba(30, 111, 168, 0)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.fill();

      // 3 Rotating luminous spiral galaxy arms!
      ctx.save();
      ctx.rotate(t * 0.9);
      ctx.lineCap = 'round';
      for (let arm = 0; arm < 3; arm++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(6, -4, 14, -2, 16, 7);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(2, 1);
        ctx.bezierCurveTo(10, -1, 18, 4, 15, 14);
        ctx.stroke();
      }
      ctx.restore();

      // Blazing white galaxy core center + orbiting stardust dots
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      for (let d = 0; d < 6; d++) {
        const a = t * 0.5 + d * 1.05;
        const r = 11 + (d % 3) * 4.5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, d % 2 === 0 ? 1.4 : 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Delicate V-neckline crystal collar seam
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-16, -34);
      ctx.quadraticCurveTo(0, -24, 16, -34);
      ctx.stroke();

      // Glossy glass sheen on left torso flank
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-22, -4, 5.5, 15, 0.25, 0, Math.PI * 2);
      ctx.fill();
    },
  );

  // 5. Crisp Beveled Golden 4-Point Star Collar Pendant
  const badgePart = makePart(
    () => {},
    (ctx) => {
      const P = getP();
      const gg = ctx.createLinearGradient(0, -8, 0, 8);
      gg.addColorStop(0, P.goldHi);
      gg.addColorStop(0.5, P.goldMid);
      gg.addColorStop(1, P.goldDeep);
      drawFourPointStar(ctx, 0, 0, 8.5, 3.0);
      ctx.fillStyle = gg;
      ctx.fill();
      ctx.strokeStyle = P.goldInk;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    },
  );

  // 6. Sculpted Pearlescent Sprite Ears (Soft Rose Inner Ears + Fine Rim)
  function makeEarPart(side) {
    return makePart(
      (ctx, rig) => {
        traceEar(ctx, side);
        strokeRefinedOutline(ctx, rig);
      },
      (ctx) => {
        const P = getP();
        const eg = ctx.createLinearGradient(0, -42, 0, 16);
        eg.addColorStop(0, P.shellHi);
        eg.addColorStop(0.55, P.shellMid);
        eg.addColorStop(1, P.shellDeep);
        traceEar(ctx, side);
        ctx.fillStyle = eg;
        ctx.fill();

        // Soft warm rose-pink inner ear with cute notch
        const ig = ctx.createLinearGradient(0, -30, 0, 10);
        ig.addColorStop(0, P.earInnerTop);
        ig.addColorStop(1, P.earInnerBot);
        ctx.beginPath();
        ctx.moveTo(-6.5 * side, 8);
        ctx.bezierCurveTo(-10.5 * side, -10, -4 * side, -28, 4 * side, -32);
        ctx.bezierCurveTo(10.5 * side, -24, 12 * side, -6, 6.5 * side, 8);
        ctx.closePath();
        ctx.fillStyle = ig;
        ctx.fill();

        // Crisp pearlescent outer rim highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-10 * side, -12);
        ctx.bezierCurveTo(-6 * side, -28, 0, -38, 5 * side, -40);
        ctx.stroke();
      },
    );
  }

  // 7. 3D Beveled Metallic Gold Halo Ring (Matched to HD Artwork!)
  const haloPart = makePart(
    () => {},
    (ctx) => {
      const P = getP();
      // Subtle ambient gold glow
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 7.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Outer gold ink border
      ctx.strokeStyle = P.goldInk;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 7.2, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Main 3D beveled gold body
      const gg = ctx.createLinearGradient(0, -8, 0, 8);
      gg.addColorStop(0, P.goldHi);
      gg.addColorStop(0.5, P.goldMid);
      gg.addColorStop(1, P.goldDeep);
      ctx.strokeStyle = gg;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 7.2, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Specular highlight arc on top rim
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, -0.5, 25.5, 6.8, 0, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    },
  );

  // 8. Soulful High-Craft Anime Jewel Eyes + Cute Oval Micro-Brows + 6 Micro-Expressions!
  function drawJewelEye(ctx, cx, cy, side, blinkAmt, P) {
    const expr = state.expression;
    const openH = Math.max(1.8, 13.0 * (1 - blinkAmt));
    const isWinkClosed = expr === 'wink' && side > 0;

    // Expressive cute eyebrows per mood
    ctx.fillStyle = P.shellMid;
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (expr === 'strike' || expr === 'angry') {
      ctx.ellipse(cx, cy - 16.5, 5.2, 2.2, -0.38 * side, 0, Math.PI * 2);
    } else if (expr === 'panic' || expr === 'shy') {
      ctx.ellipse(cx, cy - 19.0, 4.8, 2.1, 0.36 * side, 0, Math.PI * 2);
    } else if (expr === 'starry') {
      ctx.ellipse(cx, cy - 20.5, 4.6, 2.2, -0.1 * side, 0, Math.PI * 2);
    } else {
      ctx.ellipse(cx - 1 * side, cy - 18.5, 4.2, 2.2, 0.1 * side, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    if (blinkAmt > 0.8 || expr === 'happy' || isWinkClosed) {
      ctx.strokeStyle = P.irisTop;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (isWinkClosed) {
        // Cute playful "> / <" wink curve
        ctx.moveTo(cx - 8, cy - 4);
        ctx.quadraticCurveTo(cx + 2, cy + 1, cx - 8, cy + 6);
      } else {
        ctx.moveTo(cx - 10, cy + 2);
        ctx.quadraticCurveTo(cx, cy - 7.5, cx + 10, cy + 2);
      }
      ctx.stroke();
      return;
    }

    const px = cx + state.eyeShiftX;
    const py = cy + state.eyeShiftY;

    // Clean white sclera rim
    ctx.beginPath();
    ctx.ellipse(cx, cy, 11.4, openH + 0.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Rich deep sapphire-to-aqua jewel iris
    const ig = ctx.createLinearGradient(px, py - openH, px, py + openH);
    ig.addColorStop(0, P.irisTop);
    ig.addColorStop(0.55, P.irisMid);
    ig.addColorStop(1, P.irisBot);
    ctx.beginPath();
    ctx.ellipse(px, py + 0.4, 9.8, openH * 0.94, 0, 0, Math.PI * 2);
    ctx.fillStyle = ig;
    ctx.fill();

    if (expr === 'starry') {
      // Sparkling rotating golden 4-point star inside each eye!
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.sin(state.clock * 4.5) * 0.22);
      const stg = ctx.createRadialGradient(0, 0, 1, 0, 0, 8.5);
      stg.addColorStop(0, '#FFFFFF');
      stg.addColorStop(0.5, P.goldMid);
      stg.addColorStop(1, P.goldDeep);
      drawFourPointStar(ctx, 0, 0, 8.2, 3.0);
      ctx.fillStyle = stg;
      ctx.fill();
      ctx.restore();
    } else {
      // Deep centered pupil
      ctx.beginPath();
      ctx.ellipse(px, py - 0.6, 5.2, Math.min(6.2, openH * 0.52), 0, 0, Math.PI * 2);
      ctx.fillStyle = '#0D1730';
      ctx.fill();

      // Soft glowing bottom iris crescent
      ctx.beginPath();
      ctx.ellipse(px, py + openH * 0.52, 5.8, Math.max(1.2, openH * 0.22), 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(224, 249, 255, 0.52)';
      ctx.fill();
    }

    // Crisp twin starlight catchlights
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(px - 3.4, py - openH * 0.34, expr === 'shy' ? 4.2 : 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px + 3.4, py + openH * 0.30, expr === 'shy' ? 2.4 : 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Watery shimmering tear-pool along lower lid when 'shy'
    if (expr === 'shy') {
      ctx.fillStyle = 'rgba(224, 249, 255, 0.85)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + openH * 0.72, 7.5, 2.8 + Math.sin(state.clock * 7) * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Refined dark-navy upper eyelash curve
    ctx.strokeStyle = P.irisTop;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 11.5, openH + 0.6, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }

  // 9. Pearlescent Crystal Head (Matched to HD Artwork!)
  const headPart = makePart(
    (ctx, rig) => {
      traceHead(ctx);
      strokeRefinedOutline(ctx, rig);
    },
    (ctx) => {
      const P = getP();
      const hg = ctx.createRadialGradient(-16, -20, 6, 0, 4, 58);
      hg.addColorStop(0, P.shellHi);
      hg.addColorStop(0.55, P.shellMid);
      hg.addColorStop(0.90, P.shellDeep);
      hg.addColorStop(1, P.shellEdge);
      traceHead(ctx);
      ctx.fillStyle = hg;
      ctx.fill();

      // Glossy pearlescent dome forehead sheen
      const spec = ctx.createRadialGradient(-18, -24, 2, -16, -22, 22);
      spec.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      spec.addColorStop(0.50, 'rgba(255, 255, 255, 0.30)');
      spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = spec;
      ctx.beginPath();
      ctx.ellipse(-15, -24, 18, 12, -0.25, 0, Math.PI * 2);
      ctx.fill();

      // Soft bottom-right rim glass bounce arc
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(0, 2, 43, 33, 0, 0.35, 1.25);
      ctx.stroke();

      // Feathered rosy peach cheeks (stronger blush when shy / starry / angry!)
      const blushScale = (state.expression === 'shy' || state.expression === 'angry') ? 1.32 : 1.0;
      for (const s of [-1, 1]) {
        const bg = ctx.createRadialGradient(s * 28, 14, 1, s * 28, 14, 12 * blushScale);
        bg.addColorStop(0, P.cheek);
        bg.addColorStop(1, 'rgba(248, 138, 158, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.ellipse(s * 28, 14, 12 * blushScale, 7 * blushScale, 0, 0, Math.PI * 2);
        ctx.fill();
        if (state.expression === 'shy') {
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.52)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(s * 25, 16); ctx.lineTo(s * 27.5, 12.5);
          ctx.moveTo(s * 29, 16); ctx.lineTo(s * 31.5, 12.5);
          ctx.stroke();
        }
      }

      // Soulful jewel eyes + cute oval micro-brows
      const blinkAmt = blink && blink.isBlinking ? 1 : 0;
      drawJewelEye(ctx, -18.5, 3, -1, blinkAmt, P);
      drawJewelEye(ctx, 18.5, 3, 1, blinkAmt, P);

      // Tiny cute nose dot
      ctx.fillStyle = P.ink;
      ctx.beginPath();
      ctx.ellipse(0, 11, 2.2, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive anime mouth per mood!
      ctx.strokeStyle = P.irisTop;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (state.expression === 'goofy') {
        ctx.beginPath();
        ctx.arc(0, 16, 7.5, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-4, 20);
        ctx.quadraticCurveTo(0, 31, 5, 20);
        ctx.closePath();
        ctx.fillStyle = '#F47292';
        ctx.fill();
        ctx.stroke();
      } else if (state.expression === 'panic') {
        ctx.beginPath();
        ctx.ellipse(0, 21, 5.5, 7.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#E11D48';
        ctx.fill();
        ctx.stroke();
      } else if (state.expression === 'shy') {
        // Cute trembling wavy "ω" mouth
        ctx.beginPath();
        ctx.moveTo(-6.5, 20.5);
        ctx.quadraticCurveTo(-3, 17.5, 0, 20.5);
        ctx.quadraticCurveTo(3, 17.5, 6.5, 20.5);
        ctx.stroke();
      } else if (state.expression === 'angry') {
        // Pouting puffed-cheek frown
        ctx.beginPath();
        ctx.moveTo(-6, 21.5);
        ctx.quadraticCurveTo(0, 16.5, 6, 21.5);
        ctx.stroke();
      } else if (state.expression === 'wink') {
        // Cheeky playful cat smile
        ctx.beginPath();
        ctx.moveTo(-7.5, 18);
        ctx.quadraticCurveTo(-3.5, 22.5, 0, 18.5);
        ctx.quadraticCurveTo(3.5, 22.5, 7.5, 18);
        ctx.stroke();
      } else {
        // Sweet cheerful open D-mouth with soft pink tongue (just like HD Fizzy!)
        ctx.beginPath();
        ctx.moveTo(-8, 16.5);
        ctx.quadraticCurveTo(0, 19.5, 8, 16.5);
        ctx.bezierCurveTo(7.5, 26.5, -7.5, 26.5, -8, 16.5);
        ctx.closePath();
        ctx.fillStyle = '#D96B84';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, 22.5, 4.8, 2.6, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#FFA8BC';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-8, 16.5);
        ctx.quadraticCurveTo(0, 19.5, 8, 16.5);
        ctx.bezierCurveTo(7.5, 26.5, -7.5, 26.5, -8, 16.5);
        ctx.closePath();
        ctx.stroke();
      }
    },
  );

  // Subtle floating micro-sparkles + dynamic anime mood VFX around head!
  const auraSparks = new CustomNode2D({
    draw(ctx) {
      const P = getP();
      const t = state.clock;
      const expr = state.expression;

      if (expr === 'wink') {
        // Floating rosy heart near cheek!
        const hx = 44;
        const hy = -18 + Math.sin(t * 4) * 4;
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.moveTo(hx, hy + 5);
        ctx.bezierCurveTo(hx - 9, hy - 2, hx - 6, hy - 9, hx, hy - 4);
        ctx.bezierCurveTo(hx + 6, hy - 9, hx + 9, hy - 2, hx, hy + 5);
        ctx.fill();
      } else if (expr === 'angry') {
        // Classic anime cross-vein pop mark on temple!
        const ax = 38;
        const ay = -26 + Math.sin(t * 14) * 1.2;
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          ctx.beginPath();
          ctx.moveTo(ax + dx * 2, ay + dy * 7);
          ctx.quadraticCurveTo(ax + dx * 2, ay + dy * 2, ax + dx * 7, ay + dy * 2);
          ctx.stroke();
        }
      } else if (expr === 'starry') {
        // Extra twinkling golden stars around head
        ctx.fillStyle = P.goldMid;
        drawFourPointStar(ctx, -50, -24 + Math.sin(t * 5) * 4, 6.2, 2.0);
        ctx.fill();
        drawFourPointStar(ctx, 50, -20 + Math.cos(t * 5.5) * 4, 5.5, 1.8);
        ctx.fill();
      } else if (expr === 'shy') {
        // Cute animated anime sweatdrop on temple
        const dx = 42;
        const dy = -16 + ((t * 12) % 8);
        ctx.fillStyle = '#7DD3FC';
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(dx, dy - 7);
        ctx.bezierCurveTo(dx + 5, dy, dx + 4, dy + 6, dx, dy + 6);
        ctx.bezierCurveTo(dx - 4, dy + 6, dx - 5, dy, dx, dy - 7);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#FFFFFF';
      drawFourPointStar(ctx, -46, -26 + Math.sin(t * 2.5) * 4, 4.2, 1.4);
      ctx.fill();
      ctx.fillStyle = P.goldMid;
      drawFourPointStar(ctx, 48, -16 + Math.cos(t * 2.9) * 4, 3.6, 1.2);
      ctx.fill();
    },
  });

  const rig = new Rig2D({
    x: options.x ?? 450,
    y: options.y ?? 420,
    scaleX: options.scale ?? 1,
    scaleY: options.scale ?? 1,
    zIndex: options.zIndex ?? 20,
    unifiedOutline: true,
    outlineColor: getP().outline,
    outlineWidth: 2.1,
    bones: [
      {
        name: 'body',
        attachment: torsoPart,
        children: [
          { name: 'tail', x: 28, y: 20, zIndex: -5, attachment: tailPart },
          { name: 'leftLeg', x: -15, y: 39, zIndex: -3, attachment: makeLegPart(-1) },
          { name: 'rightLeg', x: 15, y: 39, zIndex: -3, attachment: makeLegPart(1) },
          { name: 'leftArm', x: -34, y: -14, zIndex: -2, attachment: makeArmPart(-1) },
          { name: 'rightArm', x: 34, y: -14, zIndex: -2, attachment: makeArmPart(1) },
          { name: 'badge', x: 0, y: -22, zIndex: 4, attachment: badgePart },
          {
            name: 'head',
            x: 0,
            y: -66,
            zIndex: 6,
            attachment: headPart,
            children: [
              { name: 'leftEar', x: -28, y: -31, rotation: -0.24, zIndex: -2, attachment: makeEarPart(-1) },
              { name: 'rightEar', x: 28, y: -31, rotation: 0.24, zIndex: -2, attachment: makeEarPart(1) },
              { name: 'halo', x: 0, y: -56, zIndex: 2, attachment: haloPart },
              { name: 'aura', x: 0, y: 0, zIndex: 8, attachment: auraSparks },
            ],
          },
        ],
      },
    ],
  });

  const tailSpring = rig.use(new SpringFollow(rig.getBone('tail'), { stiffness: 160, damping: 8, inertiaGain: 0.55 }));
  const leftEarSpring = rig.use(new SpringFollow(rig.getBone('leftEar'), { stiffness: 200, damping: 8.5, inertiaGain: 0.42 }));
  const rightEarSpring = rig.use(new SpringFollow(rig.getBone('rightEar'), { stiffness: 200, damping: 8.5, inertiaGain: 0.42 }));
  const haloSpring = rig.use(new SpringFollow(rig.getBone('halo'), { stiffness: 180, damping: 7.5, inertiaGain: 0.50 }));
  const badgeSpring = rig.use(new SpringFollow(rig.getBone('badge'), { stiffness: 230, damping: 9, inertiaGain: 0.35 }));
  const blink = rig.use(new BlinkController({ minIntervalMs: 2200, maxIntervalMs: 4200, blinkDurationMs: 135 }));
  const gaze = rig.use(new LookAt2D(rig.getBone('head'), {
    maxRotation: 0.14,
    maxOffsetX: 6,
    maxOffsetY: 4,
    range: 280,
    smoothSpeed: 8.5,
    originX: rig.x,
    originY: rig.y - 70,
  }));

  const poses = rig.use(new PosePlayer(rig, {
    poses: {
      idle: {
        body: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        head: { rotation: 0 },
        leftLeg: { rotation: 0.04 },
        rightLeg: { rotation: -0.04 },
        leftArm: { rotation: 0.24 },
        rightArm: { rotation: -0.24 },
        tail: { rotation: 0 },
      },
    },
  }));

  function setPalette(key) {
    if (!FIZZ_PALETTES[key]) return;
    state.paletteKey = key;
    rig.outlineColor = FIZZ_PALETTES[key].outline;
  }

  function setExpression(expr) {
    state.expression = expr;
  }

  function setLookTarget(x, y, active) {
    if (active) {
      gaze.setTarget(x, y);
      const dx = Math.max(-1, Math.min(1, (x - rig.x) / 220));
      const dy = Math.max(-1, Math.min(1, (y - (rig.y - 70)) / 200));
      state.eyeShiftX += (dx * 3.4 - state.eyeShiftX) * 0.2;
      state.eyeShiftY += (dy * 2.4 - state.eyeShiftY) * 0.2;
    } else {
      gaze.clearTarget();
      state.eyeShiftX += (0 - state.eyeShiftX) * 0.14;
      state.eyeShiftY += (0 - state.eyeShiftY) * 0.14;
    }
  }

  let earTwitchTimer = 2.6;
  function updateDetails(dtMs, isIdle) {
    const dt = dtMs / 1000;
    state.clock += dt;

    const halo = rig.getBone('halo');
    if (halo) {
      halo.y = -56 + Math.sin(state.clock * 2.6) * 3.2;
      halo.rotation = Math.sin(state.clock * 1.4) * 0.05;
    }

    earTwitchTimer -= dt;
    if (earTwitchTimer <= 0) {
      earTwitchTimer = 2.8 + (Math.sin(state.clock * 13.7) * 0.5 + 0.5) * 2.4;
      if (Math.sin(state.clock * 7.3) > 0) leftEarSpring.impulse({ rotation: -2.2 });
      else rightEarSpring.impulse({ rotation: 2.2 });
    }

    if (isIdle && !poses.isPlaying) {
      const b = Math.sin(state.clock * 2.4);
      const body = rig.getBone('body');
      body.scaleX = 1 - b * 0.013;
      body.scaleY = 1 + b * 0.016;
      rig.getBone('leftArm').rotation = 0.24 + Math.sin(state.clock * 2.4) * 0.045;
      rig.getBone('rightArm').rotation = -0.24 - Math.sin(state.clock * 2.4) * 0.045;
    }
  }

  function impulseAll(strength = 1.0) {
    tailSpring.impulse({ rotation: 6.2 * strength });
    leftEarSpring.impulse({ rotation: -3.8 * strength });
    rightEarSpring.impulse({ rotation: 3.8 * strength });
    haloSpring.impulse({ rotation: 4.5 * strength });
    badgeSpring.impulse({ rotation: 4.0 * strength });
  }

  return {
    rig,
    poses,
    blink,
    gaze,
    setPalette,
    setExpression,
    setLookTarget,
    updateDetails,
    impulseAll,
    getPalette: getP,
    stateRef: state,
  };
}
