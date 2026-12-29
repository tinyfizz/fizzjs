// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export function createHostAudio(api, options, createFallback) {
  const { audioMap, maxSfxCache = 8, maxConcurrentAudio = 9 } = options;
  const cache = new Map();
  const capacity = Math.max(1, maxSfxCache);
  const limit = Math.max(1, maxConcurrentAudio);
  let bgm = null;
  let muted = false;
  let seq = 0;

  function stop(entry) {
    entry.playing = false;
    try {
      if (entry.native && typeof entry.inst.stop === 'function') {
        // Without paused, a delayed stop cannot be attributed to a later replay.
        entry.stopping = !!entry.inst.onStop && typeof entry.inst.paused !== 'boolean';
        entry.inst.stop();
      } else {
        entry.inst.pause();
        entry.inst.currentTime = 0;
      }
    } catch { /* Already stopped. */ }
  }

  function stopSfx(entry) {
    if (entry.playing || !entry.native) stop(entry);
  }

  function destroy(entry) {
    if (entry.native) {
      try { entry.inst.destroy?.(); } catch { /* Native context already released. */ }
    }
  }

  function release(entry) {
    stop(entry);
    destroy(entry);
  }

  function createEntry(src, isSfx = false) {
    const native = typeof api?.createInnerAudioContext === 'function';
    const inst = native ? api.createInnerAudioContext() : createFallback?.(src);
    if (!inst) return null;
    const entry = { src, native, inst, playing: false, lastUsed: 0 };
    const end = () => { entry.playing = false; };
    const paused = () => {
      entry.stopping = false;
      if (inst.paused !== false) end();
    };
    try {
      if (native) {
        inst.src = src;
        inst.onEnded?.(end);
        inst.onError?.(end);
        if (isSfx) inst.onStop?.(paused);
      } else {
        inst.addEventListener?.('ended', end);
        inst.addEventListener?.('error', end);
        if (isSfx) inst.addEventListener?.('pause', paused);
      }
      return entry;
    } catch (error) {
      release(entry);
      throw error;
    }
  }

  function start(entry) {
    const token = ++seq;
    entry.lastUsed = token;
    entry.playing = true;
    const fail = () => { if (entry.lastUsed === token) entry.playing = false; };
    try { entry.inst.play()?.catch?.(fail); } catch { fail(); }
  }

  function countActive() {
    let n = 0;
    for (const entry of cache.values()) if (entry.playing) n++;
    return n;
  }

  // Cache pressure evicts idle tracks first. Concurrency pressure must stop a live one.
  function evict(remove) {
    let victim;
    for (const entry of cache.values()) {
      if (!remove && !entry.playing) continue;
      if (!victim || (victim.playing !== entry.playing ? !entry.playing : entry.lastUsed < victim.lastUsed)) victim = entry;
    }
    if (!victim) return false;
    if (remove) {
      cache.delete(victim.src);
      release(victim);
    } else stop(victim);
    return true;
  }

  return {
    playSfx(keyOrUrl, playOpts = {}) {
      if (muted || !keyOrUrl) return;
      const src = audioMap?.[keyOrUrl] || keyOrUrl;
      try {
        let entry = cache.get(src);
        if (entry) {
          stopSfx(entry);
          if (entry.stopping) {
            cache.delete(src);
            destroy(entry);
            entry = null;
          } else if (entry.native) entry.inst.seek?.(0);
        }
        if (!entry) {
          if (cache.size >= capacity) evict(true);
          entry = createEntry(src, true);
          if (!entry) return;
          cache.set(src, entry);
        }
        if (countActive() + (bgm?.playing ? 1 : 0) >= limit && !evict(false)) return;
        entry.inst.volume = playOpts.volume ?? 0.7;
        start(entry);
      } catch { /* Ignore transient host audio errors. */ }
    },

    playBgm(keyOrUrl, playOpts = {}) {
      if (!keyOrUrl) return;
      const src = audioMap?.[keyOrUrl] || keyOrUrl;
      let next;
      try {
        next = bgm?.src === src ? bgm : createEntry(src);
        if (!next) return;
        next.inst.loop = playOpts.loop === undefined || Boolean(playOpts.loop);
        next.inst.volume = playOpts.volume ?? 0.4;
      } catch {
        if (next && next !== bgm) release(next);
        return;
      }
      if (bgm && next !== bgm) release(bgm);
      bgm = next;
      if (muted) bgm.playing = true;
      else {
        if (countActive() >= limit) evict(false);
        start(bgm);
      }
    },

    stopBgm() {
      if (bgm) stop(bgm);
    },

    setMuted(value) {
      muted = Boolean(value);
      if (muted) {
        cache.forEach(stopSfx);
        if (bgm) {
          bgm.lastUsed = ++seq;
          try { bgm.inst.pause?.(); } catch { /* Already paused. */ }
        }
      } else if (bgm?.playing) start(bgm);
    },

    isMuted() { return muted; },

    dispose() {
      cache.forEach(release);
      cache.clear();
      if (bgm) release(bgm);
      bgm = null;
    },
  };
}
