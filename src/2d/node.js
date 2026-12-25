// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { normalizeInsets, resolveAnchor } from './draw-utils.js';

export class Node2D {
  constructor(props = {}) {
    const uniformScale = props.scale !== undefined ? props.scale : 1;
    this.x = props.x || 0;
    this.y = props.y || 0;
    this._width = props.width || 0;
    this._height = props.height || 0;
    this._explicitWidth = props.width !== undefined && props.width > 0;
    this._explicitHeight = props.height !== undefined && props.height > 0;
    this.scaleX = props.scaleX !== undefined ? props.scaleX : uniformScale;
    this.scaleY = props.scaleY !== undefined ? props.scaleY : uniformScale;
    this.rotation = props.rotation || 0;
    this.alpha = props.alpha !== undefined ? props.alpha : 1;
    this._visible = props.visible !== undefined ? props.visible : true;
    this._anchor = resolveAnchor(props.anchor);
    this._zIndex = props.zIndex || 0;
    this.interactive = props.interactive !== undefined ? props.interactive : false;
    this.hitPadding = props.hitPadding || 0;

    // Layout hints
    this.flex = props.flex || 0;
    this.margin = normalizeInsets(props.margin);
    this.alignSelf = props.alignSelf || 'auto';
    this.minWidth = props.minWidth || 0;
    this.minHeight = props.minHeight || 0;
    this.maxWidth = props.maxWidth || 0;
    this.maxHeight = props.maxHeight || 0;

    this.parent = null;
    this.children = [];
    this._scene = null;
    this._layoutDirty = true;
    this._sortDirty = false;
    this._sortedCache = null;

    this._tapHandlers = [];
    this._downHandlers = [];
    this._upHandlers = [];
    this._dragHandlers = [];
    this._swipeHandlers = [];
    this._swipeThreshold = props.swipeThreshold !== undefined ? props.swipeThreshold : 24;
    this._destroyed = false;
  }

  get width() {
    return this._width;
  }

  set width(v) {
    const next = Number(v) || 0;
    this._explicitWidth = next > 0;
    if (this._width !== next) {
      this._width = next;
      this.markLayoutDirty();
    }
  }

  get height() {
    return this._height;
  }

  set height(v) {
    const next = Number(v) || 0;
    this._explicitHeight = next > 0;
    if (this._height !== next) {
      this._height = next;
      this.markLayoutDirty();
    }
  }

  get visible() {
    return this._visible;
  }

  set visible(v) {
    const next = Boolean(v);
    if (this._visible !== next) {
      this._visible = next;
      if (this.parent) this.parent.markLayoutDirty();
    }
  }

  get anchor() {
    return this._anchor;
  }

  set anchor(v) {
    this._anchor = resolveAnchor(v);
    if (this.parent) this.parent.markLayoutDirty();
  }

  get zIndex() {
    return this._zIndex;
  }

  set zIndex(v) {
    const next = Number(v) || 0;
    if (this._zIndex !== next) {
      this._zIndex = next;
      if (this.parent) this.parent._sortDirty = true;
    }
  }

  setScale(sx, sy = sx) {
    this.scaleX = sx;
    this.scaleY = sy;
    return this;
  }

  _setLayoutSize(w, h) {
    this._width = Math.max(0, w);
    this._height = Math.max(0, h);
  }

  _getScene() {
    let cur = this;
    while (cur) {
      if (cur._scene) return cur._scene;
      if (cur._isScene) return cur;
      cur = cur.parent;
    }
    return null;
  }

  markLayoutDirty() {
    this._layoutDirty = true;
    if (this.parent && !this.parent._layoutDirty) {
      this.parent.markLayoutDirty();
    }
  }

  markSubtreeLayoutDirty() {
    this._layoutDirty = true;
    for (let i = 0; i < this.children.length; i++) {
      this.children[i].markSubtreeLayoutDirty();
    }
  }

  add(...nodes) {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!node || node === this) continue;
      if (node.parent) node.remove();
      node.parent = this;
      this.children.push(node);
    }
    this._sortDirty = true;
    this.markLayoutDirty();
    return this;
  }

  remove() {
    if (!this.parent) return this;
    const p = this.parent;
    const idx = p.children.indexOf(this);
    if (idx !== -1) p.children.splice(idx, 1);
    this.parent = null;
    p._sortDirty = true;
    p.markLayoutDirty();
    return this;
  }

  clear() {
    for (let i = 0; i < this.children.length; i++) {
      this.children[i].parent = null;
    }
    this.children.length = 0;
    this._sortedCache = null;
    this._sortDirty = false;
    this.markLayoutDirty();
    return this;
  }

  onTap(fn) {
    if (typeof fn === 'function') {
      this.interactive = true;
      this._tapHandlers.push(fn);
    }
    return this;
  }

  onPointerDown(fn) {
    if (typeof fn === 'function') {
      this.interactive = true;
      this._downHandlers.push(fn);
    }
    return this;
  }

  onPointerUp(fn) {
    if (typeof fn === 'function') {
      this.interactive = true;
      this._upHandlers.push(fn);
    }
    return this;
  }

  onDrag(fn) {
    if (typeof fn === 'function') {
      this.interactive = true;
      this._dragHandlers.push(fn);
    }
    return this;
  }

  onSwipe(fn, threshold) {
    if (typeof fn === 'function') {
      this.interactive = true;
      if (threshold !== undefined) this._swipeThreshold = threshold;
      this._swipeHandlers.push(fn);
    }
    return this;
  }

  // Transform a point from parent space into this node's local space
  parentToLocal(px, py) {
    let dx = px - this.x;
    let dy = py - this.y;
    if (this.rotation !== 0) {
      const cos = Math.cos(-this.rotation);
      const sin = Math.sin(-this.rotation);
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;
      dx = rx;
      dy = ry;
    }
    const sx = this.scaleX || 1;
    const sy = this.scaleY || 1;
    return { x: dx / sx, y: dy / sy };
  }

  localToGlobal(lx = 0, ly = 0) {
    let x = lx;
    let y = ly;
    let cur = this;
    while (cur && !cur._isScene) {
      x *= cur.scaleX || 1;
      y *= cur.scaleY || 1;
      if (cur.rotation !== 0) {
        const cos = Math.cos(cur.rotation);
        const sin = Math.sin(cur.rotation);
        const rx = x * cos - y * sin;
        const ry = x * sin + y * cos;
        x = rx;
        y = ry;
      }
      x += cur.x;
      y += cur.y;
      cur = cur.parent;
    }
    return { x, y };
  }

  getGlobalPosition() {
    return this.localToGlobal(0, 0);
  }

  containsLocalPoint(lx, ly) {
    if (this._width <= 0 || this._height <= 0) return false;
    const pad = this.hitPadding || 0;
    const minX = -this._width * this._anchor[0] - pad;
    const minY = -this._height * this._anchor[1] - pad;
    return (
      lx >= minX &&
      lx <= minX + this._width + pad * 2 &&
      ly >= minY &&
      ly <= minY + this._height + pad * 2
    );
  }

  _hitTest(parentX, parentY) {
    if (!this._visible || this.alpha <= 0) return null;
    const local = this.parentToLocal(parentX, parentY);

    // Traverse children top-to-bottom (reverse paint order)
    if (this.children.length > 0) {
      const sorted = this._sortedChildren();
      for (let i = sorted.length - 1; i >= 0; i--) {
        const hit = sorted[i]._hitTest(local.x, local.y);
        if (hit) return hit;
      }
    }

    if (this.interactive && this.containsLocalPoint(local.x, local.y)) {
      return { node: this, localX: local.x, localY: local.y };
    }
    return null;
  }

  _sortedChildren() {
    if (this.children.length <= 1) {
      this._sortDirty = false;
      this._sortedCache = null;
      return this.children;
    }
    if (!this._sortDirty && this._sortedCache) {
      return this._sortedCache;
    }
    let needsSort = false;
    for (let i = 1; i < this.children.length; i++) {
      if (this.children[i]._zIndex < this.children[i - 1]._zIndex) {
        needsSort = true;
        break;
      }
    }
    this._sortDirty = false;
    this._sortedCache = needsSort
      ? this.children.slice().sort((a, b) => a._zIndex - b._zIndex)
      : null;
    return this._sortedCache || this.children;
  }

  _measure(_ctx, _maxWidth) {
    return { width: this._width, height: this._height };
  }

  _layout(_ctx, _safeLayout) {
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

  updateLayout(ctx = null, safeLayout = null) {
    const scene = this._getScene();
    const resolvedCtx = ctx || (scene && scene.app && scene.app.ctx) || null;
    const resolvedLayout = safeLayout || (scene && scene.app && scene.app.layout) || null;
    this._syncLayout(resolvedCtx, resolvedLayout);
    return this;
  }

  _update(dtMs) {
    if (typeof this.onUpdate === 'function') {
      this.onUpdate(dtMs);
    }
    for (let i = 0; i < this.children.length; i++) {
      this.children[i]._update(dtMs);
    }
  }

  _drawSelf(_ctx) {
    // Overridden by subclasses
  }

  _renderNode(ctx) {
    if (!this._visible || this.alpha <= 0) return;

    ctx.save();
    if (this.x !== 0 || this.y !== 0) ctx.translate(this.x, this.y);
    if (this.rotation !== 0) ctx.rotate(this.rotation);
    if (this.scaleX !== 1 || this.scaleY !== 1) ctx.scale(this.scaleX, this.scaleY);
    if (this.alpha < 1) ctx.globalAlpha *= this.alpha;

    this._drawSelf(ctx);

    if (this.children.length > 0) {
      const sorted = this._sortedChildren();
      for (let i = 0; i < sorted.length; i++) {
        sorted[i]._renderNode(ctx);
      }
    }
    ctx.restore();
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    const scene = this._getScene();
    if (scene && scene.tweens) {
      scene.tweens.killOf(this);
    }
    this.remove();
    for (let i = this.children.length - 1; i >= 0; i--) {
      this.children[i].destroy();
    }
    this.children.length = 0;
    this._sortedCache = null;
    this._tapHandlers.length = 0;
    this._downHandlers.length = 0;
    this._upHandlers.length = 0;
    this._dragHandlers.length = 0;
    this._swipeHandlers.length = 0;
  }
}
