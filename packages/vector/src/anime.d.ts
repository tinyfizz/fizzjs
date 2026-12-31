// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import type { CelNode, GroupNode, Point2, VectorNode, VectorPaint } from './index.js';

export type BodyPresetName = 'chibi' | 'moe' | 'glamour' | 'manga';
export type HipPosture = 'standing' | 'seated' | 'side34';
export type HandGesture = 'fist' | 'fistSide' | 'fistBack' | 'open' | 'peace' | 'point' | 'hold' | 'relax';
export type AnimeStyle = 'moe' | 'glamour' | 'manga' | 'round' | 'sharp';

export interface BodySpec {
  preset?: BodyPresetName;
  headHeight?: number;
  headRatio?: number;
  age?: number;
  yaw?: number;
  weight?: number;
  muscle?: number;
  genderBias?: number;
  spineBend?: number;
  shoulderTilt?: number;
  hipTilt?: number;
  origin?: Point2;
  bust?: { size?: number; lift?: number };
  hips?: { width?: number; waistTaper?: number; posture?: HipPosture };
}

export interface BodyRig {
  preset: BodyPresetName;
  headHeight: number;
  headRatio: number;
  totalHeight: number;
  params: {
    age: number;
    yaw: number;
    weight: number;
    muscle: number;
    genderBias: number;
    spineBend: number;
    shoulderTilt: number;
    hipTilt: number;
    bust: { size: number; lift: number };
    hips: { width: number; waistTaper: number; posture: HipPosture };
  };
  head: {
    centerX: number;
    faceCenterX: number;
    crownY: number;
    hairlineY: number;
    browY: number;
    eyeY: number;
    noseY: number;
    mouthY: number;
    chinY: number;
    earY: number;
    faceWidth: number;
    eyeOffsetNear: number;
    eyeOffsetFar: number;
    eyeScaleNear: number;
    eyeScaleFar: number;
    neckPivot: Point2;
  };
  joints: {
    neck: Point2;
    clavicle: Point2;
    shoulderL: Point2;
    shoulderR: Point2;
    elbowL: Point2;
    elbowR: Point2;
    wristL: Point2;
    wristR: Point2;
    chest: Point2;
    underBust: Point2;
    waist: Point2;
    pelvis: Point2;
    hipL: Point2;
    hipR: Point2;
    kneeL: Point2;
    kneeR: Point2;
    ankleL: Point2;
    ankleR: Point2;
  };
  radii: {
    neck: number;
    upperArm: number;
    forearm: number;
    wrist: number;
    thigh: number;
    calf: number;
    ankle: number;
    shoulderWidth: number;
    chestWidth: number;
    waistWidth: number;
    hipWidth: number;
  };
  lengths: {
    upperArm: number;
    forearm: number;
    thigh: number;
    shin: number;
    torso: number;
  };
  garment: {
    neckline: Point2[];
    underBustLine: Point2[];
    waistLine: Point2[];
    hipContour: Point2[];
  };
}

export interface AnchoredGroupNode<TAnchors> extends GroupNode {
  anchors: TAnchors;
}

export interface BustAnchors {
  neckline: Point2[];
  underBustLine: Point2[];
  cleavage: Point2;
}

export interface HipPelvisAnchors {
  waistLine: Point2[];
  hipContour: Point2[];
  hipL: Point2;
  hipR: Point2;
  thighWidthL: number;
  thighWidthR: number;
  crotch: Point2;
}

export interface TorsoAnchors extends BustAnchors {
  waistLine: Point2[];
  hipContour: Point2[];
  shoulderL: Point2;
  shoulderR: Point2;
  hipL: Point2;
  hipR: Point2;
  thighWidthL: number;
  thighWidthR: number;
}

export const HEAD_LANDMARKS: Readonly<{
  viewBox: [number, number];
  centerX: number;
  crownY: number;
  hairlineY: number;
  browY: number;
  eyeY: number;
  eyeOffsetX: number;
  noseY: number;
  mouthY: number;
  chinY: number;
  earY: number;
  neckPivot: Point2;
}>;

export const BODY_PRESETS: Readonly<Record<BodyPresetName, Readonly<Record<string, unknown>>>>;
export const ANIME_PALETTES: Readonly<Record<'midnight' | 'sakura' | 'silver' | 'scarlet' | 'mangaBw', Readonly<Record<string, string>>>>;

export function createBodyRig(bodySpec?: BodySpec): BodyRig;

export function bustForm(options?: {
  rig?: BodyRig;
  cx?: number;
  cy?: number;
  chestWidth?: number;
  size?: number;
  lift?: number;
  yaw?: number;
  outlineWidth?: number;
  lineColor?: string;
  fill?: VectorPaint;
  shadowColor?: string;
  shadow2Color?: string;
  blushColor?: string;
  showCollarbone?: boolean;
}): AnchoredGroupNode<BustAnchors>;

export function hipPelvisForm(options?: {
  rig?: BodyRig;
  waist?: Point2;
  pelvis?: Point2;
  waistWidth?: number;
  hipWidth?: number;
  posture?: HipPosture;
  weight?: number;
  fill?: VectorPaint;
  shadowColor?: string;
  blushColor?: string;
  lineColor?: string;
  outlineWidth?: number;
}): AnchoredGroupNode<HipPelvisAnchors>;

export function animeTorso(options?: {
  rig?: BodyRig;
  neck?: Point2;
  shoulderL?: Point2;
  shoulderR?: Point2;
  waist?: Point2;
  pelvis?: Point2;
  neckRadius?: number;
  waistWidth?: number;
  hipWidth?: number;
  chestWidth?: number;
  bustCx?: number;
  bustCy?: number;
  bustSize?: number;
  bustLift?: number;
  yaw?: number;
  posture?: HipPosture;
  weight?: number;
  showCollarbone?: boolean;
  fill?: VectorPaint;
  shadowColor?: string;
  shadow2Color?: string;
  lineColor?: string;
  outlineWidth?: number;
}): AnchoredGroupNode<TorsoAnchors>;

export function animeLimb(options?: {
  kind?: 'leg' | 'arm';
  start?: Point2;
  mid?: Point2;
  end?: Point2;
  target?: Point2;
  upperLen?: number;
  lowerLen?: number;
  bendDirection?: 1 | -1;
  baseRadius?: number;
  weight?: number;
  muscle?: number;
  openStart?: boolean;
  openEnd?: boolean;
  shadowSide?: 1 | -1;
  depthShade?: number;
  jointBlush?: number;
  outlineWidth?: number;
  fill?: VectorPaint;
  shadowColor?: string;
  shadow2Color?: string;
  blushColor?: string;
  lineColor?: string;
  band?: { t?: number; width?: number; fill?: string; line?: string } | null;
  showCrease?: boolean;
  bendSign?: 1 | -1;
}): CelNode;

export function animeHand(options?: {
  wrist?: Point2;
  gesture?: HandGesture;
  scale?: number;
  rotation?: number;
  side?: 1 | -1;
  openWrist?: boolean;
  fill?: VectorPaint;
  shadowColor?: string;
  blushColor?: string;
  lineColor?: string;
  outlineWidth?: number;
}): GroupNode;

export function animeFoot(options?: {
  ankle?: Point2;
  heel?: Point2;
  toe?: Point2;
  width?: number;
  footwear?: 'bare' | 'flipFlop' | 'sock' | 'shoe';
  flipFlop?: boolean;
  nailColor?: string | null;
  depthShade?: number;
  fill?: VectorPaint;
  shadowColor?: string;
  sockColor?: string;
  sockShadow?: string;
  shoeColor?: string;
  shoeLine?: string;
  lineColor?: string;
}): GroupNode;

export function animeEye(options?: {
  cx?: number;
  cy?: number;
  side?: 1 | -1;
  style?: AnimeStyle;
  mode?: 'normal' | 'allure' | 'cool' | 'wink' | 'starry' | 'cat' | 'shock' | 'shy' | 'angry';
  openness?: number;
  lookX?: number;
  lookY?: number;
  scale?: number;
  yawScaleX?: number;
}): GroupNode;

export function animeEyebrow(options?: {
  cx?: number;
  cy?: number;
  side?: 1 | -1;
  style?: AnimeStyle;
  mood?: 'neutral' | 'allure' | 'angry' | 'shy' | 'shock' | 'smug' | 'fierce';
  scale?: number;
  offsetY?: number;
}): GroupNode;

export function animeNose(options?: {
  cx?: number;
  cy?: number;
  style?: 'moe' | 'glamour' | 'manga';
  yaw?: number;
  scale?: number;
}): GroupNode;

export function animeMouth(options?: {
  cx?: number;
  cy?: number;
  expression?:
    | 'smile'
    | 'happy'
    | 'surprised'
    | 'glossySmirk'
    | 'teasingFang'
    | 'smugCat'
    | 'shyWaver'
    | 'angryPout'
    | 'shockOpen'
    | 'starryLaugh'
    | 'mangaGrin'
    | 'mangaShout';
  scale?: number;
}): GroupNode;

export function animeEar(options?: {
  cx?: number;
  cy?: number;
  side?: 1 | -1;
  kind?: 'human' | 'cat' | 'elf';
  scale?: number;
  rotation?: number;
  fill?: VectorPaint;
  innerColor?: string;
  lineColor?: string;
  earring?: boolean;
}): GroupNode;

export interface AnimeHeadAnchors {
  eyeL: Point2;
  eyeR: Point2;
  browL: Point2;
  browR: Point2;
  nose: Point2;
  mouth: Point2;
  chin: Point2;
  crown: Point2;
  earL: Point2;
  earR: Point2;
  neck: Point2;
}

export function animeHead(options?: {
  cx?: number;
  cy?: number;
  width?: number;
  height?: number;
  yaw?: number;
  chinPoint?: number;
  blush?: number;
  blushHatch?: boolean;
  hairShadow?: boolean;
  fill?: VectorPaint;
  shadowColor?: string;
  blushColor?: string;
  lineColor?: string;
  outlineWidth?: number;
}): AnchoredGroupNode<AnimeHeadAnchors>;

export function hairClump(options?: {
  root?: Point2;
  tip?: Point2;
  bend?: number;
  widthRoot?: number;
  widthMid?: number;
  midT?: number;
  openRoot?: boolean;
  style?: 'cel' | 'manga';
  fill?: VectorPaint;
  outline?: boolean;
  outlineColor?: string;
  outlineWidth?: number;
  children?: VectorNode[];
  accents?: VectorNode[];
  alpha?: number;
}): CelNode;

interface HairDetailOptions {
  /** Lock length and curvature variation, clamped to 0–1. Default 0. */
  variation?: number;
  /** Fork depth on selected tips, clamped to 0–1. Default 0. */
  splitTips?: number;
  /** Extra background strands, rounded and clamped to 0–12. Default 0. */
  flyaways?: number;
  /** Local presentation seed. Defaults to 9. */
  seed?: number | string;
}

export function hairBangs(options?: HairDetailOptions & {
  cx?: number;
  cy?: number;
  width?: number;
  height?: number;
  style?: 'hime' | 'side' | 'parted';
  translucency?: number;
  fill?: VectorPaint;
  shadowColor?: string;
  halo?: boolean;
  haloColor?: string;
  lineColor?: string;
  outlineWidth?: number;
  sideLocks?: boolean;
  sideLength?: number;
  partX?: number;
}): GroupNode;

export function hairFlow(options?: HairDetailOptions & {
  root?: Point2;
  tip?: Point2;
  bend?: number;
  curl?: number;
  width?: number;
  lobes?: number;
  fill?: VectorPaint;
  shadowColor?: string;
  lineColor?: string;
  highlightColor?: string;
  outlineWidth?: number;
  sheen?: boolean;
  wisps?: boolean;
}): GroupNode;

export function hairAhoge(options?: {
  root?: Point2;
  height?: number;
  curl?: number;
  width?: number;
  fill?: VectorPaint;
  lineColor?: string;
  outlineWidth?: number;
}): CelNode;

export function pleatedSkirt(options?: {
  waistLine?: Point2[];
  cx?: number;
  waistY?: number;
  waistWidth?: number;
  hemWidth?: number;
  length?: number;
  pleats?: number;
  tilt?: number;
  flare?: number;
  fill?: VectorPaint;
  bandFill?: VectorPaint;
  shadowColor?: string;
  accentColor?: string;
  highlightColor?: string | null;
  lineColor?: string;
  outlineWidth?: number;
  bandHeight?: number;
  stripe?: boolean;
  sheen?: boolean;
  underShadow?: boolean;
  beltClips?: Array<{ t: number; width?: number; fill?: VectorPaint; lineColor?: string }>;
}): GroupNode;

export function clothFold(options?: {
  origin?: Point2;
  end?: Point2;
  spread?: number;
  shadowColor?: string;
  lineColor?: string;
  lineWidth?: number;
  hatch?: boolean;
  alpha?: number;
}): GroupNode;

export function sparkleStar(options?: { cx?: number; cy?: number; rx?: number; ry?: number; inner?: number; fill?: string; glow?: string | null; alpha?: number }): GroupNode;
export function rosePetal(options?: { cx?: number; cy?: number; scale?: number; rotation?: number; fill?: string; shadow?: string; hi?: string; alpha?: number }): GroupNode;
export function heartPop(options?: { cx?: number; cy?: number; scale?: number; rotation?: number; fill?: string; hi?: string; line?: string; alpha?: number }): GroupNode;
export function sweatDrop(options?: { cx?: number; cy?: number; scale?: number }): GroupNode;
export function angerVein(options?: { cx?: number; cy?: number; scale?: number; color?: string; rim?: string }): GroupNode;
export function gloomLines(options?: { cx?: number; cy?: number; width?: number; height?: number; count?: number; color?: string }): GroupNode;
export function shockBolts(options?: { cx?: number; cy?: number; color?: string; line?: string }): GroupNode;
export function energySlashAura(options?: { cx?: number; cy?: number; color?: string; glow?: string; hi?: string }): GroupNode;
export function foregroundEnergySlash(options?: { cx?: number; cy?: number; color?: string; hi?: string }): GroupNode;
export function speechBubble(options?: {
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
  style?: 'oval' | 'shout' | 'thought';
  tail?: Point2;
  spikes?: number;
  fill?: string;
  strokeColor?: string;
  strokeWidth?: number;
}): GroupNode;
export function speedLinesVfx(options?: {
  cx?: number;
  cy?: number;
  mode?: 'radial' | 'directional';
  count?: number;
  innerRadius?: number;
  outerRadius?: number;
  angle?: number;
  span?: number;
  length?: number;
  color?: string;
  alpha?: number;
  rng?: { next(): number };
  seed?: number;
}): GroupNode;
