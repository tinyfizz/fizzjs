// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { TweenManager } from '../core/tween.js';
import { Camera2D } from './camera.js';
import { Node2D } from './node.js';

const TAP_MAX_MOVE = 24;

export class Scene2D extends Node2D {
  constructor(props = {}) {
    super(props);
    this.background = props.background || null;
    this.camera = new Camera2D();
    this.tweens = new TweenManager();
    this.app = null;
    this._activePointer = null;
  }

  onMount(app) {
    this.app = app;
  }

  onUnmount() {
    this._activePointer = null;
    this.tweens.clear();
  }

  dispose() {
    this.onUnmount();
    this.destroy();
    this.app = null;
  }

  _update(dtMs) {
    this.camera.update(dtMs);
    super._update(dtMs);
  }

  _handlePointer(type, designX, designY, id) {
    const worldX = designX - this.camera.renderX;
    const worldY = designY - this.camera.renderY;

    if (type === 'down') {
      const hit = this._hitTest(worldX, worldY);
      this._activePointer = {
        id,
        startX: designX,
        startY: designY,
        lastX: designX,
        lastY: designY,
        target: hit ? hit.node : null,
        moved: false,
      };
      if (hit && hit.node._downHandlers.length > 0) {
        const evt = { x: designX, y: designY, localX: hit.localX, localY: hit.localY, target: hit.node };
        for (let i = 0; i < hit.node._downHandlers.length; i++) {
          hit.node._downHandlers[i](evt);
        }
      }
      return;
    }

    const active = this._activePointer;
    if (!active || active.id !== id) return;

    if (type === 'move') {
      const dx = designX - active.lastX;
      const dy = designY - active.lastY;
      active.lastX = designX;
      active.lastY = designY;
      if (
        Math.abs(designX - active.startX) > TAP_MAX_MOVE ||
        Math.abs(designY - active.startY) > TAP_MAX_MOVE
      ) {
        active.moved = true;
      }
      if (active.target && active.target._dragHandlers.length > 0) {
        const evt = { x: designX, y: designY, dx, dy, target: active.target };
        for (let i = 0; i < active.target._dragHandlers.length; i++) {
          active.target._dragHandlers[i](evt);
        }
      }
      return;
    }

    if (type === 'up') {
      const target = active.target;
      const wasTap = !active.moved;
      this._activePointer = null;
      if (wasTap && target && !target._destroyed && target._tapHandlers.length > 0) {
        const evt = { x: designX, y: designY, target };
        for (let i = 0; i < target._tapHandlers.length; i++) {
          target._tapHandlers[i](evt);
        }
      }
      return;
    }

    if (type === 'cancel') {
      this._activePointer = null;
    }
  }

  _render(ctx, layout) {
    const pw = layout.physicalWidth;
    const ph = layout.physicalHeight;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);

    // Fill entire physical viewport (prevents black bars on any aspect ratio)
    if (this.background) {
      if (typeof this.background === 'string') {
        ctx.fillStyle = this.background;
      } else if (this.background.type === 'linear' && Array.isArray(this.background.stops)) {
        const grad = ctx.createLinearGradient(0, 0, 0, ph);
        for (let i = 0; i < this.background.stops.length; i++) {
          const stop = this.background.stops[i];
          grad.addColorStop(stop.offset, stop.color);
        }
        ctx.fillStyle = grad;
      }
      ctx.fillRect(0, 0, pw, ph);
    }

    // Apply design-to-physical viewport transform + camera transform
    ctx.translate(layout.offsetX, layout.offsetY);
    ctx.scale(layout.scale, layout.scale);

    if (this.camera.zoom !== 1) {
      const cx = layout.designWidth * 0.5;
      const cy = layout.designHeight * 0.5;
      ctx.translate(cx, cy);
      ctx.scale(this.camera.zoom, this.camera.zoom);
      ctx.translate(-cx, -cy);
    }
    if (this.camera.renderX !== 0 || this.camera.renderY !== 0) {
      ctx.translate(this.camera.renderX, this.camera.renderY);
    }

    this._renderNode(ctx);
    ctx.restore();
  }
}
