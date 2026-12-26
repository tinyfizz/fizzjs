// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export function aabbOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function circleOverlap(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = (a.r || 0) + (b.r || 0);
  return dx * dx + dy * dy <= rr * rr;
}

export function circleRectOverlap(circle, rect) {
  const cx = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
  const dx = circle.x - cx;
  const dy = circle.y - cy;
  const r = circle.r || 0;
  return dx * dx + dy * dy <= r * r;
}

export function stepBody(body, dtMs, options = {}) {
  const dt = Math.max(0, dtMs) * 0.001;
  const gravity = options.gravity !== undefined ? options.gravity : 1400;
  const drag = options.drag !== undefined ? options.drag : 0;
  const bounce = options.bounce !== undefined ? options.bounce : 0.35;
  const bounds = options.bounds || null;
  const hw = options.halfW !== undefined ? options.halfW : (options.radius || 0);
  const hh = options.halfH !== undefined ? options.halfH : (options.radius || 0);

  body.vy = (body.vy || 0) + gravity * dt;
  if (drag > 0) {
    const damp = Math.pow(Math.max(0, 1 - drag), dtMs / 16.67);
    body.vx = (body.vx || 0) * damp;
    body.vy *= damp;
  } else {
    body.vx = body.vx || 0;
  }

  body.x += body.vx * dt;
  body.y += body.vy * dt;

  let grounded = false;
  let bounced = false;

  if (bounds) {
    if (bounds.left !== undefined && body.x - hw < bounds.left) {
      body.x = bounds.left + hw;
      body.vx = Math.abs(body.vx) * bounce;
      bounced = true;
    } else if (bounds.right !== undefined && body.x + hw > bounds.right) {
      body.x = bounds.right - hw;
      body.vx = -Math.abs(body.vx) * bounce;
      bounced = true;
    }

    if (bounds.top !== undefined && body.y - hh < bounds.top) {
      body.y = bounds.top + hh;
      body.vy = Math.abs(body.vy) * bounce;
      bounced = true;
    } else if (bounds.bottom !== undefined && body.y + hh > bounds.bottom) {
      body.y = bounds.bottom - hh;
      if (Math.abs(body.vy) > 40 && bounce > 0) {
        body.vy = -Math.abs(body.vy) * bounce;
        bounced = true;
      } else {
        body.vy = 0;
        grounded = true;
      }
    }
  }

  return { grounded, bounced };
}

export function predictTrajectory(origin, options = {}) {
  const gravity = options.gravity !== undefined ? options.gravity : 1400;
  const steps = options.steps !== undefined ? options.steps : 12;
  const stepMs = options.stepMs !== undefined ? options.stepMs : 50;
  const drag = options.drag !== undefined ? options.drag : 0;

  const body = {
    x: origin.x || 0,
    y: origin.y || 0,
    vx: origin.vx || 0,
    vy: origin.vy || 0,
  };
  const points = [];
  for (let i = 1; i <= steps; i++) {
    stepBody(body, stepMs, { gravity, drag, bounds: null });
    points.push({ x: body.x, y: body.y, tMs: i * stepMs });
  }
  return points;
}

export function checkStackBalance(items, options = {}) {
  const tolerance = options.tolerance !== undefined ? options.tolerance : 0;
  if (!Array.isArray(items) || items.length < 2) {
    return { balanced: true, tipIndex: -1, overhang: 0 };
  }

  let maxOverhang = 0;
  for (let i = 1; i < items.length; i++) {
    const base = items[i - 1];
    const baseHalf = Math.max(0, (base.width || 0) * 0.5) + tolerance;
    let sumX = 0;
    const count = items.length - i;
    for (let j = i; j < items.length; j++) {
      sumX += items[j].x || 0;
    }
    const comX = sumX / count;
    const overhang = Math.abs(comX - (base.x || 0)) - baseHalf;
    if (overhang > maxOverhang) maxOverhang = overhang;
    if (overhang > 0) {
      return { balanced: false, tipIndex: i, overhang };
    }
  }
  return { balanced: true, tipIndex: -1, overhang: Math.max(0, maxOverhang) };
}
