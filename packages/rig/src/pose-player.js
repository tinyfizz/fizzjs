// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function easeQuadOut(t) {
  return 1 - (1 - t) * (1 - t);
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

const ZERO_DELTA = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };

function boneDelta(pose, name) {
  return (pose && Object.hasOwn(pose, name) && pose[name]) || ZERO_DELTA;
}

/**
 * Smooth pose transition & multi-keyframe animation clip player for Rig2D.
 * Drives Bone2D hierarchies declaratively from plain JSON pose maps and looping walk/idle clips,
 * with automatic cross-fade blending so pose switches never pop harshly.
 */
export class PosePlayer {
  get phase() {
    return 'pose';
  }

  /** @param {import('./bone.js').Rig2D} rig */
  constructor(rig, options = {}) {
    this.rig = rig || null;
    this.poses = Object.assign(Object.create(null), options.poses);
    this.clips = Object.assign(Object.create(null), options.clips);
    this.active = true;

    this._mode = 'idle'; // 'idle' | 'transition' | 'clip'
    this._currentName = null;

    // Pre-allocated snapshot scratch map for zero-GC cross-fading
    this._fromSnapshot = new Map();
    this._targetPose = null;
    this._transElapsed = 0;
    this._transDuration = 0;
    this._transEasing = easeQuadOut;
    this._onComplete = null;

    // Clip playback state
    this._clip = null;
    this._clipTime = 0;
    this._clipDuration = 0;
    this._clipLoop = true;
    this._clipSpeed = 1;
    this._blendElapsed = 0;
    this._blendDuration = 0;
  }

  get currentName() {
    return this._currentName;
  }

  /** Signed clip clock in ms, unwrapped across loops. Inactive clips return null. */
  get clipTimeMs() {
    return this._mode === 'clip' ? this._clipTime : null;
  }

  get isPlaying() {
    return this._mode !== 'idle';
  }

  /** Register or overwrite a static named pose map. */
  definePose(name, poseMap) {
    this.poses[name] = poseMap;
    return this;
  }

  /** Register or overwrite a multi-keyframe animation clip. */
  defineClip(name, clipDef) {
    this.clips[name] = clipDef;
    return this;
  }

  // Snapshot the base pose so a cross-fade never bakes in a live constraint.
  // During a constraint pass only the completed prefix has applied offsets.
  _startBlend(instant) {
    const rig = this.rig;
    rig._removeOffsets();
    try {
      this._captureCurrentRigDelta();
      if (instant) this._applyTransition(1);
    } finally {
      rig._applyOffsets(rig._updating ? rig._applied : undefined);
    }
  }

  _captureCurrentRigDelta() {
    const bones = this.rig._boneList;
    for (let i = 0; i < bones.length; i++) {
      const bone = bones[i];
      const name = bone.boneName;
      let snap = this._fromSnapshot.get(name);
      if (!snap) {
        snap = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
        this._fromSnapshot.set(name, snap);
      }
      snap.x = bone.x - bone.restX;
      snap.y = bone.y - bone.restY;
      snap.rotation = bone.rotation - bone.restRotation;
      snap.scaleX = bone.restScaleX !== 0 ? bone.scaleX / bone.restScaleX : 1;
      snap.scaleY = bone.restScaleY !== 0 ? bone.scaleY / bone.restScaleY : 1;
    }
  }

  /**
   * Smoothly transition all bones from their current pose to a named static pose.
   */
  transitionTo(poseName, options = {}) {
    if (!Object.hasOwn(this.poses, poseName)) return false;
    const target = this.poses[poseName];
    const duration = options.durationMs ?? 180;
    if (!this.rig || !target || !Number.isFinite(duration)) return false;
    this._mode = 'transition';
    this._currentName = poseName;
    this._targetPose = target;
    this._transElapsed = 0;
    this._transDuration = Math.max(0, duration);
    this._transEasing = options.easing === 'inOut' ? easeInOutQuad : easeQuadOut;
    this._onComplete = typeof options.onComplete === 'function' ? options.onComplete : null;
    this._startBlend(this._transDuration === 0);
    if (this._transDuration === 0) {
      this._mode = 'idle';
      const callback = this._onComplete;
      this._onComplete = null;
      if (callback) callback(poseName);
    }
    return true;
  }

  /**
   * Play a named multi-keyframe animation clip (e.g. walk cycle, happy bounce)
   * with optional smooth cross-fade blending from the rig's current pose.
   */
  play(clipName, options = {}) {
    if (!Object.hasOwn(this.clips, clipName)) return false;
    const clip = this.clips[clipName];
    if (!this.rig || !clip || !Array.isArray(clip.keyframes) || clip.keyframes.length === 0) {
      return false;
    }
    const speed = options.speed === undefined ? 1 : options.speed;
    const blend = options.blendMs ?? 120;
    const duration = clip.durationMs ?? 600;
    if (!Number.isFinite(speed) || speed === 0 || !Number.isFinite(blend) || !Number.isFinite(duration)) return false;
    this._startBlend(false);
    this._mode = 'clip';
    this._currentName = clipName;
    this._clip = clip;
    this._clipTime = 0;
    this._clipLoop = options.loop !== undefined ? Boolean(options.loop) : clip.loop !== false;
    this._clipSpeed = speed;
    this._blendElapsed = 0;
    this._blendDuration = Math.max(0, blend);
    this._clipDuration = Math.max(16, duration);
    if (!this._clipLoop) {
      if (speed < 0) this._clipTime = this._clipDuration;
      this._blendDuration = Math.min(this._blendDuration, this._clipDuration / Math.abs(speed));
    }
    this._onComplete = typeof options.onComplete === 'function' ? options.onComplete : null;
    return true;
  }

  stop() {
    this._mode = 'idle';
    this._clip = null;
    this._onComplete = null;
    return this;
  }

  _applyTransition(p) {
    const bones = this.rig._boneList;
    for (let i = 0; i < bones.length; i++) {
      const bone = bones[i];
      const name = bone.boneName;
      const from = this._fromSnapshot.get(name) || ZERO_DELTA;
      const to = boneDelta(this._targetPose, name);
      const tx = to.x !== undefined ? to.x : 0;
      const ty = to.y !== undefined ? to.y : 0;
      const trot = to.rotation !== undefined ? to.rotation : 0;
      const tsx = to.scaleX !== undefined ? to.scaleX : 1;
      const tsy = to.scaleY !== undefined ? to.scaleY : 1;

      bone.x = bone.restX + lerp(from.x, tx, p);
      bone.y = bone.restY + lerp(from.y, ty, p);
      bone.rotation = bone.restRotation + lerp(from.rotation, trot, p);
      bone.scaleX = bone.restScaleX * lerp(from.scaleX, tsx, p);
      bone.scaleY = bone.restScaleY * lerp(from.scaleY, tsy, p);
    }
  }

  _sampleClip(normT, blendAlpha) {
    const kfs = this._clip.keyframes;
    let prev = kfs[0];
    let next = kfs[kfs.length - 1];
    let localT = 0;

    if (kfs.length === 1) {
      prev = kfs[0];
      next = kfs[0];
      localT = 0;
    } else {
      // Find surrounding keyframes in [0, 1]
      let found = false;
      for (let i = 0; i < kfs.length - 1; i++) {
        if (normT >= kfs[i].t && normT <= kfs[i + 1].t) {
          prev = kfs[i];
          next = kfs[i + 1];
          const span = next.t - prev.t;
          localT = span > 0 ? (normT - prev.t) / span : 0;
          found = true;
          break;
        }
      }
      if (!found) {
        if (this._clipLoop) {
          // Wrap smoothly from last keyframe back to first keyframe
          prev = kfs[kfs.length - 1];
          next = kfs[0];
          const span = 1 - prev.t + next.t;
          const dist = normT >= prev.t ? normT - prev.t : 1 - prev.t + normT;
          localT = span > 0 ? dist / span : 0;
        } else {
          prev = normT < kfs[0].t ? kfs[0] : kfs[kfs.length - 1];
          next = prev;
          localT = 1;
        }
      }
    }

    const eased = easeInOutQuad(Math.max(0, Math.min(1, localT)));
    const bones = this.rig._boneList;
    for (let i = 0; i < bones.length; i++) {
      const bone = bones[i];
      const name = bone.boneName;
      const a = boneDelta(prev.bones, name);
      const b = boneDelta(next.bones, name);

      let cx = lerp(a.x ?? 0, b.x ?? 0, eased);
      let cy = lerp(a.y ?? 0, b.y ?? 0, eased);
      let crot = lerp(a.rotation ?? 0, b.rotation ?? 0, eased);
      let csx = lerp(a.scaleX ?? 1, b.scaleX ?? 1, eased);
      let csy = lerp(a.scaleY ?? 1, b.scaleY ?? 1, eased);

      if (blendAlpha < 1) {
        const from = this._fromSnapshot.get(name) || ZERO_DELTA;
        cx = lerp(from.x, cx, blendAlpha);
        cy = lerp(from.y, cy, blendAlpha);
        crot = lerp(from.rotation, crot, blendAlpha);
        csx = lerp(from.scaleX, csx, blendAlpha);
        csy = lerp(from.scaleY, csy, blendAlpha);
      }

      bone.x = bone.restX + cx;
      bone.y = bone.restY + cy;
      bone.rotation = bone.restRotation + crot;
      bone.scaleX = bone.restScaleX * csx;
      bone.scaleY = bone.restScaleY * csy;
    }
  }

  update(dtMs) {
    if (!this.active || !this.rig || this._mode === 'idle') return;
    if (!Number.isFinite(dtMs) || dtMs <= 0) return;

    if (this._mode === 'transition') {
      this._transElapsed += dtMs;
      const raw = this._transDuration - this._transElapsed <= this._transDuration * 1e-12
        ? 1 : this._transElapsed / this._transDuration;
      this._applyTransition(this._transEasing(raw));
      if (raw >= 1) {
        const finishedName = this._currentName;
        const callback = this._onComplete;
        this._mode = 'idle';
        this._onComplete = null;
        if (callback) callback(finishedName);
      }
      return;
    }

    if (this._mode === 'clip' && this._clip) {
      const dur = this._clipDuration;
      const nextTime = this._clipTime + dtMs * this._clipSpeed;
      if (!Number.isFinite(nextTime)) return;
      this._clipTime = nextTime;
      this._blendElapsed += dtMs;
      const blendAlpha = this._blendDuration > 0 ? Math.min(1, this._blendElapsed / this._blendDuration) : 1;

      if (this._clipLoop) {
        const normT = (this._clipTime % dur) / dur;
        this._sampleClip(normT < 0 ? normT + 1 : normT, blendAlpha);
      } else {
        // Fractional frame steps may leave a rounding residual at either endpoint.
        const reverse = this._clipSpeed < 0;
        const remaining = reverse ? this._clipTime : dur - this._clipTime;
        const finished = remaining <= dur * 1e-12;
        if (finished) this._clipTime = reverse ? 0 : dur;
        const normT = Math.max(0, Math.min(1, this._clipTime / dur));
        this._sampleClip(normT, finished ? 1 : blendAlpha);
        if (finished) {
          const finishedName = this._currentName;
          const callback = this._onComplete;
          this._mode = 'idle';
          this._clip = null;
          this._onComplete = null;
          if (callback) callback(finishedName);
        }
      }
    }
  }

  dispose() {
    this.active = false;
    this.stop();
    this._fromSnapshot.clear();
    this.rig = null;
  }
}
