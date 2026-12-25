// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export class Camera2D {
  constructor() {
    this.offsetX = 0;
    this.offsetY = 0;
    this.zoom = 1;
    this._shakeIntensity = 0;
    this._shakeRemaining = 0;
    this._shakeDuration = 0;
    this._shakeX = 0;
    this._shakeY = 0;
    this._shakePhase = 0;
  }

  shake(intensity = 6, durationMs = 140) {
    this._shakeIntensity = Math.max(0, intensity);
    this._shakeDuration = Math.max(1, durationMs);
    this._shakeRemaining = this._shakeDuration;
  }

  update(dtMs) {
    if (this._shakeRemaining > 0) {
      this._shakeRemaining = Math.max(0, this._shakeRemaining - dtMs);
      const decay = this._shakeRemaining / this._shakeDuration;
      this._shakePhase += dtMs * 0.08;
      this._shakeX = Math.sin(this._shakePhase * 1.7) * this._shakeIntensity * decay;
      this._shakeY = Math.cos(this._shakePhase * 2.3) * this._shakeIntensity * decay;
    } else {
      this._shakeX = 0;
      this._shakeY = 0;
    }
  }

  get renderX() {
    return this.offsetX + this._shakeX;
  }

  get renderY() {
    return this.offsetY + this._shakeY;
  }
}
