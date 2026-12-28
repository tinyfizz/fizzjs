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
  clientX?: number;
  clientY?: number;
  x?: number;
  y?: number;
  id?: number;
}

export interface HostKeyEvent {
  type: 'down' | 'up';
  code: string;
  key: string;
  repeat?: boolean;
}

export interface HostGamepadState {
  id: string;
  connected: boolean;
  axes: number[];
  buttons: boolean[];
}

export interface HostAudioAdapter {
  playSfx(keyOrUrl: string, options?: { volume?: number }): void;
  playBgm(keyOrUrl: string, options?: { volume?: number; loop?: boolean }): void;
  stopBgm(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
}

export interface HostStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
}

export interface HostAdapter {
  canvas?: CanvasLike;
  getCanvas?(): CanvasLike;
  audio?: HostAudioAdapter;
  storage?: HostStorageAdapter;
  now(): number;
  requestFrame(callback: (timeMs: number) => void): number;
  cancelFrame(id: number): void;
  createImage(): ImageLike;
  createOffscreenCanvas?(width: number, height: number): CanvasLike | null;
  getViewport(): Viewport;
  getSafeArea(): SafeAreaSnapshot | null;
  exportImage?(options?: { type?: string; quality?: number }): Promise<string | null> | string | null;
  onResize(callback: (viewport: Viewport) => void): () => void;
  onSafeAreaChange?(callback: (snapshot: SafeAreaSnapshot | null) => void): () => void;
  onVisibilityChange(callback: (visible: boolean) => void): () => void;
  onMuteChange?(callback: (muted: boolean) => void): () => void;
  onPointer(callback: (event: HostPointerEvent) => void): () => void;
  onKey?(callback: (event: HostKeyEvent) => void): () => void;
  getGamepad?(index?: number): HostGamepadState | null;
  dispose?(): void;
}

export type LayoutSizeClass = 'compact' | 'regular' | 'wide';

export interface ResponsiveMetricsOverrides {
  uiScale?: number;
  titlePt?: number;
  headingPt?: number;
  bodyPt?: number;
  captionPt?: number;
  minFontPt?: number;
  buttonHeightPt?: number;
  buttonFontPt?: number;
  badgeFontPt?: number;
  gapPt?: number;
  paddingPt?: number;
  radiusPt?: number;
}

export interface ResponsiveMetrics {
  readonly sizeClass: LayoutSizeClass;
  uiScale: number;
  dp(pt: number): number;
  readonly titleSize: number;
  readonly headingSize: number;
  readonly bodySize: number;
  readonly captionSize: number;
  readonly minFontSize: number;
  readonly buttonHeight: number;
  readonly buttonFontSize: number;
  readonly badgeFontSize: number;
  readonly gap: number;
  readonly padding: number;
  readonly radius: number;
}

export declare function createResponsiveMetrics(
  layout?: SafeLayout | null,
  overrides?: ResponsiveMetricsOverrides,
  onChange?: () => void,
): ResponsiveMetrics;

export interface ThemeConfig {
  brand?: { name?: string; logo?: string };
  colors?: Record<string, string>;
  textures?: Record<string, string>;
  fonts?: Record<string, string>;
  sounds?: Record<string, string>;
  strings?: Record<string, string>;
  effects?: Record<string, unknown>;
  metrics?: ResponsiveMetricsOverrides;
}

export interface AppOptions {
  host: HostAdapter;
  designWidth?: number;
  designHeight?: number;
  maxDpr?: number;
  fontFamily?: string;
  uiScale?: number;
  fixedStepMs?: number;
  timeScale?: number;
  /**
   * Renderer mode. `'2d'` (default) acquires a 2D context and manages canvas backing dimensions.
   * `'none'` (@experimental) runs loop/time/events/assets/layout without acquiring a 2D context or resizing an external canvas.
   */
  renderer?: '2d' | 'none';
  seed?: number | string;
  theme?: ThemeConfig;
}

/** Public lifecycle contract implemented by Scene2D and custom scenes mounted via app.mount(). */
export interface SceneLike {
  readonly destroyed?: boolean;
  tweens?: TweenManager;
  timers?: TimerManager;
  onMount?(app: FizzApp<any>): void;
  onUnmount?(): void;
  dispose?(): void;
  cancelPointers?(immediate?: boolean): void;
  _update?(dtMs: number): void;
  _render?(ctx: Context2DLike, layout: SafeLayout): void;
  _handlePointer?(
    type: HostPointerEvent['type'],
    designX: number,
    designY: number,
    id?: number,
    layout?: SafeLayout,
  ): boolean;
}

export type AppEventName =
  | 'resize'
  | 'safeAreaChange'
  | 'metricsChange'
  | 'firstRender'
  | 'pause'
  | 'resume'
  | 'sceneChange'
  | 'muteChange'
  | 'beforeTick'
  | 'afterFixedUpdate'
  | 'afterUpdate'
  | 'afterRender';

export declare class EventBus {
  on(event: string, fn: (...args: any[]) => void): () => void;
  once(event: string, fn: (...args: any[]) => void): () => void;
  off(event: string, fn: (...args: any[]) => void): void;
  emit(event: string, ...args: any[]): void;
  clear(): void;
}

export interface Rng {
  next(): number;
  range(min: number, max: number): number;
  int(min: number, max: number): number;
  chance(probability?: number): boolean;
  pick<T>(list: T[]): T | undefined;
  reseed(seed: number | string): void;
}

export declare function createRng(seed?: number | string): Rng;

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

export declare class TimerHandle {
  cancel(): void;
  readonly active: boolean;
}

export declare class TimerManager {
  after(delayMs: number, fn: () => void): TimerHandle;
  every(intervalMs: number, fn: (count: number) => void, maxCount?: number): TimerHandle;
  clear(): void;
  update(dtMs: number): void;
  readonly count: number;
}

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
  /** Shares in-flight requests by key and resolved URL. Unload a cached key before replacing it. */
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
  logicalWidth: number;
  logicalHeight: number;
  dpr: number;
  physicalWidth: number;
  physicalHeight: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  readonly designScale: number;
  readonly sizeClass: LayoutSizeClass;
  dp(pt: number): number;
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

export interface FizzApp<Ctx extends Context2DLike | null = Context2DLike> {
  readonly host: HostAdapter;
  readonly ctx: Ctx;
  readonly layout: SafeLayout;
  readonly metrics: ResponsiveMetrics;
  readonly assets: AssetLoader;
  readonly tweens: TweenManager;
  readonly timers: TimerManager;
  readonly rng: Rng;
  readonly designWidth: number;
  readonly designHeight: number;
  readonly fontFamily: string;
  dp(pt: number): number;
  readonly scene: SceneLike | null;
  readonly isRunning: boolean;
  readonly isPaused: boolean;
  timeScale: number;
  on(event: AppEventName | string, fn: (...args: any[]) => void): () => void;
  once(event: AppEventName | string, fn: (...args: any[]) => void): () => void;
  off(event: AppEventName | string, fn: (...args: any[]) => void): void;
  track<T>(item: T): T;
  untrack(item: unknown): void;
  mount(scene: SceneLike | null, options?: { disposePrev?: boolean }): void;
  replaceScene(scene: SceneLike | null): void;
  cancelPointers(immediate?: boolean): void;
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
  afterNextRender(fn: () => void): void;
  update(dtMs?: number): void;
  render(): void;
  step(dtMs?: number): void;
  destroy(): void;
}

/** @experimental Create a headless/external-renderer app with `ctx === null`. */
export declare function createApp(options: AppOptions & { renderer: 'none' }): FizzApp<null>;
export declare function createApp(options: AppOptions & { renderer?: '2d' }): FizzApp<Context2DLike>;
export declare function createApp(options: AppOptions): FizzApp<Context2DLike | null>;
