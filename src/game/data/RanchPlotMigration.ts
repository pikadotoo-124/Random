/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  doRanchBuildingsOverlap,
  findSuggestedRanchBuildingSpot,
  getRanchBuildingSpec,
  isBuildingFootprintInPlot,
} from './RanchBuildings';
import { getRanchPlotById } from './RanchPlots';
import type { RanchBuildingRecord } from '../types';

/**
 * Step 94: Idempotent Safe Building Relocation Helper
 *
 * When a plot's outer bounds are refined (e.g., splitting the oversized `ranch_cow_pasture`
 * or relocating Town-Center-adjacent plots north to the outer meadow rim), any existing owner's
 * building that would sit outside the updated organic footprint is safely repositioned INSIDE
 * its SAME plot — strictly preserving `buildingId`, `ownerId`, `ownerName`, `type`, `ranchPlotId`,
 * `capacity`, `placedAt`, and all linked animals/assignments.
 *
 * - Purely idempotent: buildings already cleanly inside their plot are returned unchanged.
 * - Never deletes or resets any building or owner data.
 */
export function ensureBuildingsInsideUpdatedPlots(
  records: RanchBuildingRecord[]
): { records: RanchBuildingRecord[]; relocatedCount: number } {
  const placedSoFar: RanchBuildingRecord[] = [];
  let relocatedCount = 0;

  // Keep already-valid buildings anchored in place first
  const validIds = new Set<string>();
  for (const rec of records) {
    const plot = getRanchPlotById(rec.ranchPlotId);
    if (!plot) {
      placedSoFar.push(rec);
      validIds.add(rec.buildingId);
      continue;
    }
    const spec = getRanchBuildingSpec(rec.type);
    if (isBuildingFootprintInPlot(plot, rec.tileX, rec.tileY, spec.width, spec.height)) {
      placedSoFar.push(rec);
      validIds.add(rec.buildingId);
    }
  }

  for (const rec of records) {
    if (validIds.has(rec.buildingId)) continue;
    const plot = getRanchPlotById(rec.ranchPlotId);
    if (!plot) {
      placedSoFar.push(rec);
      continue;
    }
    const spec = getRanchBuildingSpec(rec.type);
    const siblings = placedSoFar.filter((b) => b.ranchPlotId === rec.ranchPlotId);
    const spot = findSuggestedRanchBuildingSpot(plot, rec.type, siblings);

    if (spot) {
      placedSoFar.push({
        ...rec,
        tileX: spot.tileX,
        tileY: spot.tileY,
        width: spec.width,
        height: spec.height,
        doorTileX: spot.tileX + spec.doorOffsetX,
        doorTileY: spot.tileY + spec.doorOffsetY,
      });
      relocatedCount += 1;
      continue;
    }

    // Fallback scan without 1-tile spacing gap so NO existing building is ever dropped
    let fallbackSpot: { tileX: number; tileY: number } | null = null;
    for (let ty = plot.bounds.minY; ty <= plot.bounds.maxY - spec.height + 1 && !fallbackSpot; ty++) {
      for (let tx = plot.bounds.minX; tx <= plot.bounds.maxX - spec.width + 1; tx++) {
        if (!isBuildingFootprintInPlot(plot, tx, ty, spec.width, spec.height)) continue;
        const box = { tileX: tx, tileY: ty, width: spec.width, height: spec.height };
        if (siblings.some((b) => doRanchBuildingsOverlap(box, b, 0))) continue;
        fallbackSpot = { tileX: tx, tileY: ty };
        break;
      }
    }

    if (fallbackSpot) {
      placedSoFar.push({
        ...rec,
        tileX: fallbackSpot.tileX,
        tileY: fallbackSpot.tileY,
        width: spec.width,
        height: spec.height,
        doorTileX: fallbackSpot.tileX + spec.doorOffsetX,
        doorTileY: fallbackSpot.tileY + spec.doorOffsetY,
      });
      relocatedCount += 1;
    } else {
      // Preserve record untouched rather than ever deleting player property
      placedSoFar.push(rec);
    }
  }

  return { records: placedSoFar, relocatedCount };
}
