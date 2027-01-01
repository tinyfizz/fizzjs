import { createMountScope, createSimulationStep } from 'fizzjs/extensions';
// Compile the complete public surface from the installed packages.
import 'fizzjs';
import 'fizzjs/audio-synth';
import 'fizzjs/dnd';
import 'fizzjs/fsm';
import 'fizzjs/grid';
import 'fizzjs/i18n';
import 'fizzjs/physics';
import {
  matInvert,
  pointInRegion,
  splitPolylineCorners,
  transformEllipseBounds,
  type Bounds2D,
  type ContainmentState,
  type Matrix2D,
} from 'fizzjs/geometry';
import { createStorage } from 'fizzjs/storage';
import { createApp, type Context2DLike, type SafeLayout, type SceneLike } from 'fizzjs/core';
import { Node2D, Scene2D, Button2D, ProgressBar2D, Stack2D, NineSlice } from 'fizzjs/2d';
import { createJuice, ParticlePool } from 'fizzjs/juice';
import { createInput } from 'fizzjs/input';
import { VirtualJoystick2D, DPad2D } from 'fizzjs/input/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createWebHost } from 'fizzjs/host/web';
import { Badge2D, IconButton2D } from 'fizzjs/ui';
import { createSpringManager, Paperdoll2D } from '@tinyfizz/fizzjs-motion';
import { createHitStop, Trail2D, ScreenFX2D, LiquidSurface2D, SpeedLines2D } from '@tinyfizz/fizzjs-effects';
import {
  Bone2D,
  Rig2D,
  SpringFollow,
  LookAt2D,
  BlinkController,
  PosePlayer,
  createWalkClip,
  createRunClip,
  createJumpClip,
  createStrikeClip,
  createRigFromManifest,
} from '@tinyfizz/fizzjs-rig';
import { createMinigameHost } from '@tinyfizz/fizzjs-host-minigame';
import { createDouyinStationHost } from '@tinyfizz/fizzjs-host-minigame/douyin-station';

class CustomGlowNode extends Node2D {
  protected override _layout(_ctx: Context2DLike | null, safeLayout: SafeLayout | null): void {
    const rect = safeLayout ? safeLayout.getViewportDesignRect() : { width: 100, height: 100 };
    this._setLayoutSize(rect.width, rect.height);
  }
  protected override _update(dtMs: number): void {
    if (!this.destroyed) super._update(dtMs);
  }
  protected override _drawSelf(ctx: Context2DLike): void {
    ctx.fillRect(0, 0, this.width, this.height);
  }
}

const host = createHeadlessHost();
const app2d = createApp({ host });
const appNone = createApp({ host: {}, renderer: 'none', fixedStepMs: 10 });
const simulation: SceneLike<null, {}> = { update(dtMs) { dtMs.toFixed(); } };
appNone.mount(simulation);
createMountScope(simulation).dispose();
appNone.on('afterFixedUpdate', (dtMs) => dtMs.toFixed());
// @ts-expect-error Mute changes never report a frame delta.
appNone.on('muteChange', (dtMs: number) => dtMs.toFixed());
appNone.advanceTicks(2);
appNone.rng.fork('fx').next();
const _nullCtx: null = appNone.ctx;
const scene = new Scene2D();
scene.add(
  new CustomGlowNode(),
  new VirtualJoystick2D(),
  new DPad2D(),
  new Button2D(),
  new ProgressBar2D(),
  new Badge2D(),
  new Trail2D(),
  new ScreenFX2D(),
  new Paperdoll2D(),
  new Rig2D({ bones: [{ name: 'head' }] }),
  new Bone2D({ name: 'extra' }),
);
const mounted: SceneLike = scene;
app2d.mount(mounted);
const scope = createMountScope(scene);
const current: boolean = scope.isCurrent();
scope.own({ close() {} }, (resource) => resource.close());
const order: readonly Node2D[] = scene.getRenderChildren();
const phaseRig = new Rig2D();
phaseRig.use({ phase: 'pose', update(dtMs: number) { void dtMs; } });
void order;
void current;
app2d.replaceScene(new Scene2D());
createJuice(scene).particles.clearEffects();
createInput(host);
createSpringManager();
createHitStop(app2d);
void SpringFollow;
void LookAt2D;
void BlinkController;
const clock: number | null = new PosePlayer(null).clipTimeMs;
void clock;
void createWalkClip({ sameSideArms: true, exaggeration: 1.5 });
void createRunClip();
void createJumpClip();
void createStrikeClip({ direction: -1 });
void createRigFromManifest({ schemaVersion: '1.0', name: 'Mascot', lod: 'LOD1', skeleton: [{ name: 'body' }] });
void createWebHost;
void createMinigameHost;
void createDouyinStationHost;
void _nullCtx;

// The manual app has neither a frame driver nor an image factory or a canvas.
appNone.mount({
  onMount(current) {
    // @ts-expect-error A manual host has no viewport contract.
    current.host.getViewport();
    // @ts-expect-error Canvas access requires a 2D app.
    current.ctx.save();
    // @ts-expect-error The clock capability did not enter through the host.
    current.start();
  },
});
// @ts-expect-error Automatic stepping requires all three clock functions.
appNone.start();
// @ts-expect-error Image loading needs a host image factory.
appNone.assets.load({});
// @ts-expect-error Hit stop requires a rate cap and lifecycle observers.
createHitStop({ timeScale: 1 }).trigger();
createHitStop(appNone).dispose();
app2d.on('unhandledPointerDown', (x, y, id) => [x, y, id].map((v) => v.toFixed()));
app2d.on('tickEnd', () => {});
// @ts-expect-error A canvas scene requires a canvas-capable app.
appNone.mount(new Scene2D());
appNone.mount({ update: createSimulationStep({ physics(dtMs) { dtMs.toFixed(); } }) });
// @ts-expect-error Unknown phases must be rejected.
createSimulationStep({ collision() {} });

// Compile nullable reads, public styles and capacity contracts through package exports.
const saves = createStorage(host);
const score: number = saves.getJSON('score', 0);
const maybeScore: number | null = saves.getJSON<number>('score');
// @ts-expect-error Missing or malformed JSON has no numeric default.
const missing: number = saves.getJSON<number>('missing');
new Stack2D({ direction: 'overlay', justify: 'stretch', swipeThreshold: 12 }).shadowOffsetY = 2;
new Button2D().shadowColor = null;
new NineSlice().fallbackRadius = 4;
new DPad2D().stroke = null;
new VirtualJoystick2D().baseStroke = null;
new IconButton2D().icon = null;
new ParticlePool({ alpha: 0.7 }).burst({ x: 1, y: 2, colors: ['red'] as const });
new SpeedLines2D().lineCount = 32;
// @ts-expect-error Capacity is set when the trail is constructed.
new Trail2D().maxPoints = 32;
// @ts-expect-error Capacity is set when the liquid surface is constructed.
new LiquidSurface2D().bubbleCount = 10;

function optionalSave(fallback?: number) {
  const storage = createStorage(host, { legacyKeys: ['score'] as const });
  const explicit: number | null = storage.getJSON<number>('score', fallback);
  const inferred: number | null = storage.getJSON('score', fallback);
  // @ts-expect-error An absent or undefined fallback returns null for missing JSON.
  const unsafe: number | undefined = storage.getJSON('score', fallback);
  return [explicit, inferred];
}
void optionalSave;

const geoMatrix: Matrix2D = matInvert([1, 0, 0, 1, 10, 20]);
const geoBounds: Bounds2D = transformEllipseBounds(50, 50, 30, 10, Math.PI / 2, geoMatrix);
const geoState: ContainmentState = pointInRegion([1, 1], { outer: [[0, 0], [10, 0], [10, 10], [0, 10]] });
const geoSplits = splitPolylineCorners([[0, 0], [10, 0], [10, 10], [0, 10]], { closed: true });
void [geoBounds, geoState, geoSplits];
