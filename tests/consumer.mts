// Compile the complete public surface from the installed packages.
import 'fizzjs';
import 'fizzjs/audio-synth';
import 'fizzjs/dnd';
import 'fizzjs/fsm';
import 'fizzjs/grid';
import 'fizzjs/i18n';
import 'fizzjs/physics';
import 'fizzjs/storage';
import { createApp, type Context2DLike, type SafeLayout, type SceneLike } from 'fizzjs/core';
import { Node2D, Scene2D, Button2D, ProgressBar2D } from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createInput } from 'fizzjs/input';
import { VirtualJoystick2D, DPad2D } from 'fizzjs/input/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createWebHost } from 'fizzjs/host/web';
import { Badge2D } from 'fizzjs/ui';
import { createSpringManager, Paperdoll2D } from '@tinyfizz/fizzjs-motion';
import { createHitStop, Trail2D, ScreenFX2D } from '@tinyfizz/fizzjs-effects';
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
const appNone = createApp({ host, renderer: 'none' });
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
