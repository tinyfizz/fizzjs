// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { Rng } from 'fizzjs/core';
import { Node2D } from 'fizzjs/2d';
import type { Node2DProps, Scene2D } from 'fizzjs/2d';

export interface Bone2DProps extends Node2DProps {
  name?: string;
  boneName?: string;
  length?: number;
}

export interface BoneDef {
  name: string;
  x?: number;
  y?: number;
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  zIndex?: number;
  length?: number;
  attachment?: Node2D;
  children?: BoneDef[];
}

export interface BoneDelta {
  x?: number;
  y?: number;
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
}

export type PoseMap = Record<string, BoneDelta>;

export interface RigController {
  /** Set before registration. Custom controllers default to constraint. */
  readonly phase?: 'pose' | 'constraint';
  active?: boolean;
  update(dtMs: number): void;
  dispose?(): void;
}

export declare class Bone2D extends Node2D {
  constructor(props?: Bone2DProps);
  boneName: string;
  length: number;
  restX: number;
  restY: number;
  restRotation: number;
  restScaleX: number;
  restScaleY: number;
  readonly attachments: Node2D[];
  captureRestPose(): this;
  resetPose(): this;
  attach(node: Node2D): this;
  detach(node: Node2D, options?: { destroy?: boolean }): this;
}

export declare class Rig2D extends Node2D {
  constructor(props?: Node2DProps & {
    bones?: BoneDef[];
    unifiedOutline?: boolean;
    outlineColor?: string;
    outlineWidth?: number;
  });
  unifiedOutline: boolean;
  outlineColor: string;
  outlineWidth: number;
  readonly boneNames: string[];
  registerBone(bone: Bone2D): this;
  getBone(name: string): Bone2D | null;
  attach(boneName: string, node: Node2D): Bone2D | null;
  resetPose(): this;
  setPose(poseMap: PoseMap): this;
  use<T extends RigController>(controller: T): T;
  unuse(controller: RigController): this;
  /** Scene updates sample registered pose players before applying constraint offsets. */
  tick(dtMs: number): this;
  protected override _drawSelf(ctx: any): void;
  protected override _update(dtMs: number): void;
  override destroy(ownerScene?: Scene2D | null): void;
}

export interface SpringFollowOptions {
  stiffness?: number;
  damping?: number;
  gravity?: number;
  maxOffset?: number;
  maxRotation?: number;
  inertiaGain?: number;
}

export declare class SpringFollow implements RigController {
  constructor(target: Bone2D | Node2D | null, options?: SpringFollowOptions);
  target: Bone2D | Node2D | null;
  stiffness: number;
  damping: number;
  gravity: number;
  maxOffset: number;
  maxRotation: number;
  inertiaGain: number;
  active: boolean;
  impulse(options?: { x?: number; y?: number; rotation?: number }): this;
  reset(): this;
  update(dtMs: number): void;
  dispose(): void;
}

export interface LookAt2DOptions {
  maxRotation?: number;
  maxOffsetX?: number;
  maxOffsetY?: number;
  range?: number;
  smoothSpeed?: number;
  originX?: number;
  originY?: number;
}

export declare class LookAt2D implements RigController {
  constructor(target: Bone2D | Node2D | null, options?: LookAt2DOptions);
  target: Bone2D | Node2D | null;
  maxRotation: number;
  maxOffsetX: number;
  maxOffsetY: number;
  range: number;
  smoothSpeed: number;
  originX: number;
  originY: number;
  active: boolean;
  setTarget(x: number, y: number): this;
  clearTarget(): this;
  update(dtMs: number): void;
  dispose(): void;
}

export interface BlinkControllerOptions {
  eyeNode?: Bone2D | Node2D | null;
  openNode?: Node2D | null;
  closedNode?: Node2D | null;
  minIntervalMs?: number;
  maxIntervalMs?: number;
  blinkDurationMs?: number;
  closedScaleY?: number;
  doubleBlinkChance?: number;
  rng?: Rng;
}

export declare class BlinkController implements RigController {
  constructor(options?: BlinkControllerOptions);
  eyeNode: Bone2D | Node2D | null;
  openNode: Node2D | null;
  closedNode: Node2D | null;
  minIntervalMs: number;
  maxIntervalMs: number;
  blinkDurationMs: number;
  closedScaleY: number;
  doubleBlinkChance: number;
  active: boolean;
  readonly isBlinking: boolean;
  triggerBlink(): this;
  update(dtMs: number): void;
  dispose(): void;
}

export interface PoseKeyframe {
  t: number;
  bones: PoseMap;
}

export interface PoseClipDef {
  /** Playback clamps to 16 ms. JSON authoring requires at least 16 ms. */
  durationMs: number;
  loop?: boolean;
  keyframes: PoseKeyframe[];
}

export declare class PosePlayer implements RigController {
  readonly phase: 'pose';
  constructor(rig: Rig2D | null, options?: { poses?: Record<string, PoseMap>; clips?: Record<string, PoseClipDef> });
  rig: Rig2D | null;
  poses: Record<string, PoseMap>;
  clips: Record<string, PoseClipDef>;
  active: boolean;
  readonly currentName: string | null;
  /** Signed clip clock in ms, unwrapped across loops. Null outside clip playback. */
  readonly clipTimeMs: number | null;
  readonly isPlaying: boolean;
  definePose(name: string, poseMap: PoseMap): this;
  defineClip(name: string, clipDef: PoseClipDef): this;
  /** Non-finite durations return false without interrupting playback. */
  transitionTo(poseName: string, options?: { durationMs?: number; easing?: 'quadOut' | 'inOut'; onComplete?: (name: string) => void }): boolean;
  /**
   * Non-looping clips cap the blend at the playback duration and finish at the playback endpoint.
   * Speed defaults to 1. Negative values play backwards. Zero speed and non-finite speed, duration
   * or blend values return false without interrupting playback.
   */
  play(clipName: string, options?: { blendMs?: number; loop?: boolean; speed?: number; onComplete?: (name: string) => void }): boolean;
  stop(): this;
  update(dtMs: number): void;
  dispose(): void;
}

export interface RigBoneNameMap {
  body?: string;
  head?: string;
  leftLeg?: string;
  rightLeg?: string;
  leftArm?: string;
  rightArm?: string;
  tail?: string;
}

export interface WalkClipOptions {
  bones?: RigBoneNameMap;
  exaggeration?: number;
  durationMs?: number;
  stride?: number;
  armSwing?: number;
  bounce?: number;
  lean?: number;
  headTilt?: number;
  tailSwing?: number;
  sameSideArms?: boolean;
  loop?: boolean;
}

export interface JumpClipOptions {
  bones?: RigBoneNameMap;
  exaggeration?: number;
  durationMs?: number;
  height?: number;
  anticipation?: number;
  loop?: boolean;
}

export interface StrikeClipOptions {
  bones?: RigBoneNameMap;
  exaggeration?: number;
  direction?: 1 | -1;
  durationMs?: number;
  strikeArm?: 'leftArm' | 'rightArm';
  lunge?: number;
  loop?: boolean;
}

export declare function createWalkClip(options?: WalkClipOptions): PoseClipDef;
export declare function createRunClip(options?: WalkClipOptions): PoseClipDef;
export declare function createJumpClip(options?: JumpClipOptions): PoseClipDef;
export declare function createStrikeClip(options?: StrikeClipOptions): PoseClipDef;

export interface ManifestBoneDef extends BoneDef {
  part?: string;
  image?: string;
  width?: number;
  height?: number;
  pivotX?: number;
  pivotY?: number;
  children?: ManifestBoneDef[];
}

export interface RigManifest {
  schemaVersion?: string;
  name?: string;
  id?: string;
  lod?: string;
  bones?: number;
  parts?: string[];
  features?: string[];
  x?: number;
  y?: number;
  zIndex?: number;
  skeleton: ManifestBoneDef[];
  poses?: Record<string, PoseMap>;
  clips?: Record<string, PoseClipDef>;
  controllers?: {
    /** At most one spring target per bone. */
    springs?: Array<{ bone: string } & SpringFollowOptions>;
    lookAt?: { bone?: string } & LookAt2DOptions;
    blink?: { bone?: string } & BlinkControllerOptions;
  };
}

export interface BuiltManifestRig {
  rig: Rig2D;
  manifest: RigManifest;
  poses: PosePlayer;
  gaze: LookAt2D | null;
  blink: BlinkController | null;
  springs: Record<string, SpringFollow>;
  features: Set<string>;
}

export declare function createRigFromManifest(
  manifest: RigManifest,
  resolvePart?: ((partDef: ManifestBoneDef, bone: Bone2D) => Node2D | null | undefined) | null,
  options?: { x?: number; y?: number; zIndex?: number; rng?: Rng },
): BuiltManifestRig;
