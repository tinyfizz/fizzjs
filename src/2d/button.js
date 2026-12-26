// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { drawBoxSurface, drawNineSlice, normalizeInsets, resolveTexture } from './draw-utils.js';
import { Node2D } from './node.js';
import { Text2D } from './text.js';

export class Button2D extends Node2D {
  constructor(props = {}) {
    super({
      anchor: 'center',
      interactive: true,
      hitPadding: 8,
      ...props,
    });
    this.texture = props.texture || null;
    this.slice = Array.isArray(props.slice) ? props.slice : [16, 16, 16, 16];
    this.fill = props.fill !== undefined ? props.fill : '#f97316';
    this.pressedFill = props.pressedFill || null;
    this.disabledFill = props.disabledFill || '#475569';
    this.stroke = props.stroke || null;
    this.strokeWidth = props.strokeWidth !== undefined ? props.strokeWidth : 2;
    this.radius = props.radius !== undefined ? props.radius : 24;
    this.shadowColor = props.shadowColor || null;
    this.shadowBlur = props.shadowBlur || 0;
    this.shadowOffsetY = props.shadowOffsetY || 0;
    this.gloss = props.gloss !== undefined ? props.gloss : false;
    this.padding = normalizeInsets(props.padding !== undefined ? props.padding : [18, 32]);
    this.pressedScale = props.pressedScale !== undefined ? props.pressedScale : 0.95;
    const initFs = Number(props.fontSize);
    this._explicitFontSize = props.fontSize !== undefined && Number.isFinite(initFs) && initFs > 0;
    this._disabled = Boolean(props.disabled);
    this._pressed = false;

    this.label = new Text2D({
      text: props.text !== undefined ? props.text : (props.label || ''),
      fontSize: this._explicitFontSize ? initFs : 32,
      fontFamily: props.fontFamily || '',
      fontWeight: props.fontWeight || 'bold',
      fill: props.textColor || '#ffffff',
      stroke: props.textStroke || null,
      strokeWidth: props.textStrokeWidth || 0,
      align: 'center',
      anchor: 'center',
      autoFit: true,
    });
    this._labelFontVer = this.label._fontSizeVersion;
    this.add(this.label);

    this.onPointerDown(() => {
      if (this._disabled) return;
      this._pressed = true;
    });

    this.onPointerUp(() => {
      this._pressed = false;
    });

    if (typeof props.onTap === 'function') {
      this.onTap(props.onTap);
    }
  }

  get text() {
    return this.label.text;
  }

  set text(v) {
    this.label.text = v;
    this.markLayoutDirty();
  }

  get disabled() {
    return this._disabled;
  }

  set disabled(v) {
    const next = Boolean(v);
    if (this._disabled !== next) {
      this._disabled = next;
      if (next) this._pressed = false;
    }
  }

  _hitTest(parentX, parentY) {
    if (this._disabled) return null;
    return super._hitTest(parentX, parentY);
  }

  _renderNode(ctx) {
    if (!this._visible || this.alpha <= 0) return;
    const ps = this._pressed && !this._disabled ? this.pressedScale : 1;
    if (ps === 1) {
      super._renderNode(ctx);
      return;
    }
    const prevX = this.scaleX;
    const prevY = this.scaleY;
    this.scaleX = prevX * ps;
    this.scaleY = prevY * ps;
    try {
      super._renderNode(ctx);
    } finally {
      this.scaleX = prevX;
      this.scaleY = prevY;
    }
  }

  _syncFontSize() {
    if (this._explicitFontSize) return;
    if (this.label._fontSizeVersion !== this._labelFontVer) {
      this._explicitFontSize = true;
      return;
    }
    const s = this._getScene();
    const metrics = s && s.app && s.app.metrics ? s.app.metrics : null;
    if (metrics && this.label._fontSize !== metrics.buttonFontSize) {
      this.label._fontSize = metrics.buttonFontSize;
      this.label._textDirty = true;
    }
  }

  _measure(ctx, maxWidth = 0) {
    this._syncFontSize();
    const s = this._getScene();
    const metrics = s && s.app && s.app.metrics ? s.app.metrics : null;
    const [pt, pr, pb, pl] = this.padding;
    const labelLimit = this._explicitWidth
      ? Math.max(0, this._width - pl - pr)
      : (maxWidth > 0 ? Math.max(0, maxWidth - pl - pr) : 0);
    this.label.maxWidth = labelLimit;
    const m = this.label._measure(ctx, labelLimit);
    if (!this._explicitWidth) {
      this._width = Math.max(this.minWidth || 0, m.width + pl + pr);
    }
    if (!this._explicitHeight) {
      const floorH = !this.minHeight && metrics ? metrics.buttonHeight : (this.minHeight || 0);
      this._height = Math.max(floorH, m.height + pt + pb);
    }
    this._centerLabel();
    return { width: this._width, height: this._height };
  }

  _layout(ctx) {
    this._syncFontSize();
    const [pt, pr, pb, pl] = this.padding;
    const availW = Math.max(0, this._width - pl - pr);
    if (availW > 0) this.label.maxWidth = availW;
    this.label._measure(ctx, availW);
    this._centerLabel();
    this._layoutDirty = false;
  }

  _centerLabel() {
    this.label.x = -this._width * this._anchor[0] + this._width * 0.5;
    this.label.y = -this._height * this._anchor[1] + this._height * 0.5;
  }

  _drawSelf(ctx) {
    const w = this._width;
    const h = this._height;
    if (w <= 0 || h <= 0) return;

    const dx = -w * this._anchor[0];
    const dy = -h * this._anchor[1];

    const img = resolveTexture(this.texture, this);
    if (img && img.width && img.height) {
      if (this._disabled) {
        ctx.save();
        ctx.globalAlpha *= 0.5;
      }
      drawNineSlice(ctx, img, this.slice, dx, dy, w, h);
      if (this._disabled) ctx.restore();
      return;
    }

    const activeFill = this._disabled
      ? this.disabledFill
      : (this._pressed && this.pressedFill ? this.pressedFill : this.fill);

    drawBoxSurface(ctx, dx, dy, w, h, {
      fill: activeFill,
      stroke: this.stroke,
      strokeWidth: this.strokeWidth,
      radius: this.radius,
      shadowColor: this._disabled ? null : this.shadowColor,
      shadowBlur: this.shadowBlur,
      shadowOffsetY: this.shadowOffsetY,
      gloss: this._disabled ? false : this.gloss,
    });
  }
}
