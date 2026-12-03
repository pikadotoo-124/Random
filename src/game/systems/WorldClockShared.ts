/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SeasonId, TimePhase, WeatherType, WorldClockSnapshot } from '../types';

/**
 * 1 full in-game day = 48 real minutes (2,880,000 ms).
 * Shared by both Cloudflare DO / Node Server and Client WorldAtmosphereSystem
 * so all players stay 100% synchronized without drift across server restarts.
 */
export const DEFAULT_DAY_DURATION_MS = 48 * 60 * 1000;

/**
 * Fixed UTC anchor (2024-01-01T00:00:00Z) for deterministic time-of-day cycling.
 */
export const WORLD_CLOCK_EPOCH_MS = Date.UTC(2024, 0, 1, 0, 0, 0);

/**
 * Season support: Summer (default) + Rainy. Winter stays locked/disabled.
 */
export const DEFAULT_SEASON: SeasonId = 'summer';
export const WINTER_SEASON_ENABLED = false;

/**
 * Alternate-day rain window (in-game hours 10:00 -> 18:00 with smooth fade-in/out),
 * ensuring sunny mornings and clear starlit nights even on rainy server days.
 */
export const RAIN_WINDOW_START_HOUR = 10.0;
export const RAIN_WINDOW_END_HOUR = 18.0;
export const RAIN_FADE_HOURS = 0.45;

export function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Deterministic UTC server epoch day index (survives DO hibernation/restarts cleanly).
 */
export function getUtcEpochDay(epochMs: number): number {
  const safe = Number.isFinite(epochMs) ? epochMs : Date.now();
  return Math.floor(safe / 86_400_000);
}

/**
 * Canonical UTC calendar date key (`YYYY-MM-DD`) used for idempotent daily rain watering.
 */
export function getRainDayKey(epochMs: number): string {
  const dayStartMs = getUtcEpochDay(epochMs) * 86_400_000;
  return new Date(dayStartMs).toISOString().slice(0, 10);
}

/**
 * Alternate-day rain schedule computed deterministically from Server UTC Epoch Day:
 * Odd UTC days => Rainy season day with partial-day rain window; Even UTC days => Clear Summer day.
 */
export function isAlternateDayRainSchedule(epochMs: number): boolean {
  return Math.abs(getUtcEpochDay(epochMs)) % 2 === 1;
}

export function getSeasonForEpochMs(epochMs: number): SeasonId {
  // Winter remains strictly disabled (`WINTER_SEASON_ENABLED = false`).
  return isAlternateDayRainSchedule(epochMs) ? 'rainy' : DEFAULT_SEASON;
}

export function getSeasonLabelMy(season: SeasonId): string {
  if (season === 'rainy') return 'မိုးရာသီ (Rainy)';
  if (season === 'winter' && WINTER_SEASON_ENABLED) return 'ဆောင်းရာသီ (Winter)';
  return 'နွေရာသီ (Summer)';
}

export function computeRainIntensityForHour(isRainyDay: boolean, hourFloat: number): number {
  if (!isRainyDay) return 0;
  if (hourFloat < RAIN_WINDOW_START_HOUR || hourFloat > RAIN_WINDOW_END_HOUR) {
    return 0;
  }
  const sinceStart = hourFloat - RAIN_WINDOW_START_HOUR;
  const untilEnd = RAIN_WINDOW_END_HOUR - hourFloat;
  if (sinceStart < RAIN_FADE_HOURS) {
    return smoothstep01(sinceStart / RAIN_FADE_HOURS);
  }
  if (untilEnd < RAIN_FADE_HOURS) {
    return smoothstep01(untilEnd / RAIN_FADE_HOURS);
  }
  return 1;
}

export function isNightHour(hourFloat: number): boolean {
  const h = ((hourFloat % 24) + 24) % 24;
  return h < 5.5 || h >= 19.0;
}

export function getPhaseForHour(hour: number): TimePhase {
  if (hour >= 5 && hour < 10) return 'morning';
  if (hour >= 10 && hour < 16) return 'day';
  if (hour >= 16 && hour < 19) return 'evening';
  return 'night';
}

export function computeWorldClockSnapshot(
  serverTimeMs: number = Date.now(),
  dayDurationMs: number = DEFAULT_DAY_DURATION_MS
): WorldClockSnapshot {
  const safeNow = Number.isFinite(serverTimeMs) ? serverTimeMs : Date.now();
  const safeDur =
    Number.isFinite(dayDurationMs) && dayDurationMs > 0 ? dayDurationMs : DEFAULT_DAY_DURATION_MS;

  const elapsedSinceEpoch = safeNow - WORLD_CLOCK_EPOCH_MS;
  const cycleOffsetMs = ((elapsedSinceEpoch % safeDur) + safeDur) % safeDur;
  const hourFloat = (cycleOffsetMs / safeDur) * 24;
  const hour = Math.floor(hourFloat) % 24;
  const minute = Math.floor((hourFloat - Math.floor(hourFloat)) * 60) % 60;
  const dayNumber = Math.max(1, Math.floor(elapsedSinceEpoch / safeDur) + 1);

  const utcEpochDay = getUtcEpochDay(safeNow);
  const rainDayKey = getRainDayKey(safeNow);
  const isRainyDay = isAlternateDayRainSchedule(safeNow);
  const season = getSeasonForEpochMs(safeNow);
  const seasonLabelMy = getSeasonLabelMy(season);
  const rainIntensity = computeRainIntensityForHour(isRainyDay, hourFloat);
  const weather: WeatherType = rainIntensity > 0.08 ? 'rain' : 'clear';
  const phase = getPhaseForHour(hour);
  const isNight = isNightHour(hourFloat);

  return {
    serverTimeMs: Math.round(safeNow),
    dayDurationMs: safeDur,
    utcEpochDay,
    rainDayKey,
    isRainyDay,
    season,
    seasonLabelMy,
    hourFloat,
    hour,
    minute,
    dayNumber,
    phase,
    isNight,
    weather,
    rainIntensity,
  };
}
