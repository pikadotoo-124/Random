/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type WaterBucketPhase = 'idle' | 'carry' | 'watering' | 'cancel';

export interface WaterBucketCarryState {
  phase: WaterBucketPhase;
  carryUntilMs: number;
  wateringFinishAtMs: number;
}

export const DEFAULT_WATER_BUCKET_CARRY_IDLE_TIMEOUT_MS = 18_000;
export const DEFAULT_WATER_BUCKET_POST_WATER_SETTLE_MS = 520;

export function createInitialWaterBucketState(): WaterBucketCarryState {
  return {
    phase: 'idle',
    carryUntilMs: 0,
    wateringFinishAtMs: 0,
  };
}

export function transitionBucketOnWellFetch(
  waterUnits: number,
  nowMs: number,
  idleTimeoutMs: number = DEFAULT_WATER_BUCKET_CARRY_IDLE_TIMEOUT_MS
): WaterBucketCarryState {
  if (!Number.isFinite(waterUnits) || waterUnits <= 0) {
    return createInitialWaterBucketState();
  }
  const safeTimeout = Math.max(1000, Math.floor(idleTimeoutMs));
  return {
    phase: 'carry',
    carryUntilMs: nowMs + safeTimeout,
    wateringFinishAtMs: 0,
  };
}

export function transitionBucketOnWateringMode(
  enabled: boolean,
  waterUnits: number
): WaterBucketCarryState {
  if (!enabled || !Number.isFinite(waterUnits) || waterUnits <= 0) {
    return {
      phase: 'cancel',
      carryUntilMs: 0,
      wateringFinishAtMs: 0,
    };
  }
  return {
    phase: 'watering',
    carryUntilMs: 0,
    wateringFinishAtMs: 0,
  };
}

export function transitionBucketOnWateringComplete(
  waterUnitsRemaining: number,
  nowMs: number,
  postWaterSettleMs: number = DEFAULT_WATER_BUCKET_POST_WATER_SETTLE_MS
): WaterBucketCarryState {
  if (!Number.isFinite(waterUnitsRemaining) || waterUnitsRemaining <= 0 || postWaterSettleMs <= 0) {
    return createInitialWaterBucketState();
  }
  return {
    phase: 'watering',
    carryUntilMs: 0,
    wateringFinishAtMs: nowMs + Math.max(0, Math.floor(postWaterSettleMs)),
  };
}

export function transitionBucketOnCancelOrActionSwitch(): WaterBucketCarryState {
  return {
    phase: 'idle',
    carryUntilMs: 0,
    wateringFinishAtMs: 0,
  };
}

export function resolveWaterBucketTick(
  state: WaterBucketCarryState,
  waterUnits: number,
  nowMs: number,
  blockedByOtherAction: boolean
): { nextState: WaterBucketCarryState; visible: boolean } {
  if (!Number.isFinite(waterUnits) || waterUnits <= 0) {
    return { nextState: createInitialWaterBucketState(), visible: false };
  }

  if (state.phase === 'idle' || state.phase === 'cancel') {
    return { nextState: createInitialWaterBucketState(), visible: false };
  }

  if (state.phase === 'carry' && state.carryUntilMs > 0 && nowMs >= state.carryUntilMs) {
    return { nextState: createInitialWaterBucketState(), visible: false };
  }

  if (state.phase === 'watering' && state.wateringFinishAtMs > 0 && nowMs >= state.wateringFinishAtMs) {
    return { nextState: createInitialWaterBucketState(), visible: false };
  }

  return {
    nextState: state,
    visible: !blockedByOtherAction,
  };
}
