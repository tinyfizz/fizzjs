// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from './node.js';

export class Text2D extends Node2D {
  constructor(props = {}) {
    super(props);
    this.text = props.text !== undefined ? String(props.text) : '';
    this.fontSize = props.fontSize || 28;
    this.fontFamily = props.fontFamily || 'sans-serif';
    this.fontWeight = props.fontWeight || 'normal';
    this.fill = props.fill || '#ffffff';
    this.stroke = props.stroke || null;
    this.strokeWidth = props.strokeWidth || 0;
    this.align = props.align || 'left';
    this.baseline = props.baseline || 'middle';
    this.maxWidth = props.maxWidth || 0;
    this.autoFit = props.autoFit !== undefined ? props.autoFit : true;
    this.shadowColor = props.shadowColor || null;
    this.shadowBlur = props.shadowBlur || 0;
    this.shadowOffsetY = props.shadowOffsetY || 0;
  }

  _drawSelf(ctx) {
    if (!this.text) return;

    let size = this.fontSize;
    ctx.font = `${this.fontWeight} ${size}px ${this.fontFamily}`;

    if (this.autoFit && this.maxWidth > 0 && typeof ctx.measureText === 'function') {
      const measured = ctx.measureText(this.text).width;
      if (measured > this.maxWidth && measured > 0) {
        size = Math.max(10, Math.floor(size * (this.maxWidth / measured)));
        ctx.font = `${this.fontWeight} ${size}px ${this.fontFamily}`;
      }
    }

    ctx.textAlign = this.align;
    ctx.textBaseline = this.baseline;

    if (this.shadowColor) {
      ctx.shadowColor = this.shadowColor;
      ctx.shadowBlur = this.shadowBlur;
      ctx.shadowOffsetY = this.shadowOffsetY;
    }

    if (this.stroke && this.strokeWidth > 0) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = this.strokeWidth;
      ctx.strokeStyle = this.stroke;
      ctx.strokeText(this.text, 0, 0);
    }

    ctx.fillStyle = this.fill;
    ctx.fillText(this.text, 0, 0);
  }
}
