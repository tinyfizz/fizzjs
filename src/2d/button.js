// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { drawBoxSurface, drawNineSlice, drawRoundedRectPath, normalizeInsets, resolveTexture } from './draw-utils.js';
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
    this.dash = props.dash || null;
    const initDepth = Number(props.depth);
    this.depth = Number.isFinite(initDepth) && initDepth > 0 ? initDepth : 0;
    this.depthColor = props.depthColor || null;
    this.radius = props.radius !== undefined ? props.radius : 24;
    this.shadowColor = props.shadowColor || null;
    this.shadowBlur = props.shadowBlur || 0;
    this.shadowOffsetX = props.shadowOffsetX || 0;
    this.shadowOffsetY = props.shadowOffsetY || 0;
    this.gloss = props.gloss !== undefined ? props.gloss : false;
    this.padding = normalizeInsets(props.padding !== undefined ? props.padding : [18, 28]);
    this.pressedScale = props.pressedScale !== undefined ? props.pressedScale : 0.95;
    this._icon = props.icon || null;
    const initIconSize = Number(props.iconSize);
    this._iconSize = Number.isFinite(initIconSize) && initIconSize > 0 ? initIconSize : 44;
    this._trailingBadge = props.trailingBadge !== undefined ? props.trailingBadge : null;
    const rawAlign = props.align !== undefined ? props.align : (this._icon || this._trailingBadge ? 'left' : 'center');
    this._align = rawAlign === 'left' ? 'left' : 'center';

    const initFs = Number(props.fontSize);
    this._explicitFontSize = props.fontSize !== undefined && Number.isFinite(initFs) && initFs > 0;
    const initSubFs = Number(props.subtitleFontSize);
    this._explicitSubFontSize = props.subtitleFontSize !== undefined && Number.isFinite(initSubFs) && initSubFs > 0;
    this._disabled = Boolean(props.disabled);
    this._pressed = false;
    this._activePointerId = null;

    const textAlign = this._align === 'left' ? 'left' : 'center';
    const textAnchor = this._align === 'left' ? 'left' : 'center';
    const initSub = props.subtitle !== undefined && props.subtitle !== null ? String(props.subtitle) : '';

    this.label = new Text2D({
      text: props.text !== undefined ? props.text : (props.label || ''),
      fontSize: this._explicitFontSize ? initFs : 32,
      fontFamily: props.fontFamily || '',
      fontWeight: props.fontWeight || 'bold',
      fill: props.textColor || '#ffffff',
      stroke: props.textStroke || null,
      strokeWidth: props.textStrokeWidth || 0,
      align: textAlign,
      anchor: textAnchor,
      autoFit: true,
    });
    this._labelFontVer = this.label._fontSizeVersion;
    this.add(this.label);

    this.subLabel = new Text2D({
      text: initSub,
      fontSize: this._explicitSubFontSize ? initSubFs : 20,
      fontFamily: props.fontFamily || '',
      fontWeight: props.subtitleFontWeight || 'normal',
      fill: props.subtitleColor || 'rgba(255,255,255,0.85)',
      align: textAlign,
      anchor: textAnchor,
      autoFit: true,
      visible: Boolean(initSub),
    });
    this._subFontVer = this.subLabel._fontSizeVersion;
    this.add(this.subLabel);

    this.onPointerDown((e) => {
      if (this._disabled || this._activePointerId !== null) return;
      this._activePointerId = e && e.pointerId !== undefined ? e.pointerId : 0;
      this._pressed = true;
    });

    this.onPointerUp((e) => {
      const pid = e && e.pointerId !== undefined ? e.pointerId : 0;
      if (this._activePointerId !== null && pid !== this._activePointerId) return;
      this._activePointerId = null;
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

  get subtitle() {
    return this.subLabel.text;
  }

  set subtitle(v) {
    const s = v !== undefined && v !== null ? String(v) : '';
    this.subLabel.text = s;
    this.subLabel.visible = Boolean(s);
    this.markLayoutDirty();
  }

  get align() { return this._align; }
  set align(v) {
    const next = v === 'left' ? 'left' : 'center';
    if (this._align !== next) {
      this._align = next;
      const a = next === 'left' ? [0, 0.5] : [0.5, 0.5];
      this.label.align = next;
      this.label.anchor = a;
      this.subLabel.align = next;
      this.subLabel.anchor = a;
      this.markLayoutDirty();
    }
  }

  get icon() { return this._icon; }
  set icon(v) {
    this._icon = v || null;
    this.markLayoutDirty();
  }

  get iconSize() { return this._iconSize; }
  set iconSize(v) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0 && this._iconSize !== n) {
      this._iconSize = n;
      this.markLayoutDirty();
    }
  }

  get trailingBadge() { return this._trailingBadge; }
  set trailingBadge(v) {
    this._trailingBadge = v !== undefined ? v : null;
    this.markLayoutDirty();
  }

  get disabled() {
    return this._disabled;
  }

  set disabled(v) {
    const next = Boolean(v);
    if (this._disabled !== next) {
      this._disabled = next;
      if (next) {
        this._pressed = false;
        this._activePointerId = null;
        const sc = this._getScene();
        if (sc && typeof sc._cancelPointersForNode === 'function') sc._cancelPointersForNode(this);
      }
    }
  }

  _hitTest(parentX, parentY) {
    if (this._disabled) return null;
    return super._hitTest(parentX, parentY);
  }

  _renderNode(ctx) {
    if (!this._visible || this.alpha <= 0) return;
    const pressed = this._pressed && !this._disabled;
    const ps = pressed ? this.pressedScale : 1;
    const safeDepth = Number.isFinite(Number(this.depth)) && Number(this.depth) > 0 ? Number(this.depth) : 0;
    const pressDy = pressed && safeDepth > 0 ? safeDepth * 0.55 : 0;
    if (ps === 1 && pressDy === 0) {
      super._renderNode(ctx);
      return;
    }
    const prevX = this.scaleX;
    const prevY = this.scaleY;
    const prevPosY = this.y;
    this.scaleX = prevX * ps;
    this.scaleY = prevY * ps;
    this.y = prevPosY + pressDy;
    try {
      super._renderNode(ctx);
    } finally {
      this.scaleX = prevX;
      this.scaleY = prevY;
      this.y = prevPosY;
    }
  }

  _syncFontSize() {
    const s = this._getScene();
    const metrics = s && s.app && s.app.metrics ? s.app.metrics : null;
    if (!this._explicitFontSize) {
      if (this.label._fontSizeVersion !== this._labelFontVer) {
        this._explicitFontSize = true;
      } else if (metrics && this.label._fontSize !== metrics.buttonFontSize) {
        this.label._fontSize = metrics.buttonFontSize;
        this.label._textDirty = true;
      }
    }
    if (!this._explicitSubFontSize) {
      if (this.subLabel._fontSizeVersion !== this._subFontVer) {
        this._explicitSubFontSize = true;
      } else if (metrics) {
        const subSize = Math.max(metrics.minFontSize || 12, Math.round(metrics.captionSize * 0.92));
        if (this.subLabel._fontSize !== subSize) {
          this.subLabel._fontSize = subSize;
          this.subLabel._textDirty = true;
        }
      }
    }
  }

  _badgeMetrics(ctx) {
    if (!this._trailingBadge) return null;
    const isObj = typeof this._trailingBadge === 'object';
    const text = isObj ? String(this._trailingBadge.text || '') : String(this._trailingBadge);
    if (!text) return null;
    const fam = this.label.fontFamily || 'sans-serif';
    const rawFs = isObj ? Number(this._trailingBadge.fontSize) : NaN;
    const fs = Number.isFinite(rawFs) && rawFs > 0
      ? rawFs
      : Math.max(14, Math.round(this.label.fontSize * 0.72));
    if (ctx) ctx.font = `bold ${fs}px ${fam}`;
    const tw = ctx && typeof ctx.measureText === 'function' ? ctx.measureText(text).width : text.length * fs * 0.85;
    const h = Math.round(fs * 1.85);
    const w = Math.max(h, Math.round(tw + fs * 1.3));
    return {
      text,
      fontSize: fs,
      fill: (isObj && this._trailingBadge.fill) || '#fef3c7',
      textColor: (isObj && this._trailingBadge.textColor) || '#b45309',
      w,
      h,
      fam,
    };
  }

  _measure(ctx, maxWidth = 0) {
    this._syncFontSize();
    const s = this._getScene();
    const metrics = s && s.app && s.app.metrics ? s.app.metrics : null;
    const [pt, pr, pb, pl] = this.padding;
    const iconPad = this.icon ? this.iconSize + 16 : 0;
    const bm = this._badgeMetrics(ctx);
    const badgePad = bm ? bm.w + 14 : 0;
    const extraW = pl + pr + iconPad + badgePad;
    const labelLimit = this._explicitWidth
      ? Math.max(0, this._width - extraW)
      : (maxWidth > 0 ? Math.max(0, maxWidth - extraW) : 0);

    this.label.maxWidth = labelLimit;
    const m1 = this.label._measure(ctx, labelLimit);
    let textW = m1.width;
    let textH = m1.height;
    if (this.subLabel._visible && this.subLabel._text) {
      this.subLabel.maxWidth = labelLimit;
      const m2 = this.subLabel._measure(ctx, labelLimit);
      textW = Math.max(textW, m2.width);
      textH += m2.height + 4;
    }

    if (!this._explicitWidth) {
      this._width = Math.max(this.minWidth || 0, textW + extraW);
    }
    if (!this._explicitHeight) {
      const floorH = !this.minHeight && metrics ? metrics.buttonHeight : (this.minHeight || 0);
      this._height = Math.max(
        floorH,
        this._icon ? this._iconSize + pt + pb : 0,
        bm ? bm.h + pt + pb : 0,
        textH + pt + pb,
      );
    }
    this._positionContent(bm);
    return { width: this._width, height: this._height };
  }

  _layout(ctx) {
    this._syncFontSize();
    const [pt, pr, pb, pl] = this.padding;
    const iconPad = this.icon ? this.iconSize + 16 : 0;
    const bm = this._badgeMetrics(ctx);
    const badgePad = bm ? bm.w + 14 : 0;
    const availW = Math.max(0, this._width - pl - pr - iconPad - badgePad);
    if (availW > 0) this.label.maxWidth = availW;
    this.label._measure(ctx, availW);
    if (this.subLabel._visible && this.subLabel._text) {
      if (availW > 0) this.subLabel.maxWidth = availW;
      this.subLabel._measure(ctx, availW);
    }
    this._positionContent(bm);
    this._layoutDirty = false;
  }

  _positionContent(bm) {
    const [, pr, , pl] = this.padding;
    const dx = -this._width * this._anchor[0];
    const dy = -this._height * this._anchor[1];
    const cy = dy + this._height * 0.5;
    const hasSub = this.subLabel._visible && Boolean(this.subLabel._text);
    const iconPad = this.icon ? this.iconSize + 16 : 0;
    const badgePad = bm ? bm.w + 14 : 0;

    let tx;
    if (this.align === 'left') {
      tx = dx + pl + iconPad;
    } else {
      tx = dx + pl + iconPad + (this._width - pl - pr - iconPad - badgePad) * 0.5;
    }

    if (hasSub) {
      const gap = 4;
      const totalH = this.label._height + this.subLabel._height + gap;
      this.label.x = tx;
      this.label.y = cy - totalH * 0.5 + this.label._height * 0.5;
      this.subLabel.x = tx;
      this.subLabel.y = cy + totalH * 0.5 - this.subLabel._height * 0.5;
    } else {
      this.label.x = tx;
      this.label.y = cy;
    }
  }

  _drawSelf(ctx) {
    const w = this._width;
    const h = this._height;
    if (w <= 0 || h <= 0) return;

    const dx = -w * this._anchor[0];
    const dy = -h * this._anchor[1];

    const img = resolveTexture(this.texture, this);
    if (img && img.width && img.height) {
      const disabled = this._disabled;
      if (disabled) ctx.save();
      try {
        if (disabled) ctx.globalAlpha *= 0.5;
        drawNineSlice(ctx, img, this.slice, dx, dy, w, h);
      } finally {
        if (disabled) ctx.restore();
      }
    } else {
      const pressed = this._pressed && !this._disabled;
      const activeFill = this._disabled
        ? this.disabledFill
        : (pressed && this.pressedFill ? this.pressedFill : this.fill);

      const safeDepth = Number.isFinite(Number(this.depth)) && Number(this.depth) > 0 ? Number(this.depth) : 0;
      drawBoxSurface(ctx, dx, dy, w, h, {
        fill: activeFill,
        stroke: this.stroke,
        strokeWidth: this.strokeWidth,
        dash: this.dash,
        depth: this._disabled ? 0 : (pressed ? Math.max(0, safeDepth * 0.4) : safeDepth),
        depthColor: this.depthColor,
        radius: this.radius,
        shadowColor: this._disabled ? null : this.shadowColor,
        shadowBlur: this.shadowBlur,
        shadowOffsetX: this.shadowOffsetX,
        shadowOffsetY: this.shadowOffsetY,
        gloss: this._disabled ? false : this.gloss,
      });
    }

    const [, pr, , pl] = this.padding;
    const cy = dy + h * 0.5;

    if (this._icon) {
      const ir = this._iconSize * 0.5;
      const icx = dx + pl + ir;
      if (typeof this._icon === 'function') {
        ctx.save();
        try {
          this._icon(ctx, icx, cy, ir);
        } finally {
          ctx.restore();
        }
      } else {
        const iconImg = resolveTexture(this._icon, this);
        if (iconImg && (iconImg.width || iconImg.naturalWidth)) {
          ctx.drawImage(iconImg, icx - ir, cy - ir, this._iconSize, this._iconSize);
        }
      }
    }

    const bm = this._badgeMetrics(ctx);
    if (bm) {
      const bx = dx + w - pr - bm.w;
      const by = cy - bm.h * 0.5;
      drawRoundedRectPath(ctx, bx, by, bm.w, bm.h, bm.h * 0.5);
      ctx.fillStyle = bm.fill;
      ctx.fill();
      ctx.font = `bold ${bm.fontSize}px ${bm.fam}`;
      ctx.fillStyle = bm.textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bm.text, bx + bm.w * 0.5, cy + 1);
    }
  }
}
