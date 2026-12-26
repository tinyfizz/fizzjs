// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from '../2d/node.js';

export class RadarChart2D extends Node2D {
  constructor(props = {}) {
    const size = props.size || Math.min(props.width || 320, props.height || 320);
    super({
      width: size,
      height: size,
      anchor: 'center',
      ...props,
    });
    this.size = size;
    this.labels = Array.isArray(props.labels) ? props.labels : [];
    this.values = Array.isArray(props.values) ? props.values : [];
    this.maxValue = props.maxValue !== undefined ? props.maxValue : 1;
    this.rings = props.rings !== undefined ? props.rings : 4;
    this.gridStroke = props.gridStroke || 'rgba(255, 255, 255, 0.22)';
    this.areaFill = props.areaFill || 'rgba(52, 211, 153, 0.35)';
    this.areaStroke = props.areaStroke || '#34d399';
    this.dotFill = props.dotFill || '#fde047';
    this.labelColor = props.labelColor || '#e2e8f0';
    this.fontSize = props.fontSize || 18;
    this.fontFamily = props.fontFamily || 'sans-serif';
  }

  _drawSelf(ctx) {
    const count = Math.max(this.labels.length, this.values.length);
    if (count < 3) return;
    const cx = -this._width * this._anchor[0] + this._width * 0.5;
    const cy = -this._height * this._anchor[1] + this._height * 0.5;
    const radius = Math.max(10, this.size * 0.34);
    const maxV = Math.max(0.0001, this.maxValue);
    const stepAngle = (Math.PI * 2) / count;
    const startAngle = -Math.PI * 0.5;

    // 1. Concentric polygon grid rings
    ctx.strokeStyle = this.gridStroke;
    ctx.lineWidth = 1.5;
    for (let ring = 1; ring <= this.rings; ring++) {
      const r = (radius * ring) / this.rings;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const a = startAngle + i * stepAngle;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // 2. Radial axes
    for (let i = 0; i < count; i++) {
      const a = startAngle + i * stepAngle;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.stroke();
    }

    // 3. Data polygon fill & stroke
    const pts = [];
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const raw = Number(this.values[i]) || 0;
      const norm = Math.max(0, Math.min(1, raw / maxV));
      const a = startAngle + i * stepAngle;
      const px = cx + Math.cos(a) * radius * norm;
      const py = cy + Math.sin(a) * radius * norm;
      pts.push([px, py]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (this.areaFill) {
      ctx.fillStyle = this.areaFill;
      ctx.fill();
    }
    if (this.areaStroke) {
      ctx.strokeStyle = this.areaStroke;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // 4. Vertex dots
    if (this.dotFill) {
      ctx.fillStyle = this.dotFill;
      for (let i = 0; i < pts.length; i++) {
        ctx.beginPath();
        ctx.arc(pts[i][0], pts[i][1], 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Axis labels
    if (this.labels.length > 0 && this.labelColor) {
      ctx.fillStyle = this.labelColor;
      ctx.font = `bold ${this.fontSize}px ${this.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const labelR = radius + this.fontSize * 1.4;
      for (let i = 0; i < this.labels.length; i++) {
        const a = startAngle + i * stepAngle;
        ctx.fillText(String(this.labels[i]), cx + Math.cos(a) * labelR, cy + Math.sin(a) * labelR);
      }
    }
  }
}

export async function exportCanvasImage(host, options = {}) {
  if (!host) return null;
  if (typeof host.exportImage === 'function') {
    return await host.exportImage(options);
  }
  const canvas = host.canvas;
  if (canvas && typeof canvas.toDataURL === 'function') {
    const type = options.type || 'image/png';
    const quality = options.quality !== undefined ? options.quality : 0.92;
    return canvas.toDataURL(type, quality);
  }
  return null;
}
