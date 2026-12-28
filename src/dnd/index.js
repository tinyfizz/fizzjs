// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export function getNodeGlobalBounds(node) {
  const x = -node.width * node.anchor[0];
  const y = -node.height * node.anchor[1];
  const a = node.localToGlobal(x, y);
  const b = node.localToGlobal(x + node.width, y);
  const c = node.localToGlobal(x, y + node.height);
  const d = node.localToGlobal(x + node.width, y + node.height);
  const left = Math.min(a.x, b.x, c.x, d.x);
  const right = Math.max(a.x, b.x, c.x, d.x);
  const top = Math.min(a.y, b.y, c.y, d.y);
  const bottom = Math.max(a.y, b.y, c.y, d.y);
  return {
    left, right, top, bottom, width: right - left, height: bottom - top,
    cx: (left + right) / 2, cy: (top + bottom) / 2,
  };
}

function center(node) {
  return node.localToGlobal(node.width * (0.5 - node.anchor[0]), node.height * (0.5 - node.anchor[1]));
}

function layer(node) {
  while (node.parent) node = node.parent;
  return node;
}

// localToGlobal stops at the world or HUD root. Only cross the camera when
// the two roots belong to the same scene and use different coordinate spaces.
function inLayer(point, from, to) {
  const scene = from._isScene ? from : from._scene;
  if (!scene || scene.destroyed || (to !== scene && to !== scene.hud)) return null;
  if (from === to) return point;
  if (to === scene) return scene.designToWorld(point.x, point.y);
  const layout = scene.app?.layout;
  const cx = layout ? layout.designWidth / 2 : 0;
  const cy = layout ? layout.designHeight / 2 : 0;
  const { renderX, renderY, zoom } = scene.camera;
  return {
    x: (point.x + renderX - cx) * zoom + cx,
    y: (point.y + renderY - cy) * zoom + cy,
  };
}

// Invert the full chain up to the same scene boundary as localToGlobal.
function toLocal(node, point, vector = false) {
  if (!node || node._isScene) return point;
  if (!node.visible || node.alpha <= 0 || !node.scaleX || !node.scaleY || node.destroyed) return null;
  const p = toLocal(node.parent, point, vector);
  if (!p) return null;
  return vector ? node.parentToLocal(p.x + node.x, p.y + node.y) : node.parentToLocal(p.x, p.y);
}

function moveBy(node, x, y) {
  const delta = toLocal(node.parent, { x, y }, true);
  if (delta) {
    node.x += delta.x;
    node.y += delta.y;
  }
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
  let returnTween = null;
  let hoveredZone = null;
  let active = true;

  const findZone = () => {
    const point = center(node);
    const source = layer(node);
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      if (!z || !z.node || z.node.visible === false) continue;
      const mapped = inLayer(point, source, layer(z.node));
      if (!mapped || (z.accept && !z.accept(data, node, z))) continue;
      const local = toLocal(z.node, mapped);
      if (!local || z.node.width <= 0 || z.node.height <= 0) continue;
      const x = local.x + z.node.width * z.node.anchor[0];
      const y = local.y + z.node.height * z.node.anchor[1];
      if (x >= 0 && x <= z.node.width && y >= 0 && y <= z.node.height) return z;
    }
    return null;
  };

  const setHovered = (next) => {
    if (next === hoveredZone) return;
    const previous = hoveredZone;
    hoveredZone = next;
    if (previous && previous.onLeave) previous.onLeave({ node, data, zone: previous });
    if (hoveredZone && hoveredZone.onEnter) hoveredZone.onEnter({ node, data, zone: hoveredZone });
    if (typeof options.onHoverZone === 'function') options.onHoverZone(hoveredZone, node, data);
  };

  const stopReturn = () => {
    returnTween?.cancel();
    returnTween = null;
  };

  const animateBack = () => {
    if (tweens && returnDurationMs > 0) {
      returnTween = tweens.to(node, { x: originX, y: originY }, returnDurationMs, returnEase || undefined);
    } else {
      node.x = originX;
      node.y = originY;
    }
  };

  const onDown = (evt) => {
    if (!active || dragging) return;
    dragging = true;
    activePointerId = evt && evt.pointerId !== undefined ? evt.pointerId : 0;
    if (!returnTween?.active) {
      originX = node.x;
      originY = node.y;
    }
    stopReturn();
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
    moveBy(node, evt.dx, evt.dy);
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

    // An onLeave handler may have removed the target or disposed the drag.
    if (!active) return;
    const to = targetZone && inLayer(center(targetZone.node), layer(targetZone.node), layer(node));
    if (to) {
      // A short accepted drop can still be within Scene2D's tap tolerance.
      evt._tapConsumed = true;
      if (snap === 'center') {
        const from = center(node);
        moveBy(node, to.x - from.x, to.y - from.y);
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
      stopReturn();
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
      stopReturn();
      if (dragging && raiseOnDrag) node.zIndex = originZ;
      dragging = false;
      activePointerId = null;
      setHovered(null);
      if (typeof node.offPointerDown === 'function') node.offPointerDown(onDown);
      if (typeof node.offDrag === 'function') node.offDrag(onMove);
      if (typeof node.offPointerUp === 'function') node.offPointerUp(onUp);
    },
  };
}
