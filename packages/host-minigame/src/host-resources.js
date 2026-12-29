// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

// A platform may omit offX, or throw without removing the callback. Detach its owner either way.
export function createRelay(callback) {
  const dispatch = (event) => callback?.(event);
  dispatch.detach = () => { callback = null; };
  return dispatch;
}

// Cleanup notifications must reach the other subscribers even if one throws.
export function notifyAll(items, callback, after) {
  const errors = [];
  for (const item of Array.from(items)) {
    try { callback(item); } catch (error) { errors.push(error); }
  }
  try { after?.(); } catch (error) { errors.push(error); }
  if (errors.length) throw errors[0];
}

export function createHostResources(audio, ...listeners) {
  const releases = [() => audio.dispose()];
  function release(...errors) {
    for (const group of listeners) group.clear();
    while (releases.length) {
      try { releases.pop()(); } catch (error) { errors.push(error); }
    }
    if (errors.length) throw errors[0];
  }
  return {
    bind(api, name, callback) {
      if (typeof api?.['on' + name] !== 'function') return;
      const relay = createRelay(callback);
      const off = api['off' + name];
      // Install the inverse before registering. Some platforms throw after adding the listener.
      let result;
      releases.push(() => {
        relay.detach();
        if (typeof off === 'function') off.call(api, relay);
        else if (typeof result === 'function') result();
        else if (typeof result?.unsubscribe === 'function') result.unsubscribe();
      });
      result = api['on' + name](relay);
    },
    track(dispose) { releases.push(dispose); },
    install(setup) {
      try { setup(); } catch (error) { release(error); }
    },
    dispose() { release(); },
  };
}

// Sync APIs use '' for missing data. A typed empty marker leaves all v0.8 strings literal.
export function createNativeStorage(api) {
  if (!api?.getStorageSync || !api.setStorageSync || !api.removeStorageSync) return undefined;
  return {
    getItem(key) {
      const raw = api.getStorageSync(key);
      if (raw == null || raw === '') return null;
      return raw.fizzjsEmpty === 1 ? '' : String(raw);
    },
    setItem(key, value) {
      const text = String(value);
      api.setStorageSync(key, text || { fizzjsEmpty: 1 });
    },
    removeItem(key) { api.removeStorageSync(key); },
    clear() { api.clearStorageSync?.(); },
  };
}
