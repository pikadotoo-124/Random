/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Shared semi-realistic human proportion & 20-frame pose anchor metrics
 * in the logical 32x44 coordinate space (rendered at 3x = 96x132px per frame).
 *
 * Ground contact is strictly anchored at y = 39.6 (originY = 0.90 of 44)
 * so both CharacterArtRenderer and ClothingRenderer stay 100% aligned
 * across standing, walking, breathing, jumping, and seated poses.
 */

export type CharacterBuildPreset = 'slim' | 'standard' | 'sturdy' | 'elder';

export interface CharacterPoseMetrics {
  frameIndex: number;
  dirIndex: 0 | 1 | 2 | 3; // 0=down, 1=left, 2=right, 3=up
  stepIndex: 0 | 1 | 2 | 3; // 0=idle, 1=left stride, 2=right stride, 3=idle breath
  isSeated: boolean;
  isStride: boolean;
  centerX: number;
  groundY: number;

  // Vertical bobs
  bodyBob: number;
  headBob: number;

  // Head & Neck anchors (natural ~1:4.2 semi-realistic proportion — NOT oversized chibi)
  headCx: number;
  headTopY: number;
  headBottomY: number;
  headW: number;
  headH: number;
  neckTopY: number;
  neckW: number;

  // Torso anchors
  shoulderY: number;
  shoulderHalfW: number;
  waistY: number;
  waistHalfW: number;
  hipY: number;
  hipHalfW: number;

  // Leg & Foot anchors
  crotchY: number;
  kneeY: number;
  ankleY: number;
  leftFootX: number;
  leftFootY: number;
  rightFootX: number;
  rightFootY: number;
  leftStrideOffsetX: number;
  rightStrideOffsetX: number;
  leftFootLift: number;
  rightFootLift: number;

  // Arm swing anchors
  leftArmSwing: number;
  rightArmSwing: number;
  sideArmSwing: number;
  armLength: number;
  armThickness: number;
}

export function getCharacterPoseMetrics(
  gender: 'male' | 'female',
  frameIndex: number,
  build: CharacterBuildPreset = 'standard'
): CharacterPoseMetrics {
  const isSeated = frameIndex >= 16;
  const dirIndex = (isSeated ? Math.max(0, Math.min(3, frameIndex - 16)) : Math.floor(frameIndex / 4) % 4) as 0 | 1 | 2 | 3;
  const stepIndex = (isSeated ? 0 : frameIndex % 4) as 0 | 1 | 2 | 3;
  const isStride = !isSeated && (stepIndex === 1 || stepIndex === 2);

  // Warm, relaxed grounded locomotion bob & natural idle breathing
  const strideBob = isStride ? -0.68 : 0;
  const breathOffset = !isSeated && stepIndex === 3 ? -0.44 : 0;
  const bodyBob = isSeated ? 2.4 : strideBob + breathOffset;
  const headBob = isSeated ? 2.3 : strideBob * 0.88 + (stepIndex === 3 ? -0.58 : 0);

  const centerX = 16;
  const groundY = 39.6;

  // Distinct adult semi-realistic human build (smaller sculpted head vs elongated torso+legs!)
  const headW = build === 'elder' ? 8.6 : gender === 'female' ? 8.4 : build === 'sturdy' ? 9.2 : 8.8;
  const headH = gender === 'female' ? 9.4 : 9.7;
  const headTopY = 5.4 + headBob;
  const headBottomY = headTopY + headH;
  const neckTopY = headBottomY - 0.8;
  const neckW = gender === 'female' ? 2.75 : build === 'sturdy' ? 3.55 : 3.2;

  // Shoulders, waist, hips
  const shoulderY = 16.3 + bodyBob;
  const shoulderHalfW =
    build === 'sturdy'
      ? 6.4
      : build === 'elder'
      ? 5.35
      : gender === 'female'
      ? 4.95
      : 5.85;
  const waistY = 22.8 + bodyBob;
  const waistHalfW =
    build === 'sturdy'
      ? 5.35
      : build === 'elder'
      ? 4.7
      : gender === 'female'
      ? 3.85
      : 4.75;
  const hipY = 26.2 + bodyBob;
  const hipHalfW =
    build === 'sturdy'
      ? 5.5
      : build === 'elder'
      ? 4.85
      : gender === 'female'
      ? 4.95
      : 4.9;

  const crotchY = hipY + 0.3;
  const kneeY = isSeated ? 33.6 : 32.8 + bodyBob * 0.45;
  const ankleY = isSeated ? 37.6 : 36.6 + strideBob * 0.55;

  // Stride offsets
  let leftFootX = 13.3;
  let rightFootX = 18.7;
  let leftFootY = groundY;
  let rightFootY = groundY;
  let leftStrideOffsetX = 0;
  let rightStrideOffsetX = 0;
  let leftFootLift = 0;
  let rightFootLift = 0;

  if (isSeated) {
    if (dirIndex === 1) {
      leftFootX = 12.2;
      rightFootX = 13.8;
      leftFootY = 39.2;
      rightFootY = 38.9;
    } else if (dirIndex === 2) {
      leftFootX = 18.2;
      rightFootX = 19.8;
      leftFootY = 38.9;
      rightFootY = 39.2;
    } else {
      leftFootX = 12.8;
      rightFootX = 19.2;
      leftFootY = 39.2;
      rightFootY = 39.2;
    }
  } else if (dirIndex === 0 || dirIndex === 3) {
    leftFootLift = stepIndex === 1 ? -1.45 : stepIndex === 2 ? 0.35 : 0;
    rightFootLift = stepIndex === 2 ? -1.45 : stepIndex === 1 ? 0.35 : 0;
    leftFootY = groundY + leftFootLift + strideBob * 0.35;
    rightFootY = groundY + rightFootLift + strideBob * 0.35;
  } else if (dirIndex === 1) {
    const frontShift = stepIndex === 1 ? -2.9 : stepIndex === 2 ? 2.5 : 0;
    const backShift = -frontShift;
    leftStrideOffsetX = frontShift;
    rightStrideOffsetX = backShift;
    leftFootLift = stepIndex === 1 ? -0.95 : 0;
    rightFootLift = stepIndex === 2 ? -0.95 : 0;
    leftFootX = 15.1 + frontShift;
    rightFootX = 16.5 + backShift;
    leftFootY = groundY + leftFootLift + strideBob * 0.35;
    rightFootY = groundY + rightFootLift + strideBob * 0.35;
  } else {
    const frontShift = stepIndex === 1 ? 2.9 : stepIndex === 2 ? -2.5 : 0;
    const backShift = -frontShift;
    leftStrideOffsetX = backShift;
    rightStrideOffsetX = frontShift;
    leftFootLift = stepIndex === 2 ? -0.95 : 0;
    rightFootLift = stepIndex === 1 ? -0.95 : 0;
    leftFootX = 15.5 + backShift;
    rightFootX = 16.9 + frontShift;
    leftFootY = groundY + leftFootLift + strideBob * 0.35;
    rightFootY = groundY + rightFootLift + strideBob * 0.35;
  }

  const leftArmSwing = isSeated ? 1.05 : stepIndex === 1 ? 1.55 : stepIndex === 2 ? -1.55 : stepIndex === 3 ? -0.22 : 0;
  const rightArmSwing = isSeated ? 1.05 : stepIndex === 3 ? 0.22 : -leftArmSwing;
  const sideArmSwing = isSeated
    ? dirIndex === 1
      ? -1.5
      : 1.5
    : dirIndex === 1
    ? stepIndex === 1
      ? 2.45
      : stepIndex === 2
      ? -2.45
      : 0
    : stepIndex === 1
    ? -2.45
    : stepIndex === 2
    ? 2.45
    : 0;

  return {
    frameIndex,
    dirIndex,
    stepIndex,
    isSeated,
    isStride,
    centerX,
    groundY,
    bodyBob,
    headBob,
    headCx: centerX,
    headTopY,
    headBottomY,
    headW,
    headH,
    neckTopY,
    neckW,
    shoulderY,
    shoulderHalfW,
    waistY,
    waistHalfW,
    hipY,
    hipHalfW,
    crotchY,
    kneeY,
    ankleY,
    leftFootX,
    leftFootY,
    rightFootX,
    rightFootY,
    leftStrideOffsetX,
    rightStrideOffsetX,
    leftFootLift,
    rightFootLift,
    leftArmSwing,
    rightArmSwing,
    sideArmSwing,
    armLength: gender === 'female' ? 10.2 : 10.6,
    armThickness: build === 'sturdy' ? 2.7 : gender === 'female' ? 2.05 : 2.35,
  };
}

/**
 * Shared color shading utility for consistent multi-stop volume shading
 * on skin, hair, fabric, and leather without flat cartoon fills.
 */
export function shadeHexColor(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  if (amount >= 0) {
    return `rgb(${clamp(r + (255 - r) * amount)}, ${clamp(g + (255 - g) * amount)}, ${clamp(b + (255 - b) * amount)})`;
  }
  const f = 1 + amount;
  return `rgb(${clamp(r * f)}, ${clamp(g * f)}, ${clamp(b * f)})`;
}
