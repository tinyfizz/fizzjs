// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export interface ToneOptions {
  type?: 'sine' | 'square' | 'sawtooth' | 'triangle';
  durationMs?: number;
  attackMs?: number;
  volume?: number;
  endFreq?: number;
}

export type SynthPreset = 'pop' | 'click' | 'coin' | 'jump' | 'hit' | 'win';

export interface Metronome {
  readonly bpm: number;
  readonly beatMs: number;
  readonly beat: number;
  readonly phase: number;
  update(dtMs: number): boolean;
  reset(): void;
}

export interface AudioSynth {
  readonly isSupported: boolean;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  unlock(): void;
  tone(freqOrNote: number | string, options?: ToneOptions): boolean;
  playEffect(preset: SynthPreset): boolean;
  dispose(): void;
}

export declare function noteToFreq(note: number | string): number;
export declare function createMetronome(bpm?: number, onBeat?: (beat: number) => void): Metronome;
export declare function createAudioSynth(options?: {
  AudioContext?: any;
  audioContext?: any;
  muted?: boolean;
}): AudioSynth;
