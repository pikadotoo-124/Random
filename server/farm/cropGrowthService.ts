/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FARM_PLOTS } from '../../src/game/constants';
import {
  CROP_CATALOG,
  CropCatalogEntry,
  getCropById,
  getCropBySeedItemId,
} from '../../src/game/farming/cropCatalog';
import { DEFAULT_DAY_DURATION_MS } from '../../src/game/systems/WorldClockShared';
import {
  CropGrowthStage,
  FarmCropTilesMap,
  FarmPlotDefinition,
  FarmPlotOwnersMap,
  PlacedBuilding,
  PlantedCropTileState,
  WorldClockSnapshot,
} from '../../src/game/types';

export function cropTileKey(tx: number, ty: number): string {
  return `${Math.trunc(tx)},${Math.trunc(ty)}`;
}

export function findFarmPlotAtTile(tx: number, ty: number): FarmPlotDefinition | undefined {
  if (!Number.isInteger(tx) || !Number.isInteger(ty)) return undefined;
  return FARM_PLOTS.find(
    (p) => tx >= p.bounds.minX && tx <= p.bounds.maxX && ty >= p.bounds.minY && ty <= p.bounds.maxY
  );
}

export function isTileOccupiedByPlacedBuilding(
  tx: number,
  ty: number,
  placedBuildings: ReadonlyArray<PlacedBuilding>
): boolean {
  for (const b of placedBuildings) {
    const bw = Math.max(1, Math.floor(b.width || 1));
    const bh = Math.max(1, Math.floor(b.height || 1));
    if (tx >= b.tileX && tx < b.tileX + bw && ty >= b.tileY && ty < b.tileY + bh) {
      return true;
    }
  }
  return false;
}

export function stageFromGrowthRatio(progressRatio: number): CropGrowthStage {
  if (progressRatio >= 1) return 4;
  if (progressRatio >= 0.68) return 3;
  if (progressRatio >= 0.38) return 2;
  if (progressRatio >= 0.12) return 1;
  return 0;
}

export function computeCropStateWithClock(
  rawCrop: PlantedCropTileState,
  clock: WorldClockSnapshot,
  nowMs = clock.serverTimeMs
): { nextCrop: PlantedCropTileState; changed: boolean } {
  const spec = getCropById(rawCrop.cropId);
  if (!spec) {
    return { nextCrop: rawCrop, changed: false };
  }

  const dayDurationMs = Math.max(60_000, clock.dayDurationMs || DEFAULT_DAY_DURATION_MS);
  const growthDays = Math.max(1, spec.growthDays);

  let creditedWaterDays = Math.max(
    0,
    Math.min(growthDays, Math.floor(rawCrop.creditedWaterDays || 0))
  );
  let activeWateredDay =
    typeof rawCrop.activeWateredDay === 'number' && Number.isFinite(rawCrop.activeWateredDay)
      ? Math.floor(rawCrop.activeWateredDay)
      : null;
  let activeWateredAtMs =
    typeof rawCrop.activeWateredAtMs === 'number' && Number.isFinite(rawCrop.activeWateredAtMs)
      ? rawCrop.activeWateredAtMs
      : null;
  let waterSource = rawCrop.waterSource ?? null;
  let lastWateredDayKey = rawCrop.lastWateredDayKey ?? null;

  // Roll over a previously watered in-game day into completed water days when day advances
  if (activeWateredDay !== null && clock.dayNumber > activeWateredDay) {
    creditedWaterDays = Math.min(growthDays, creditedWaterDays + 1);
    activeWateredDay = null;
    activeWateredAtMs = null;
    waterSource = null;
  }

  // Active rain on a rainy day automatically waters dry growing crops once per in-game day
  if (
    clock.weather === 'rain' &&
    creditedWaterDays < growthDays &&
    activeWateredDay !== clock.dayNumber
  ) {
    activeWateredDay = clock.dayNumber;
    activeWateredAtMs = nowMs;
    waterSource = 'rain';
    lastWateredDayKey = clock.rainDayKey;
  }

  let intraDayFraction = 0;
  if (
    creditedWaterDays < growthDays &&
    activeWateredDay === clock.dayNumber &&
    activeWateredAtMs !== null
  ) {
    const effectiveStartMs = Math.max(rawCrop.plantedAtMs, activeWateredAtMs);
    const elapsedSinceWaterMs = Math.max(0, nowMs - effectiveStartMs);
    intraDayFraction = Math.min(0.99, elapsedSinceWaterMs / dayDurationMs);
  }

  const effectiveWaterDays = Math.min(growthDays, creditedWaterDays + intraDayFraction);
  const growthProgressRatio = Math.max(
    0,
    Math.min(1, Math.round((effectiveWaterDays / growthDays) * 1000) / 1000)
  );
  const stage = stageFromGrowthRatio(growthProgressRatio);
  const wateredToday = activeWateredDay === clock.dayNumber;
  const readyToHarvest = stage === 4;

  const nextCrop: PlantedCropTileState = {
    ...rawCrop,
    creditedWaterDays,
    activeWateredDay,
    activeWateredAtMs,
    waterSource,
    lastWateredDayKey,
    stage,
    growthProgressRatio,
    wateredToday,
    readyToHarvest,
  };

  const changed =
    nextCrop.creditedWaterDays !== rawCrop.creditedWaterDays ||
    nextCrop.activeWateredDay !== rawCrop.activeWateredDay ||
    nextCrop.activeWateredAtMs !== rawCrop.activeWateredAtMs ||
    nextCrop.waterSource !== rawCrop.waterSource ||
    nextCrop.lastWateredDayKey !== rawCrop.lastWateredDayKey ||
    nextCrop.stage !== rawCrop.stage ||
    nextCrop.wateredToday !== rawCrop.wateredToday ||
    nextCrop.readyToHarvest !== rawCrop.readyToHarvest ||
    Math.abs(nextCrop.growthProgressRatio - (rawCrop.growthProgressRatio ?? 0)) >= 0.01;

  return { nextCrop, changed };
}

export function normalizeFarmCropTiles(raw: unknown): FarmCropTilesMap {
  const out: FarmCropTilesMap = {};
  if (!raw || typeof raw !== 'object') return out;

  for (const [key, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Partial<PlantedCropTileState>;
    const tx = typeof rec.tx === 'number' && Number.isInteger(rec.tx) ? rec.tx : NaN;
    const ty = typeof rec.ty === 'number' && Number.isInteger(rec.ty) ? rec.ty : NaN;
    if (!Number.isInteger(tx) || !Number.isInteger(ty)) continue;
    const plot = findFarmPlotAtTile(tx, ty);
    if (!plot) continue;
    const spec = typeof rec.cropId === 'string' ? getCropById(rec.cropId) : undefined;
    if (!spec) continue;
    if (typeof rec.ownerId !== 'string' || !rec.ownerId.trim()) continue;

    const cleanKey = cropTileKey(tx, ty);
    if (key !== cleanKey && out[cleanKey]) continue;

    const stageNum =
      typeof rec.stage === 'number' && rec.stage >= 0 && rec.stage <= 4
        ? (Math.floor(rec.stage) as CropGrowthStage)
        : 0;

    out[cleanKey] = {
      key: cleanKey,
      plotId: plot.id,
      tx,
      ty,
      cropId: spec.id,
      ownerId: rec.ownerId.trim(),
      ownerName:
        typeof rec.ownerName === 'string' && rec.ownerName.trim()
          ? rec.ownerName.trim().slice(0, 32)
          : 'Settler',
      plantedAtMs:
        typeof rec.plantedAtMs === 'number' && Number.isFinite(rec.plantedAtMs)
          ? rec.plantedAtMs
          : Date.now(),
      plantedDayNumber:
        typeof rec.plantedDayNumber === 'number' && Number.isFinite(rec.plantedDayNumber)
          ? Math.floor(rec.plantedDayNumber)
          : 0,
      activeWateredDay:
        typeof rec.activeWateredDay === 'number' && Number.isFinite(rec.activeWateredDay)
          ? Math.floor(rec.activeWateredDay)
          : null,
      activeWateredAtMs:
        typeof rec.activeWateredAtMs === 'number' && Number.isFinite(rec.activeWateredAtMs)
          ? rec.activeWateredAtMs
          : null,
      waterSource:
        rec.waterSource === 'manual' || rec.waterSource === 'rain' ? rec.waterSource : null,
      lastWateredDayKey:
        typeof rec.lastWateredDayKey === 'string' && rec.lastWateredDayKey.trim()
          ? rec.lastWateredDayKey.trim()
          : null,
      creditedWaterDays:
        typeof rec.creditedWaterDays === 'number' && Number.isFinite(rec.creditedWaterDays)
          ? Math.max(0, Math.min(spec.growthDays, Math.floor(rec.creditedWaterDays)))
          : 0,
      stage: stageNum,
      growthProgressRatio:
        typeof rec.growthProgressRatio === 'number' && Number.isFinite(rec.growthProgressRatio)
          ? Math.max(0, Math.min(1, rec.growthProgressRatio))
          : 0,
      wateredToday: Boolean(rec.wateredToday),
      readyToHarvest: stageNum === 4 || Boolean(rec.readyToHarvest),
    };
  }

  return out;
}

export function reconcileAllCropsWithClock(params: {
  crops: FarmCropTilesMap;
  clock: WorldClockSnapshot;
  nowMs?: number;
}): { nextCrops: FarmCropTilesMap; changed: boolean } {
  const nowMs = params.nowMs ?? params.clock.serverTimeMs;
  const nextCrops: FarmCropTilesMap = {};
  let changed = false;

  for (const [key, crop] of Object.entries(params.crops)) {
    const res = computeCropStateWithClock(crop, params.clock, nowMs);
    nextCrops[key] = res.nextCrop;
    if (res.changed) changed = true;
  }

  return { nextCrops, changed };
}

export interface CropPlantValidationResult {
  ok: boolean;
  code?: string;
  reason?: string;
  plot?: FarmPlotDefinition;
  spec?: CropCatalogEntry;
  key?: string;
}

export function validatePlantCropTarget(params: {
  uid: string;
  tx: unknown;
  ty: unknown;
  seedItemId: unknown;
  owners: FarmPlotOwnersMap;
  crops: FarmCropTilesMap;
  placedBuildings: ReadonlyArray<PlacedBuilding>;
}): CropPlantValidationResult {
  const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
  if (!uid) {
    return { ok: false, code: 'UNAUTHORIZED', reason: 'အကောင့်ဝင်ပြီးမှ စိုက်ပျိုးနိုင်ပါသည်' };
  }

  const tx = typeof params.tx === 'number' && Number.isInteger(params.tx) ? params.tx : NaN;
  const ty = typeof params.ty === 'number' && Number.isInteger(params.ty) ? params.ty : NaN;
  if (!Number.isInteger(tx) || !Number.isInteger(ty)) {
    return { ok: false, code: 'INVALID_TILE', reason: 'စိုက်ပျိုးမည့် မြေကွက်နေရာ မမှန်ကန်ပါ' };
  }

  const seedId = typeof params.seedItemId === 'string' ? params.seedItemId.trim() : '';
  const spec = getCropBySeedItemId(seedId);
  if (!spec) {
    return { ok: false, code: 'INVALID_SEED', reason: 'မှန်ကန်သော မျိုးစေ့အမျိုးအစား မဟုတ်ပါ' };
  }

  const plot = findFarmPlotAtTile(tx, ty);
  if (!plot) {
    return {
      ok: false,
      code: 'OUTSIDE_FARM_PLOT',
      reason: 'သီးနှံများကို ဝယ်ယူပိုင်ဆိုင်ထားသော စိုက်ပျိုးမြေကွက်အတွင်း၌သာ စိုက်ပျိုးနိုင်ပါသည်',
    };
  }

  const owner = params.owners[plot.id];
  if (!owner) {
    return {
      ok: false,
      code: 'PLOT_UNOWNED',
      reason: 'ဤစိုက်ပျိုးမြေကွက်ကို မဝယ်ယူရသေးပါ — ဆိုင်းဘုတ်တွင် ဝယ်ယူပြီးမှ စိုက်ပျိုးပါ',
    };
  }
  if (owner.ownerId !== uid) {
    return {
      ok: false,
      code: 'NOT_PLOT_OWNER',
      reason: `ဤစိုက်ပျိုးမြေကွက်ကို ${owner.ownerName} က ပိုင်ဆိုင်ထားပါသည်`,
    };
  }

  if (isTileOccupiedByPlacedBuilding(tx, ty, params.placedBuildings)) {
    return {
      ok: false,
      code: 'TILE_OCCUPIED_BY_BUILDING',
      reason: 'ခြံစည်းရိုး သို့မဟုတ် အဆောက်အအုံရှိသော အကွက်တွင် စိုက်ပျိုး၍မရပါ',
    };
  }

  const key = cropTileKey(tx, ty);
  if (params.crops[key]) {
    return {
      ok: false,
      code: 'TILE_ALREADY_PLANTED',
      reason: 'ဤမြေကွက်တွင် သီးနှံပင် စိုက်ပျိုးပြီးသား ဖြစ်နေပါသည်',
    };
  }

  return { ok: true, plot, spec, key };
}

export function createPlantedCropRecord(params: {
  uid: string;
  ownerName: string;
  tx: number;
  ty: number;
  plot: FarmPlotDefinition;
  spec: CropCatalogEntry;
  clock: WorldClockSnapshot;
  nowMs?: number;
}): PlantedCropTileState {
  const nowMs = params.nowMs ?? params.clock.serverTimeMs;
  const isRaining = params.clock.weather === 'rain';
  const key = cropTileKey(params.tx, params.ty);

  return {
    key,
    plotId: params.plot.id,
    tx: params.tx,
    ty: params.ty,
    cropId: params.spec.id,
    ownerId: params.uid,
    ownerName: params.ownerName.trim() || 'Settler',
    plantedAtMs: nowMs,
    plantedDayNumber: params.clock.dayNumber,
    activeWateredDay: isRaining ? params.clock.dayNumber : null,
    activeWateredAtMs: isRaining ? nowMs : null,
    waterSource: isRaining ? 'rain' : null,
    lastWateredDayKey: isRaining ? params.clock.rainDayKey : null,
    creditedWaterDays: 0,
    stage: 0,
    growthProgressRatio: 0,
    wateredToday: isRaining,
    readyToHarvest: false,
  };
}

export function waterSingleCropTile(params: {
  uid: string;
  tx: unknown;
  ty: unknown;
  owners: FarmPlotOwnersMap;
  crops: FarmCropTilesMap;
  clock: WorldClockSnapshot;
  nowMs?: number;
}): {
  ok: boolean;
  changed: boolean;
  code?: string;
  reason?: string;
  crop?: PlantedCropTileState;
  nextCrops: FarmCropTilesMap;
} {
  const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
  const tx = typeof params.tx === 'number' && Number.isInteger(params.tx) ? params.tx : NaN;
  const ty = typeof params.ty === 'number' && Number.isInteger(params.ty) ? params.ty : NaN;
  const nowMs = params.nowMs ?? params.clock.serverTimeMs;

  if (!uid || !Number.isInteger(tx) || !Number.isInteger(ty)) {
    return {
      ok: false,
      changed: false,
      code: 'INVALID_TILE',
      reason: 'ရေလောင်းမည့် မြေကွက်နေရာ မမှန်ကန်ပါ',
      nextCrops: params.crops,
    };
  }

  const key = cropTileKey(tx, ty);
  const existing = params.crops[key];
  if (!existing) {
    return {
      ok: false,
      changed: false,
      code: 'NO_CROP',
      reason: 'ဤနေရာတွင် စိုက်ပျိုးထားသော အပင်မရှိပါ',
      nextCrops: params.crops,
    };
  }

  const plot = findFarmPlotAtTile(tx, ty);
  const owner = plot ? params.owners[plot.id] : undefined;
  const authorizedUid = owner ? owner.ownerId : existing.ownerId;
  if (authorizedUid !== uid) {
    return {
      ok: false,
      changed: false,
      code: 'NOT_PLOT_OWNER',
      reason: 'မိမိပိုင်ဆိုင်သော စိုက်ခင်းရှိ အပင်ကိုသာ ရေလောင်းနိုင်ပါသည်',
      nextCrops: params.crops,
    };
  }

  const { nextCrop: reconciled } = computeCropStateWithClock(existing, params.clock, nowMs);
  const spec = CROP_CATALOG[reconciled.cropId];
  if (reconciled.stage >= 4) {
    return {
      ok: false,
      changed: false,
      code: 'ALREADY_RIPE',
      reason: `${spec?.nameMy || 'သီးနှံ'} ရင့်မှည့်နေပြီဖြစ်၍ ရိတ်သိမ်းနိုင်ပါပြီ`,
      crop: reconciled,
      nextCrops: params.crops,
    };
  }

  if (reconciled.activeWateredDay === params.clock.dayNumber) {
    return {
      ok: false,
      changed: false,
      code: 'ALREADY_WATERED_TODAY',
      reason:
        reconciled.waterSource === 'rain'
          ? '🌧️ မိုးရွာထားသဖြင့် ဤအပင်ကို ယနေ့ ရေလောင်းပြီးသား ဖြစ်ပါသည်'
          : '💧 ဤအပင်ကို ယနေ့ ရေလောင်းပြီးသား ဖြစ်ပါသည်',
      crop: reconciled,
      nextCrops: params.crops,
    };
  }

  const wateredRaw: PlantedCropTileState = {
    ...reconciled,
    activeWateredDay: params.clock.dayNumber,
    activeWateredAtMs: nowMs,
    waterSource: 'manual',
    lastWateredDayKey: params.clock.rainDayKey,
    wateredToday: true,
  };
  const { nextCrop: finalCrop } = computeCropStateWithClock(wateredRaw, params.clock, nowMs);

  const nextCrops: FarmCropTilesMap = {
    ...params.crops,
    [key]: finalCrop,
  };
  return { ok: true, changed: true, crop: finalCrop, nextCrops };
}

export function waterAllCropsInPlot(params: {
  uid: string;
  plotId: string;
  owners: FarmPlotOwnersMap;
  crops: FarmCropTilesMap;
  clock: WorldClockSnapshot;
  nowMs?: number;
}): { nextCrops: FarmCropTilesMap; wateredCount: number; changed: boolean } {
  const owner = params.owners[params.plotId];
  if (!owner || owner.ownerId !== params.uid) {
    return { nextCrops: params.crops, wateredCount: 0, changed: false };
  }
  const nowMs = params.nowMs ?? params.clock.serverTimeMs;
  const nextCrops: FarmCropTilesMap = { ...params.crops };
  let wateredCount = 0;
  let changed = false;

  for (const [key, crop] of Object.entries(params.crops)) {
    if (crop.plotId !== params.plotId) continue;
    const { nextCrop: reconciled, changed: recChanged } = computeCropStateWithClock(
      crop,
      params.clock,
      nowMs
    );
    if (recChanged) {
      nextCrops[key] = reconciled;
      changed = true;
    }
    if (reconciled.stage < 4 && reconciled.activeWateredDay !== params.clock.dayNumber) {
      const wateredRaw: PlantedCropTileState = {
        ...reconciled,
        activeWateredDay: params.clock.dayNumber,
        activeWateredAtMs: nowMs,
        waterSource: 'manual',
        lastWateredDayKey: params.clock.rainDayKey,
        wateredToday: true,
      };
      nextCrops[key] = computeCropStateWithClock(wateredRaw, params.clock, nowMs).nextCrop;
      wateredCount += 1;
      changed = true;
    }
  }

  return { nextCrops, wateredCount, changed };
}

export interface BatchWaterCropTilesResult {
  ok: boolean;
  changed: boolean;
  wateredTiles: Array<{ tx: number; ty: number }>;
  count: number;
  consumedWaterUnits: number;
  code?: string;
  reason?: string;
  nextCrops: FarmCropTilesMap;
}

export function waterSelectedCropTilesBatch(params: {
  uid: string;
  tiles: ReadonlyArray<{ tx: number; ty: number }>;
  owners: FarmPlotOwnersMap;
  crops: FarmCropTilesMap;
  clock: WorldClockSnapshot;
  availableWaterUnits: number;
  nowMs?: number;
}): BatchWaterCropTilesResult {
  const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
  const nowMs = params.nowMs ?? params.clock.serverTimeMs;
  const available = Number.isFinite(params.availableWaterUnits)
    ? Math.max(0, Math.floor(params.availableWaterUnits))
    : 0;

  if (!uid) {
    return {
      ok: false,
      changed: false,
      wateredTiles: [],
      count: 0,
      consumedWaterUnits: 0,
      code: 'UNAUTHORIZED',
      reason: 'အကောင့်ဝင်ပြီးမှ ရေလောင်းနိုင်ပါသည်',
      nextCrops: params.crops,
    };
  }

  if (available <= 0) {
    return {
      ok: false,
      changed: false,
      wateredTiles: [],
      count: 0,
      consumedWaterUnits: 0,
      code: 'NO_WATER',
      reason: '💧 ရေပုံးထဲတွင် ရေမရှိတော့ပါ — ရွာရေတွင်း (35, 87) တွင် ရေသွားခပ်ပါ',
      nextCrops: params.crops,
    };
  }

  const dedupedKeys = new Set<string>();
  const cleanTiles: Array<{ key: string; tx: number; ty: number }> = [];
  if (Array.isArray(params.tiles)) {
    for (const raw of params.tiles) {
      if (!raw || typeof raw !== 'object') continue;
      const tx = typeof raw.tx === 'number' && Number.isInteger(raw.tx) ? raw.tx : NaN;
      const ty = typeof raw.ty === 'number' && Number.isInteger(raw.ty) ? raw.ty : NaN;
      if (!Number.isInteger(tx) || !Number.isInteger(ty)) continue;
      const key = cropTileKey(tx, ty);
      if (dedupedKeys.has(key)) continue;
      dedupedKeys.add(key);
      cleanTiles.push({ key, tx, ty });
    }
  }

  if (cleanTiles.length === 0) {
    return {
      ok: false,
      changed: false,
      wateredTiles: [],
      count: 0,
      consumedWaterUnits: 0,
      code: 'NO_DRY_CROPS',
      reason: 'ရေလောင်းမည့် သီးနှံကွက်ကို ရွေးချယ်ပါ',
      nextCrops: params.crops,
    };
  }

  const dryTargets: Array<{ key: string; tx: number; ty: number; crop: PlantedCropTileState }> = [];
  let firstErrorCode: string | undefined;
  let firstErrorReason: string | undefined;

  for (const t of cleanTiles) {
    const existing = params.crops[t.key];
    if (!existing) {
      if (!firstErrorCode) {
        firstErrorCode = 'NO_CROP';
        firstErrorReason = 'ရွေးချယ်ထားသော အကွက်တွင် စိုက်ပျိုးထားသော အပင်မရှိပါ';
      }
      continue;
    }

    const plot = findFarmPlotAtTile(t.tx, t.ty);
    const owner = plot ? params.owners[plot.id] : undefined;
    const authorizedUid = owner ? owner.ownerId : existing.ownerId;
    if (authorizedUid !== uid) {
      return {
        ok: false,
        changed: false,
        wateredTiles: [],
        count: 0,
        consumedWaterUnits: 0,
        code: 'NOT_PLOT_OWNER',
        reason: 'မိမိပိုင်ဆိုင်သော စိုက်ခင်းရှိ အပင်များကိုသာ ရေလောင်းနိုင်ပါသည်',
        nextCrops: params.crops,
      };
    }

    const { nextCrop: reconciled } = computeCropStateWithClock(existing, params.clock, nowMs);
    if (reconciled.stage >= 4) {
      if (!firstErrorCode) {
        firstErrorCode = 'ALREADY_RIPE';
        firstErrorReason = 'ရင့်မှည့်နေပြီဖြစ်သော သီးနှံများကို ရေလောင်းရန် မလိုပါ';
      }
      continue;
    }

    if (reconciled.activeWateredDay === params.clock.dayNumber) {
      if (!firstErrorCode) {
        firstErrorCode = 'ALREADY_WATERED_TODAY';
        firstErrorReason =
          reconciled.waterSource === 'rain'
            ? '🌧️ မိုးရွာထားသဖြင့် ရေလောင်းပြီးသား ဖြစ်ပါသည်'
            : '💧 ရွေးချယ်ထားသော အပင်များသည် ယနေ့ ရေလောင်းပြီးသား ဖြစ်ပါသည်';
      }
      continue;
    }

    dryTargets.push({ key: t.key, tx: t.tx, ty: t.ty, crop: reconciled });
  }

  if (dryTargets.length === 0) {
    return {
      ok: false,
      changed: false,
      wateredTiles: [],
      count: 0,
      consumedWaterUnits: 0,
      code: firstErrorCode || 'NO_DRY_CROPS',
      reason: firstErrorReason || 'ရေလောင်းရန် လိုအပ်သော သီးနှံပင် မရှိပါ',
      nextCrops: params.crops,
    };
  }

  if (dryTargets.length > available) {
    return {
      ok: false,
      changed: false,
      wateredTiles: [],
      count: 0,
      consumedWaterUnits: 0,
      code: 'INSUFFICIENT_WATER',
      reason: `💧 ရေအလုံအလောက် မရှိပါ (ရွေးချယ်ထားမှု ${dryTargets.length} ကွက် / လက်ရှိရေ ${available} ယူနစ်)`,
      nextCrops: params.crops,
    };
  }

  const nextCrops: FarmCropTilesMap = { ...params.crops };
  const wateredTiles: Array<{ tx: number; ty: number }> = [];

  for (const target of dryTargets) {
    const wateredRaw: PlantedCropTileState = {
      ...target.crop,
      activeWateredDay: params.clock.dayNumber,
      activeWateredAtMs: nowMs,
      waterSource: 'manual',
      lastWateredDayKey: params.clock.rainDayKey,
      wateredToday: true,
    };
    nextCrops[target.key] = computeCropStateWithClock(wateredRaw, params.clock, nowMs).nextCrop;
    wateredTiles.push({ tx: target.tx, ty: target.ty });
  }

  return {
    ok: true,
    changed: true,
    wateredTiles,
    count: wateredTiles.length,
    consumedWaterUnits: wateredTiles.length,
    nextCrops,
  };
}


export interface HarvestValidationResult {
  ok: boolean;
  code?: string;
  reason?: string;
  key?: string;
  crop?: PlantedCropTileState;
  spec?: CropCatalogEntry;
}

export function validateHarvestCropTarget(params: {
  uid: string;
  tx: unknown;
  ty: unknown;
  owners: FarmPlotOwnersMap;
  crops: FarmCropTilesMap;
  clock: WorldClockSnapshot;
  nowMs?: number;
}): HarvestValidationResult {
  const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
  const tx = typeof params.tx === 'number' && Number.isInteger(params.tx) ? params.tx : NaN;
  const ty = typeof params.ty === 'number' && Number.isInteger(params.ty) ? params.ty : NaN;
  const nowMs = params.nowMs ?? params.clock.serverTimeMs;

  if (!uid || !Number.isInteger(tx) || !Number.isInteger(ty)) {
    return {
      ok: false,
      code: 'INVALID_TILE',
      reason: 'ရိတ်သိမ်းမည့် မြေကွက်နေရာ မမှန်ကန်ပါ',
    };
  }

  const key = cropTileKey(tx, ty);
  const existing = params.crops[key];
  if (!existing) {
    return {
      ok: false,
      code: 'NO_CROP',
      reason: 'ဤနေရာတွင် ရိတ်သိမ်းရန် သီးနှံမရှိပါ',
    };
  }

  const plot = findFarmPlotAtTile(tx, ty);
  const owner = plot ? params.owners[plot.id] : undefined;
  const authorizedUid = owner ? owner.ownerId : existing.ownerId;
  if (authorizedUid !== uid) {
    return {
      ok: false,
      code: 'NOT_PLOT_OWNER',
      reason: 'မိမိပိုင်ဆိုင်သော စိုက်ခင်းမှ သီးနှံကိုသာ ရိတ်သိမ်းနိုင်ပါသည်',
    };
  }

  const { nextCrop } = computeCropStateWithClock(existing, params.clock, nowMs);
  const spec = CROP_CATALOG[nextCrop.cropId];
  if (!spec) {
    return { ok: false, code: 'INVALID_CROP', reason: 'သီးနှံအချက်အလက် မမှန်ကန်ပါ' };
  }

  if (nextCrop.stage < 4) {
    return {
      ok: false,
      code: 'CROP_NOT_READY',
      reason: `${spec.nameMy} မရင့်မှည့်သေးပါ (${Math.round(nextCrop.growthProgressRatio * 100)}%) — နေ့စဉ် ရေလောင်းပေးပါ`,
      crop: nextCrop,
      spec,
    };
  }

  return { ok: true, key, crop: nextCrop, spec };
}
