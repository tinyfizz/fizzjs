// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from './node.js';

function isCjkCode(code) {
  return (
    (code >= 0x2e80 && code <= 0x9fff) ||
    (code >= 0xac00 && code <= 0xd7af) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0x3000 && code <= 0x30ff) ||
    (code >= 0xff00 && code <= 0xffef)
  );
}

function measureStr(ctx, str, fontSize) {
  if (ctx && typeof ctx.measureText === 'function') {
    return ctx.measureText(str).width;
  }
  let w = 0;
  for (let i = 0; i < str.length; i++) {
    w += isCjkCode(str.charCodeAt(i)) ? fontSize : fontSize * 0.56;
  }
  return w;
}

function tokenizeLine(str) {
  const tokens = [];
  let buf = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = str.charCodeAt(i);
    if (ch === ' ' || ch === '\t') {
      if (buf) {
        tokens.push(buf);
        buf = '';
      }
      tokens.push(ch);
    } else if (isCjkCode(code)) {
      if (buf) {
        tokens.push(buf);
        buf = '';
      }
      tokens.push(ch);
    } else {
      buf += ch;
    }
  }
  if (buf) tokens.push(buf);
  return tokens;
}

function wrapParagraph(ctx, paragraph, maxWidth, fontSize) {
  if (!paragraph) return [''];
  if (maxWidth <= 0 || measureStr(ctx, paragraph, fontSize) <= maxWidth) {
    return [paragraph];
  }

  const tokens = tokenizeLine(paragraph);
  const lines = [];
  let current = '';

  const pushLongToken = (tok) => {
    for (let i = 0; i < tok.length; i++) {
      const ch = tok[i];
      const next = current + ch;
      if (current && measureStr(ctx, next, fontSize) > maxWidth) {
        lines.push(current);
        current = ch;
      } else {
        current = next;
      }
    }
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    // Skip leading spaces on a newly wrapped line
    if (!current && (tok === ' ' || tok === '\t')) continue;

    const candidate = current + tok;
    if (measureStr(ctx, candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else if (!current) {
      pushLongToken(tok);
    } else {
      lines.push(current.trimEnd());
      current = '';
      if (tok === ' ' || tok === '\t') continue;
      if (measureStr(ctx, tok, fontSize) <= maxWidth) {
        current = tok;
      } else {
        pushLongToken(tok);
      }
    }
  }

  if (current || lines.length === 0) {
    lines.push(current.trimEnd());
  }
  return lines;
}

export class Text2D extends Node2D {
  constructor(props = {}) {
    super(props);
    this._text = props.text !== undefined ? String(props.text) : '';
    const initFs = Number(props.fontSize);
    this._explicitFontSize = props.fontSize !== undefined && Number.isFinite(initFs) && initFs > 0;
    this._fontSize = this._explicitFontSize ? initFs : 28;
    const initMinFs = Number(props.minFontSize);
    this._minFontSize = props.minFontSize !== undefined && Number.isFinite(initMinFs) && initMinFs > 0 ? initMinFs : 0;
    this._fontFamily = props.fontFamily || '';
    this._fontWeight = props.fontWeight || 'normal';
    this.fill = props.fill || '#ffffff';
    this.stroke = props.stroke || null;
    this.strokeWidth = props.strokeWidth || 0;
    this.align = props.align || 'left';
    this._lineHeight = props.lineHeight !== undefined ? props.lineHeight : 1.25;
    this._wrap = props.wrap !== undefined ? Boolean(props.wrap) : Boolean(props.maxLines > 0);
    this._maxLines = props.maxLines || 0;
    this.ellipsis = props.ellipsis !== undefined ? props.ellipsis : '…';
    this._autoFit = props.autoFit !== undefined ? Boolean(props.autoFit) : !this._wrap;
    this.shadowColor = props.shadowColor || null;
    this.shadowBlur = props.shadowBlur || 0;
    this.shadowOffsetX = props.shadowOffsetX || 0;
    this.shadowOffsetY = props.shadowOffsetY || 0;

    this._lines = [];
    this._computedFontSize = this._fontSize;
    this._lastBaseSize = this._fontSize;
    this._fontSizeVersion = 0;
    this._lastConstraintW = 0;
    this._textDirty = true;
  }

  get text() {
    return this._text;
  }

  set text(v) {
    const next = v !== undefined && v !== null ? String(v) : '';
    if (this._text !== next) {
      this._text = next;
      this._textDirty = true;
      this.markLayoutDirty();
    }
  }

  get fontSize() {
    if (this._explicitFontSize) return this._fontSize;
    const s = this._getScene();
    return (s && s.app && s.app.metrics) ? s.app.metrics.bodySize : this._fontSize;
  }

  set fontSize(v) {
    const next = Number(v) || 16;
    const wasExplicit = this._explicitFontSize;
    this._explicitFontSize = true;
    this._fontSizeVersion += 1;
    if (!wasExplicit || this._fontSize !== next) {
      this._fontSize = next;
      this._textDirty = true;
      this.markLayoutDirty();
    }
  }

  get fontFamily() {
    if (this._fontFamily) return this._fontFamily;
    const s = this._getScene();
    return (s && s.app && s.app.fontFamily) || 'sans-serif';
  }

  set fontFamily(v) {
    const next = v || '';
    if (this._fontFamily !== next) {
      this._fontFamily = next;
      this._textDirty = true;
      this.markLayoutDirty();
    }
  }

  get fontWeight() {
    return this._fontWeight;
  }

  set fontWeight(v) {
    const next = v || 'normal';
    if (this._fontWeight !== next) {
      this._fontWeight = next;
      this._textDirty = true;
      this.markLayoutDirty();
    }
  }

  get lineHeight() {
    return this._lineHeight;
  }

  set lineHeight(v) {
    const next = Number(v) || 1.25;
    if (this._lineHeight !== next) {
      this._lineHeight = next;
      this._textDirty = true;
      this.markLayoutDirty();
    }
  }

  get wrap() {
    return this._wrap;
  }

  set wrap(v) {
    const next = Boolean(v);
    if (this._wrap !== next) {
      this._wrap = next;
      this._textDirty = true;
      this.markLayoutDirty();
    }
  }

  get maxLines() {
    return this._maxLines;
  }

  set maxLines(v) {
    const next = Math.max(0, Number(v) || 0);
    if (this._maxLines !== next) {
      this._maxLines = next;
      this._textDirty = true;
      this.markLayoutDirty();
    }
  }

  get autoFit() {
    return this._autoFit;
  }

  set autoFit(v) {
    const next = Boolean(v);
    if (this._autoFit !== next) {
      this._autoFit = next;
      this._textDirty = true;
      this.markLayoutDirty();
    }
  }

  get maxWidth() {
    return this._maxWidth;
  }

  set maxWidth(v) {
    const next = Math.max(0, Number(v) || 0);
    if (this._maxWidth !== next) {
      this._maxWidth = next;
      this._textDirty = true;
      this.markLayoutDirty();
    }
  }

  get lines() {
    return this._lines;
  }

  _computeMetrics(ctx, constraintW = 0) {
    const effW = constraintW > 0 ? constraintW : this._lastConstraintW;
    const limitW = this.maxWidth > 0
      ? (effW > 0 ? Math.min(this.maxWidth, effW) : this.maxWidth)
      : (this._explicitWidth ? this._width : effW);

    const s = this._getScene();
    const metrics = s && s.app && s.app.metrics ? s.app.metrics : null;
    let size = this._explicitFontSize ? this._fontSize : (metrics ? metrics.bodySize : this._fontSize);
    const baseSize = size;
    const minFloor = Math.min(
      size,
      this._minFontSize > 0 ? this._minFontSize : (metrics ? metrics.minFontSize : 10),
    );
    if (ctx) {
      ctx.font = `${this._fontWeight} ${size}px ${this.fontFamily}`;
    }

    if (!this._text) {
      this._lines = [];
      this._computedFontSize = size;
      this._lastBaseSize = baseSize;
      this._lastConstraintW = constraintW > 0 ? constraintW : 0;
      this._textDirty = false;
      if (!this._explicitWidth) this._width = 0;
      if (!this._explicitHeight) this._height = 0;
      return;
    }

    const paragraphs = this._text.split('\n');
    let lines = [];

    if (this._wrap && limitW > 0) {
      for (let i = 0; i < paragraphs.length; i++) {
        const wrapped = wrapParagraph(ctx, paragraphs[i], limitW, size);
        for (let j = 0; j < wrapped.length; j++) {
          lines.push(wrapped[j]);
        }
      }
      if (this._maxLines > 0 && lines.length > this._maxLines) {
        lines = lines.slice(0, this._maxLines);
        let last = lines[lines.length - 1];
        const ell = this.ellipsis || '';
        while (last.length > 0 && measureStr(ctx, last + ell, size) > limitW) {
          last = last.slice(0, -1);
        }
        lines[lines.length - 1] = last.trimEnd() + ell;
      }
    } else {
      lines = paragraphs;
      if (this._autoFit && limitW > 0) {
        let widest = 0;
        for (let i = 0; i < lines.length; i++) {
          const w = measureStr(ctx, lines[i], size);
          if (w > widest) widest = w;
        }
        if (widest > limitW && widest > 0) {
          size = Math.max(minFloor, Math.floor(size * (limitW / widest)));
          if (ctx) {
            ctx.font = `${this._fontWeight} ${size}px ${this.fontFamily}`;
          }
        }
      }
    }

    let maxLineW = 0;
    for (let i = 0; i < lines.length; i++) {
      const w = measureStr(ctx, lines[i], size);
      if (w > maxLineW) maxLineW = w;
    }

    const linePx = size * this._lineHeight;
    const totalH = Math.max(size, lines.length * linePx);

    this._lines = lines;
    this._computedFontSize = size;
    this._lastBaseSize = baseSize;
    this._lastConstraintW = constraintW > 0 ? constraintW : 0;
    this._textDirty = false;

    if (!this._explicitWidth) {
      this._width = limitW > 0 && this._wrap ? Math.min(limitW, maxLineW) : maxLineW;
    }
    if (!this._explicitHeight) {
      this._height = totalH;
    }
  }

  _measure(ctx, maxWidth = 0) {
    const curBase = this.fontSize;
    if (this._textDirty || this._layoutDirty || maxWidth !== this._lastConstraintW || curBase !== this._lastBaseSize) {
      this._computeMetrics(ctx, maxWidth);
    }
    return { width: this._width, height: this._height };
  }

  _drawSelf(ctx) {
    if (!this._text) return;
    if (this._textDirty || this._lines.length === 0 || this.fontSize !== this._lastBaseSize) {
      this._computeMetrics(ctx, this._lastConstraintW);
    }

    const size = this._computedFontSize;
    const linePx = size * this._lineHeight;
    const w = this._width;
    const h = this._height;
    const boxLeft = -w * this._anchor[0];
    const boxTop = -h * this._anchor[1];

    ctx.font = `${this._fontWeight} ${size}px ${this.fontFamily}`;
    ctx.textAlign = this.align;
    ctx.textBaseline = 'middle';

    let drawX = boxLeft;
    if (this.align === 'center') drawX = boxLeft + w * 0.5;
    else if (this.align === 'right') drawX = boxLeft + w;

    const totalTextH = this._lines.length * linePx;
    const startY = boxTop + (h - totalTextH) * 0.5 + linePx * 0.5;

    const hasShadow = Boolean(this.shadowColor);
    if (hasShadow) ctx.save();
    try {
      if (hasShadow) {
        ctx.shadowColor = this.shadowColor;
        ctx.shadowBlur = this.shadowBlur;
        ctx.shadowOffsetX = this.shadowOffsetX;
        ctx.shadowOffsetY = this.shadowOffsetY;
      }

      for (let i = 0; i < this._lines.length; i++) {
        const line = this._lines[i];
        const y = startY + i * linePx;
        if (this.stroke && this.strokeWidth > 0) {
          ctx.lineJoin = 'round';
          ctx.lineWidth = this.strokeWidth;
          ctx.strokeStyle = this.stroke;
          ctx.strokeText(line, drawX, y);
        }
        ctx.fillStyle = this.fill;
        ctx.fillText(line, drawX, y);
      }
    } finally {
      if (hasShadow) ctx.restore();
    }
  }
}
