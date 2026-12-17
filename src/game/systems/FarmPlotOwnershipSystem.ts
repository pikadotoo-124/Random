/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FARM_PLOTS } from '../constants';
import {
  BuildingType,
  FarmCropTilesMap,
  FarmPlotDefinition,
  FarmPlotOwnerRecord,
  FarmPlotOwnersMap,
  FenceRotation,
  PlacedBuilding,
} from '../types';
import { isFenceBuildingType, isLampBuildingType } from './FenceTopology';
import { MapSystem } from './MapSystem';

export interface NearbyPlotWaterPrompt {
  plotId: string;
  plotLabel: string;
  isOwner: boolean;
  ownerName: string;
  dryCount: number;
  plantedCount: number;
  readyCount: number;
  wateredCount: number;
  availableWater: number;
  maxWater: number;
  canWaterNow: boolean;
}

export interface FarmPlotHudInfo {
  plotId: string;
  shortName: string;
  ownerId: string | null;
  ownerName: string | null;
  isOwned: boolean;
  isMine: boolean;
  purchasePrice: number;
  purchaseLocked: boolean;
  plantedCount: number;
  dryCount: number;
  readyCount: number;
  wateredCount: number;
  wateredByRain: boolean;
  isWateredToday: boolean;
}

export type FarmFenceValidationCode =
  | 'INVALID_PLAYER'
  | 'INVALID_BUILDING'
  | 'INVALID_FARM_BUILDING'
  | 'OUT_OF_ZONE'
  | 'TILE_OCCUPIED'
  | 'FARM_PLOT_UNOWNED'
  | 'FARM_PLOT_NOT_OWNER';

export interface FarmFenceValidationResult {
  allowed: boolean;
  code?: FarmFenceValidationCode;
  reason?: string;
  plot?: FarmPlotDefinition;
}

export function getFarmPlotById(plotId: string): FarmPlotDefinition | undefined {
  return FARM_PLOTS.find((p) => p.id === plotId);
}

export function getFarmPlotAtTile(tx: number, ty: number): FarmPlotDefinition | undefined {
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) return undefined;
  const rx = Math.round(tx);
  const ry = Math.round(ty);
  for (const plot of FARM_PLOTS) {
    const { minX, minY, maxX, maxY } = plot.bounds;
    if (rx >= minX && rx <= maxX && ry >= minY && ry <= maxY) {
      return plot;
    }
  }
  return undefined;
}

export function isTileInsideFarmPlot(tx: number, ty: number): boolean {
  return Boolean(getFarmPlotAtTile(tx, ty));
}

/**
 * Returns the nearest FarmPlotDefinition if the player is standing inside the plot
 * or on its surrounding 1-tile dirt walkway border.
 */
export function getNearestInteractiveFarmPlot(
  px: number,
  py: number,
  maxBorderDistance = 1.55
): FarmPlotDefinition | undefined {
  if (!Number.isFinite(px) || !Number.isFinite(py)) return undefined;

  let bestPlot: FarmPlotDefinition | undefined;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const plot of FARM_PLOTS) {
    const { minX, minY, maxX, maxY } = plot.bounds;
    const clampedX = Math.max(minX, Math.min(maxX, px));
    const clampedY = Math.max(minY, Math.min(maxY, py));
    const dist = Math.hypot(px - clampedX, py - clampedY);
    if (dist <= maxBorderDistance && dist < bestDist) {
      bestDist = dist;
      bestPlot = plot;
    }
  }

  return bestPlot;
}

export function getShortFarmPlotName(plot: FarmPlotDefinition): string {
  const idx = FARM_PLOTS.findIndex((p) => p.id === plot.id);
  const numLabels = ['၁', '၂', '၃', '၄', '၅'];
  if (idx >= 0 && idx < numLabels.length) {
    return `မြေကွက် ${numLabels[idx]}`;
  }
  return plot.label.split('(')[0].trim();
}

/**
 * Pure proximity evaluation for Contextual Watering Prompt:
 * - Returns null when away from plots, unowned/other-player plot, empty plot,
 *   all-watered plot, or ripe-only plot (dryCount === 0).
 * - Never mutates crop or water state (manual user confirmation is always required).
 */
export function computeNearbyPlotWaterPrompt(params: {
  playerX: number;
  playerY: number;
  effectiveUid?: string;
  farmPlotOwners?: FarmPlotOwnersMap;
  farmCropTiles?: FarmCropTilesMap;
  waterUnits: number;
  maxWaterUnits: number;
  maxBorderDistance?: number;
}): NearbyPlotWaterPrompt | null {
  const {
    playerX,
    playerY,
    effectiveUid,
    farmPlotOwners,
    farmCropTiles,
    waterUnits,
    maxWaterUnits,
    maxBorderDistance = 1.55,
  } = params;

  if (!effectiveUid || !farmPlotOwners || !farmCropTiles) return null;

  const plot = getNearestInteractiveFarmPlot(playerX, playerY, maxBorderDistance);
  if (!plot) return null;

  const owner = farmPlotOwners[plot.id];
  if (!owner) return null;
  const isOwner = owner.ownerId === effectiveUid;

  let plantedCount = 0;
  let dryCount = 0;
  let readyCount = 0;
  let wateredCount = 0;
  const { minX, minY, maxX, maxY } = plot.bounds;

  for (const crop of Object.values(farmCropTiles)) {
    if (!crop) continue;
    const inPlot =
      crop.plotId === plot.id ||
      (crop.tx >= minX && crop.tx <= maxX && crop.ty >= minY && crop.ty <= maxY);
    if (!inPlot) continue;

    plantedCount += 1;
    if (crop.stage >= 4) {
      readyCount += 1;
    } else if (crop.wateredToday) {
      wateredCount += 1;
    } else {
      dryCount += 1;
    }
  }

  if (plantedCount === 0 || dryCount === 0) {
    return null;
  }

  const availableWater = Math.max(0, Math.round(Number.isFinite(waterUnits) ? waterUnits : 0));
  const maxWater = Math.max(0, Math.round(Number.isFinite(maxWaterUnits) ? maxWaterUnits : 0));

  return {
    plotId: plot.id,
    plotLabel: getShortFarmPlotName(plot),
    isOwner,
    ownerName: owner.ownerName,
    dryCount,
    plantedCount,
    readyCount,
    wateredCount,
    availableWater,
    maxWater,
    canWaterNow: availableWater > 0 && dryCount > 0,
  };
}

export function formatFarmSignboardText(
  plot: FarmPlotDefinition,
  owner: FarmPlotOwnerRecord | undefined,
  currentUserId?: string,
  purchaseLocked = false
): string {
  const shortName = getShortFarmPlotName(plot);
  if (owner) {
    const isMine = Boolean(currentUserId && owner.ownerId === currentUserId);
    return isMine
      ? `🪧 ${shortName} • ဤလယ်ယာမြေသည် ${owner.ownerName} ပိုင်ဆိုင်သည် (သင့်မြေ)`
      : `🪧 ${shortName} • ဤလယ်ယာမြေသည် ${owner.ownerName} ပိုင်ဆိုင်သည်`;
  }
  const priceLabel = plot.purchasePrice.toLocaleString();
  return purchaseLocked
    ? `🪧 ${shortName} • ရောင်းရန်ရှိသည် • 🪙 ${priceLabel} ရွှေ (🔒 ယာယီပိတ်)`
    : `🪧 ${shortName} • ရောင်းရန်ရှိသည် • 🪙 ${priceLabel} ရွှေ`;
}

export function getFarmPlotDimensionsLabel(plot: FarmPlotDefinition): string {
  const w = plot.bounds.maxX - plot.bounds.minX + 1;
  const h = plot.bounds.maxY - plot.bounds.minY + 1;
  return `${w}×${h} ကွက် (${plot.tileCount} Tiles)`;
}

export function sanitizeOwnerName(rawName: unknown, fallback = 'Settler'): string {
  if (typeof rawName !== 'string') return fallback;
  const cleaned = rawName.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 24);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function normalizeFarmPlotOwners(raw: unknown): FarmPlotOwnersMap {
  const clean: FarmPlotOwnersMap = {};
  if (!raw || typeof raw !== 'object') return clean;

  for (const plot of FARM_PLOTS) {
    const entry = (raw as Record<string, unknown>)[plot.id] as Partial<FarmPlotOwnerRecord> | undefined;
    if (!entry || typeof entry !== 'object') continue;
    if (typeof entry.ownerId !== 'string' || entry.ownerId.trim().length === 0) continue;

    clean[plot.id] = {
      plotId: plot.id,
      ownerId: entry.ownerId.trim(),
      ownerName: sanitizeOwnerName(entry.ownerName, 'Settler'),
      purchasedAt:
        typeof entry.purchasedAt === 'number' && Number.isFinite(entry.purchasedAt) && entry.purchasedAt > 0
          ? entry.purchasedAt
          : Date.now(),
      pricePaid:
        typeof entry.pricePaid === 'number' && Number.isFinite(entry.pricePaid) && entry.pricePaid >= 0
          ? Math.round(entry.pricePaid)
          : plot.purchasePrice,
    };
  }
  return clean;
}

export type FarmPlotTileZoneRole =
  | 'gate_threshold'
  | 'fence_corner'
  | 'fence_perimeter'
  | 'planting_interior'
  | 'outside';

/**
 * Returns the inner crop planting rectangle inside the outer 1-tile fence perimeter ring.
 */
export function getFarmPlotInnerPlantingBounds(plot: FarmPlotDefinition): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  return {
    minX: plot.bounds.minX + 1,
    minY: plot.bounds.minY + 1,
    maxX: plot.bounds.maxX - 1,
    maxY: plot.bounds.maxY - 1,
  };
}

export function getFarmPlotTileZoneRole(
  plot: FarmPlotDefinition,
  tx: number,
  ty: number
): FarmPlotTileZoneRole {
  const rx = Math.round(tx);
  const ry = Math.round(ty);
  const { minX, minY, maxX, maxY } = plot.bounds;
  if (rx < minX || rx > maxX || ry < minY || ry > maxY) {
    return 'outside';
  }
  if (plot.gateTile && rx === plot.gateTile.x && ry === plot.gateTile.y) {
    return 'gate_threshold';
  }
  const onXEdge = rx === minX || rx === maxX;
  const onYEdge = ry === minY || ry === maxY;
  if (onXEdge && onYEdge) {
    return 'fence_corner';
  }
  if (onXEdge || onYEdge) {
    return 'fence_perimeter';
  }
  return 'planting_interior';
}

/**
 * Returns the suggested fence rotation along a plot boundary edge:
 * - North/South horizontal edges (ty === minY or maxY) use 0 (NW-SE axis)
 * - West/East vertical edges (tx === minX or maxX) use 1 (NE-SW axis)
 */
export function getSuggestedFarmEdgeRotation(
  plot: FarmPlotDefinition,
  tx: number,
  ty: number
): FenceRotation {
  const rx = Math.round(tx);
  const ry = Math.round(ty);
  const { minX, minY, maxX, maxY } = plot.bounds;
  if ((rx === minX || rx === maxX) && ry > minY && ry < maxY) {
    return 1;
  }
  return 0;
}

export function getFarmPlotFencePerimeterTiles(plot: FarmPlotDefinition): Array<{
  tx: number;
  ty: number;
  role: 'gate_threshold' | 'fence_corner' | 'fence_perimeter';
  suggestedRotation: FenceRotation;
}> {
  const { minX, minY, maxX, maxY } = plot.bounds;
  const tiles: Array<{
    tx: number;
    ty: number;
    role: 'gate_threshold' | 'fence_corner' | 'fence_perimeter';
    suggestedRotation: FenceRotation;
  }> = [];

  for (let ty = minY; ty <= maxY; ty++) {
    for (let tx = minX; tx <= maxX; tx++) {
      const role = getFarmPlotTileZoneRole(plot, tx, ty);
      if (role === 'gate_threshold' || role === 'fence_corner' || role === 'fence_perimeter') {
        tiles.push({
          tx,
          ty,
          role,
          suggestedRotation: getSuggestedFarmEdgeRotation(plot, tx, ty),
        });
      }
    }
  }
  return tiles;
}

/**
 * Validates whether a building placement or move inside Farming District plots is authorized.
 * Rules:
 * - Fence components (fence_wood, gates, gate post, corner post) can be built inside an owned Farming Plot.
 * - Lamps may also combine onto an existing owned empty `fence_corner_post` on that plot.
 * - The plot must already be purchased and owned by `requesterUid`.
 * - Active planted crop tiles cannot be overwritten by a new fence/gate/post.
 * - Multi-tile buildings spanning across farm plots and non-farm tiles are rejected.
 */
export function validateFarmFencePlacement(
  farmPlotOwners: FarmPlotOwnersMap | undefined,
  existingBuildings: ReadonlyArray<PlacedBuilding>,
  candidate: {
    id?: string;
    type: BuildingType;
    tileX: number;
    tileY: number;
    width: number;
    height: number;
  },
  requesterUid: string | undefined,
  mapSystem: MapSystem,
  options?: { excludeBuildingId?: string; crops?: FarmCropTilesMap }
): FarmFenceValidationResult {
  if (!requesterUid || requesterUid.trim().length === 0) {
    return {
      allowed: false,
      code: 'INVALID_PLAYER',
      reason: 'ကစားသမားအချက်အလက် မမှန်ကန်ပါ',
    };
  }

  let matchedPlot: FarmPlotDefinition | undefined;
  let allTilesInsideSamePlot = true;

  for (let dy = 0; dy < candidate.height; dy++) {
    for (let dx = 0; dx < candidate.width; dx++) {
      const tx = candidate.tileX + dx;
      const ty = candidate.tileY + dy;
      const plot = getFarmPlotAtTile(tx, ty);
      if (!plot) {
        allTilesInsideSamePlot = false;
      } else if (!matchedPlot) {
        matchedPlot = plot;
      } else if (matchedPlot.id !== plot.id) {
        allTilesInsideSamePlot = false;
      }
    }
  }

  if (!matchedPlot) {
    return {
      allowed: false,
      code: 'OUT_OF_ZONE',
      reason: 'စိုက်ပျိုးမြေကွက် နယ်နိမိတ်ပြင်ပ ဖြစ်နေပါသည်',
    };
  }

  const excludeId = options?.excludeBuildingId;
  const tx = candidate.tileX;
  const ty = candidate.tileY;
  const isCornerLampAttachCandidate =
    !excludeId &&
    isLampBuildingType(candidate.type) &&
    candidate.width === 1 &&
    candidate.height === 1 &&
    allTilesInsideSamePlot;

  const cornerAtTile = isCornerLampAttachCandidate
    ? existingBuildings.find((b) => b.tileX === tx && b.tileY === ty && b.type === 'fence_corner_post')
    : undefined;

  if (
    (!isFenceBuildingType(candidate.type) && !cornerAtTile) ||
    !allTilesInsideSamePlot ||
    candidate.width !== 1 ||
    candidate.height !== 1
  ) {
    return {
      allowed: false,
      code: 'INVALID_FARM_BUILDING',
      reason: 'စိုက်ပျိုးမြေကွက်ပေါ်တွင် ခြံစည်းရိုး (Fence / Gate / Post) များကိုသာ ဆောက်လုပ်နိုင်ပါသည်',
      plot: matchedPlot,
    };
  }

  if (!mapSystem.isTileInBounds(tx, ty)) {
    return {
      allowed: false,
      code: 'OUT_OF_ZONE',
      reason: 'မြေပုံနယ်နိမိတ်ပြင်ပ ဖြစ်နေပါသည် (Out of bounds)',
      plot: matchedPlot,
    };
  }

  const tile = mapSystem.getTile(tx, ty);
  if (tile === 'water' || tile === 'bridge' || tile === 'cliff') {
    return {
      allowed: false,
      code: 'OUT_OF_ZONE',
      reason: 'ရေပြင်၊ တံတား (သို့) ကျောက်ဆောင်ပေါ်တွင် ဆောက်လုပ်၍မရပါ',
      plot: matchedPlot,
    };
  }

  if (mapSystem.protectedPropTiles.has(`${tx}_${ty}`)) {
    return {
      allowed: false,
      code: 'OUT_OF_ZONE',
      reason: 'ရွာပိုင်ပစ္စည်းများ ရှိနေသောနေရာတွင် ဆောက်လုပ်၍မရပါ',
      plot: matchedPlot,
    };
  }

  const owner = farmPlotOwners?.[matchedPlot.id];
  if (!owner) {
    return {
      allowed: false,
      code: 'FARM_PLOT_UNOWNED',
      reason: `ဤစိုက်ပျိုးမြေကွက်ကို ဝယ်ယူပြီးမှသာ ခြံစည်းရိုးဆောက်နိုင်ပါသည် (${matchedPlot.purchasePrice} ရွှေ)`,
      plot: matchedPlot,
    };
  }

  if (owner.ownerId !== requesterUid) {
    return {
      allowed: false,
      code: 'FARM_PLOT_NOT_OWNER',
      reason: `ဤစိုက်ပျိုးမြေကွက်သည် ${owner.ownerName} ပိုင်ဆိုင်သော မြေကွက်ဖြစ်ပါသည်`,
      plot: matchedPlot,
    };
  }

  if (cornerAtTile) {
    const cornerOwned = cornerAtTile.ownerId
      ? cornerAtTile.ownerId === requesterUid
      : cornerAtTile.placedBy === requesterUid;
    if (!cornerOwned) {
      return {
        allowed: false,
        code: 'FARM_PLOT_NOT_OWNER',
        reason: 'အခြားကစားသမားပိုင် ခြံထောင့်တိုင်ပေါ်တွင် မီးအိမ်တပ်ဆင်၍မရပါ',
        plot: matchedPlot,
      };
    }
    if (cornerAtTile.attachedLampType) {
      return {
        allowed: false,
        code: 'TILE_OCCUPIED',
        reason: 'ဤခြံထောင့်တိုင်တွင် မီးအိမ်တပ်ဆင်ထားပြီးဖြစ်ပါသည်',
        plot: matchedPlot,
      };
    }
    return {
      allowed: true,
      plot: matchedPlot,
    };
  }

  if (options?.crops && options.crops[`${tx},${ty}`]) {
    return {
      allowed: false,
      code: 'TILE_OCCUPIED',
      reason: '🌱 ဤအကွက်တွင် သီးနှံစိုက်ပျိုးထားသဖြင့် ခြံစည်းရိုးဆောက်၍မရပါ',
      plot: matchedPlot,
    };
  }

  for (const b of existingBuildings) {
    if (excludeId && b.id === excludeId) continue;
    const bw = b.width || 1;
    const bh = b.height || 1;
    if (tx >= b.tileX && tx < b.tileX + bw && ty >= b.tileY && ty < b.tileY + bh) {
      return {
        allowed: false,
        code: 'TILE_OCCUPIED',
        reason: 'အခြားခြံစည်းရိုး/အဆောက်အအုံနှင့် ထပ်နေပါသည်',
        plot: matchedPlot,
      };
    }
  }

  return {
    allowed: true,
    plot: matchedPlot,
  };
}

/**
 * Computes compact progressive HUD metadata for the farm plot nearest to the player,
 * replacing cluttered permanent multi-line world text boxes.
 */
export function computeFarmPlotHudInfo(params: {
  plot: FarmPlotDefinition | null | undefined;
  effectiveUid?: string;
  farmPlotOwners?: FarmPlotOwnersMap;
  farmCropTiles?: FarmCropTilesMap;
  waterRecord?: { wateredDayKey?: string; source?: string };
  activeDayKey?: string;
  purchaseLocked?: boolean;
}): FarmPlotHudInfo | null {
  const {
    plot,
    effectiveUid,
    farmPlotOwners,
    farmCropTiles,
    waterRecord,
    activeDayKey,
    purchaseLocked = false,
  } = params;
  if (!plot) return null;

  const owner = farmPlotOwners?.[plot.id];
  const isOwned = Boolean(owner);
  const isMine = Boolean(owner && effectiveUid && owner.ownerId === effectiveUid);
  const { minX, minY, maxX, maxY } = plot.bounds;

  let plantedCount = 0;
  let dryCount = 0;
  let readyCount = 0;
  let wateredCount = 0;

  for (const crop of Object.values(farmCropTiles || {})) {
    if (!crop) continue;
    const inPlot =
      crop.plotId === plot.id ||
      (crop.tx >= minX && crop.tx <= maxX && crop.ty >= minY && crop.ty <= maxY);
    if (!inPlot) continue;

    plantedCount += 1;
    if (crop.stage >= 4) {
      readyCount += 1;
    } else if (crop.wateredToday) {
      wateredCount += 1;
    } else {
      dryCount += 1;
    }
  }

  const isWateredToday = Boolean(
    owner && activeDayKey && waterRecord && waterRecord.wateredDayKey === activeDayKey
  );

  return {
    plotId: plot.id,
    shortName: getShortFarmPlotName(plot),
    ownerId: owner?.ownerId ?? null,
    ownerName: owner?.ownerName ?? null,
    isOwned,
    isMine,
    purchasePrice: plot.purchasePrice,
    purchaseLocked,
    plantedCount,
    dryCount,
    readyCount,
    wateredCount,
    wateredByRain: isWateredToday && waterRecord?.source === 'rain',
    isWateredToday,
  };
}

