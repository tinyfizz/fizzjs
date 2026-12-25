// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export class Node2D {
  constructor(props = {}) {
    this.x = props.x || 0;
    this.y = props.y || 0;
    this.width = props.width || 0;
    this.height = props.height || 0;
    this.scaleX = props.scaleX !== undefined ? props.scaleX : 1;
    this.scaleY = props.scaleY !== undefined ? props.scaleY : 1;
    this.rotation = props.rotation || 0;
    this.alpha = props.alpha !== undefined ? props.alpha : 1;
    this.visible = props.visible !== undefined ? props.visible : true;
    this.anchor = Array.isArray(props.anchor) ? [props.anchor[0], props.anchor[1]] : [0, 0];
    this.zIndex = props.zIndex || 0;
    this.interactive = props.interactive !== undefined ? props.interactive : false;

    this.parent = null;
    this.children = [];
    this._tapHandlers = [];
    this._downHandlers = [];
    this._dragHandlers = [];
    this._destroyed = false;
  }

  add(...nodes) {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!node || node === this) continue;
      if (node.parent) node.remove();
      node.parent = this;
      this.children.push(node);
    }
    return this;
  }

  remove() {
    if (!this.parent) return this;
    const idx = this.parent.children.indexOf(this);
    if (idx !== -1) this.parent.children.splice(idx, 1);
    this.parent = null;
    return this;
  }

  clear() {
    for (let i = 0; i < this.children.length; i++) {
      this.children[i].parent = null;
    }
    this.children.length = 0;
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

  onDrag(fn) {
    if (typeof fn === 'function') {
      this.interactive = true;
      this._dragHandlers.push(fn);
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

  containsLocalPoint(lx, ly) {
    if (this.width <= 0 || this.height <= 0) return false;
    const minX = -this.width * this.anchor[0];
    const minY = -this.height * this.anchor[1];
    return lx >= minX && lx <= minX + this.width && ly >= minY && ly <= minY + this.height;
  }

  _hitTest(parentX, parentY) {
    if (!this.visible || this.alpha <= 0) return null;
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
    let needsSort = false;
    for (let i = 1; i < this.children.length; i++) {
      if (this.children[i].zIndex < this.children[i - 1].zIndex) {
        needsSort = true;
        break;
      }
    }
    return needsSort ? this.children.slice().sort((a, b) => a.zIndex - b.zIndex) : this.children;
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
    if (!this.visible || this.alpha <= 0) return;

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
    this.remove();
    for (let i = this.children.length - 1; i >= 0; i--) {
      this.children[i].destroy();
    }
    this.children.length = 0;
    this._tapHandlers.length = 0;
    this._downHandlers.length = 0;
    this._dragHandlers.length = 0;
  }
}
