// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export class SafeLayout {
  constructor(designWidth, designHeight) {
    this.designWidth = designWidth;
    this.designHeight = designHeight;
    this.logicalWidth = designWidth;
    this.logicalHeight = designHeight;
    this.dpr = 1;
    this.physicalWidth = designWidth;
    this.physicalHeight = designHeight;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this._snapshot = null;
  }

  get designScale() {
    return this.designWidth / 390;
  }

  get sizeClass() {
    const sa = this._snapshot && this._snapshot.safeArea;
    const saW = sa ? sa.right - sa.left : 0;
    const saH = sa ? sa.bottom - sa.top : 0;
    const safeW = saW > 0 ? saW : this.logicalWidth;
    const safeH = saH > 0 ? saH : this.logicalHeight;
    if (safeW >= 600 || (safeW > safeH && safeW >= 480)) return 'wide';
    if (safeH < 560 || safeW < 340) return 'compact';
    return 'regular';
  }

  dp(pt) {
    const n = Number(pt);
    if (!Number.isFinite(n)) return 0;
    const ls = this.scale / (this.dpr || 1);
    return ls > 0 ? n / ls : n;
  }

  updateViewport(logicalWidth, logicalHeight, dpr) {
    const rawDpr = Number(dpr);
    const safeDpr = Number.isFinite(rawDpr) && rawDpr >= 1 ? rawDpr : 1;
    const rawW = Number(logicalWidth);
    const rawH = Number(logicalHeight);
    const lw = Number.isFinite(rawW) && rawW > 0 ? rawW : this.designWidth;
    const lh = Number.isFinite(rawH) && rawH > 0 ? rawH : this.designHeight;
    const pw = Math.max(1, Math.round(lw * safeDpr));
    const ph = Math.max(1, Math.round(lh * safeDpr));
    this.logicalWidth = lw;
    this.logicalHeight = lh;
    this.dpr = safeDpr;
    this.physicalWidth = pw;
    this.physicalHeight = ph;
    this.scale = Math.min(pw / this.designWidth, ph / this.designHeight);
    this.offsetX = (pw - this.designWidth * this.scale) * 0.5;
    this.offsetY = (ph - this.designHeight * this.scale) * 0.5;
  }

  updateSafeArea(snapshot) {
    if (!snapshot || !snapshot.safeArea) {
      this._snapshot = null;
      return;
    }
    this._snapshot = {
      safeArea: {
        left: Number(snapshot.safeArea.left) || 0,
        top: Number(snapshot.safeArea.top) || 0,
        right: Number(snapshot.safeArea.right) || 0,
        bottom: Number(snapshot.safeArea.bottom) || 0,
      },
      avoidAreas: Array.isArray(snapshot.avoidAreas)
        ? snapshot.avoidAreas.map((r) => ({
            left: Number(r.left) || 0,
            top: Number(r.top) || 0,
            right: Number(r.right) || 0,
            bottom: Number(r.bottom) || 0,
          }))
        : [],
    };
  }

  screenToDesign(screenX, screenY) {
    return {
      x: (screenX * this.dpr - this.offsetX) / this.scale,
      y: (screenY * this.dpr - this.offsetY) / this.scale,
    };
  }

  designToScreen(designX, designY) {
    return {
      x: (designX * this.scale + this.offsetX) / this.dpr,
      y: (designY * this.scale + this.offsetY) / this.dpr,
    };
  }

  _rectScreenToDesign(rect) {
    const tl = this.screenToDesign(rect.left, rect.top);
    const br = this.screenToDesign(rect.right, rect.bottom);
    return {
      left: tl.x,
      top: tl.y,
      right: br.x,
      bottom: br.y,
      width: Math.max(0, br.x - tl.x),
      height: Math.max(0, br.y - tl.y),
    };
  }

  getViewportDesignRect() {
    const left = -this.offsetX / this.scale;
    const top = -this.offsetY / this.scale;
    const right = (this.physicalWidth - this.offsetX) / this.scale;
    const bottom = (this.physicalHeight - this.offsetY) / this.scale;
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  getSafeRect() {
    if (!this._snapshot) {
      return {
        left: 0,
        top: 0,
        right: this.designWidth,
        bottom: this.designHeight,
        width: this.designWidth,
        height: this.designHeight,
      };
    }
    return this._rectScreenToDesign(this._snapshot.safeArea);
  }

  getAvoidRects() {
    if (!this._snapshot) return [];
    return this._snapshot.avoidAreas.map((r) => this._rectScreenToDesign(r));
  }

  centeredBand(y, height, padding = 12) {
    const safe = this.getSafeRect();
    const avoids = this.getAvoidRects();
    const cx = this.designWidth * 0.5;
    const bandTop = y;
    const bandBottom = y + height;

    let leftLimit = safe.left + padding;
    let rightLimit = safe.right - padding;

    for (let i = 0; i < avoids.length; i++) {
      const a = avoids[i];
      if (a.bottom <= bandTop || a.top >= bandBottom) continue;
      if (a.right <= cx) {
        leftLimit = Math.max(leftLimit, a.right + padding);
      } else if (a.left >= cx) {
        rightLimit = Math.min(rightLimit, a.left - padding);
      } else {
        // Avoid area overlaps center axis; clamp whichever side gives more room
        const spaceLeft = a.left - leftLimit;
        const spaceRight = rightLimit - a.right;
        if (spaceLeft >= spaceRight) {
          rightLimit = Math.min(rightLimit, a.left - padding);
        } else {
          leftLimit = Math.max(leftLimit, a.right + padding);
        }
      }
    }

    const halfWidth = Math.max(0, Math.min(cx - leftLimit, rightLimit - cx));
    return {
      left: cx - halfWidth,
      right: cx + halfWidth,
      top: bandTop,
      bottom: bandBottom,
      width: halfWidth * 2,
      height,
      centerX: cx,
    };
  }

  isPointInteractive(designX, designY) {
    if (!this._snapshot) return true;
    const safe = this.getSafeRect();
    if (
      designX < safe.left ||
      designX > safe.right ||
      designY < safe.top ||
      designY > safe.bottom
    ) {
      return false;
    }
    const avoids = this.getAvoidRects();
    for (let i = 0; i < avoids.length; i++) {
      const a = avoids[i];
      if (
        designX >= a.left &&
        designX <= a.right &&
        designY >= a.top &&
        designY <= a.bottom
      ) {
        return false;
      }
    }
    return true;
  }

  clampToSafe(x, y) {
    const safe = this.getSafeRect();
    return {
      x: clamp(x, safe.left, safe.right),
      y: clamp(y, safe.top, safe.bottom),
    };
  }
}
