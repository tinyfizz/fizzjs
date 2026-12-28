// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from 'fizzjs/2d';
import { PosePlayer } from './pose-player.js';

/**
 * A named transform bone in a 2D skeletal hierarchy.
 * Stores its rest pose so PosePlayer, LookAt2D, and SpringFollow can apply additive offsets cleanly.
 */
export class Bone2D extends Node2D {
  constructor(props = {}) {
    super(props);
    this.boneName = String(props.name || props.boneName || 'bone');
    this.length = Number.isFinite(props.length) ? props.length : 0;
    this.restX = this.x;
    this.restY = this.y;
    this.restRotation = this.rotation;
    this.restScaleX = this.scaleX;
    this.restScaleY = this.scaleY;
    this._attachments = [];
  }

  /** Capture current transform as the new rest pose. */
  captureRestPose() {
    this.restX = this.x;
    this.restY = this.y;
    this.restRotation = this.rotation;
    this.restScaleX = this.scaleX;
    this.restScaleY = this.scaleY;
    return this;
  }

  /** Restore bone transform back to its rest pose. */
  resetPose() {
    this.x = this.restX;
    this.y = this.restY;
    this.rotation = this.restRotation;
    this.scaleX = this.restScaleX;
    this.scaleY = this.restScaleY;
    return this;
  }

  /** Attach any visual Node2D (Sprite2D, CustomNode2D, Rect2D, etc.) to this bone. */
  attach(node) {
    if (!node) return this;
    this.add(node);
    if (this._attachments.indexOf(node) === -1) {
      this._attachments.push(node);
    }
    return this;
  }

  /** Detach a previously attached visual node from this bone. */
  detach(node, options = {}) {
    if (!node) return this;
    const idx = this._attachments.indexOf(node);
    if (idx !== -1) this._attachments.splice(idx, 1);
    if (node.parent === this) this.remove(node);
    if (options.destroy && typeof node.destroy === 'function') {
      node.destroy();
    }
    return this;
  }

  get attachments() {
    return this._attachments;
  }
}

/**
 * Hierarchical 2D character rig container.
 * Builds Bone2D trees from declarative JSON and automatically ticks attached controllers
 * (PosePlayer, LookAt2D, SpringFollow, BlinkController) in sync with scene/app timeScale.
 */
export class Rig2D extends Node2D {
  constructor(props = {}) {
    super(props);
    this._bones = new Map();
    this._boneList = [];
    this._controllers = [];
    this._updating = false;
    this.unifiedOutline = Boolean(props.unifiedOutline);
    this.outlineColor = props.outlineColor || '#3b2011';
    this.outlineWidth = Number.isFinite(props.outlineWidth) ? props.outlineWidth : 9;

    if (Array.isArray(props.bones)) {
      for (let i = 0; i < props.bones.length; i++) {
        this._buildBoneTree(props.bones[i], this);
      }
    }
  }

  _buildBoneTree(def, parentBone) {
    if (!def || typeof def !== 'object') return null;
    const bone = new Bone2D({
      name: def.name,
      x: def.x || 0,
      y: def.y || 0,
      rotation: def.rotation || 0,
      scaleX: def.scaleX !== undefined ? def.scaleX : 1,
      scaleY: def.scaleY !== undefined ? def.scaleY : 1,
      zIndex: def.zIndex !== undefined ? def.zIndex : 0,
      length: def.length || 0,
    });
    parentBone.add(bone);
    this.registerBone(bone);
    if (def.attachment) {
      bone.attach(def.attachment);
    }
    if (Array.isArray(def.children)) {
      for (let i = 0; i < def.children.length; i++) {
        this._buildBoneTree(def.children[i], bone);
      }
    }
    return bone;
  }

  /** Register an externally created Bone2D into this rig's lookup map. */
  registerBone(bone) {
    if (!bone || !bone.boneName) return this;
    this._bones.set(bone.boneName, bone);
    if (this._boneList.indexOf(bone) === -1) {
      this._boneList.push(bone);
    }
    return this;
  }

  /** Look up a bone by name in O(1). */
  getBone(name) {
    return this._bones.get(name) || null;
  }

  /** Return all registered bone names. */
  get boneNames() {
    return Array.from(this._bones.keys());
  }

  /** Convenience helper to attach any visual Node2D to a named bone. */
  attach(boneName, node) {
    const bone = this.getBone(boneName);
    if (!bone) return null;
    bone.attach(node);
    return bone;
  }

  /** Reset every bone in the rig back to its rest pose. */
  resetPose() {
    for (let i = 0; i < this._boneList.length; i++) {
      this._boneList[i].resetPose();
    }
    return this;
  }

  /**
   * Immediately apply an additive pose map relative to each bone's rest pose:
   * `{ head: { rotation: 0.1, y: -4 }, tail: { rotation: -0.2 } }`.
   */
  setPose(poseMap) {
    if (!poseMap || typeof poseMap !== 'object') return this;
    for (let i = 0; i < this._boneList.length; i++) {
      const bone = this._boneList[i];
      const delta = poseMap[bone.boneName];
      if (!delta) continue;
      if (delta.x !== undefined) bone.x = bone.restX + delta.x;
      if (delta.y !== undefined) bone.y = bone.restY + delta.y;
      if (delta.rotation !== undefined) bone.rotation = bone.restRotation + delta.rotation;
      if (delta.scaleX !== undefined) bone.scaleX = bone.restScaleX * delta.scaleX;
      if (delta.scaleY !== undefined) bone.scaleY = bone.restScaleY * delta.scaleY;
    }
    return this;
  }

  /**
   * Register a rig controller (PosePlayer, LookAt2D, SpringFollow, BlinkController)
   * so it updates automatically every frame with the rig and disposes on destroy.
   */
  use(controller) {
    if (!controller || typeof controller.update !== 'function') return controller;
    if (this._controllers.indexOf(controller) === -1) {
      this._controllers.push(controller);
    }
    return controller;
  }

  /** Remove a previously registered controller. */
  unuse(controller) {
    const idx = this._controllers.indexOf(controller);
    if (idx !== -1) {
      this._removeOffsets();
      this._controllers.splice(idx, 1);
      this._applyOffsets();
    }
    return this;
  }

  // Unwind in reverse order when multiple constraints share a bone.
  _removeOffsets() {
    for (let i = this._controllers.length - 1; i >= 0; i--) {
      this._controllers[i]._removeOffset?.();
    }
  }

  _applyOffsets() {
    for (const ctrl of this._controllers) {
      if (ctrl.active !== false) ctrl._applyOffset?.();
    }
  }

  /** Manually step all registered rig controllers by dtMs (also called automatically inside Scene2D). */
  tick(dtMs) {
    if (!(dtMs > 0)) return this;
    this._removeOffsets();
    this._updating = true;
    try {
      for (const ctrl of this._controllers) {
        if (ctrl instanceof PosePlayer && ctrl.active !== false) ctrl.update(dtMs);
      }
      for (const ctrl of this._controllers) {
        if (!(ctrl instanceof PosePlayer) && ctrl.active !== false) ctrl.update(dtMs);
      }
    } finally {
      this._updating = false;
    }
    return this;
  }

  _renderOutlinePass(ctx, node) {
    if (!node || !node._visible || node.alpha <= 0) return;
    ctx.save();
    if (node !== this) {
      if (node.x !== 0 || node.y !== 0) ctx.translate(node.x, node.y);
      if (node.rotation !== 0) ctx.rotate(node.rotation);
      if (node.scaleX !== 1 || node.scaleY !== 1) ctx.scale(node.scaleX, node.scaleY);
      if (node.alpha < 1) ctx.globalAlpha *= node.alpha;
      if (typeof node.drawOutline === 'function') {
        ctx.strokeStyle = this.outlineColor;
        ctx.fillStyle = this.outlineColor;
        ctx.lineWidth = this.outlineWidth;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        node.drawOutline(ctx, this);
      }
    }
    if (node.children && node.children.length > 0) {
      const sorted = node._sortedChildren();
      for (let i = 0; i < sorted.length; i++) {
        this._renderOutlinePass(ctx, sorted[i]);
      }
    }
    ctx.restore();
  }

  _drawSelf(ctx) {
    if (this.unifiedOutline) {
      this._renderOutlinePass(ctx, this);
    }
  }

  _update(dtMs) {
    this.tick(dtMs);
    super._update(dtMs);
  }

  destroy() {
    this._removeOffsets();
    for (let i = 0; i < this._controllers.length; i++) {
      const ctrl = this._controllers[i];
      if (ctrl && typeof ctrl.dispose === 'function') {
        ctrl.dispose();
      }
    }
    this._controllers.length = 0;
    this._bones.clear();
    this._boneList.length = 0;
    super.destroy();
  }
}
