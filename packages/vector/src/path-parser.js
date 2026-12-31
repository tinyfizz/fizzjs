// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Zero-dependency SVG path `d` parser & Canvas 2D tracer (zero Path2D, zero DOM).

const TOKEN_RE = /([a-zA-Z])|([-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?)/g;

function arcToCubics(x1, y1, rxInput, ryInput, phiDeg, largeArc, sweep, x2, y2, nativeArc = false) {
  if (x1 === x2 && y1 === y2) return [];
  let rx = Math.abs(rxInput);
  let ry = Math.abs(ryInput);
  if (rx < 1e-6 || ry < 1e-6) return [['L', x2, y2]];

  const phi = (phiDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const dx = (x1 - x2) * 0.5;
  const dy = (y1 - y2) * 0.5;
  const x1p = cosPhi * dx + sinPhi * dy;
  const y1p = -sinPhi * dx + cosPhi * dy;

  const rxSq = rx * rx;
  const rySq = ry * ry;
  const x1pSq = x1p * x1p;
  const y1pSq = y1p * y1p;
  const lam = x1pSq / rxSq + y1pSq / rySq;
  if (lam > 1) {
    const scale = Math.sqrt(lam);
    rx *= scale;
    ry *= scale;
  }

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const num = Math.max(0, rx2 * ry2 - rx2 * y1pSq - ry2 * x1pSq);
  const den = rx2 * y1pSq + ry2 * x1pSq;
  const factor = (largeArc === sweep ? -1 : 1) * Math.sqrt(den > 0 ? num / den : 0);
  const cxp = factor * ((rx * y1p) / ry);
  const cyp = factor * (-(ry * x1p) / rx);

  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) * 0.5;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) * 0.5;

  const vecAngle = (ux, uy, vx, vy) => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    const cos = Math.max(-1, Math.min(1, len > 0 ? dot / len : 1));
    return (ux * vy - uy * vx < 0 ? -1 : 1) * Math.acos(cos);
  };

  const ux = (x1p - cxp) / rx;
  const uy = (y1p - cyp) / ry;
  const vx = (-x1p - cxp) / rx;
  const vy = (-y1p - cyp) / ry;
  const theta1 = vecAngle(1, 0, ux, uy);
  let deltaTheta = vecAngle(ux, uy, vx, vy);
  if (!sweep && deltaTheta > 0) deltaTheta -= Math.PI * 2;
  if (sweep && deltaTheta < 0) deltaTheta += Math.PI * 2;

  // Both traces must reject overflow before a NaN segment count can discard the arc.
  if (![num, den, factor, cx, cy, theta1, deltaTheta].every(Number.isFinite)) {
    throw new Error('Path coordinate overflow');
  }
  if (nativeArc) return [['E', cx, cy, rx, ry, phi, theta1, theta1 + deltaTheta, sweep ? 0 : 1, x2, y2]];

  const segs = Math.max(1, Math.ceil(Math.abs(deltaTheta) / (Math.PI * 0.5)));
  const delta = deltaTheta / segs;
  const alpha = (4 / 3) * Math.tan(delta * 0.25);
  const out = [];

  for (let i = 0; i < segs; i++) {
    const t1 = theta1 + i * delta;
    const t2 = t1 + delta;
    const c1 = Math.cos(t1);
    const s1 = Math.sin(t1);
    const c2 = Math.cos(t2);
    const s2 = Math.sin(t2);
    const p1x = c1 - alpha * s1;
    const p1y = s1 + alpha * c1;
    const p2x = c2 + alpha * s2;
    const p2y = s2 - alpha * c2;
    const mapPoint = (px, py) => [
      cosPhi * (px * rx) - sinPhi * (py * ry) + cx,
      sinPhi * (px * rx) + cosPhi * (py * ry) + cy,
    ];
    const [cp1x, cp1y] = mapPoint(p1x, p1y);
    const [cp2x, cp2y] = mapPoint(p2x, p2y);
    const [ex, ey] = mapPoint(c2, s2);
    out.push(['C', cp1x, cp1y, cp2x, cp2y, ex, ey]);
  }
  return out;
}

/**
 * Parse an SVG path `d` string into normalized absolute Canvas 2D commands (`M`, `L`, `C`, `Q`, `Z`).
 */
function parsePath(pathData, nativeArcs) {
  if (typeof pathData !== 'string' || !/^\s*[Mm]/.test(pathData)) throw new Error('Expected initial moveto');
  const tokens = [];
  let end = 0;
  for (const match of pathData.matchAll(TOKEN_RE)) {
    const gap = pathData.slice(end, match.index).trim();
    if (gap && !(gap === ',' && match[2] && typeof tokens.at(-1) === 'object')) {
      throw new Error('Invalid path separator');
    }
    tokens.push(match[1] ?? { value: Number(match[2]), raw: match[2] });
    end = match.index + match[0].length;
  }
  if (pathData.slice(end).trim()) throw new Error('Invalid path suffix');

  const commands = [];
  let index = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let lastCpX = 0;
  let lastCpY = 0;
  let lastType = '';

  const readNumber = () => {
    const token = tokens[index++];
    if (typeof token !== 'object' || !Number.isFinite(token.value)) throw new Error('Expected finite argument for ' + cmd);
    return token.value;
  };
  const readFlag = () => {
    const token = tokens[index];
    if (typeof token !== 'object' || !/^[01]/.test(token.raw)) throw new Error('Invalid arc flag');
    const flag = Number(token.raw[0]);
    const rest = token.raw.slice(1);
    if (rest) {
      if (!/^(?:[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?)$/.test(rest)) throw new Error('Invalid arc flag');
      tokens[index] = { value: Number(rest), raw: rest };
    } else {
      index++;
    }
    return flag;
  };

  while (index < tokens.length) {
    if (typeof tokens[index] === 'string') {
      cmd = tokens[index++];
    } else if (!cmd) {
      throw new Error('Invalid path command');
    }

    const rel = cmd === cmd.toLowerCase();
    const upper = cmd.toUpperCase();

    if (upper === 'Z') {
      commands.push(['Z']);
      cx = sx;
      cy = sy;
      lastType = 'Z';
      cmd = '';
      continue;
    }

    if (upper === 'M') {
      const x = readNumber() + (rel ? cx : 0);
      const y = readNumber() + (rel ? cy : 0);
      commands.push(['M', x, y]);
      cx = sx = x;
      cy = sy = y;
      lastType = 'M';
      cmd = rel ? 'l' : 'L';
    } else if (upper === 'L') {
      const x = readNumber() + (rel ? cx : 0);
      const y = readNumber() + (rel ? cy : 0);
      commands.push(['L', x, y]);
      cx = x;
      cy = y;
      lastType = 'L';
    } else if (upper === 'H') {
      const x = readNumber() + (rel ? cx : 0);
      commands.push(['L', x, cy]);
      cx = x;
      lastType = 'L';
    } else if (upper === 'V') {
      const y = readNumber() + (rel ? cy : 0);
      commands.push(['L', cx, y]);
      cy = y;
      lastType = 'L';
    } else if (upper === 'C') {
      const x1 = readNumber() + (rel ? cx : 0);
      const y1 = readNumber() + (rel ? cy : 0);
      const x2 = readNumber() + (rel ? cx : 0);
      const y2 = readNumber() + (rel ? cy : 0);
      const x = readNumber() + (rel ? cx : 0);
      const y = readNumber() + (rel ? cy : 0);
      commands.push(['C', x1, y1, x2, y2, x, y]);
      lastCpX = x2;
      lastCpY = y2;
      cx = x;
      cy = y;
      lastType = 'C';
    } else if (upper === 'S') {
      const x1 = lastType === 'C' ? 2 * cx - lastCpX : cx;
      const y1 = lastType === 'C' ? 2 * cy - lastCpY : cy;
      const x2 = readNumber() + (rel ? cx : 0);
      const y2 = readNumber() + (rel ? cy : 0);
      const x = readNumber() + (rel ? cx : 0);
      const y = readNumber() + (rel ? cy : 0);
      commands.push(['C', x1, y1, x2, y2, x, y]);
      lastCpX = x2;
      lastCpY = y2;
      cx = x;
      cy = y;
      lastType = 'C';
    } else if (upper === 'Q') {
      const x1 = readNumber() + (rel ? cx : 0);
      const y1 = readNumber() + (rel ? cy : 0);
      const x = readNumber() + (rel ? cx : 0);
      const y = readNumber() + (rel ? cy : 0);
      commands.push(['Q', x1, y1, x, y]);
      lastCpX = x1;
      lastCpY = y1;
      cx = x;
      cy = y;
      lastType = 'Q';
    } else if (upper === 'T') {
      const x1 = lastType === 'Q' ? 2 * cx - lastCpX : cx;
      const y1 = lastType === 'Q' ? 2 * cy - lastCpY : cy;
      const x = readNumber() + (rel ? cx : 0);
      const y = readNumber() + (rel ? cy : 0);
      commands.push(['Q', x1, y1, x, y]);
      lastCpX = x1;
      lastCpY = y1;
      cx = x;
      cy = y;
      lastType = 'Q';
    } else if (upper === 'A') {
      const rx = readNumber();
      const ry = readNumber();
      const rot = readNumber();
      const large = readFlag();
      const sweep = readFlag();
      if (rx < 0 || ry < 0 || ![0, 1].includes(large) || ![0, 1].includes(sweep)) {
        throw new Error('Invalid arc radius or flag');
      }
      const x = readNumber() + (rel ? cx : 0);
      const y = readNumber() + (rel ? cy : 0);
      for (const cubic of arcToCubics(cx, cy, rx, ry, rot, large, sweep, x, y, nativeArcs)) {
        commands.push(cubic);
      }
      cx = x;
      cy = y;
      lastType = 'A';
    } else {
      throw new Error('Invalid path command');
    }
  }
  for (const command of commands) {
    if (!command.slice(1).every(Number.isFinite)) throw new Error('Path coordinate overflow');
  }
  return commands;
}

/** Parse SVG paths into the existing public normalized cubic representation. */
export function parseSvgPath(pathData) {
  return parsePath(pathData, false);
}

/** Preserve arcs for the internal Canvas renderer. */
export function parseSvgPathForCanvas(pathData) {
  return parsePath(pathData, true);
}

/**
 * Replay parsed path commands directly onto a Canvas 2D context without Path2D.
 */
export function traceParsedPath(ctx, commands) {
  ctx.beginPath();
  const hasCubic = typeof ctx.bezierCurveTo === 'function';
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < commands.length; i++) {
    const command = commands[i];
    switch (command[0]) {
      case 'M':
        cx = command[1];
        cy = command[2];
        ctx.moveTo(cx, cy);
        break;
      case 'L':
        cx = command[1];
        cy = command[2];
        ctx.lineTo(cx, cy);
        break;
      case 'C':
        if (hasCubic) {
          ctx.bezierCurveTo(command[1], command[2], command[3], command[4], command[5], command[6]);
        } else {
          for (let s = 1; s <= 4; s++) {
            const t = s * 0.25;
            const u = 1 - t;
            const px = u * u * u * cx + 3 * u * u * t * command[1] + 3 * u * t * t * command[3] + t * t * t * command[5];
            const py = u * u * u * cy + 3 * u * u * t * command[2] + 3 * u * t * t * command[4] + t * t * t * command[6];
            ctx.lineTo(px, py);
          }
        }
        cx = command[5];
        cy = command[6];
        break;
      case 'E':
        if (typeof ctx.ellipse === 'function') {
          ctx.ellipse(command[1], command[2], command[3], command[4], command[5], command[6], command[7], command[8] === 1);
        } else {
          ctx.save();
          try {
            ctx.translate(command[1], command[2]);
            if (command[5]) ctx.rotate(command[5]);
            ctx.scale(command[3], command[4]);
            ctx.arc(0, 0, 1, command[6], command[7], command[8] === 1);
          } finally {
            ctx.restore();
          }
        }
        cx = command[9];
        cy = command[10];
        break;
      case 'Q':
        ctx.quadraticCurveTo(command[1], command[2], command[3], command[4]);
        cx = command[3];
        cy = command[4];
        break;
      case 'Z':
        ctx.closePath();
        break;
    }
  }
}

/**
 * Compute an axis-aligned bounding box for parsed path commands.
 */
export function computeParsedBounds(commands) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < commands.length; i++) {
    const command = commands[i];
    for (let j = 1; j < command.length; j += 2) {
      const x = command[j];
      const y = command[j + 1];
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 1, height: 1 };
  return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
}

/**
 * Flatten parsed SVG path commands into polygon point rings (for scanline hatching).
 */
export function flattenParsedPath(commands, curveSteps = 8) {
  const rings = [];
  let ring = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;

  const pushPoint = (x, y) => {
    const prev = ring[ring.length - 1];
    if (!prev || Math.hypot(x - prev[0], y - prev[1]) > 1e-4) ring.push([x, y]);
  };

  for (let i = 0; i < commands.length; i++) {
    const command = commands[i];
    const op = command[0];
    if (op === 'M') {
      if (ring.length >= 3) rings.push(ring);
      ring = [[command[1], command[2]]];
      cx = sx = command[1];
      cy = sy = command[2];
    } else if (op === 'L') {
      pushPoint(command[1], command[2]);
      cx = command[1];
      cy = command[2];
    } else if (op === 'Q') {
      const [, x1, y1, x2, y2] = command;
      for (let s = 1; s <= curveSteps; s++) {
        const t = s / curveSteps;
        const u = 1 - t;
        pushPoint(u * u * cx + 2 * u * t * x1 + t * t * x2, u * u * cy + 2 * u * t * y1 + t * t * y2);
      }
      cx = x2;
      cy = y2;
    } else if (op === 'C') {
      const [, x1, y1, x2, y2, x3, y3] = command;
      for (let s = 1; s <= curveSteps; s++) {
        const t = s / curveSteps;
        const u = 1 - t;
        const px = u * u * u * cx + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
        const py = u * u * u * cy + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
        pushPoint(px, py);
      }
      cx = x3;
      cy = y3;
    } else if (op === 'Z') {
      if (ring.length >= 3) rings.push(ring);
      ring = [];
      cx = sx;
      cy = sy;
    }
  }
  if (ring.length >= 3) rings.push(ring);
  return rings;
}
