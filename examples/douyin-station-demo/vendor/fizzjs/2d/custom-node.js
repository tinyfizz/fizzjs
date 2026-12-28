// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from './node.js';

export class CustomNode2D extends Node2D {
  constructor(props = {}) {
    super(props);
    this.draw = typeof props.draw === 'function' ? props.draw : null;
  }

  _drawSelf(ctx) {
    if (!this.draw) return;
    const ox = -this.width * this.anchor[0];
    const oy = -this.height * this.anchor[1];
    ctx.save();
    try {
      if (ox !== 0 || oy !== 0) ctx.translate(ox, oy);
      this.draw(ctx, this);
    } finally {
      ctx.restore();
    }
  }
}
