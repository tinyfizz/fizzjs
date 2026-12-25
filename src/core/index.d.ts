// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export interface CanvasLike {
  width: number;
  height: number;
  getContext(contextId: '2d'): Context2DLike | null;
}

export interface Context2DLike {
  [key: string]: any;
}

export interface ImageLike {
  width: number;
  height: number;
  src: string;
  onload: (() => void) | null;
  onerror: ((err?: unknown) => void) | null;
}

export interface Viewport {
  width: number;
  height: number;
  dpr: number;
}

export interface RectBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SafeAreaSnapshot {
  safeArea: RectBounds;
  avoidAreas: RectBounds[];
}

export interface HostPointerEvent {
  type: 'down' | 'move' | 'up' | 'cancel';
  clientX: number;
  clientY: number;
  id?: number;
}

export interface HostAdapter {
  canvas: CanvasLike;
  now(): number;
  requestFrame(callback: (timeMs: number) => void): number;
  cancelFrame(id: number): void;
  createImage(): ImageLike;
  createOffscreenCanvas?(width: number, height: number): CanvasLike | null;
  getViewport(): Viewport;
  getSafeArea(): SafeAreaSnapshot | null;
  onResize(callback: (viewport: Viewport) => void): () => void;
  onVisibilityChange(callback: (visible: boolean) => void): () => void;
  onPointer(callback: (event: HostPointerEvent) => void): () => void;
  dispose?(): void;
}

export interface ThemeConfig {
  brand?: { name?: string; logo?: string };
  colors?: Record<string, string>;
  textures?: Record<string, string>;
  fonts?: Record<string, string>;
  sounds?: Record<string, string>;
  strings?: Record<string, string>;
  effects?: Record<string, unknown>;
}

export interface AppOptions {
  host: HostAdapter;
  designWidth?: number;
  designHeight?: number;
  maxDpr?: number;
  theme?: ThemeConfig;
}

export type EaseFn = (t: number) => number;

export declare const Ease: {
  linear: EaseFn;
  quadIn: EaseFn;
  quadOut: EaseFn;
  quadInOut: EaseFn;
  cubicOut: EaseFn;
  backOut: EaseFn;
  elasticOut: EaseFn;
  bounceOut: EaseFn;
};

export declare class TweenHandle {
  onComplete(fn: () => void): this;
  cancel(): void;
  readonly active: boolean;
}

export declare class TweenManager {
  to(target: Record<string, any>, props: Record<string, number>, durationMs?: number, ease?: EaseFn): TweenHandle;
  fromTo(target: Record<string, any>, fromProps: Record<string, number>, toProps: Record<string, number>, durationMs?: number, ease?: EaseFn): TweenHandle;
  delay(durationMs?: number): TweenHandle;
  killOf(target: unknown): void;
  clear(): void;
  update(dtMs: number): void;
  readonly count: number;
}

export declare class AssetLoader {
  constructor(host: HostAdapter, theme?: ThemeConfig | null);
  setTheme(theme?: ThemeConfig | null): void;
  color(name: string, fallback?: string): string;
  string(name: string, fallback?: string): string;
  load(manifest: Record<string, string>): Promise<void>;
  get(key: string): ImageLike | null;
  has(key: string): boolean;
  unload(key: string): void;
  clear(): void;
}

export declare class SafeLayout {
  constructor(designWidth: number, designHeight: number);
  designWidth: number;
  designHeight: number;
  dpr: number;
  physicalWidth: number;
  physicalHeight: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  updateViewport(logicalWidth: number, logicalHeight: number, dpr: number): void;
  updateSafeArea(snapshot: SafeAreaSnapshot | null): void;
  screenToDesign(screenX: number, screenY: number): { x: number; y: number };
  designToScreen(designX: number, designY: number): { x: number; y: number };
  getViewportDesignRect(): RectBounds & { width: number; height: number };
  getSafeRect(): RectBounds & { width: number; height: number };
  getAvoidRects(): Array<RectBounds & { width: number; height: number }>;
  centeredBand(y: number, height: number, padding?: number): RectBounds & { width: number; height: number; centerX: number };
  isPointInteractive(designX: number, designY: number): boolean;
  clampToSafe(x: number, y: number): { x: number; y: number };
}

export interface FizzApp {
  readonly host: HostAdapter;
  readonly ctx: Context2DLike;
  readonly layout: SafeLayout;
  readonly assets: AssetLoader;
  readonly tweens: TweenManager;
  readonly designWidth: number;
  readonly designHeight: number;
  readonly scene: any;
  readonly isRunning: boolean;
  readonly isPaused: boolean;
  mount(scene: any): void;
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
  afterNextRender(fn: () => void): void;
  step(dtMs?: number): void;
  destroy(): void;
}

export declare function createApp(options: AppOptions): FizzApp;
