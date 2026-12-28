// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

const NOTE_OFFSETS = {
  C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11,
};

export function noteToFreq(note) {
  if (typeof note === 'number') return note;
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(note || '').trim());
  if (!m) return 440;
  let semi = NOTE_OFFSETS[m[1].toUpperCase()];
  if (m[2] === '#') semi += 1;
  else if (m[2] === 'b') semi -= 1;
  const octave = Number(m[3]);
  const midi = (octave + 1) * 12 + semi;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function createMetronome(bpm = 120, onBeat) {
  const safeBpm = Math.max(20, Math.min(300, Number(bpm) || 120));
  const beatMs = 60000 / safeBpm;
  let elapsedMs = 0;
  let beat = 0;

  return {
    get bpm() {
      return safeBpm;
    },
    get beatMs() {
      return beatMs;
    },
    get beat() {
      return beat;
    },
    get phase() {
      return (elapsedMs % beatMs) / beatMs;
    },
    update(dtMs) {
      if (dtMs <= 0) return false;
      elapsedMs += dtMs;
      const nextBeat = Math.floor(elapsedMs / beatMs);
      if (nextBeat > beat) {
        beat = nextBeat;
        if (typeof onBeat === 'function') onBeat(beat);
        return true;
      }
      return false;
    },
    reset() {
      elapsedMs = 0;
      beat = 0;
    },
  };
}

export function createAudioSynth(options = {}) {
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  const AudioCtx = options.AudioContext || g.AudioContext || g.webkitAudioContext || null;
  const ownsContext = !options.audioContext;
  let ctx = options.audioContext || null;
  let muted = Boolean(options.muted);

  const ensureContext = () => {
    if (ctx) return ctx;
    if (typeof AudioCtx === 'function') {
      try {
        ctx = new AudioCtx();
      } catch (_err) {
        return null;
      }
    }
    return ctx;
  };

  const playTone = (freqOrNote, options = {}) => {
    if (muted) return false;
    const ac = ensureContext();
    if (!ac || typeof ac.createOscillator !== 'function' || typeof ac.createGain !== 'function') {
      return false;
    }
    const freq = noteToFreq(freqOrNote);
    const now = typeof ac.currentTime === 'number' ? ac.currentTime : 0;
    const dur = Math.max(0.02, (options.durationMs !== undefined ? options.durationMs : 140) * 0.001);
    const attack = Math.max(0.002, (options.attackMs !== undefined ? options.attackMs : 8) * 0.001);
    const vol = options.volume !== undefined ? options.volume : 0.25;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = options.type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (options.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.onended = () => {
      osc.onended = null;
      try { osc.disconnect(); } catch (_err) {}
      try { gain.disconnect(); } catch (_err) {}
    };
    osc.start(now);
    osc.stop(now + dur + 0.02);
    return true;
  };

  return {
    get isSupported() {
      return Boolean(ctx || typeof AudioCtx === 'function');
    },
    setMuted(v) {
      muted = Boolean(v);
    },
    isMuted() {
      return muted;
    },
    unlock() {
      const ac = ensureContext();
      if (ac && ac.state === 'suspended' && typeof ac.resume === 'function') {
        try {
          const p = ac.resume();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_err) {}
      }
    },
    tone: playTone,
    playEffect(preset) {
      if (preset === 'pop' || preset === 'click') {
        return playTone(520, { type: 'sine', durationMs: 70, endFreq: 780, volume: 0.2 });
      }
      if (preset === 'coin') {
        return playTone('E5', { type: 'triangle', durationMs: 140, endFreq: noteToFreq('B5'), volume: 0.22 });
      }
      if (preset === 'jump') {
        return playTone(260, { type: 'sine', durationMs: 160, endFreq: 560, volume: 0.22 });
      }
      if (preset === 'hit') {
        return playTone(180, { type: 'sawtooth', durationMs: 110, endFreq: 65, volume: 0.18 });
      }
      if (preset === 'win') {
        playTone('C5', { type: 'triangle', durationMs: 160, volume: 0.22 });
        return playTone('G5', { type: 'triangle', durationMs: 260, volume: 0.22 });
      }
      return false;
    },
    dispose() {
      if (ownsContext && ctx && typeof ctx.close === 'function') {
        try { ctx.close(); } catch (_err) {}
      }
      ctx = null;
    },
  };
}
