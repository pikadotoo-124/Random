/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CHARACTER_WORLD_SCALE } from '../constants';

export const JUMP_DURATION_MS = 460;
export const JUMP_COOLDOWN_MS = 120;
export const JUMP_PEAK_HEIGHT_PX = 20;
export const SERVER_JUMP_MIN_INTERVAL_MS = 380;

export interface LocalJumpCheckInput {
  isUiOverlayOpen: boolean;
  isDomTextInputFocused: boolean;
  isSeated: boolean;
  isGathering: boolean;
  isFishing: boolean;
  isAlreadyJumping: boolean;
  inCooldown: boolean;
}

export function canTriggerLocalJump(input: LocalJumpCheckInput): boolean {
  if (input.isUiOverlayOpen) return false;
  if (input.isDomTextInputFocused) return false;
  if (input.isSeated) return false;
  if (input.isGathering) return false;
  if (input.isFishing) return false;
  if (input.isAlreadyJumping) return false;
  if (input.inCooldown) return false;
  return true;
}

export interface JumpVisualSample {
  isJumping: boolean;
  progress: number;
  elevationPx: number;
  scaleX: number;
  scaleY: number;
  shadowScaleX: number;
  shadowScaleY: number;
  shadowAlpha: number;
}

export function sampleJumpVisualState(
  jumpStartedAt: number,
  durationMs: number = JUMP_DURATION_MS,
  nowMs: number = Date.now(),
  peakHeightPx: number = JUMP_PEAK_HEIGHT_PX,
  baseScale: number = CHARACTER_WORLD_SCALE
): JumpVisualSample {
  if (!Number.isFinite(jumpStartedAt) || jumpStartedAt <= 0 || durationMs <= 0) {
    return {
      isJumping: false,
      progress: 0,
      elevationPx: 0,
      scaleX: baseScale,
      scaleY: baseScale,
      shadowScaleX: 0.96,
      shadowScaleY: 0.72,
      shadowAlpha: 0.5,
    };
  }

  const elapsed = nowMs - jumpStartedAt;
  if (elapsed < 0 || elapsed >= durationMs) {
    return {
      isJumping: false,
      progress: elapsed >= durationMs ? 1 : 0,
      elevationPx: 0,
      scaleX: baseScale,
      scaleY: baseScale,
      shadowScaleX: 0.96,
      shadowScaleY: 0.72,
      shadowAlpha: 0.5,
    };
  }

  const p = Math.min(1, Math.max(0, elapsed / durationMs));
  // Smooth parabolic arc peaking cleanly at p = 0.5
  const arc = 4 * p * (1 - p);
  const elevationPx = peakHeightPx * arc;

  // Subtle cozy squash & stretch (takeoff stretch, apex neutral, soft landing squash)
  let stretchY = 1;
  if (p < 0.14) {
    stretchY = 1 + (p / 0.14) * 0.06;
  } else if (p > 0.86) {
    const landRatio = (p - 0.86) / 0.14;
    stretchY = 1 - Math.sin(landRatio * Math.PI) * 0.07;
  } else {
    stretchY = 1 + arc * 0.03;
  }
  const stretchX = 2 - stretchY; // keep volume balanced around 1.0

  return {
    isJumping: true,
    progress: p,
    elevationPx,
    scaleX: baseScale * stretchX,
    scaleY: baseScale * stretchY,
    shadowScaleX: 0.96 - arc * 0.28,
    shadowScaleY: 0.72 - arc * 0.22,
    shadowAlpha: 0.48 - arc * 0.22,
  };
}

export function validateServerJumpRequest(params: {
  lastJumpAt?: number;
  nowMs?: number;
  isSeated?: boolean;
  animationState?: string;
  movementState?: string;
}): { allowed: boolean; reason?: string } {
  const nowMs = typeof params.nowMs === 'number' && Number.isFinite(params.nowMs) ? params.nowMs : Date.now();
  if (params.isSeated) {
    return { allowed: false, reason: 'SEATED' };
  }
  if (params.movementState === 'fishing' || params.animationState === 'fishing') {
    return { allowed: false, reason: 'FISHING' };
  }
  if (
    typeof params.lastJumpAt === 'number' &&
    Number.isFinite(params.lastJumpAt) &&
    nowMs - params.lastJumpAt < SERVER_JUMP_MIN_INTERVAL_MS
  ) {
    return { allowed: false, reason: 'RATE_LIMITED' };
  }
  return { allowed: true };
}

/**
 * Resolves the character frame offset while airborne so moving jumps display a natural
 * mid-air stride pose instead of rapid foot-cycling or idle stiffness, then seamlessly
 * resumes walk/idle frames upon landing.
 */
export function resolveJumpSpriteFramePose(params: {
  dirRowOffset: number;
  isMoving: boolean;
  walkStep: number;
  jumpSample: JumpVisualSample;
}): number {
  const { dirRowOffset, isMoving, walkStep, jumpSample } = params;
  if (!jumpSample.isJumping) {
    return dirRowOffset + walkStep;
  }
  if (!isMoving) {
    return dirRowOffset;
  }
  // Hold a clean stride leg frame across the airborne arc (0.10..0.88), then settle on landing
  if (jumpSample.progress >= 0.1 && jumpSample.progress <= 0.88) {
    return dirRowOffset + (walkStep === 2 ? 2 : 1);
  }
  return dirRowOffset + walkStep;
}

