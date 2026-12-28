// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export function createOffscreenMask(host, width, height) {
  if (!host || typeof host.createOffscreenCanvas !== 'function') return null;
  const w = Math.max(1, Math.round(width || 1));
  const h = Math.max(1, Math.round(height || 1));
  const canvas = host.createOffscreenCanvas(w, h);
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  return {
    canvas,
    ctx,
    width: w,
    height: h,
    // Contract-safe masking via destination-in / source-in (never uses ctx.clip())
    apply(drawContent, drawMask, compositeMode = 'destination-in') {
      const mode = compositeMode === 'source-in' ? 'source-in' : 'destination-in';
      ctx.save();
      try {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, w, h);
        if (typeof drawContent === 'function') drawContent(ctx, w, h);
        ctx.globalCompositeOperation = mode;
        if (typeof drawMask === 'function') drawMask(ctx, w, h);
      } finally {
        ctx.restore();
      }
      return canvas;
    },
    dispose() {
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
