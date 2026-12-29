// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createScope, finish } from '../core/scope.js';
import { normalizeInsets, resolveAnchor } from './draw-utils.js';

export class Node2D {
  constructor(props = {}) {
    const uniformScale = props.scale ?? 1;
    this.x = props.x || 0;
    this.y = props.y || 0;
    this._width = props.width || 0;
    this._height = props.height || 0;
    this._explicitWidth = this._width > 0;
    this._explicitHeight = this._height > 0;
    this.scaleX = props.scaleX ?? uniformScale;
    this.scaleY = props.scaleY ?? uniformScale;
    this.rotation = props.rotation || 0;
    this.alpha = props.alpha ?? 1;
    this.blendMode = props.blendMode === 'lighter' ? 'lighter' : null;
    this._visible = props.visible ?? true;
    this._anchor = resolveAnchor(props.anchor);
    this._zIndex = props.zIndex || 0;
    this.interactive = props.interactive ?? false;
    this._explicitInteractive = Boolean(props.interactive);
    this.hitPadding = props.hitPadding || 0;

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
    this._updateCache = null;

    this._tapHandlers = [];
    this._downHandlers = [];
    this._upHandlers = [];
    this._dragHandlers = [];
    this._swipeHandlers = [];
    this._swipeThreshold = props.swipeThreshold ?? 24;
    this._destroyed = false;
    this._scope = null;
  }

  get destroyed() {
    return this._destroyed;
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
      if (!next) {
        const sc = this._getScene();
        sc?._cancelPointersForNode(this);
      }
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

  _checkChild(node) {
    for (let p = this; p; p = p.parent) {
      if (p === node) throw new Error('Node cycle');
    }
    const from = node.parent && node._getScene()?.app;
    const to = from && this._getScene()?.app;
    if (node._scene || node._isScene || (to && from !== to)) {
      throw new Error('Detach from the current scene first');
    }
  }

  _childrenChanged() {
    this._sortDirty = true;
    this._sortedCache = this._updateCache = null;
    this.markLayoutDirty();
  }

  add(...nodes) {
    if (this.destroyed) return this;
    if (nodes.length > 1) for (const node of nodes) if (node && !node.destroyed) this._checkChild(node);
    for (const node of nodes) {
      if (!node || node.destroyed || this.destroyed) continue;
      this._checkChild(node);
      if (node.parent) {
        node.remove();
        if (node.parent || this.destroyed || node.destroyed) continue;
        this._checkChild(node);
      }
      node.parent = this;
      this.children.push(node);
      this._childrenChanged();
    }
    return this;
  }

  remove() {
    const p = this.parent;
    if (!p) return this;
    const scene = this._getScene();
    const idx = p.children.indexOf(this);
    if (idx !== -1) p.children.splice(idx, 1);
    this.parent = null;
    p._childrenChanged();
    scene?._cancelPointersForNode(this);
    return this;
  }

  clear() {
    const children = this.children.splice(0);
    const scene = this._getScene();
    for (const child of children) child.parent = null;
    this._childrenChanged();
    if (scene?._activePointers.size) {
      finish(children.map((child) => () => scene._cancelPointersForNode(child)));
    }
    return this;
  }

  // Replace handler lists on subscription changes so dispatch can iterate a stable snapshot.
  _removeHandler(key, fn) {
    const list = this[key];
    const idx = list.indexOf(fn);
    if (idx !== -1) {
      this[key] = list.slice();
      this[key].splice(idx, 1);
    }
    if (
      !this._explicitInteractive &&
      this._tapHandlers.length === 0 &&
      this._downHandlers.length === 0 &&
      this._upHandlers.length === 0 &&
      this._dragHandlers.length === 0 &&
      this._swipeHandlers.length === 0
    ) {
      this.interactive = false;
    }
    return this;
  }

  _addHandler(key, fn) {
    if (typeof fn === 'function') {
      this.interactive = true;
      this[key] = this[key].concat(fn);
    }
    return this;
  }

  onTap(fn) { return this._addHandler('_tapHandlers', fn); }
  offTap(fn) { return this._removeHandler('_tapHandlers', fn); }
  onPointerDown(fn) { return this._addHandler('_downHandlers', fn); }
  offPointerDown(fn) { return this._removeHandler('_downHandlers', fn); }
  onPointerUp(fn) { return this._addHandler('_upHandlers', fn); }
  offPointerUp(fn) { return this._removeHandler('_upHandlers', fn); }
  onDrag(fn) { return this._addHandler('_dragHandlers', fn); }
  offDrag(fn) { return this._removeHandler('_dragHandlers', fn); }

  onSwipe(fn, threshold) {
    if (typeof fn === 'function' && threshold !== undefined) this._swipeThreshold = threshold;
    return this._addHandler('_swipeHandlers', fn);
  }
  offSwipe(fn) { return this._removeHandler('_swipeHandlers', fn); }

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
      x *= cur.scaleX;
      y *= cur.scaleY;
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
    if (!this._visible || this.alpha <= 0 || !this.scaleX || !this.scaleY || this._destroyed) return null;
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

  getRenderChildren() {
    return this._sortedChildren();
  }

  _sortedChildren() {
    if (!this._sortDirty) return this._sortedCache || this.children;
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
      this._measure(ctx, 0);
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
    const app = this._getScene()?.app;
    this._syncLayout(ctx || app?.ctx || null, safeLayout || app?.layout || null);
    return this;
  }

  _update(dtMs) {
    if (typeof this.onUpdate === 'function') {
      this.onUpdate(dtMs);
    }
    if (!this.children.length) return;
    // Snapshot once per structural change.
    const children = this._updateCache || (this._updateCache = this.children.slice());
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (child.parent !== this || child.destroyed) continue;
      const turn = this._turn;
      if (turn && child._turn === turn && child._step === turn.id) continue;
      child._turn = turn;
      child._step = turn?.id;
      child._update(dtMs);
    }
  }

  _drawSelf(_ctx) {
  }

  _renderNode(ctx) {
    if (!this._visible || this.alpha <= 0) return;

    ctx.save();
    try {
      if (this.x !== 0 || this.y !== 0) ctx.translate(this.x, this.y);
      if (this.rotation !== 0) ctx.rotate(this.rotation);
      if (this.scaleX !== 1 || this.scaleY !== 1) ctx.scale(this.scaleX, this.scaleY);
      if (this.alpha < 1) ctx.globalAlpha *= this.alpha;
      if (this.blendMode === 'lighter') ctx.globalCompositeOperation = 'lighter';

      this._drawSelf(ctx);

      if (this.children.length > 0) {
        const sorted = this._sortedChildren();
        for (let i = 0; i < sorted.length; i++) {
          sorted[i]._renderNode(ctx);
        }
      }
    } finally {
      ctx.restore();
    }
  }

  track(item) {
    const scope = this._scope ??= createScope('FizzJS node');
    scope.track(item);
    if (this.destroyed) scope.flush();
    return item;
  }

  untrack(item) {
    this._scope?.untrack(item);
  }

  onDestroy(fn) {
    if (typeof fn !== 'function') return () => {};
    if (this._destroyed) {
      try { fn(); } catch (_err) {}
      return () => {};
    }
    this.track(fn);
    return () => this.untrack(fn);
  }

  destroy(ownerScene = null) {
    if (this._destroyed) return;
    this._destroyed = true;
    const scene = ownerScene || this._getScene();
    const tasks = this.children.splice(0).reverse().map((kid) => () => kid.destroy(scene));
    tasks.push(
      () => scene?._cancelPointersForNode(this),
      () => scene?.tweens.killOf(this),
      () => scene?.app?.tweens.killOf(this),
      () => this._scope?.flush(),
      () => this.remove(),
    );
    this.onUpdate = null;
    this._sortedCache = null;
    this._updateCache = null;
    this._tapHandlers.length = 0;
    this._downHandlers.length = 0;
    this._upHandlers.length = 0;
    this._dragHandlers.length = 0;
    this._swipeHandlers.length = 0;
    finish(tasks);
  }
}
