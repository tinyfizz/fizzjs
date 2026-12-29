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

function measureChild(ctx, child, width, stretch) {
  if (stretch) width = clampSize(width, child.minWidth, child.maxWidth);
  if (stretch && child._explicitWidth) child._setLayoutSize(width, child._height);
  child._measure(ctx, width, stretch);
  return stretch ? width : child._width;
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

  _visibleChildren() {
    return this.children.filter((child) => child._visible);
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

  _alignOf(child) {
    return child.alignSelf === 'auto' ? this._align : child.alignSelf;
  }

  _measure(ctx, maxWidth = 0, assigned = false) {
    return this._measureStack(ctx, maxWidth, assigned);
  }

  _measureStack(ctx, maxWidth, assigned) {
    const [pt, pr, pb, pl] = this._padding;
    const items = this._visibleChildren();
    const dir = this._direction;
    const row = dir === 'row';
    const fixed = assigned || this._explicitWidth;
    const innerW = Math.max(0, (this._explicitWidth ? this._width : maxWidth || this.maxWidth) - pl - pr);
    const gap = this._gap * Math.max(0, items.length - 1);
    let contentW = row ? gap : 0;
    let contentH = dir === 'column' ? gap : 0;
    let flex = 0;

    for (const child of items) {
      const [mt, mr, mb, ml] = child.margin;
      if (row && fixed && child.flex > 0) {
        flex += child.flex;
        contentW += ml + mr;
        continue;
      }
      const stretch = this._alignOf(child) === 'stretch' || (dir === 'overlay' && child.flex > 0);
      measureChild(ctx, child, row ? 0 : Math.max(0, innerW - ml - mr), !row && fixed && stretch);
      const cw = child._width + ml + mr;
      const ch = child._height + mt + mb;
      contentW = row ? contentW + cw : Math.max(contentW, cw);
      contentH = dir === 'column' ? contentH + ch : Math.max(contentH, ch);
    }

    if (flex) {
      const unit = Math.max(0, innerW - contentW) / flex;
      for (const child of items) {
        if (!(child.flex > 0)) continue;
        measureChild(ctx, child, unit * child.flex, true);
        const [mt, , mb] = child.margin;
        contentH = Math.max(contentH, child._height + mt + mb);
      }
    }
    if (!this._explicitWidth) {
      const natural = contentW + pl + pr;
      this._width = assigned ? maxWidth : clampSize(natural, this.minWidth, this.maxWidth);
      if (!assigned && this._width !== natural) return this._measureStack(ctx, this._width, true);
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

    const dir = this._direction;

    if (dir === 'overlay') {
      for (const child of items) {
        const [mt, mr, mb, ml] = child.margin;
        const availW = Math.max(0, innerW - ml - mr);
        const availH = Math.max(0, innerH - mt - mb);
        const alignH = this._alignOf(child);
        const alignV = this._justify;

        const w = measureChild(ctx, child, availW, alignH === 'stretch' || child.flex > 0);
        child._setLayoutSize(w, alignV === 'stretch' || child.flex > 0
          ? clampSize(availH, child.minHeight, child.maxHeight) : child._height);
        child._layout(ctx, safeLayout);

        const slotX = ox + pl + ml + alignOffset(alignH, availW, child._width);
        const slotY = oy + pt + mt + alignOffset(alignV, availH, child._height);
        placeChild(child, slotX, slotY);
      }
      this._layoutDirty = false;
      return;
    }

    const isRow = dir === 'row';
    const totalGap = this._gap * Math.max(0, items.length - 1);
    let fixedMain = totalGap;
    let totalFlex = 0;

    for (const child of items) {
      const [mt, mr, mb, ml] = child.margin;
      if (child.flex > 0) {
        totalFlex += child.flex;
        fixedMain += isRow ? ml + mr : mt + mb;
      } else {
        const w = measureChild(ctx, child, isRow ? 0 : Math.max(0, innerW - ml - mr),
          !isRow && this._alignOf(child) === 'stretch');
        if (!isRow) child._setLayoutSize(w, child._height);
        fixedMain += isRow ? child._width + ml + mr : child._height + mt + mb;
      }
    }

    const mainSpace = isRow ? innerW : innerH;
    const remaining = Math.max(0, mainSpace - fixedMain);

    let usedMain = totalGap;
    for (const child of items) {
      const [mt, mr, mb, ml] = child.margin;
      const stretch = this._alignOf(child) === 'stretch';
      const flex = child.flex > 0;
      const alloc = flex ? remaining * child.flex / totalFlex : 0;
      const w = flex ? measureChild(ctx, child, isRow ? alloc : Math.max(0, innerW - ml - mr), isRow || stretch)
        : child._width;
      if (flex || (isRow && stretch)) {
        child._setLayoutSize(w, (isRow ? stretch : flex)
          ? clampSize(isRow ? innerH - mt - mb : alloc, child.minHeight, child.maxHeight)
          : child._height);
      }

      child._layout(ctx, safeLayout);

      usedMain += isRow ? child._width + ml + mr : child._height + mt + mb;
    }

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

    for (const child of items) {
      const [mt, mr, mb, ml] = child.margin;
      const crossAlign = this._alignOf(child);

      if (isRow) {
        const crossAvail = Math.max(0, innerH - mt - mb);
        const slotX = cursor + ml;
        const slotY = oy + pt + mt + alignOffset(crossAlign, crossAvail, child._height);
        placeChild(child, slotX, slotY);
        cursor += child._width + ml + mr + stepGap;
      } else {
        const crossAvail = Math.max(0, innerW - ml - mr);
        const slotX = ox + pl + ml + alignOffset(crossAlign, crossAvail, child._width);
        const slotY = cursor + mt;
        placeChild(child, slotX, slotY);
        cursor += child._height + mt + mb + stepGap;
      }
    }

    this._layoutDirty = false;
  }
}

function gridOffsets(sizes, start, gap) {
  const offsets = [];
  for (const size of sizes) {
    offsets.push(start);
    start += size + gap;
  }
  return offsets;
}

export class Grid2D extends LayoutNode {
  constructor(props = {}) {
    super(props);
    this._columns = Number.isFinite(props.columns) ? Math.max(1, Math.floor(props.columns || 2)) : 2;
    this._colGap = props.colGap !== undefined ? props.colGap : (props.gap || 0);
    this._rowGap = props.rowGap !== undefined ? props.rowGap : (props.gap || 0);
    this._cellWidth = props.cellWidth || 0;
    this._cellHeight = props.cellHeight || 0;
    this._align = props.align || 'stretch';
    this._justify = props.justify || 'stretch';
  }

  get columns() {
    return this._columns;
  }

  set columns(v) {
    if (!Number.isFinite(v)) return;
    const next = Math.max(1, Math.floor(v));
    if (this._columns !== next) {
      this._columns = next;
      this.markLayoutDirty();
    }
  }

  get cellWidth() { return this._cellWidth; }
  set cellWidth(value) {
    if (value === this._cellWidth) return;
    this._cellWidth = value;
    this.markLayoutDirty();
  }

  get cellHeight() { return this._cellHeight; }
  set cellHeight(value) {
    if (value === this._cellHeight) return;
    this._cellHeight = value;
    this.markLayoutDirty();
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

    const rowHeights = new Array(rows).fill(0);

    const knownW = this._explicitWidth ? this._width : targetW;
    const equalColW =
      this.cellWidth > 0
        ? this.cellWidth
        : knownW > 0
          ? Math.max(0, (knownW - pl - pr - this._colGap * (cols - 1)) / cols)
          : 0;

    const colWidths = new Array(cols).fill(equalColW);

    for (let i = 0; i < items.length; i++) {
      const child = items[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const [mt, mr, mb, ml] = child.margin;
      const cwConstraint = equalColW > 0 ? Math.max(0, equalColW - ml - mr) : 0;
      measureChild(ctx, child, cwConstraint, equalColW > 0 && this.justify === 'stretch');
      if (equalColW <= 0) {
        colWidths[col] = Math.max(colWidths[col], child._width + ml + mr);
      }
      const rh = this.cellHeight > 0 ? this.cellHeight : child._height + mt + mb;
      rowHeights[row] = Math.max(rowHeights[row], rh);
    }

    let contentW = this._colGap * Math.max(0, cols - 1);
    for (const width of colWidths) contentW += width;
    let contentH = this._rowGap * Math.max(0, rows - 1);
    for (const height of rowHeights) contentH += height;

    return { items, cols, rows, colWidths, rowHeights, contentW, contentH, pt, pr, pb, pl };
  }

  _measure(ctx, maxWidth = 0) {
    let g = this._computeGrid(ctx, maxWidth);
    if (!this._explicitWidth) {
      const natural = g.contentW + g.pl + g.pr;
      this._width = clampSize(natural, this.minWidth, this.maxWidth);
      if (this._width !== natural) g = this._computeGrid(ctx, this._width);
    }
    this._grid = g;
    if (!this._explicitHeight) {
      this._height = clampSize(g.contentH + g.pt + g.pb, this.minHeight, this.maxHeight);
    }
    return { width: this._width, height: this._height };
  }

  _layout(ctx, safeLayout) {
    const measured = this._grid;
    this._grid = null;
    const g = measured && this._width === measured.contentW + measured.pl + measured.pr
      ? measured : this._computeGrid(ctx, this._width);
    const ox = -this._width * this._anchor[0];
    const oy = -this._height * this._anchor[1];

    const colOffsets = gridOffsets(g.colWidths, ox + g.pl, this._colGap);
    const rowOffsets = gridOffsets(g.rowHeights, oy + g.pt, this._rowGap);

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

      const slotX = colOffsets[col] + ml + alignOffset(this.justify, availW, child._width);
      const slotY = rowOffsets[row] + mt + alignOffset(this.align, availH, child._height);
      placeChild(child, slotX, slotY);
    }

    this._layoutDirty = false;
  }
}

export class SafeBox2D extends Stack2D {
  constructor(props = {}) {
    super({ ...props, align: props.align ?? 'stretch' });
    this.mode = props.mode || 'safe';
    this.bandY = props.bandY ?? null;
    this.bandHeight = props.bandHeight ?? null;
    this.avoidPadding = props.avoidPadding ?? 12;
  }

  _resolveSafeRect(safeLayout) {
    if (this.mode === 'viewport') {
      return safeLayout.getViewportDesignRect();
    }
    if (this.mode === 'design') {
      return { left: 0, top: 0, width: safeLayout.designWidth, height: safeLayout.designHeight };
    }
    if (this.mode === 'centeredBand') {
      const safe = safeLayout.getSafeRect();
      const y = this.bandY ?? safe.top;
      const h = this.bandHeight ?? safe.height;
      return safeLayout.centeredBand(y, h, this.avoidPadding);
    }
    return safeLayout.getSafeRect();
  }

  _syncLayout(ctx, safeLayout) {
    const resolvedLayout = safeLayout || this._getScene()?.app?.layout;
    if (resolvedLayout) {
      const { mode, bandY, bandHeight, avoidPadding } = this;
      const revision = resolvedLayout._revision;
      const cache = this._safe;
      if (revision == null || !cache || cache.layout !== resolvedLayout || cache.revision !== revision ||
          cache.mode !== mode || cache.bandY !== bandY || cache.bandHeight !== bandHeight || cache.avoidPadding !== avoidPadding) {
        this._safe = { layout: resolvedLayout, revision, mode, bandY, bandHeight, avoidPadding,
          rect: this._resolveSafeRect(resolvedLayout) };
      }
      const rect = this._safe.rect;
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
    }
    super._syncLayout(ctx, resolvedLayout);
  }
}
