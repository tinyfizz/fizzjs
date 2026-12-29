// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

const DEFAULT_KEY_MAP = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  confirm: ['Enter', 'Space'],
  cancel: ['Escape', 'Backspace'],
};

function applyDeadZone(v, dz) {
  if (!Number.isFinite(v)) return 0;
  const av = Math.abs(v);
  if (av < dz) return 0;
  const scaled = (av - dz) / Math.max(0.001, 1 - dz);
  return v < 0 ? -Math.min(1, scaled) : Math.min(1, scaled);
}

function pickDirection(x, y) {
  if (Math.hypot(x, y) < 0.25) return null;
  if (Math.abs(x) >= Math.abs(y)) return x > 0 ? 'right' : 'left';
  return y > 0 ? 'down' : 'up';
}

export function createInput(host, options = {}) {
  const deadZone = Number.isFinite(options.deadZone) && options.deadZone >= 0 ? options.deadZone : 0.15;
  const gamepadIndex = options.gamepadIndex !== undefined ? options.gamepadIndex : 0;
  const keyMap = {
    up: (options.keyMap && options.keyMap.up) || DEFAULT_KEY_MAP.up,
    down: (options.keyMap && options.keyMap.down) || DEFAULT_KEY_MAP.down,
    left: (options.keyMap && options.keyMap.left) || DEFAULT_KEY_MAP.left,
    right: (options.keyMap && options.keyMap.right) || DEFAULT_KEY_MAP.right,
    confirm: (options.keyMap && options.keyMap.confirm) || DEFAULT_KEY_MAP.confirm,
    cancel: (options.keyMap && options.keyMap.cancel) || DEFAULT_KEY_MAP.cancel,
  };

  const downKeys = new Set();
  const listeners = new Set();
  let prevConfirm = false;
  let prevCancel = false;
  let pendingConfirm = false;
  let pendingCancel = false;
  let hidden = false;
  let blurred = false;
  let disposed = false;
  let syncButtons = false;
  const subscriptions = [];
  const inactive = () => hidden || blurred || disposed;

  function release(...errors) {
    disposed = true;
    clearKeys();
    listeners.clear();
    while (subscriptions.length) {
      try { subscriptions.pop()?.(); } catch (error) { errors.push(error); }
    }
    if (errors.length) throw errors[0];
  }

  function clearKeys() {
    downKeys.clear();
    prevConfirm = prevCancel = pendingConfirm = pendingCancel = false;
  }

  try {
    subscriptions.push(host?.onBlur?.(() => {
      blurred = Boolean(host.onFocus);
      syncButtons = true;
      clearKeys();
    }));
    subscriptions.push(host?.onFocus?.(() => { blurred = false; }));
    subscriptions.push(host?.onVisibilityChange?.((visible) => {
      hidden = !visible;
      syncButtons = true;
      clearKeys();
    }));
    subscriptions.push(host?.onKey?.((evt) => {
      if (inactive() || !evt?.code) return;
      if (evt.type === 'down') {
        // Preserve sub-frame presses until the next read, ignoring auto-repeat.
        if (!evt.repeat && !downKeys.has(evt.code)) {
          if (keyMap.confirm.includes(evt.code) && !anyKey(keyMap.confirm)) pendingConfirm = true;
          if (keyMap.cancel.includes(evt.code) && !anyKey(keyMap.cancel)) pendingCancel = true;
          downKeys.add(evt.code);
        }
      } else if (evt.type === 'up') {
        downKeys.delete(evt.code);
      }
      listeners.forEach((fn) => fn(evt));
    }));
  } catch (error) {
    release(error);
  }

  function anyKey(codes) {
    for (let i = 0; i < codes.length; i++) {
      if (downKeys.has(codes[i])) return true;
    }
    return false;
  }

  return {
    isDown(code) {
      return downKeys.has(code);
    },
    onKey(fn) {
      if (disposed || typeof fn !== 'function') return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read() {
      let x = (anyKey(keyMap.right) ? 1 : 0) - (anyKey(keyMap.left) ? 1 : 0);
      let y = (anyKey(keyMap.down) ? 1 : 0) - (anyKey(keyMap.up) ? 1 : 0);
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }

      let confirm = anyKey(keyMap.confirm);
      let cancel = anyKey(keyMap.cancel);
      let gamepadConnected = false;

      if (!inactive() && host?.getGamepad) {
        const pad = host.getGamepad(gamepadIndex);
        if (pad && pad.connected) {
          gamepadConnected = true;
          const ax = pad.axes && pad.axes.length > 0 ? applyDeadZone(pad.axes[0], deadZone) : 0;
          const ay = pad.axes && pad.axes.length > 1 ? applyDeadZone(pad.axes[1], deadZone) : 0;
          const btns = pad.buttons || [];
          const dpadX = (btns[15] ? 1 : 0) - (btns[14] ? 1 : 0);
          const dpadY = (btns[13] ? 1 : 0) - (btns[12] ? 1 : 0);

          if (dpadX !== 0 || dpadY !== 0) {
            x = dpadX;
            y = dpadY;
          } else if (ax !== 0 || ay !== 0) {
            x = ax;
            y = ay;
          }

          if (btns[0]) confirm = true;
          if (btns[1]) cancel = true;
        }
      }

      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }

      const confirmJustPressed = pendingConfirm || (!syncButtons && confirm && !prevConfirm);
      const cancelJustPressed = pendingCancel || (!syncButtons && cancel && !prevCancel);
      if (!inactive()) syncButtons = false;
      pendingConfirm = pendingCancel = false;
      prevConfirm = confirm;
      prevCancel = cancel;

      return {
        x,
        y,
        direction: pickDirection(x, y),
        confirm,
        cancel,
        confirmJustPressed,
        cancelJustPressed,
        gamepadConnected,
      };
    },
    reset: clearKeys,
    dispose() { release(); },
  };
}
