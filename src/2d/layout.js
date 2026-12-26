// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { drawBoxSurface, normalizeInsets } from './draw-utils.js';
import { Node2D } from './node.js';

function alignOffset(mode, available, size) {
  if (mode === 'center') return (available - size) * 0.5;
  if (mode === 'end') return available - size;
  return 0;
}

function clampSize(val, minV, maxV) {
  let out = Math.max(0, val);
  if (minV > 0 && out < minV) out = minV;
  if (maxV > 0 && out > maxV) out = maxV;
  return out;
}

function placeChild(child, slotLeft, slotTop) {
  child.x = slotLeft + child._width * child._anchor[0];
  child.y = slotTop + child._height * child._anchor[1];
}

export class LayoutNode extends Node2D {
  constructor(props = {}) {
    super(props);
    this._isLayout = true;
    this._padding = normalizeInsets(props.padding);
    this.fill = props.fill || null;
    this.stroke = props.stroke || null;
    this.strokeWidth = props.strokeWidth !== undefined ? props.strokeWidth : 2;
    this.radius = props.radius || 0;
    this.shadowColor = props.shadowColor || null;
    this.shadowBlur = props.shadowBlur || 0;
    this.shadowOffsetX = props.shadowOffsetX || 0;
    this.gloss = props.gloss !== undefined ? props.gloss : false;
    this.dash = props.dash || null;
    this.depth = props.depth || 0;
    this.depthColor = props.depthColor || null;
    this.shadowOffsetY = props.shadowOffsetY || 0;
  }

  get padding() {
    return this._padding;
  }

  set padding(v) {
    this._padding = normalizeInsets(v);
    this.markLayoutDirty();
  }

  _visibleChildren() {
    const out = [];
    for (let i = 0; i < this.children.length; i++) {
      if (this.children[i]._visible) out.push(this.children[i]);
    }
    return out;
  }

  _drawSelf(ctx) {
    if (!this.fill && !this.stroke) return;
    const dx = -this._width * this._anchor[0];
    const dy = -this._height * this._anchor[1];
    drawBoxSurface(ctx, dx, dy, this._width, this._height, this);
  }
}

export class Stack2D extends LayoutNode {
  constructor(props = {}) {
    super(props);
    this._direction = props.direction || 'column';
    this._gap = props.gap || 0;
    this._align = props.align || 'center';
    this._justify = props.justify || 'start';
  }

  get direction() {
    return this._direction;
  }

  set direction(v) {
    if (this._direction !== v) {
      this._direction = v;
      this.markLayoutDirty();
    }
  }

  get gap() {
    return this._gap;
  }

  set gap(v) {
    const next = Number(v) || 0;
    if (this._gap !== next) {
      this._gap = next;
      this.markLayoutDirty();
    }
  }

  get align() {
    return this._align;
  }

  set align(v) {
    if (this._align !== v) {
      this._align = v;
      this.markLayoutDirty();
    }
  }

  get justify() {
    return this._justify;
  }

  set justify(v) {
    if (this._justify !== v) {
      this._justify = v;
      this.markLayoutDirty();
    }
  }

  _measure(ctx, maxWidth = 0) {
    const [pt, pr, pb, pl] = this._padding;
    const items = this._visibleChildren();
    const limitW = this._explicitWidth
      ? this._width
      : (maxWidth > 0 ? maxWidth : (this.maxWidth > 0 ? this.maxWidth : 0));
    const innerLimitW = limitW > 0 ? Math.max(0, limitW - pl - pr) : 0;

    if (items.length === 0) {
      if (!this._explicitWidth) this._width = clampSize(pl + pr, this.minWidth, this.maxWidth);
      if (!this._explicitHeight) this._height = clampSize(pt + pb, this.minHeight, this.maxHeight);
      return { width: this._width, height: this._height };
    }

    const dir = this._direction;
    let contentW = 0;
    let contentH = 0;

    for (let i = 0; i < items.length; i++) {
      const child = items[i];
      const [mt, mr, mb, ml] = child.margin;
      const childLimitW = dir !== 'row' && innerLimitW > 0 ? Math.max(0, innerLimitW - ml - mr) : 0;
      child._measure(ctx, childLimitW);
      const cw = child._width + ml + mr;
      const ch = child._height + mt + mb;

      if (dir === 'row') {
        contentW += cw;
        if (ch > contentH) contentH = ch;
      } else if (dir === 'overlay') {
        if (cw > contentW) contentW = cw;
        if (ch > contentH) contentH = ch;
      } else {
        if (cw > contentW) contentW = cw;
        contentH += ch;
      }
    }

    const totalGap = this._gap * Math.max(0, items.length - 1);
    if (dir === 'row') contentW += totalGap;
    else if (dir === 'column') contentH += totalGap;

    if (!this._explicitWidth) {
      this._width = clampSize(contentW + pl + pr, this.minWidth, this.maxWidth);
    }
    if (!this._explicitHeight) {
      this._height = clampSize(contentH + pt + pb, this.minHeight, this.maxHeight);
    }
    return { width: this._width, height: this._height };
  }

  _layout(ctx, safeLayout) {
    const [pt, pr, pb, pl] = this._padding;
    const items = this._visibleChildren();
    const ox = -this._width * this._anchor[0];
    const oy = -this._height * this._anchor[1];
    const innerW = Math.max(0, this._width - pl - pr);
    const innerH = Math.max(0, this._height - pt - pb);

    if (items.length === 0) {
      this._layoutDirty = false;
      return;
    }

    const dir = this._direction;

    if (dir === 'overlay') {
      for (let i = 0; i < items.length; i++) {
        const child = items[i];
        const [mt, mr, mb, ml] = child.margin;
        const availW = Math.max(0, innerW - ml - mr);
        const availH = Math.max(0, innerH - mt - mb);
        const alignH = child.alignSelf !== 'auto' ? child.alignSelf : this._align;
        const alignV = this._justify;

        child._measure(ctx, availW);
        if (alignH === 'stretch' || child.flex > 0) {
          child._setLayoutSize(clampSize(availW, child.minWidth, child.maxWidth), child._height);
          child._measure(ctx, child._width);
        }
        if (alignV === 'stretch' || child.flex > 0) {
          child._setLayoutSize(child._width, clampSize(availH, child.minHeight, child.maxHeight));
        }
        child._layout(ctx, safeLayout);

        const slotX = ox + pl + ml + alignOffset(alignH === 'stretch' ? 'start' : alignH, availW, child._width);
        const slotY = oy + pt + mt + alignOffset(alignV === 'stretch' ? 'start' : alignV, availH, child._height);
        placeChild(child, slotX, slotY);
      }
      this._layoutDirty = false;
      return;
    }

    const isRow = dir === 'row';
    const totalGap = this._gap * Math.max(0, items.length - 1);
    let fixedMain = totalGap;
    let totalFlex = 0;

    for (let i = 0; i < items.length; i++) {
      const child = items[i];
      const [mt, mr, mb, ml] = child.margin;
      if (child.flex > 0) {
        totalFlex += child.flex;
        fixedMain += isRow ? ml + mr : mt + mb;
      } else {
        const availW = isRow ? 0 : Math.max(0, innerW - ml - mr);
        child._measure(ctx, availW);
        fixedMain += isRow ? child._width + ml + mr : child._height + mt + mb;
      }
    }

    const mainSpace = isRow ? innerW : innerH;
    const remaining = Math.max(0, mainSpace - fixedMain);

    // Apply flex & cross-axis stretch sizing
    let usedMain = totalGap;
    for (let i = 0; i < items.length; i++) {
      const child = items[i];
      const [mt, mr, mb, ml] = child.margin;
      const crossAlign = child.alignSelf !== 'auto' ? child.alignSelf : this._align;

      if (child.flex > 0) {
        const alloc = totalFlex > 0 ? (remaining * child.flex) / totalFlex : 0;
        if (isRow) {
          const w = clampSize(alloc, child.minWidth, child.maxWidth);
          const h = crossAlign === 'stretch'
            ? clampSize(innerH - mt - mb, child.minHeight, child.maxHeight)
            : child._measure(ctx, w).height;
          child._setLayoutSize(w, h);
        } else {
          const w = crossAlign === 'stretch'
            ? clampSize(innerW - ml - mr, child.minWidth, child.maxWidth)
            : child._measure(ctx, Math.max(0, innerW - ml - mr)).width;
          const h = clampSize(alloc, child.minHeight, child.maxHeight);
          child._setLayoutSize(w, h);
        }
      } else if (crossAlign === 'stretch') {
        if (isRow) {
          const h = clampSize(innerH - mt - mb, child.minHeight, child.maxHeight);
          child._setLayoutSize(child._width, h);
        } else {
          const w = clampSize(innerW - ml - mr, child.minWidth, child.maxWidth);
          child._setLayoutSize(w, child._height);
          // Re-measure wrapped text if width changed
          if (child._textDirty !== undefined && child._wrap) {
            child._measure(ctx, w);
            child._setLayoutSize(w, child._height);
          }
        }
      }

      child._layout(ctx, safeLayout);

      usedMain += isRow ? child._width + ml + mr : child._height + mt + mb;
    }

    // Main-axis justification
    const freeSpace = Math.max(0, mainSpace - usedMain);
    let cursor = isRow ? ox + pl : oy + pt;
    let stepGap = this._gap;

    if (this._justify === 'center') {
      cursor += freeSpace * 0.5;
    } else if (this._justify === 'end') {
      cursor += freeSpace;
    } else if (this._justify === 'space-between' && items.length > 1) {
      stepGap = this._gap + freeSpace / (items.length - 1);
    } else if (this._justify === 'space-around' && items.length > 0) {
      const slotExtra = freeSpace / items.length;
      cursor += slotExtra * 0.5;
      stepGap = this._gap + slotExtra;
    }

    for (let i = 0; i < items.length; i++) {
      const child = items[i];
      const [mt, mr, mb, ml] = child.margin;
      const crossAlign = child.alignSelf !== 'auto' ? child.alignSelf : this._align;

      if (isRow) {
        const crossAvail = Math.max(0, innerH - mt - mb);
        const slotX = cursor + ml;
        const slotY = oy + pt + mt + alignOffset(crossAlign === 'stretch' ? 'start' : crossAlign, crossAvail, child._height);
        placeChild(child, slotX, slotY);
        cursor += child._width + ml + mr + stepGap;
      } else {
        const crossAvail = Math.max(0, innerW - ml - mr);
        const slotX = ox + pl + ml + alignOffset(crossAlign === 'stretch' ? 'start' : crossAlign, crossAvail, child._width);
        const slotY = cursor + mt;
        placeChild(child, slotX, slotY);
        cursor += child._height + mt + mb + stepGap;
      }
    }

    this._layoutDirty = false;
  }

  _syncLayout(ctx, safeLayout) {
    if (this._layoutDirty) {
      this._measure(ctx);
      this._layout(ctx, safeLayout);
      this._layoutDirty = false;
    }
    for (let i = 0; i < this.children.length; i++) {
      const child = this.children[i];
      if (child._visible) {
        child._syncLayout(ctx, safeLayout);
      }
    }
  }
}

export class Grid2D extends LayoutNode {
  constructor(props = {}) {
    super(props);
    this._columns = Math.max(1, Math.floor(props.columns || 2));
    this._colGap = props.colGap !== undefined ? props.colGap : (props.gap || 0);
    this._rowGap = props.rowGap !== undefined ? props.rowGap : (props.gap || 0);
    this.cellWidth = props.cellWidth || 0;
    this.cellHeight = props.cellHeight || 0;
    this.align = props.align || 'stretch';
    this.justify = props.justify || 'stretch';
  }

  get columns() {
    return this._columns;
  }

  set columns(v) {
    const next = Math.max(1, Math.floor(v || 1));
    if (this._columns !== next) {
      this._columns = next;
      this.markLayoutDirty();
    }
  }

  get colGap() {
    return this._colGap;
  }

  set colGap(v) {
    const next = Number(v) || 0;
    if (this._colGap !== next) {
      this._colGap = next;
      this.markLayoutDirty();
    }
  }

  get rowGap() {
    return this._rowGap;
  }

  set rowGap(v) {
    const next = Number(v) || 0;
    if (this._rowGap !== next) {
      this._rowGap = next;
      this.markLayoutDirty();
    }
  }

  _computeGrid(ctx, targetW = 0) {
    const [pt, pr, pb, pl] = this._padding;
    const items = this._visibleChildren();
    const cols = this._columns;
    const rows = Math.ceil(items.length / cols);

    const colWidths = new Array(cols).fill(0);
    const rowHeights = new Array(rows).fill(0);

    const knownW = targetW > 0 ? targetW : (this._explicitWidth ? this._width : 0);
    const equalColW =
      this.cellWidth > 0
        ? this.cellWidth
        : knownW > 0
          ? Math.max(0, (knownW - pl - pr - this._colGap * (cols - 1)) / cols)
          : 0;

    if (equalColW > 0) {
      colWidths.fill(equalColW);
    }

    for (let i = 0; i < items.length; i++) {
      const child = items[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const [mt, mr, mb, ml] = child.margin;
      const cwConstraint = equalColW > 0 ? Math.max(0, equalColW - ml - mr) : 0;
      child._measure(ctx, cwConstraint);
      if (equalColW <= 0) {
        colWidths[col] = Math.max(colWidths[col], child._width + ml + mr);
      }
      const rh = this.cellHeight > 0 ? this.cellHeight : child._height + mt + mb;
      rowHeights[row] = Math.max(rowHeights[row], rh);
    }

    let contentW = this._colGap * Math.max(0, cols - 1);
    for (let c = 0; c < cols; c++) contentW += colWidths[c];
    let contentH = this._rowGap * Math.max(0, rows - 1);
    for (let r = 0; r < rows; r++) contentH += rowHeights[r];

    return { items, cols, rows, colWidths, rowHeights, contentW, contentH, pt, pr, pb, pl };
  }

  _measure(ctx, maxWidth = 0) {
    const g = this._computeGrid(ctx, maxWidth);
    if (!this._explicitWidth) {
      this._width = clampSize(g.contentW + g.pl + g.pr, this.minWidth, this.maxWidth);
    }
    if (!this._explicitHeight) {
      this._height = clampSize(g.contentH + g.pt + g.pb, this.minHeight, this.maxHeight);
    }
    return { width: this._width, height: this._height };
  }

  _layout(ctx, safeLayout) {
    const g = this._computeGrid(ctx, this._width);
    if (!this._explicitHeight) {
      this._height = clampSize(g.contentH + g.pt + g.pb, this.minHeight, this.maxHeight);
    }
    const ox = -this._width * this._anchor[0];
    const oy = -this._height * this._anchor[1];

    const colOffsets = new Array(g.cols);
    let xAcc = ox + g.pl;
    for (let c = 0; c < g.cols; c++) {
      colOffsets[c] = xAcc;
      xAcc += g.colWidths[c] + this._colGap;
    }

    const rowOffsets = new Array(g.rows);
    let yAcc = oy + g.pt;
    for (let r = 0; r < g.rows; r++) {
      rowOffsets[r] = yAcc;
      yAcc += g.rowHeights[r] + this._rowGap;
    }

    for (let i = 0; i < g.items.length; i++) {
      const child = g.items[i];
      const col = i % g.cols;
      const row = Math.floor(i / g.cols);
      const [mt, mr, mb, ml] = child.margin;
      const availW = Math.max(0, g.colWidths[col] - ml - mr);
      const availH = Math.max(0, g.rowHeights[row] - mt - mb);

      if (this.justify === 'stretch') {
        child._setLayoutSize(clampSize(availW, child.minWidth, child.maxWidth), child._height);
      }
      if (this.align === 'stretch') {
        child._setLayoutSize(child._width, clampSize(availH, child.minHeight, child.maxHeight));
      }
      child._layout(ctx, safeLayout);

      const slotX = colOffsets[col] + ml + alignOffset(this.justify === 'stretch' ? 'start' : this.justify, availW, child._width);
      const slotY = rowOffsets[row] + mt + alignOffset(this.align === 'stretch' ? 'start' : this.align, availH, child._height);
      placeChild(child, slotX, slotY);
    }

    this._layoutDirty = false;
  }

  _syncLayout(ctx, safeLayout) {
    if (this._layoutDirty) {
      this._measure(ctx);
      this._layout(ctx, safeLayout);
      this._layoutDirty = false;
    }
    for (let i = 0; i < this.children.length; i++) {
      const child = this.children[i];
      if (child._visible) {
        child._syncLayout(ctx, safeLayout);
      }
    }
  }
}

export class SafeBox2D extends Stack2D {
  constructor(props = {}) {
    super({
      align: 'stretch',
      ...props,
    });
    this.mode = props.mode || 'safe'; // 'safe' | 'centeredBand' | 'viewport' | 'design'
    this.bandY = props.bandY !== undefined ? props.bandY : null;
    this.bandHeight = props.bandHeight !== undefined ? props.bandHeight : null;
    this.avoidPadding = props.avoidPadding !== undefined ? props.avoidPadding : 12;
  }

  _resolveSafeRect(safeLayout) {
    if (!safeLayout) {
      return { left: 0, top: 0, width: this._width || 720, height: this._height || 1560 };
    }
    if (this.mode === 'viewport') {
      return safeLayout.getViewportDesignRect();
    }
    if (this.mode === 'design') {
      return { left: 0, top: 0, width: safeLayout.designWidth, height: safeLayout.designHeight };
    }
    if (this.mode === 'centeredBand') {
      const safe = safeLayout.getSafeRect();
      const y = this.bandY !== null ? this.bandY : safe.top;
      const h = this.bandHeight !== null ? this.bandHeight : safe.height;
      return safeLayout.centeredBand(y, h, this.avoidPadding);
    }
    return safeLayout.getSafeRect();
  }

  _syncLayout(ctx, safeLayout) {
    const resolvedLayout = safeLayout || (this._getScene() && this._getScene().app && this._getScene().app.layout) || null;
    if (resolvedLayout) {
      const rect = this._resolveSafeRect(resolvedLayout);
      const nextX = rect.left + rect.width * this._anchor[0];
      const nextY = rect.top + rect.height * this._anchor[1];
      if (
        this._layoutDirty ||
        Math.abs(this.x - nextX) > 0.01 ||
        Math.abs(this.y - nextY) > 0.01 ||
        Math.abs(this._width - rect.width) > 0.01 ||
        Math.abs(this._height - rect.height) > 0.01
      ) {
        this.x = nextX;
        this.y = nextY;
        this._explicitWidth = true;
        this._explicitHeight = true;
        this._setLayoutSize(rect.width, rect.height);
        this._layout(ctx, resolvedLayout);
      }
    } else if (this._layoutDirty) {
      this._measure(ctx);
      this._layout(ctx, null);
    }
    for (let i = 0; i < this.children.length; i++) {
      const child = this.children[i];
      if (child._visible) {
        child._syncLayout(ctx, resolvedLayout);
      }
    }
  }
}
