// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export function getNodeGlobalBounds(node) {
  const g = node.getGlobalPosition();
  const sx = node.scaleX || 1;
  const sy = node.scaleY || 1;
  const w = (node.width || 0) * Math.abs(sx);
  const h = (node.height || 0) * Math.abs(sy);
  const ax = node.anchor ? node.anchor[0] : 0;
  const ay = node.anchor ? node.anchor[1] : 0;
  const left = g.x - w * ax;
  const top = g.y - h * ay;
  return {
    left,
    top,
    right: left + w,
    bottom: top + h,
    width: w,
    height: h,
    cx: left + w * 0.5,
    cy: top + h * 0.5,
  };
}

function pointInBounds(px, py, b) {
  return px >= b.left && px <= b.right && py >= b.top && py <= b.bottom;
}

export function createDropZone(node, options = {}) {
  return {
    node,
    id: options.id !== undefined ? options.id : null,
    accept: typeof options.accept === 'function' ? options.accept : null,
    onEnter: typeof options.onEnter === 'function' ? options.onEnter : null,
    onLeave: typeof options.onLeave === 'function' ? options.onLeave : null,
    onDrop: typeof options.onDrop === 'function' ? options.onDrop : null,
  };
}

export function makeDraggable(node, options = {}) {
  const zones = Array.isArray(options.zones) ? options.zones : [];
  const data = options.data !== undefined ? options.data : null;
  const snap = options.snap !== undefined ? options.snap : 'center'; // 'center' | 'none'
  const raiseOnDrag = options.raiseOnDrag !== undefined ? Boolean(options.raiseOnDrag) : true;
  const dragZIndex = options.dragZIndex !== undefined ? options.dragZIndex : 1000;
  const tweens = options.tweens || null;
  const returnDurationMs = options.returnDurationMs !== undefined ? options.returnDurationMs : 180;
  const returnEase = options.returnEase || null;

  let originX = node.x;
  let originY = node.y;
  let originZ = node.zIndex || 0;
  let dragging = false;
  let activePointerId = null;
  let returning = false;
  let hoveredZone = null;
  let active = true;

  const findZone = () => {
    const nb = getNodeGlobalBounds(node);
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      if (!z || !z.node || z.node.visible === false) continue;
      if (z.accept && !z.accept(data, node, z)) continue;
      const zb = getNodeGlobalBounds(z.node);
      if (pointInBounds(nb.cx, nb.cy, zb)) return z;
    }
    return null;
  };

  const setHovered = (next) => {
    if (next === hoveredZone) return;
    if (hoveredZone && hoveredZone.onLeave) hoveredZone.onLeave({ node, data, zone: hoveredZone });
    hoveredZone = next;
    if (hoveredZone && hoveredZone.onEnter) hoveredZone.onEnter({ node, data, zone: hoveredZone });
    if (typeof options.onHoverZone === 'function') options.onHoverZone(hoveredZone, node, data);
  };

  const animateBack = () => {
    if (tweens && returnDurationMs > 0) {
      returning = true;
      tweens.killOf(node);
      const handle = tweens.to(node, { x: originX, y: originY }, returnDurationMs, returnEase || undefined);
      if (handle && typeof handle.onComplete === 'function') {
        handle.onComplete(() => { returning = false; });
      }
    } else {
      returning = false;
      node.x = originX;
      node.y = originY;
    }
  };

  const onDown = (evt) => {
    if (!active || dragging) return;
    if (tweens) tweens.killOf(node);
    dragging = true;
    activePointerId = evt && evt.pointerId !== undefined ? evt.pointerId : 0;
    if (!returning) {
      originX = node.x;
      originY = node.y;
    }
    returning = false;
    originZ = node.zIndex || 0;
    if (raiseOnDrag) node.zIndex = dragZIndex;
    if (typeof options.onDragStart === 'function') {
      options.onDragStart({ node, data, x: node.x, y: node.y });
    }
  };

  const onMove = (evt) => {
    if (!active || !dragging) return;
    const pid = evt && evt.pointerId !== undefined ? evt.pointerId : 0;
    if (activePointerId !== null && pid !== activePointerId) return;
    const p = node.parent;
    const sx = p && p.scaleX ? p.scaleX : 1;
    const sy = p && p.scaleY ? p.scaleY : 1;
    node.x += evt.dx / sx;
    node.y += evt.dy / sy;
    setHovered(findZone());
  };

  const onUp = (evt) => {
    if (!active || !dragging) return;
    const pid = evt && evt.pointerId !== undefined ? evt.pointerId : 0;
    if (activePointerId !== null && pid !== activePointerId) return;
    dragging = false;
    activePointerId = null;
    if (evt && evt.cancelled) {
      setHovered(null);
      if (raiseOnDrag) node.zIndex = originZ;
      if (evt.immediate) {
        returning = false;
        if (tweens) tweens.killOf(node);
        node.x = originX;
        node.y = originY;
      } else {
        animateBack();
      }
      if (typeof options.onCancel === 'function') {
        options.onCancel({ node, data, x: originX, y: originY, cancelled: true });
      }
      return;
    }
    const targetZone = findZone();
    setHovered(null);
    if (raiseOnDrag) node.zIndex = originZ;

    if (targetZone) {
      if (snap === 'center') {
        const zb = getNodeGlobalBounds(targetZone.node);
        const parentPos = node.parent && !node.parent._isScene
          ? node.parent.getGlobalPosition()
          : { x: 0, y: 0 };
        const psx = node.parent && node.parent.scaleX ? node.parent.scaleX : 1;
        const psy = node.parent && node.parent.scaleY ? node.parent.scaleY : 1;
        const ax = node.anchor ? node.anchor[0] : 0;
        const ay = node.anchor ? node.anchor[1] : 0;
        const w = (node.width || 0) * (node.scaleX || 1);
        const h = (node.height || 0) * (node.scaleY || 1);
        node.x = (zb.cx - parentPos.x) / psx + w * (ax - 0.5);
        node.y = (zb.cy - parentPos.y) / psy + h * (ay - 0.5);
      }
      const payload = { node, data, zone: targetZone, x: node.x, y: node.y };
      if (targetZone.onDrop) targetZone.onDrop(payload);
      if (typeof options.onDrop === 'function') options.onDrop(payload);
    } else {
      animateBack();
      if (typeof options.onCancel === 'function') {
        options.onCancel({ node, data, x: originX, y: originY });
      }
    }
  };

  node.onPointerDown(onDown);
  node.onDrag(onMove);
  node.onPointerUp(onUp);

  return {
    reset() {
      dragging = false;
      activePointerId = null;
      setHovered(null);
      if (raiseOnDrag) node.zIndex = originZ;
      node.x = originX;
      node.y = originY;
    },
    destroy() {
      if (!active) return;
      active = false;
      dragging = false;
      activePointerId = null;
      setHovered(null);
      if (typeof node.offPointerDown === 'function') node.offPointerDown(onDown);
      if (typeof node.offDrag === 'function') node.offDrag(onMove);
      if (typeof node.offPointerUp === 'function') node.offPointerUp(onUp);
    },
  };
}
