// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { drawBoxSurface, drawControlSurface, drawRoundedRectPath, normalizeInsets, resolveTexture } from '../2d/draw-utils.js';
import { Node2D } from '../2d/node.js';
import { Stack2D } from '../2d/layout.js';
import { Text2D } from '../2d/text.js';
import { Ease } from '../core/ease.js';

export class Badge2D extends Node2D {
  constructor(props = {}) {
    super({ anchor: 'center', ...props });
    this.fill = props.fill !== undefined ? props.fill : 'rgba(56, 189, 248, 0.22)';
    this.stroke = props.stroke !== undefined ? props.stroke : '#38bdf8';
    this.strokeWidth = props.strokeWidth !== undefined ? props.strokeWidth : 2;
    this.gloss = props.gloss !== undefined ? props.gloss : 0.14;
    const initFs = Number(props.fontSize);
    this._explicitFontSize = props.fontSize !== undefined && Number.isFinite(initFs) && initFs > 0;
    this.padding = normalizeInsets(props.padding !== undefined ? props.padding : [6, 16]);
    this.label = new Text2D({
      text: props.text !== undefined ? String(props.text) : '',
      fontSize: this._explicitFontSize ? initFs : 18,
      fontFamily: props.fontFamily || '',
      fontWeight: props.fontWeight || 'bold',
      fill: props.textColor || '#ffffff',
      align: 'center',
      anchor: 'center',
      autoFit: true,
    });
    this._labelFontVer = this.label._fontSizeVersion;
    this.add(this.label);
  }

  get radius() { return this._height * 0.5; }
  get text() { return this.label.text; }
  set text(v) { this.label.text = v; this.markLayoutDirty(); }

  _syncFontSize() {
    if (this._explicitFontSize) return;
    if (this.label._fontSizeVersion !== this._labelFontVer) {
      this._explicitFontSize = true;
      return;
    }
    const s = this._getScene();
    const metrics = s && s.app && s.app.metrics ? s.app.metrics : null;
    if (metrics && this.label._fontSize !== metrics.badgeFontSize) {
      this.label._fontSize = metrics.badgeFontSize;
      this.label._textDirty = true;
    }
  }

  _measure(ctx, maxWidth = 0) {
    this._syncFontSize();
    const [pt, pr, pb, pl] = this.padding;
    const limit = this._explicitWidth ? Math.max(0, this._width - pl - pr) : (maxWidth > 0 ? Math.max(0, maxWidth - pl - pr) : 0);
    this.label.maxWidth = limit;
    const m = this.label._measure(ctx, limit);
    if (!this._explicitWidth) this._width = Math.max(this.minWidth || 0, m.width + pl + pr);
    if (!this._explicitHeight) this._height = Math.max(this.minHeight || 0, m.height + pt + pb);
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
    drawBoxSurface(ctx, -w * this._anchor[0], -h * this._anchor[1], w, h, this);
  }
}

// Each label has one cache entry. Changing the available width only refits the font.
function labelMetrics(cache, ctx, text, size, family, weight, limit = 0) {
  if (cache.ctx !== ctx || cache.text !== text || cache.size !== size || cache.family !== family) {
    cache.ctx = ctx;
    cache.text = text;
    cache.size = size;
    cache.family = family;
    cache.font = `${weight} ${size}px ${family}`;
    if (ctx) ctx.font = cache.font;
    cache.width = typeof ctx?.measureText === 'function' ? ctx.measureText(text).width : text.length * size * 0.65;
    cache.limit = -1;
  }
  if (cache.limit !== limit) {
    cache.limit = limit;
    cache.fitted = limit > 0 && cache.width > limit
      ? `${weight} ${Math.max(10, Math.floor(size * limit / cache.width))}px ${family}`
      : cache.font;
  }
  return cache;
}

export class IconButton2D extends Node2D {
  constructor(props = {}) {
    super({ anchor: 'center', interactive: true, hitPadding: 8, ...props });
    this._title = props.title !== undefined ? String(props.title) : (props.text !== undefined ? String(props.text) : '');
    this._subtitle = props.subtitle !== undefined ? String(props.subtitle) : '';
    this.badge = props.badge !== undefined ? props.badge : null;
    this._icon = props.icon || null; // ImageLike | texture key | (ctx, cx, cy, r) => void
    this._iconSize = props.iconSize || 34;
    this.fill = props.fill !== undefined ? props.fill : 'rgba(30, 41, 82, 0.88)';
    this.pressedFill = props.pressedFill !== undefined ? props.pressedFill : 'rgba(51, 65, 115, 0.95)';
    this.disabledFill = props.disabledFill !== undefined ? props.disabledFill : '#475569';
    this.stroke = props.stroke !== undefined ? props.stroke : 'rgba(148, 163, 184, 0.35)';
    this.strokeWidth = props.strokeWidth !== undefined ? props.strokeWidth : 1.5;
    this.radius = props.radius !== undefined ? props.radius : 18;
    this.gloss = props.gloss !== undefined ? props.gloss : 0.16;
    this.titleColor = props.titleColor || '#ffffff';
    this.subtitleColor = props.subtitleColor || '#cbd5e1';
    this.badgeFill = props.badgeFill || '#3b82f6';
    this.badgeColor = props.badgeColor || '#ffffff';
    this._fontSize = props.fontSize || 20;
    this._subtitleFontSize = props.subtitleFontSize || 14;
    this._fontFamily = props.fontFamily || '';
    this.pressedScale = props.pressedScale !== undefined ? props.pressedScale : 0.95;
    this._titleMetrics = {};
    this._subtitleMetrics = {};
    this._badgeMetrics = {};
    this._disabled = Boolean(props.disabled);
    this._pressed = false;
    this._activePointerId = null;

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
    if (typeof props.onTap === 'function') this.onTap(props.onTap);
  }

  get title() { return this._title; }
  set title(value) {
    if (this._title === value) return;
    this._title = value;
    this.markLayoutDirty();
  }

  get subtitle() { return this._subtitle; }
  set subtitle(value) {
    if (this._subtitle === value) return;
    this._subtitle = value;
    this.markLayoutDirty();
  }

  get icon() { return this._icon; }
  set icon(value) {
    if (this._icon === value) return;
    this._icon = value;
    this.markLayoutDirty();
  }

  get iconSize() { return this._iconSize; }
  set iconSize(value) {
    if (this._iconSize === value) return;
    this._iconSize = value;
    this.markLayoutDirty();
  }

  get fontSize() { return this._fontSize; }
  set fontSize(value) {
    if (this._fontSize === value) return;
    this._fontSize = value;
    this.markLayoutDirty();
  }

  get subtitleFontSize() { return this._subtitleFontSize; }
  set subtitleFontSize(value) {
    if (this._subtitleFontSize === value) return;
    this._subtitleFontSize = value;
    this.markLayoutDirty();
  }

  get fontFamily() { return this._fontFamily; }
  set fontFamily(value) {
    if (this._fontFamily === value) return;
    this._fontFamily = value;
    this.markLayoutDirty();
  }

  get disabled() { return this._disabled; }
  set disabled(v) {
    this._disabled = Boolean(v);
    if (this._disabled) {
      this._pressed = false;
      this._activePointerId = null;
      const sc = this._getScene();
      if (sc && typeof sc._cancelPointersForNode === 'function') sc._cancelPointersForNode(this);
    }
  }

  _measure(ctx, maxWidth = 0) {
    const scene = this._getScene();
    const fam = this.fontFamily || (scene && scene.app && scene.app.fontFamily) || 'sans-serif';
    if (this._layoutDirty) {
      this._titleMetrics.ctx = this._subtitleMetrics.ctx = this._badgeMetrics.ctx = undefined;
    }
    const textW = Math.max(
      this.title ? labelMetrics(this._titleMetrics, ctx, this.title, this.fontSize, fam, 'bold').width : 0,
      this.subtitle ? labelMetrics(this._subtitleMetrics, ctx, this.subtitle, this.subtitleFontSize, fam, 'normal').width : 0,
    );
    const iconPad = this.icon ? this.iconSize + 14 : 0;
    const naturalW = textW + iconPad + 32;
    const textHeight = this.fontSize + (this.subtitle ? this.subtitleFontSize : 0);
    const naturalH = Math.max(this.icon ? this.iconSize + 20 : 0, textHeight + 28);
    if (!this._explicitWidth) {
      const clamped = maxWidth > 0 ? Math.min(maxWidth, naturalW) : naturalW;
      this._width = Math.max(this.minWidth || 0, clamped);
    }
    if (!this._explicitHeight) {
      this._height = Math.max(this.minHeight || 0, naturalH);
    }
    return { width: this._width, height: this._height };
  }

  _hitTest(px, py) {
    if (this._disabled) return null;
    return super._hitTest(px, py);
  }

  _renderNode(ctx) {
    if (!this._visible || this.alpha <= 0) return;
    const ps = this._pressed && !this._disabled ? this.pressedScale : 1;
    if (ps === 1) { super._renderNode(ctx); return; }
    const ox = this.scaleX;
    const oy = this.scaleY;
    this.scaleX = ox * ps;
    this.scaleY = oy * ps;
    try { super._renderNode(ctx); } finally { this.scaleX = ox; this.scaleY = oy; }
  }

  _drawSelf(ctx) {
    const w = this._width;
    const h = this._height;
    if (w <= 0 || h <= 0) return;
    const dx = -w * this._anchor[0];
    const dy = -h * this._anchor[1];
    const scene = this._getScene();
    const fam = this.fontFamily || (scene && scene.app && scene.app.fontFamily) || 'sans-serif';

    const fill = this._disabled ? this.disabledFill : this._pressed ? this.pressedFill : this.fill;
    drawControlSurface(ctx, dx, dy, w, h, this, fill, this._disabled);

    const hasIcon = Boolean(this.icon);
    const padX = 14;
    let textX = dx + w * 0.5;
    let align = 'center';

    if (hasIcon) {
      const ir = this.iconSize * 0.5;
      const icx = dx + padX + ir;
      const icy = dy + h * 0.5;
      if (typeof this.icon === 'function') {
        ctx.save();
        try { this.icon(ctx, icx, icy, ir); } finally { ctx.restore(); }
      } else {
        const img = resolveTexture(this.icon, this);
        if (img && (img.width || img.naturalWidth)) {
          ctx.drawImage(img, icx - ir, icy - ir, this.iconSize, this.iconSize);
        }
      }
      textX = dx + padX + this.iconSize + 10;
      align = 'left';
    }

    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    const availW = Math.max(20, hasIcon ? w - padX * 2 - this.iconSize - 10 : w - padX * 2);
    if (this.title) {
      ctx.font = labelMetrics(this._titleMetrics, ctx, this.title, this.fontSize, fam, 'bold', availW).fitted;
      ctx.fillStyle = this.titleColor;
      ctx.fillText(this.title, textX, dy + (this.subtitle ? h * 0.37 : h * 0.5));
    }
    if (this.subtitle) {
      ctx.font = labelMetrics(this._subtitleMetrics, ctx, this.subtitle, this.subtitleFontSize, fam, 'normal', availW).fitted;
      ctx.fillStyle = this.subtitleColor;
      ctx.fillText(this.subtitle, textX, dy + h * 0.68);
    }

    if (this.badge !== null && this.badge !== undefined && this.badge !== '') {
      const bText = String(this.badge);
      const metrics = labelMetrics(this._badgeMetrics, ctx, bText, 14, fam, 'bold');
      ctx.font = metrics.font;
      const btw = metrics.width;
      const bh = 26;
      const bw = Math.max(bh, btw + 14);
      const bx = dx + w - 4;
      const by = dy + 4;
      drawRoundedRectPath(ctx, bx - bw * 0.5, by - bh * 0.5, bw, bh, bh * 0.5);
      ctx.fillStyle = this.badgeFill;
      ctx.fill();
      ctx.fillStyle = this.badgeColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bText, bx, by + 1);
    }
  }
}

export class Modal2D extends Node2D {
  constructor(props = {}) {
    super({ visible: false, interactive: true, zIndex: props.zIndex !== undefined ? props.zIndex : 900, ...props });
    this.backdropFill = props.backdropFill !== undefined ? props.backdropFill : 'rgba(2, 6, 23, 0.72)';
    this.closeOnBackdrop = Boolean(props.closeOnBackdrop);
    this._cardWidth = props.cardWidth || 560;
    this.card = new Stack2D({
      direction: 'column',
      gap: props.gap !== undefined ? props.gap : 16,
      padding: props.padding !== undefined ? props.padding : [28, 24],
      align: 'stretch',
      anchor: 'center',
      interactive: true,
      width: this._cardWidth,
      fill: props.cardFill !== undefined ? props.cardFill : {
        type: 'linear',
        stops: [
          { offset: 0, color: 'rgba(30, 41, 88, 0.96)' },
          { offset: 1, color: 'rgba(15, 23, 42, 0.96)' },
        ],
      },
      stroke: props.cardStroke !== undefined ? props.cardStroke : 'rgba(148, 163, 184, 0.35)',
      strokeWidth: 2,
      gloss: 0.12,
      radius: 26,
    });
    this.add(this.card);
    this.onTap((evt) => {
      if (this.closeOnBackdrop && evt.target === this) this.close();
    });
  }

  addContent(...nodes) {
    this.card.add(...nodes);
    return this;
  }

  open() {
    this.visible = true;
    this.markSubtreeLayoutDirty();
    const s = this._getScene();
    if (s && s.tweens) {
      this.card.scaleX = 0.88;
      this.card.scaleY = 0.88;
      s.tweens.killOf(this.card);
      s.tweens.to(this.card, { scaleX: 1, scaleY: 1 }, 180, Ease.backOut || Ease.quadOut);
    }
    return this;
  }

  close() {
    this.visible = false;
    return this;
  }

  _layout(_ctx, safeLayout) {
    const rect = safeLayout ? safeLayout.getViewportDesignRect() : { left: 0, top: 0, width: 720, height: 1560 };
    this.x = rect.left;
    this.y = rect.top;
    this._setLayoutSize(rect.width, rect.height);
    this.card.width = Math.min(this._cardWidth, Math.max(200, rect.width - 48));
    this.card.x = rect.width * 0.5;
    this.card.y = rect.height * 0.5;
    this._layoutDirty = false;
  }

  _drawSelf(ctx) {
    if (!this.backdropFill) return;
    ctx.fillStyle = this.backdropFill;
    ctx.fillRect(0, 0, this._width, this._height);
  }
}

export class RichText2D extends Node2D {
  constructor(props = {}) {
    super(props);
    this._segments = Array.isArray(props.segments) ? props.segments : [];
    this._fontSize = props.fontSize || 24;
    this._fontFamily = props.fontFamily || '';
    this.defaultColor = props.fill || '#ffffff';
    this.align = props.align || 'center';
    this._segWidths = [];
    this._totalW = 0;
    this._textDirty = true;
  }

  get fontSize() { return this._fontSize; }
  set fontSize(value) {
    if (this._fontSize === value) return;
    this._fontSize = value;
    this._textDirty = true;
    this.markLayoutDirty();
  }

  get fontFamily() { return this._fontFamily; }
  set fontFamily(value) {
    if (this._fontFamily === value) return;
    this._fontFamily = value;
    this._textDirty = true;
    this.markLayoutDirty();
  }

  get segments() { return this._segments; }
  set segments(v) {
    this._segments = Array.isArray(v) ? v : [];
    this._textDirty = true;
    this.markLayoutDirty();
  }

  _measure(ctx) {
    const scene = this._getScene();
    const fam = this.fontFamily || (scene && scene.app && scene.app.fontFamily) || 'sans-serif';
    let totalW = 0;
    let maxH = this.fontSize * 1.25;
    this._segWidths.length = this._segments.length;
    for (let i = 0; i < this._segments.length; i++) {
      const seg = this._segments[i];
      const fs = seg.fontSize || this.fontSize;
      const fw = seg.bold ? 'bold' : (seg.fontWeight || 'normal');
      if (ctx) ctx.font = `${fw} ${fs}px ${fam}`;
      const w = ctx && typeof ctx.measureText === 'function' ? ctx.measureText(String(seg.text || '')).width : String(seg.text || '').length * fs * 0.6;
      this._segWidths[i] = w;
      totalW += w;
      if (fs * 1.25 > maxH) maxH = fs * 1.25;
    }
    this._totalW = totalW;
    this._textDirty = false;
    if (!this._explicitWidth) this._width = totalW;
    if (!this._explicitHeight) this._height = maxH;
    return { width: this._width, height: this._height };
  }

  _drawSelf(ctx) {
    if (!this._segments.length) return;
    if (this._textDirty || this._segWidths.length !== this._segments.length) {
      this._measure(ctx);
    }
    const scene = this._getScene();
    const fam = this.fontFamily || (scene && scene.app && scene.app.fontFamily) || 'sans-serif';
    const left = -this._width * this._anchor[0];
    const cy = -this._height * this._anchor[1] + this._height * 0.5;
    let curX = this.align === 'center' ? left + (this._width - this._totalW) * 0.5
      : this.align === 'right' ? left + this._width - this._totalW
      : left;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < this._segments.length; i++) {
      const seg = this._segments[i];
      const fs = seg.fontSize || this.fontSize;
      const fw = seg.bold ? 'bold' : (seg.fontWeight || 'normal');
      ctx.font = `${fw} ${fs}px ${fam}`;
      ctx.fillStyle = seg.color || this.defaultColor;
      ctx.fillText(String(seg.text || ''), curX, cy);
      curX += this._segWidths[i];
    }
  }
}

export class Toast2D extends Node2D {
  constructor(props = {}) {
    super({ anchor: 'center', visible: false, zIndex: 950, ...props });
    this.fill = props.fill !== undefined ? props.fill : 'rgba(15, 23, 42, 0.92)';
    this.stroke = props.stroke !== undefined ? props.stroke : 'rgba(148, 163, 184, 0.35)';
    this.textColor = props.textColor || '#ffffff';
    const initFs = Number(props.fontSize);
    this._explicitFontSize = props.fontSize !== undefined && Number.isFinite(initFs) && initFs > 0;
    this._fontSize = this._explicitFontSize ? initFs : 22;
    this._text = '';
    this._remainMs = 0;
  }

  get fontSize() {
    return this._resolveFontSize(this._getScene());
  }

  set fontSize(v) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) {
      this._explicitFontSize = true;
      this._fontSize = n;
      this.markLayoutDirty();
    }
  }

  show(text, durationMs = 1400) {
    this._text = String(text || '');
    this._remainMs = Math.max(100, durationMs);
    this.visible = true;
    this.alpha = 1;
    this.markLayoutDirty();
    return this;
  }

  _resolveFontSize(scene) {
    if (!this._explicitFontSize && scene && scene.app && scene.app.metrics) {
      return scene.app.metrics.bodySize;
    }
    return this._fontSize;
  }

  _measure(ctx) {
    const scene = this._getScene();
    const fam = (scene && scene.app && scene.app.fontFamily) || 'sans-serif';
    const fs = this._resolveFontSize(scene);
    if (ctx) ctx.font = `bold ${fs}px ${fam}`;
    const tw = this._text
      ? (ctx && typeof ctx.measureText === 'function' ? ctx.measureText(this._text).width : this._text.length * fs * 0.7)
      : 0;
    if (!this._explicitWidth) this._width = this._text ? Math.max(140, tw + 44) : 0;
    if (!this._explicitHeight) this._height = this._text ? fs + 28 : 0;
    return { width: this._width, height: this._height };
  }

  _update(dtMs) {
    if (this._remainMs > 0) {
      this._remainMs -= dtMs;
      if (this._remainMs <= 250) this.alpha = Math.max(0, this._remainMs / 250);
      if (this._remainMs <= 0) {
        this._remainMs = 0;
        this.visible = false;
      }
    }
    super._update(dtMs);
  }

  _drawSelf(ctx) {
    if (!this._text) return;
    if (this._layoutDirty || this._width <= 0 || this._height <= 0) this._measure(ctx);
    const scene = this._getScene();
    const fam = (scene && scene.app && scene.app.fontFamily) || 'sans-serif';
    const w = this._width;
    const h = this._height;
    const dx = -w * this._anchor[0];
    const dy = -h * this._anchor[1];
    drawRoundedRectPath(ctx, dx, dy, w, h, h * 0.5);
    if (this.fill) {
      ctx.fillStyle = this.fill;
      ctx.fill();
    }
    if (this.stroke) {
      ctx.strokeStyle = this.stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.font = `bold ${this._resolveFontSize(scene)}px ${fam}`;
    ctx.fillStyle = this.textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this._text, dx + w * 0.5, dy + h * 0.5 + 1);
  }
}
