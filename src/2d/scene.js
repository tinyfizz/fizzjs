// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createScope } from '../core/scope.js';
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
    this._mounted = false;
    this._activePointers = new Map();
    this._appUnsubs = [];
    this._mountScope = null;
  }

  trackMount(item) {
    if (!item) return item;
    if (this._destroyed) {
      const tmp = createScope('FizzJS scene');
      tmp.track(item);
      tmp.flush();
      return item;
    }
    if (!this._mountScope) this._mountScope = createScope('FizzJS scene');
    return this._mountScope.track(item);
  }

  untrackMount(item) {
    if (this._mountScope) this._mountScope.untrack(item);
  }

  _runMountCleanups() {
    if (this._mountScope) this._mountScope.flush();
  }

  after(delayMs, fn) {
    return this.timers.after(delayMs, fn);
  }

  every(intervalMs, fn, maxCount = Infinity) {
    return this.timers.every(intervalMs, fn, maxCount);
  }

  onMount(app) {
    this.app = app;
    this._mounted = true;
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

  _killSubtreeTweens(node, tweenMgr) {
    if (!node || !tweenMgr) return;
    tweenMgr.killOf(node);
    for (let i = 0; i < node.children.length; i++) {
      this._killSubtreeTweens(node.children[i], tweenMgr);
    }
  }

  cancelPointers(immediate = false) {
    if (!this._activePointers || this._activePointers.size === 0) return;
    const entries = Array.from(this._activePointers.entries());
    this._activePointers.clear();
    for (let i = 0; i < entries.length; i++) {
      const [id, active] = entries[i];
      const target = active.target;
      if (target && !target._destroyed && target._upHandlers.length > 0) {
        const evt = {
          x: active.lastX,
          y: active.lastY,
          designX: active.lastDesignX,
          designY: active.lastDesignY,
          pointerId: id,
          target,
          cancelled: true,
          immediate: Boolean(immediate),
        };
        for (let j = 0; j < target._upHandlers.length; j++) {
          target._upHandlers[j](evt);
        }
      }
    }
  }

  _hasActivePointerForTarget(node) {
    for (const active of this._activePointers.values()) {
      if (active.target === node) return true;
    }
    return false;
  }

  _cancelPointersForNode(node, immediate = false) {
    if (!this._activePointers || this._activePointers.size === 0) return;
    const cancelled = [];
    for (const [id, active] of this._activePointers.entries()) {
      let cur = active.target;
      while (cur) {
        if (cur === node) {
          this._activePointers.delete(id);
          cancelled.push([id, active]);
          break;
        }
        cur = cur.parent;
      }
    }
    for (let i = 0; i < cancelled.length; i++) {
      const [id, active] = cancelled[i];
      const target = active.target;
      if (target && !target._destroyed && target._upHandlers.length > 0) {
        const evt = {
          x: active.lastX,
          y: active.lastY,
          designX: active.lastDesignX,
          designY: active.lastDesignY,
          pointerId: id,
          target,
          cancelled: true,
          immediate: Boolean(immediate),
        };
        for (let j = 0; j < target._upHandlers.length; j++) {
          target._upHandlers[j](evt);
        }
      }
    }
  }

  onUnmount() {
    this._releaseMount();
  }

  _releaseMount() {
    this._mounted = false;
    const prevApp = this.app;
    this.cancelPointers(true);
    this._clearAppListeners();
    this._runMountCleanups();
    this.tweens.clear();
    this.timers.clear();
    if (prevApp && prevApp.tweens) {
      this._killSubtreeTweens(this, prevApp.tweens);
      this._killSubtreeTweens(this.hud, prevApp.tweens);
    }
    this.app = null;
  }

  dispose() {
    if (this.destroyed) return;
    if (this._mounted || this.app) this.onUnmount();
    else this._releaseMount();
    this.hud.destroy(this);
    this.destroy(this);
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
    const pointerId = id !== undefined ? id : 0;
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

      // Single-pointer target exclusivity: prevent a second finger from claiming the same node
      if (hit && this._hasActivePointerForTarget(hit.node)) {
        return true;
      }

      this._activePointers.set(pointerId, {
        id: pointerId,
        inHud,
        startX: designX,
        startY: designY,
        startLocalX: hit ? hit.localX : 0,
        startLocalY: hit ? hit.localY : 0,
        lastX: spaceX,
        lastY: spaceY,
        lastDesignX: designX,
        lastDesignY: designY,
        target: hit ? hit.node : null,
        moved: false,
        swiped: false,
      });

      if (hit && hit.node._downHandlers.length > 0) {
        const evt = {
          x: spaceX,
          y: spaceY,
          designX,
          designY,
          localX: hit.localX,
          localY: hit.localY,
          pointerId,
          target: hit.node,
        };
        for (let i = 0; i < hit.node._downHandlers.length; i++) {
          hit.node._downHandlers[i](evt);
        }
      }
      return Boolean(hit);
    }

    const active = this._activePointers.get(pointerId);
    if (!active) return false;

    const pt = active.inHud
      ? { x: designX, y: designY }
      : this.designToWorld(designX, designY, activeLayout);

    // Some hosts coalesce the last move into pointer up. Consume its delta once.
    const finalMove = type === 'up' && (designX !== active.lastDesignX || designY !== active.lastDesignY ||
      pt.x !== active.lastX || pt.y !== active.lastY);
    if (type === 'move' || finalMove) {
      const dx = pt.x - active.lastX;
      const dy = pt.y - active.lastY;
      active.lastX = pt.x;
      active.lastY = pt.y;
      active.lastDesignX = designX;
      active.lastDesignY = designY;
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
              pointerId,
              target: active.target,
            };
            for (let i = 0; i < active.target._swipeHandlers.length; i++) {
              active.target._swipeHandlers[i](sEvt);
              if (this._activePointers.get(pointerId) !== active) return true;
            }
          }
        }
        if (active.target._dragHandlers.length > 0) {
          const evt = { x: pt.x, y: pt.y, designX, designY, dx, dy, pointerId, target: active.target };
          for (let i = 0; i < active.target._dragHandlers.length; i++) {
            active.target._dragHandlers[i](evt);
            if (this._activePointers.get(pointerId) !== active) return true;
          }
        }
      }
      if (type === 'move') return Boolean(active.target);
    }

    if (type === 'up') {
      const target = active.target;
      const wasTap = !active.moved && !active.swiped;
      this._activePointers.delete(pointerId);
      if (target && !target._destroyed) {
        const root = active.inHud ? this.hud : this;
        const chain = [];
        let cur = target;
        let visibleChain = true;
        while (cur && cur !== root) {
          if (!cur._visible || cur._destroyed) visibleChain = false;
          chain.push(cur);
          cur = cur.parent;
        }
        const attached = cur === root && root._visible && !root._destroyed;
        let localX = active.startLocalX;
        let localY = active.startLocalY;
        if (attached) {
          let p = root.parentToLocal(pt.x, pt.y);
          for (let i = chain.length - 1; i >= 0; i--) {
            p = chain[i].parentToLocal(p.x, p.y);
          }
          localX = p.x;
          localY = p.y;
        }
        const live = attached && visibleChain;
        const evt = {
          x: pt.x,
          y: pt.y,
          designX,
          designY,
          localX,
          localY,
          pointerId,
          target,
          ...(live ? null : { cancelled: true }),
        };
        if (target._upHandlers.length > 0) {
          for (let i = 0; i < target._upHandlers.length; i++) {
            target._upHandlers[i](evt);
          }
        }
        if (live && wasTap && !evt._tapConsumed && target._tapHandlers.length > 0) {
          for (let i = 0; i < target._tapHandlers.length; i++) {
            target._tapHandlers[i](evt);
          }
        }
      }
      return Boolean(target);
    }

    if (type === 'cancel') {
      const target = active.target;
      this._activePointers.delete(pointerId);
      if (target && !target._destroyed && target._upHandlers.length > 0) {
        const evt = { x: pt.x, y: pt.y, designX, designY, pointerId, target, cancelled: true };
        for (let i = 0; i < target._upHandlers.length; i++) {
          target._upHandlers[i](evt);
        }
      }
      return Boolean(target);
    }
    return false;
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
