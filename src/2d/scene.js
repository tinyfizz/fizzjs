// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createScope, mounts, finish } from '../core/scope.js';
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
    this._turn = this.hud._turn = { id: 0 };
    this.app = null;
    this._activePointers = new Map();
    this._mountScope = null;
  }

  trackMount(item) {
    const scope = this._mountScope ??= createScope('FizzJS scene');
    scope.track(item);
    if (this.destroyed) scope.flush();
    return item;
  }

  untrackMount(item) {
    this._mountScope?.untrack(item);
  }

  after(delayMs, fn) {
    return this.timers.after(delayMs, fn);
  }

  every(intervalMs, fn, maxCount = Infinity) {
    return this.timers.every(intervalMs, fn, maxCount);
  }

  onMount(app) {
    this.app = app;
    mounts.get(this)?.track(() => { if (this.app) this._releaseMount(); });
    const relayout = () => {
      this.markSubtreeLayoutDirty();
      this.hud.markSubtreeLayoutDirty();
    };
    for (const event of ['resize', 'safeAreaChange', 'metricsChange']) {
      this.trackMount(app?.on?.(event, relayout));
    }
    relayout();
  }

  _killSubtreeTweens(node, tweenMgr) {
    if (!node || !tweenMgr) return;
    tweenMgr.killOf(node);
    for (const child of node.children) this._killSubtreeTweens(child, tweenMgr);
  }

  cancelPointers(immediate = false) {
    this._cancelPointersForNode(null, immediate);
  }

  _hasActivePointerForTarget(node) {
    for (const active of this._activePointers.values()) {
      if (active.target === node) return true;
    }
    return false;
  }

  _cancelPointersForNode(node, immediate = false) {
    if (!this._activePointers.size) return;
    const cancelled = [];
    for (const [id, point] of this._activePointers) {
      let cur = point.target;
      while (cur && cur !== node) cur = cur.parent;
      if (node && !cur) continue;
      this._activePointers.delete(id);
      const { target, lastX: x, lastY: y, lastDesignX: designX, lastDesignY: designY } = point;
      if (!target || target.destroyed) continue;
      const event = { x, y, designX, designY, pointerId: id, target, cancelled: true, immediate };
      for (const fn of target._upHandlers) cancelled.push(() => fn(event));
    }
    finish(cancelled);
  }

  onUnmount() {
    this._releaseMount();
  }

  _releaseMount() {
    const prevApp = this.app;
    try {
      this.cancelPointers(true);
    } finally {
      this._mountScope?.flush();
      this.tweens.clear();
      this.timers.clear();
      this.app = null;
      if (prevApp?.tweens) {
        this._killSubtreeTweens(this, prevApp.tweens);
        this._killSubtreeTweens(this.hud, prevApp.tweens);
      }
    }
  }

  destroy() {
    this.dispose();
  }

  dispose() {
    if (this.destroyed) return;
    if (this.app?.scene === this) return this.app.replaceScene(null);
    finish([
      () => this._releaseMount(),
      () => this.hud.destroy(this),
      () => super.destroy(this),
    ]);
  }

  designToWorld(designX, designY, layout) {
    const lw = layout || this.app?.layout;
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

  update(dtMs) {
    this._turn.id++;
    this.camera.update(dtMs);
    super._update(dtMs);
    this.hud._update(dtMs);
  }

  handlePointer(type, designX, designY, id, layout) {
    const pointerId = id ?? 0;
    const activeLayout = layout || this.app?.layout || null;
    if (type === 'down') {
      const ctx = this.app?.ctx ?? null;
      if (ctx || activeLayout) {
        this.hud._syncLayout(ctx, activeLayout);
        this._syncLayout(ctx, activeLayout);
      }
      let hit = this.hud._hitTest(designX, designY);
      const inHud = !!hit;
      let spaceX = designX;
      let spaceY = designY;

      if (!hit) {
        const worldPt = this.designToWorld(designX, designY, activeLayout);
        spaceX = worldPt.x;
        spaceY = worldPt.y;
        hit = this._hitTest(worldPt.x, worldPt.y);
      }

      if (!hit) return false;
      if (this._hasActivePointerForTarget(hit.node)) return true;

      this._activePointers.set(pointerId, {
        id: pointerId,
        inHud,
        startX: designX,
        startY: designY,
        startLocalX: hit.localX,
        startLocalY: hit.localY,
        lastX: spaceX,
        lastY: spaceY,
        lastDesignX: designX,
        lastDesignY: designY,
        target: hit.node,
        moved: false,
        swiped: false,
      });

      if (hit.node._downHandlers.length) {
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
      return true;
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
      const totalDx = designX - active.startX;
      const totalDy = designY - active.startY;
      const distance = Math.max(Math.abs(totalDx), Math.abs(totalDy));
      if (distance > TAP_MAX_MOVE) active.moved = true;
      if (!active.target._destroyed) {
        if (!active.swiped && active.target._swipeHandlers.length > 0) {
          const thresh = active.target._swipeThreshold || TAP_MAX_MOVE;
          if (distance >= thresh) {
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
      if (type === 'move') return true;
    }

    if (type === 'up') {
      const target = active.target;
      const wasTap = !active.moved && !active.swiped;
      this._activePointers.delete(pointerId);
      if (!target._destroyed) {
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
        for (const fn of target._upHandlers) fn(evt);
        if (live && wasTap && !evt._tapConsumed) {
          for (const fn of target._tapHandlers) fn(evt);
        }
      }
      return true;
    }

    if (type === 'cancel') {
      const target = active.target;
      this._activePointers.delete(pointerId);
      if (!target._destroyed && target._upHandlers.length > 0) {
        const evt = { x: pt.x, y: pt.y, designX, designY, pointerId, target, cancelled: true };
        for (const fn of target._upHandlers) fn(evt);
      }
      return true;
    }
    return false;
  }

  render(ctx, layout) {
    this._syncLayout(ctx, layout);
    this.hud._syncLayout(ctx, layout);

    const pw = layout.physicalWidth;
    const ph = layout.physicalHeight;

    ctx.save();
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (this.clearBeforeRender) {
        ctx.clearRect(0, 0, pw, ph);
      }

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

      ctx.translate(layout.offsetX, layout.offsetY);
      ctx.scale(layout.scale, layout.scale);

      ctx.save();
      try {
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
      } finally {
        ctx.restore();
      }

      if (this.hud.children.length > 0) {
        this.hud._renderNode(ctx);
      }
    } finally {
      ctx.restore();
    }
  }
}
