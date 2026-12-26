// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { TimerManager } from '../core/timer.js';
import { TweenManager } from '../core/tween.js';
import { Camera2D } from './camera.js';
import { buildFill } from './draw-utils.js';
import { Node2D } from './node.js';

const TAP_MAX_MOVE = 24;

export class Scene2D extends Node2D {
  constructor(props = {}) {
    super(props);
    this._isScene = true;
    this.background = props.background || null;
    this.clearBeforeRender = props.clearBeforeRender !== undefined
      ? Boolean(props.clearBeforeRender)
      : props.clear !== false;
    this.camera = new Camera2D();
    this.tweens = new TweenManager();
    this.timers = new TimerManager();
    this.hud = new Node2D();
    this.hud._scene = this;
    this.app = null;
    this._activePointer = null;
    this._appUnsubs = [];
  }

  after(delayMs, fn) {
    return this.timers.after(delayMs, fn);
  }

  every(intervalMs, fn, maxCount = Infinity) {
    return this.timers.every(intervalMs, fn, maxCount);
  }

  onMount(app) {
    this.app = app;
    this._clearAppListeners();
    if (app && typeof app.on === 'function') {
      const relayout = () => {
        this.markSubtreeLayoutDirty();
        this.hud.markSubtreeLayoutDirty();
      };
      this._appUnsubs.push(app.on('resize', relayout));
      this._appUnsubs.push(app.on('safeAreaChange', relayout));
      this._appUnsubs.push(app.on('metricsChange', relayout));
    }
    this.markSubtreeLayoutDirty();
    this.hud.markSubtreeLayoutDirty();
  }

  onUnmount() {
    this._clearAppListeners();
    this._activePointer = null;
    this.tweens.clear();
    this.timers.clear();
  }

  dispose() {
    this.onUnmount();
    this.hud.destroy();
    this.destroy();
    this.app = null;
  }

  _clearAppListeners() {
    for (let i = 0; i < this._appUnsubs.length; i++) {
      if (typeof this._appUnsubs[i] === 'function') this._appUnsubs[i]();
    }
    this._appUnsubs.length = 0;
  }

  designToWorld(designX, designY, layout) {
    const lw = layout || (this.app && this.app.layout);
    const zoom = this.camera.zoom || 1;
    let wx = designX;
    let wy = designY;
    if (zoom !== 1 && lw) {
      const cx = lw.designWidth * 0.5;
      const cy = lw.designHeight * 0.5;
      wx = (designX - cx) / zoom + cx;
      wy = (designY - cy) / zoom + cy;
    }
    return {
      x: wx - this.camera.renderX,
      y: wy - this.camera.renderY,
    };
  }

  _update(dtMs) {
    this.camera.update(dtMs);
    super._update(dtMs);
    this.hud._update(dtMs);
  }

  _handlePointer(type, designX, designY, id, layout) {
    const activeLayout = layout || (this.app && this.app.layout) || null;
    if (type === 'down') {
      const ctx = this.app ? this.app.ctx : null;
      if (ctx || activeLayout) {
        this.hud._syncLayout(ctx, activeLayout);
        this._syncLayout(ctx, activeLayout);
      }
      // Hit-test fixed HUD layer first (design space)
      let hit = this.hud._hitTest(designX, designY);
      let inHud = Boolean(hit);
      let spaceX = designX;
      let spaceY = designY;

      if (!hit) {
        const worldPt = this.designToWorld(designX, designY, activeLayout);
        spaceX = worldPt.x;
        spaceY = worldPt.y;
        hit = this._hitTest(worldPt.x, worldPt.y);
      }

      this._activePointer = {
        id,
        inHud,
        startX: designX,
        startY: designY,
        startLocalX: hit ? hit.localX : 0,
        startLocalY: hit ? hit.localY : 0,
        lastX: spaceX,
        lastY: spaceY,
        target: hit ? hit.node : null,
        moved: false,
        swiped: false,
      };

      if (hit && hit.node._downHandlers.length > 0) {
        const evt = {
          x: spaceX,
          y: spaceY,
          designX,
          designY,
          localX: hit.localX,
          localY: hit.localY,
          target: hit.node,
        };
        for (let i = 0; i < hit.node._downHandlers.length; i++) {
          hit.node._downHandlers[i](evt);
        }
      }
      return;
    }

    const active = this._activePointer;
    if (!active || active.id !== id) return;

    const pt = active.inHud
      ? { x: designX, y: designY }
      : this.designToWorld(designX, designY, activeLayout);

    if (type === 'move') {
      const dx = pt.x - active.lastX;
      const dy = pt.y - active.lastY;
      active.lastX = pt.x;
      active.lastY = pt.y;
      if (
        Math.abs(designX - active.startX) > TAP_MAX_MOVE ||
        Math.abs(designY - active.startY) > TAP_MAX_MOVE
      ) {
        active.moved = true;
      }
      if (active.target && !active.target._destroyed) {
        if (!active.swiped && active.target._swipeHandlers.length > 0) {
          const totalDx = designX - active.startX;
          const totalDy = designY - active.startY;
          const thresh = active.target._swipeThreshold || TAP_MAX_MOVE;
          if (Math.abs(totalDx) >= thresh || Math.abs(totalDy) >= thresh) {
            active.swiped = true;
            const direction = Math.abs(totalDx) >= Math.abs(totalDy)
              ? (totalDx > 0 ? 'right' : 'left')
              : (totalDy > 0 ? 'down' : 'up');
            const sEvt = {
              direction,
              dx: totalDx,
              dy: totalDy,
              startLocalX: active.startLocalX,
              startLocalY: active.startLocalY,
              x: pt.x,
              y: pt.y,
              designX,
              designY,
              target: active.target,
            };
            for (let i = 0; i < active.target._swipeHandlers.length; i++) {
              active.target._swipeHandlers[i](sEvt);
            }
          }
        }
        if (active.target._dragHandlers.length > 0) {
          const evt = { x: pt.x, y: pt.y, designX, designY, dx, dy, target: active.target };
          for (let i = 0; i < active.target._dragHandlers.length; i++) {
            active.target._dragHandlers[i](evt);
          }
        }
      }
      return;
    }

    if (type === 'up') {
      const target = active.target;
      const wasTap = !active.moved;
      this._activePointer = null;
      if (target && !target._destroyed) {
        const root = active.inHud ? this.hud : this;
        const chain = [];
        let cur = target;
        while (cur && cur !== root) {
          chain.push(cur);
          cur = cur.parent;
        }
        let localX = active.startLocalX;
        let localY = active.startLocalY;
        if (cur === root) {
          let p = root.parentToLocal(pt.x, pt.y);
          for (let i = chain.length - 1; i >= 0; i--) {
            p = chain[i].parentToLocal(p.x, p.y);
          }
          localX = p.x;
          localY = p.y;
        }
        const evt = {
          x: pt.x,
          y: pt.y,
          designX,
          designY,
          localX,
          localY,
          target,
        };
        if (target._upHandlers.length > 0) {
          for (let i = 0; i < target._upHandlers.length; i++) {
            target._upHandlers[i](evt);
          }
        }
        if (wasTap && target._tapHandlers.length > 0) {
          for (let i = 0; i < target._tapHandlers.length; i++) {
            target._tapHandlers[i](evt);
          }
        }
      }
      return;
    }

    if (type === 'cancel') {
      const target = active.target;
      this._activePointer = null;
      if (target && !target._destroyed && target._upHandlers.length > 0) {
        const evt = { x: pt.x, y: pt.y, designX, designY, target, cancelled: true };
        for (let i = 0; i < target._upHandlers.length; i++) {
          target._upHandlers[i](evt);
        }
      }
    }
  }

  _render(ctx, layout) {
    // Synchronize declarative layouts before drawing
    this._syncLayout(ctx, layout);
    this.hud._syncLayout(ctx, layout);

    const pw = layout.physicalWidth;
    const ph = layout.physicalHeight;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.clearBeforeRender) {
      ctx.clearRect(0, 0, pw, ph);
    }

    // Fill entire physical viewport (prevents black bars on any aspect ratio)
    if (this.background && this.background !== 'transparent') {
      const bg = this.background;
      if (typeof bg === 'string') {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, pw, ph);
      } else if ((bg.type === 'linear' || bg.type === 'radial') && Array.isArray(bg.stops) && bg.stops.length > 0) {
        ctx.fillStyle = buildFill(ctx, bg, 0, 0, pw, ph);
        ctx.fillRect(0, 0, pw, ph);
      } else if (bg.type === 'image' && bg.image) {
        const iw = bg.image.naturalWidth || bg.image.width || 0;
        const ih = bg.image.naturalHeight || bg.image.height || 0;
        if (iw > 0 && ih > 0) {
          const s = Math.max(pw / iw, ph / ih);
          ctx.drawImage(bg.image, (pw - iw * s) * 0.5, (ph - ih * s) * 0.5, iw * s, ih * s);
        }
      }
    }

    // Apply design-to-physical viewport transform
    ctx.translate(layout.offsetX, layout.offsetY);
    ctx.scale(layout.scale, layout.scale);

    // 1. Render world layer (affected by camera zoom/offset/shake)
    ctx.save();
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

    // 2. Render fixed HUD layer (immune to camera transform)
    if (this.hud.children.length > 0) {
      this.hud._renderNode(ctx);
    }

    ctx.restore();
  }
}
