/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FARM_PLOTS } from '../../src/game/constants';
import {
  FarmPlotOwnersMap,
  FarmPlotWaterStateMap,
  FarmPlotWaterStateRecord,
  WorldClockSnapshot,
} from '../../src/game/types';
import {
  DEFAULT_DAY_DURATION_MS,
  DEFAULT_SEASON,
  WINTER_SEASON_ENABLED,
  computeRainIntensityForHour,
  computeWorldClockSnapshot,
  getRainDayKey,
  getSeasonForEpochMs,
  getUtcEpochDay,
  isAlternateDayRainSchedule,
} from '../../src/game/systems/WorldClockShared';

export {
  DEFAULT_DAY_DURATION_MS,
  DEFAULT_SEASON,
  WINTER_SEASON_ENABLED,
  computeRainIntensityForHour,
  computeWorldClockSnapshot,
  getRainDayKey,
  getSeasonForEpochMs,
  getUtcEpochDay,
  isAlternateDayRainSchedule,
};

const VALID_FARM_PLOT_IDS = new Set(FARM_PLOTS.map((p) => p.id));

export function getServerWorldClockSnapshot(
  nowMs: number = Date.now(),
  dayDurationMs: number = DEFAULT_DAY_DURATION_MS
): WorldClockSnapshot {
  return computeWorldClockSnapshot(nowMs, dayDurationMs);
}

export function normalizeFarmPlotWaterState(raw: unknown): FarmPlotWaterStateMap {
  if (!raw || typeof raw !== 'object') return {};
  const out: FarmPlotWaterStateMap = {};
  for (const [plotId, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_FARM_PLOT_IDS.has(plotId) || !entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const wateredDayKey = typeof rec.wateredDayKey === 'string' ? rec.wateredDayKey.trim().slice(0, 20) : '';
    const wateredAt =
      typeof rec.wateredAt === 'number' && Number.isFinite(rec.wateredAt) ? Math.round(rec.wateredAt) : 0;
    const source = rec.source === 'rain' ? 'rain' : rec.source === 'manual' ? 'manual' : null;
    if (!wateredDayKey || !source || wateredAt <= 0) continue;
    out[plotId] = {
      plotId,
      wateredDayKey,
      wateredAt,
      source,
      ...(typeof rec.wateredByUid === 'string' && rec.wateredByUid.trim()
        ? { wateredByUid: rec.wateredByUid.trim() }
        : {}),
    };
  }
  return out;
}

/**
 * Automatically waters all owned/active Farm Plots on Rainy UTC server days
 * idempotently per `rainDayKey`, so server restarts or repeated ticks never double-water.
 * Never mutates `farmPlotOwners` or plot boundaries.
 */
export function applyRainyDayWatering(params: {
  owners: FarmPlotOwnersMap;
  waterState: FarmPlotWaterStateMap;
  clock: WorldClockSnapshot;
  nowMs?: number;
  forceOnRainyDay?: boolean;
}): { changed: boolean; nextState: FarmPlotWaterStateMap } {
  const { owners, waterState, clock, forceOnRainyDay } = params;
  const nowMs = params.nowMs ?? clock.serverTimeMs;
  const normalized = normalizeFarmPlotWaterState(waterState);

  if (!clock.isRainyDay) {
    return { changed: false, nextState: normalized };
  }
  if (!forceOnRainyDay && clock.weather !== 'rain') {
    return { changed: false, nextState: normalized };
  }

  let changed = false;
  const nextState: FarmPlotWaterStateMap = { ...normalized };

  for (const plot of FARM_PLOTS) {
    if (!owners[plot.id]) continue; // Only water active/owned Farm Plots
    const existing = nextState[plot.id];
    if (existing && existing.wateredDayKey === clock.rainDayKey) {
      continue; // Idempotent for this rainDayKey
    }
    nextState[plot.id] = {
      plotId: plot.id,
      wateredDayKey: clock.rainDayKey,
      wateredAt: Math.round(nowMs),
      source: 'rain',
    };
    changed = true;
  }

  return { changed, nextState };
}

/**
 * Allows Farm Plot owners to water their own plot manually on Clear days.
 */
export function waterFarmPlotManual(params: {
  uid: string;
  plotId: string;
  owners: FarmPlotOwnersMap;
  waterState: FarmPlotWaterStateMap;
  clock: WorldClockSnapshot;
  nowMs?: number;
}): {
  ok: boolean;
  code?: string;
  reason?: string;
  changed: boolean;
  nextState: FarmPlotWaterStateMap;
  record?: FarmPlotWaterStateRecord;
} {
  const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
  const plotId = typeof params.plotId === 'string' ? params.plotId.trim() : '';
  const nowMs = params.nowMs ?? params.clock.serverTimeMs;
  const normalized = normalizeFarmPlotWaterState(params.waterState);

  if (!uid) {
    return { ok: false, code: 'INVALID_PLAYER', reason: 'Invalid player', changed: false, nextState: normalized };
  }
  if (!VALID_FARM_PLOT_IDS.has(plotId)) {
    return { ok: false, code: 'PLOT_NOT_FOUND', reason: 'စိုက်ပျိုးမြေကွက် ရှာမတွေ့ပါ', changed: false, nextState: normalized };
  }
  const owner = params.owners[plotId];
  if (!owner || owner.ownerId !== uid) {
    return {
      ok: false,
      code: 'FORBIDDEN',
      reason: 'မိမိပိုင်ဆိုင်သော စိုက်ပျိုးမြေကွက်ကိုသာ ရေလောင်းနိုင်ပါသည်',
      changed: false,
      nextState: normalized,
    };
  }

  const existing = normalized[plotId];
  if (existing && existing.wateredDayKey === params.clock.rainDayKey) {
    return {
      ok: false,
      code: 'ALREADY_WATERED_TODAY',
      reason: 'ဤမြေကွက်ကို ယနေ့အတွက် ရေလောင်းပြီးသား ဖြစ်ပါသည်',
      changed: false,
      nextState: normalized,
      record: existing,
    };
  }

  const record: FarmPlotWaterStateRecord = {
    plotId,
    wateredDayKey: params.clock.rainDayKey,
    wateredAt: Math.round(nowMs),
    source: 'manual',
    wateredByUid: uid,
  };
  return {
    ok: true,
    changed: true,
    nextState: {
      ...normalized,
      [plotId]: record,
    },
    record,
  };
}
