/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LIVESTOCK_ECONOMY_CONFIG } from './LivestockEconomy';
import { isTileInRanchPlotFootprint } from './RanchPlots';
import type {
  LivestockKind,
  RanchBuildingRecord,
  RanchBuildingType,
  RanchPlotDefinition,
  RanchPlotType,
} from '../types';

/**
 * Step 88: Authoritative Ranch Building Catalog
 *
 * Strictly scoped to Northern Ranch Zone animal shelters:
 * - Chicken Coop -> chicken_coop plot (for chickens)
 * - Cow Barn     -> cow_pasture plot  (for cows)
 * - Pig Pen      -> pig_pen plot      (for pigs)
 *
 * Capacity is linked directly to Step 87 `LIVESTOCK_ECONOMY_CONFIG[kind].maxPerPlot`.
 * NO feeding, production, breeding, or selling logic here.
 */

export interface RanchBuildingCatalogSpec {
  type: RanchBuildingType;
  name: string;
  shortLabel: string;
  labelMy: string;
  description: string;
  emoji: string;
  textureKey: string;
  animalType: LivestockKind;
  requiredPlotType: RanchPlotType;
  width: number;
  height: number;
  /** Offset from (tileX, tileY) where the building's doorway opens for animals */
  doorOffsetX: number;
  doorOffsetY: number;
  /** Linked directly to Step 87 maxPerPlot so capacity can never exceed economy limits */
  capacity: number;
  maxPerPlot: number;
}

export const RANCH_BUILDING_CATALOG: Readonly<Record<RanchBuildingType, RanchBuildingCatalogSpec>> = {
  chicken_coop: {
    type: 'chicken_coop',
    name: 'Chicken Coop',
    shortLabel: 'Chicken Coop',
    labelMy: 'ကြက်ခြံ',
    description: 'သစ်သားနှင့် သဘာဝအမိုးဖြင့် တည်ဆောက်ထားသော ကြက်များနေထိုင်ရန် ကြက်ခြံ။',
    emoji: '🏠',
    textureKey: 'ranch_building_chicken_coop',
    animalType: 'chicken',
    requiredPlotType: 'chicken_coop',
    width: 3,
    height: 3,
    doorOffsetX: 1,
    doorOffsetY: 2,
    capacity: LIVESTOCK_ECONOMY_CONFIG.chicken.maxPerPlot,
    maxPerPlot: 2,
  },
  cow_barn: {
    type: 'cow_barn',
    name: 'Cow Barn',
    shortLabel: 'Cow Barn',
    labelMy: 'နွားတင်းကုပ်',
    description: 'ကျယ်ဝန်းပြီး လေဝင်လေထွက်ကောင်းသော သစ်သားနွားတင်းကုပ်နှင့် စားကျက်ဝင်ပေါက်။',
    emoji: '🏚️',
    textureKey: 'ranch_building_cow_barn',
    animalType: 'cow',
    requiredPlotType: 'cow_pasture',
    width: 5,
    height: 4,
    doorOffsetX: 2,
    doorOffsetY: 3,
    capacity: LIVESTOCK_ECONOMY_CONFIG.cow.maxPerPlot,
    maxPerPlot: 2,
  },
  pig_pen: {
    type: 'pig_pen',
    name: 'Pig Pen',
    shortLabel: 'Pig Pen',
    labelMy: 'ဝက်ခြံ',
    description: 'သစ်သားခြံစည်းရိုး၊ အမိုးနှင့် ကောက်ရိုးအိပ်ရာပါရှိသော သဘာဝကျသည့် ဝက်ခြံ။',
    emoji: '🪵',
    textureKey: 'ranch_building_pig_pen',
    animalType: 'pig',
    requiredPlotType: 'pig_pen',
    width: 4,
    height: 3,
    doorOffsetX: 2,
    doorOffsetY: 2,
    capacity: LIVESTOCK_ECONOMY_CONFIG.pig.maxPerPlot,
    maxPerPlot: 2,
  },
};

export const RANCH_BUILDING_TYPES: readonly RanchBuildingType[] = [
  'chicken_coop',
  'cow_barn',
  'pig_pen',
];

export function isRanchBuildingType(value: unknown): value is RanchBuildingType {
  return value === 'chicken_coop' || value === 'cow_barn' || value === 'pig_pen';
}

export function getRanchBuildingSpec(type: RanchBuildingType): RanchBuildingCatalogSpec {
  return RANCH_BUILDING_CATALOG[type];
}

export function getBuildingTypeForPlotType(plotType: RanchPlotType): RanchBuildingType | null {
  if (plotType === 'chicken_coop') return 'chicken_coop';
  if (plotType === 'cow_pasture') return 'cow_barn';
  if (plotType === 'pig_pen') return 'pig_pen';
  return null;
}

export function getBuildingTypeForAnimal(animalType: LivestockKind): RanchBuildingType {
  if (animalType === 'chicken') return 'chicken_coop';
  if (animalType === 'cow') return 'cow_barn';
  return 'pig_pen';
}

/**
 * Checks whether every tile of a ranch building footprint lies cleanly inside the plot's organic boundary,
 * leaving at least a 1-tile walking clearance away from the plot's wooden deed signpost.
 */
export function isBuildingFootprintInPlot(
  plot: RanchPlotDefinition,
  tileX: number,
  tileY: number,
  width: number,
  height: number
): boolean {
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const tx = tileX + dx;
      const ty = tileY + dy;
      if (!isTileInRanchPlotFootprint(plot, tx, ty, 0)) {
        return false;
      }
      // Keep deed sign tile unobstructed
      if (tx === plot.signTile.x && ty === plot.signTile.y) {
        return false;
      }
      // Keep entrance tile clear so player & animals can always walk in
      if (tx === plot.entryTile.x && ty === plot.entryTile.y) {
        return false;
      }
    }
  }
  return true;
}

export function doRanchBuildingsOverlap(
  a: { tileX: number; tileY: number; width: number; height: number },
  b: { tileX: number; tileY: number; width: number; height: number },
  padding = 0
): boolean {
  return !(
    a.tileX + a.width - 1 + padding < b.tileX ||
    b.tileX + b.width - 1 + padding < a.tileX ||
    a.tileY + a.height - 1 + padding < b.tileY ||
    b.tileY + b.height - 1 + padding < a.tileY
  );
}

/**
 * Tiles occupied by a ranch building's solid structure (excluding the front doorway row's
 * center door tile so animals can visually enter/exit smoothly).
 */
export function isTileBlockedByRanchBuilding(
  building: Pick<RanchBuildingRecord, 'tileX' | 'tileY' | 'width' | 'height' | 'doorTileX' | 'doorTileY'>,
  tx: number,
  ty: number
): boolean {
  if (
    tx < building.tileX ||
    tx >= building.tileX + building.width ||
    ty < building.tileY ||
    ty >= building.tileY + building.height
  ) {
    return false;
  }
  // Allow walking right at the open doorway tile
  if (tx === building.doorTileX && ty === building.doorTileY) {
    return false;
  }
  // Leave the front lawn row open visually for pig_pen / chicken_coop entrance
  if (ty === building.tileY + building.height - 1 && Math.abs(tx - building.doorTileX) <= 0.5) {
    return false;
  }
  return true;
}

/**
 * Finds a clean, non-overlapping default placement spot inside a matching Ranch Plot
 * (towards the scenic northern back edge of the plot so animals have lush front yard grazing space!).
 */
export function findSuggestedRanchBuildingSpot(
  plot: RanchPlotDefinition,
  type: RanchBuildingType,
  existingBuildings: RanchBuildingRecord[],
  isTileClear?: (tx: number, ty: number) => boolean
): { tileX: number; tileY: number } | null {
  const spec = RANCH_BUILDING_CATALOG[type];
  const centerX = Math.floor((plot.bounds.minX + plot.bounds.maxX - spec.width) * 0.5);
  const preferYStart = plot.bounds.minY + 1;

  const candidates: Array<{ tileX: number; tileY: number; score: number }> = [];
  for (let ty = preferYStart; ty <= plot.bounds.maxY - spec.height - 1; ty++) {
    for (let tx = plot.bounds.minX + 1; tx <= plot.bounds.maxX - spec.width; tx++) {
      if (!isBuildingFootprintInPlot(plot, tx, ty, spec.width, spec.height)) continue;
      const box = { tileX: tx, tileY: ty, width: spec.width, height: spec.height };
      if (existingBuildings.some((b) => doRanchBuildingsOverlap(box, b, 1))) continue;
      let clear = true;
      if (isTileClear) {
        for (let dy = 0; dy < spec.height && clear; dy++) {
          for (let dx = 0; dx < spec.width && clear; dx++) {
            if (!isTileClear(tx + dx, ty + dy)) clear = false;
          }
        }
      }
      if (!clear) continue;
      const score = Math.abs(tx - centerX) * 2 + (ty - preferYStart) * 3;
      candidates.push({ tileX: tx, tileY: ty, score });
    }
  }
  candidates.sort((a, b) => a.score - b.score);
  return candidates.length > 0 ? { tileX: candidates[0].tileX, tileY: candidates[0].tileY } : null;
}
