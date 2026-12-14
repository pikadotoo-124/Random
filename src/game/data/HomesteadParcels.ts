/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FARM_PLOTS } from '../constants';
import {
  BuildingType,
  LandParcelDefinition,
  LandParcelOwnerRecord,
  LandParcelsMap,
  PlacedBuilding,
} from '../types';

export const LEGACY_PROTECTED_OWNER_ID = '__legacy_protected__';

function rectTiles(minX: number, minY: number, maxX: number, maxY: number): number {
  return (maxX - minX + 1) * (maxY - minY + 1);
}

/**
 * Cleanly subdivided residential & estate parcels inside Homestead District (tx 40..114, ty 40..114).
 * Every parcel sits cleanly inside dry grass city blocks between paved avenues,
 * avoiding Silverbrook Creek, FARM_PLOTS, FARMING_SERVICE_ZONE, and South Nature Park.
 */
export const HOMESTEAD_PARCELS: readonly LandParcelDefinition[] = [
  // Row 1 (North Homestead: ty 43..55)
  {
    id: 'lot_a1_w',
    zoneId: 'building_area',
    label: 'မြေကွက် A1 (North-West Corner)',
    tierLabel: 'Residential',
    bounds: { minX: 43, minY: 43, maxX: 48, maxY: 55 },
    signTile: { x: 43, y: 43 },
    tileCount: rectTiles(43, 43, 48, 55),
    purchasePrice: 400,
  },
  {
    id: 'lot_a1_e',
    zoneId: 'building_area',
    label: 'မြေကွက် A2 (North-West Avenue)',
    tierLabel: 'Residential',
    bounds: { minX: 49, minY: 43, maxX: 55, maxY: 55 },
    signTile: { x: 55, y: 43 },
    tileCount: rectTiles(49, 43, 55, 55),
    purchasePrice: 450,
  },
  {
    id: 'lot_a2_w',
    zoneId: 'building_area',
    label: 'မြေကွက် A3 (North Central West)',
    tierLabel: 'Residential',
    bounds: { minX: 57, minY: 43, maxX: 62, maxY: 55 },
    signTile: { x: 57, y: 43 },
    tileCount: rectTiles(57, 43, 62, 55),
    purchasePrice: 400,
  },
  {
    id: 'lot_a2_e',
    zoneId: 'building_area',
    label: 'မြေကွက် A4 (North Central Plaza)',
    tierLabel: 'Residential',
    bounds: { minX: 63, minY: 43, maxX: 69, maxY: 55 },
    signTile: { x: 69, y: 43 },
    tileCount: rectTiles(63, 43, 69, 55),
    purchasePrice: 450,
  },
  {
    id: 'lot_a3_w',
    zoneId: 'building_area',
    label: 'မြေကွက် A5 (North Meadow West)',
    tierLabel: 'Residential',
    bounds: { minX: 71, minY: 43, maxX: 76, maxY: 55 },
    signTile: { x: 71, y: 43 },
    tileCount: rectTiles(71, 43, 76, 55),
    purchasePrice: 400,
  },
  {
    id: 'lot_a3_e',
    zoneId: 'building_area',
    label: 'မြေကွက် A6 (North Meadow East)',
    tierLabel: 'Residential',
    bounds: { minX: 77, minY: 43, maxX: 83, maxY: 55 },
    signTile: { x: 83, y: 43 },
    tileCount: rectTiles(77, 43, 83, 55),
    purchasePrice: 450,
  },
  {
    id: 'lot_a4_w',
    zoneId: 'building_area',
    label: 'မြေကွက် A7 (Sunrise Hill West)',
    tierLabel: 'Residential',
    bounds: { minX: 85, minY: 43, maxX: 90, maxY: 55 },
    signTile: { x: 85, y: 43 },
    tileCount: rectTiles(85, 43, 90, 55),
    purchasePrice: 400,
  },
  {
    id: 'lot_a4_e',
    zoneId: 'building_area',
    label: 'မြေကွက် A8 (Sunrise Hill East)',
    tierLabel: 'Residential',
    bounds: { minX: 91, minY: 43, maxX: 97, maxY: 55 },
    signTile: { x: 97, y: 43 },
    tileCount: rectTiles(91, 43, 97, 55),
    purchasePrice: 450,
  },
  {
    id: 'lot_a5',
    zoneId: 'building_area',
    label: 'မြေကွက် A9 (East Forest Estate)',
    tierLabel: 'Estate Lot',
    bounds: { minX: 99, minY: 43, maxX: 109, maxY: 55 },
    signTile: { x: 99, y: 43 },
    tileCount: rectTiles(99, 43, 109, 55),
    purchasePrice: 700,
  },

  // Row 2 (Midtown & Brookview: ty 57..69)
  {
    id: 'lot_b1_w',
    zoneId: 'building_area',
    label: 'မြေကွက် B1 (Midtown West)',
    tierLabel: 'Residential',
    bounds: { minX: 43, minY: 57, maxX: 48, maxY: 69 },
    signTile: { x: 43, y: 57 },
    tileCount: rectTiles(43, 57, 48, 69),
    purchasePrice: 420,
  },
  {
    id: 'lot_b1_e',
    zoneId: 'building_area',
    label: 'မြေကွက် B2 (Midtown Inner)',
    tierLabel: 'Residential',
    bounds: { minX: 49, minY: 57, maxX: 55, maxY: 69 },
    signTile: { x: 55, y: 57 },
    tileCount: rectTiles(49, 57, 55, 69),
    purchasePrice: 480,
  },
  {
    id: 'lot_b2_w',
    zoneId: 'building_area',
    label: 'မြေကွက် B3 (Greenbrook West)',
    tierLabel: 'Residential',
    bounds: { minX: 57, minY: 57, maxX: 62, maxY: 69 },
    signTile: { x: 57, y: 57 },
    tileCount: rectTiles(57, 57, 62, 69),
    purchasePrice: 450,
  },
  {
    id: 'lot_b2_e',
    zoneId: 'building_area',
    label: 'မြေကွက် B4 (Greenbrook Plaza)',
    tierLabel: 'Residential',
    bounds: { minX: 63, minY: 57, maxX: 69, maxY: 69 },
    signTile: { x: 69, y: 57 },
    tileCount: rectTiles(63, 57, 69, 69),
    purchasePrice: 500,
  },
  {
    id: 'lot_b3_w',
    zoneId: 'building_area',
    label: 'မြေကွက် B5 (Silverbrook West)',
    tierLabel: 'Riverside',
    bounds: { minX: 71, minY: 57, maxX: 76, maxY: 69 },
    signTile: { x: 71, y: 57 },
    tileCount: rectTiles(71, 57, 76, 69),
    purchasePrice: 480,
  },
  {
    id: 'lot_b3_e',
    zoneId: 'building_area',
    label: 'မြေကွက် B6 (Silverbrook Overlook)',
    tierLabel: 'Riverside',
    bounds: { minX: 77, minY: 57, maxX: 83, maxY: 69 },
    signTile: { x: 83, y: 57 },
    tileCount: rectTiles(77, 57, 83, 69),
    purchasePrice: 540,
  },
  {
    id: 'lot_b4_n',
    zoneId: 'building_area',
    label: 'မြေကွက် B7 (Creekside Terrace)',
    tierLabel: 'Riverside',
    bounds: { minX: 85, minY: 57, maxX: 93, maxY: 63 },
    signTile: { x: 85, y: 57 },
    tileCount: rectTiles(85, 57, 93, 63),
    purchasePrice: 500,
  },

  // Row 3 (East Creekside: ty 71..83)
  {
    id: 'lot_c5',
    zoneId: 'building_area',
    label: 'မြေကွက် C1 (Willow Bank Estate)',
    tierLabel: 'Estate Lot',
    bounds: { minX: 99, minY: 71, maxX: 110, maxY: 83 },
    signTile: { x: 99, y: 71 },
    tileCount: rectTiles(99, 71, 110, 83),
    purchasePrice: 750,
  },

  // Row 4 (Orchard Lane: ty 85..97)
  {
    id: 'lot_d4_w',
    zoneId: 'building_area',
    label: 'မြေကွက် D1 (Orchard Lane West)',
    tierLabel: 'Residential',
    bounds: { minX: 85, minY: 85, maxX: 90, maxY: 97 },
    signTile: { x: 85, y: 85 },
    tileCount: rectTiles(85, 85, 90, 97),
    purchasePrice: 450,
  },
  {
    id: 'lot_d4_e',
    zoneId: 'building_area',
    label: 'မြေကွက် D2 (Orchard Lane East)',
    tierLabel: 'Residential',
    bounds: { minX: 91, minY: 85, maxX: 97, maxY: 97 },
    signTile: { x: 97, y: 85 },
    tileCount: rectTiles(91, 85, 97, 97),
    purchasePrice: 500,
  },
  {
    id: 'lot_d5',
    zoneId: 'building_area',
    label: 'မြေကွက် D3 (East Orchard Estate)',
    tierLabel: 'Estate Lot',
    bounds: { minX: 99, minY: 85, maxX: 110, maxY: 97 },
    signTile: { x: 99, y: 85 },
    tileCount: rectTiles(99, 85, 110, 97),
    purchasePrice: 750,
  },

  // Row 5 (South Parkfront: ty 99..111)
  {
    id: 'lot_e2_w',
    zoneId: 'building_area',
    label: 'မြေကွက် E1 (Parkfront West)',
    tierLabel: 'Parkfront',
    bounds: { minX: 57, minY: 101, maxX: 62, maxY: 111 },
    signTile: { x: 57, y: 111 },
    tileCount: rectTiles(57, 101, 62, 111),
    purchasePrice: 420,
  },
  {
    id: 'lot_e2_e',
    zoneId: 'building_area',
    label: 'မြေကွက် E2 (Park Gate Plaza)',
    tierLabel: 'Parkfront',
    bounds: { minX: 63, minY: 99, maxX: 69, maxY: 111 },
    signTile: { x: 69, y: 111 },
    tileCount: rectTiles(63, 99, 69, 111),
    purchasePrice: 550,
  },
  {
    id: 'lot_e3_w',
    zoneId: 'building_area',
    label: 'မြေကွက် E3 (Park Gate East)',
    tierLabel: 'Parkfront',
    bounds: { minX: 71, minY: 99, maxX: 76, maxY: 111 },
    signTile: { x: 71, y: 111 },
    tileCount: rectTiles(71, 99, 76, 111),
    purchasePrice: 520,
  },
  {
    id: 'lot_e3_e',
    zoneId: 'building_area',
    label: 'မြေကွက် E4 (Lantern Walk)',
    tierLabel: 'Parkfront',
    bounds: { minX: 77, minY: 99, maxX: 83, maxY: 111 },
    signTile: { x: 83, y: 111 },
    tileCount: rectTiles(77, 99, 83, 111),
    purchasePrice: 550,
  },
  {
    id: 'lot_e4_w',
    zoneId: 'building_area',
    label: 'မြေကွက် E5 (Park Pond View West)',
    tierLabel: 'Parkfront',
    bounds: { minX: 85, minY: 99, maxX: 90, maxY: 111 },
    signTile: { x: 85, y: 111 },
    tileCount: rectTiles(85, 99, 90, 111),
    purchasePrice: 500,
  },
  {
    id: 'lot_e4_e',
    zoneId: 'building_area',
    label: 'မြေကွက် E6 (Park Pond View East)',
    tierLabel: 'Parkfront',
    bounds: { minX: 91, minY: 99, maxX: 97, maxY: 111 },
    signTile: { x: 97, y: 111 },
    tileCount: rectTiles(91, 99, 97, 111),
    purchasePrice: 520,
  },
  {
    id: 'lot_e5',
    zoneId: 'building_area',
    label: 'မြေကွက် E7 (Grand Park Estate)',
    tierLabel: 'Estate Lot',
    bounds: { minX: 99, minY: 99, maxX: 110, maxY: 111 },
    signTile: { x: 99, y: 111 },
    tileCount: rectTiles(99, 99, 110, 111),
    purchasePrice: 800,
  },
] as const;

export const HOMESTEAD_PARCEL_BY_ID: ReadonlyMap<string, LandParcelDefinition> = new Map(
  HOMESTEAD_PARCELS.map((p) => [p.id, p])
);

export function getLandParcelById(parcelId: string | null | undefined): LandParcelDefinition | undefined {
  if (!parcelId || typeof parcelId !== 'string') return undefined;
  return HOMESTEAD_PARCEL_BY_ID.get(parcelId.trim());
}

export function isTileInsideLandParcel(
  tx: number,
  ty: number,
  parcel: Pick<LandParcelDefinition, 'bounds'>
): boolean {
  return (
    tx >= parcel.bounds.minX &&
    tx <= parcel.bounds.maxX &&
    ty >= parcel.bounds.minY &&
    ty <= parcel.bounds.maxY
  );
}

export function getLandParcelAtTile(tx: number, ty: number): LandParcelDefinition | undefined {
  for (const parcel of HOMESTEAD_PARCELS) {
    if (isTileInsideLandParcel(tx, ty, parcel)) {
      return parcel;
    }
  }
  return undefined;
}

export function getLandParcelsInFootprint(
  tileX: number,
  tileY: number,
  width: number,
  height: number
): { parcels: LandParcelDefinition[]; hasUncoveredTile: boolean } {
  const seen = new Map<string, LandParcelDefinition>();
  let hasUncoveredTile = false;
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const parcel = getLandParcelAtTile(tileX + dx, tileY + dy);
      if (!parcel) {
        hasUncoveredTile = true;
      } else if (!seen.has(parcel.id)) {
        seen.set(parcel.id, parcel);
      }
    }
  }
  return {
    parcels: Array.from(seen.values()),
    hasUncoveredTile,
  };
}

export function isLegacyProtectedRecord(record: LandParcelOwnerRecord | undefined | null): boolean {
  if (!record) return false;
  return Boolean(record.legacyProtected || record.ownerId === LEGACY_PROTECTED_OWNER_ID);
}

export function canOwnerUseLandParcel(
  record: LandParcelOwnerRecord | undefined | null,
  uid: string | undefined
): boolean {
  if (!record || !uid || uid.trim().length === 0) return false;
  if (isLegacyProtectedRecord(record)) return false;
  return record.ownerId === uid.trim();
}

function getFootprintSizeForScan(type: BuildingType): { width: number; height: number } {
  switch (type) {
    case 'house_small':
      return { width: 2, height: 2 };
    case 'house_medium':
      return { width: 3, height: 2 };
    case 'house_large':
      return { width: 3, height: 3 };
    default:
      return { width: 1, height: 1 };
  }
}

function isTileInAnyFarmPlot(tx: number, ty: number): boolean {
  return FARM_PLOTS.some(
    (p) =>
      tx >= p.bounds.minX &&
      tx <= p.bounds.maxX &&
      ty >= p.bounds.minY &&
      ty <= p.bounds.maxY
  );
}

function sanitizeOwnerDisplayName(raw: unknown, fallback = 'Settler'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 32);
  return cleaned.length > 0 ? cleaned : fallback;
}

/**
 * Pure Legacy Land Ownership Reconciliation & Protection:
 * - Scans persisted buildings deterministically without deleting, resetting, or mutating any building.
 * - Verified buildings (with valid non-empty `ownerId`) bind their unowned Homestead parcel to that UID at 0 cost.
 * - Unverified legacy buildings (`!ownerId`, regardless of `placedBy`) NEVER claim ownership for anyone;
 *   instead they mark the overlapping unpurchased parcel as `legacyProtected: true` so no stranger can buy it.
 * - If two different verified UIDs share legacy buildings inside the same unpurchased parcel,
 *   the parcel is marked `legacyProtected: true` so neither player loses protection of their legacy build.
 * - Purchased records (`grantedReason === 'purchased'`) are never overwritten.
 */
export function reconcileLegacyLandParcels(
  currentParcels: LandParcelsMap | undefined | null,
  placedBuildings: ReadonlyArray<PlacedBuilding>,
  resolveOwnerName?: (uid: string, building: PlacedBuilding) => string | undefined
): { nextParcels: LandParcelsMap; changed: boolean } {
  const nextParcels: LandParcelsMap = {};
  let changed = false;

  if (currentParcels && typeof currentParcels === 'object') {
    for (const [id, rec] of Object.entries(currentParcels)) {
      if (!rec || typeof rec !== 'object' || !HOMESTEAD_PARCEL_BY_ID.has(id)) {
        changed = true;
        continue;
      }
      if (typeof rec.ownerId !== 'string' || !rec.ownerId.trim()) {
        changed = true;
        continue;
      }
      nextParcels[id] = {
        parcelId: id,
        ownerId: rec.ownerId.trim(),
        ownerName: sanitizeOwnerDisplayName(rec.ownerName, 'Settler'),
        purchasedAt: typeof rec.purchasedAt === 'number' && Number.isFinite(rec.purchasedAt) ? rec.purchasedAt : 0,
        pricePaid: typeof rec.pricePaid === 'number' && Number.isFinite(rec.pricePaid) ? rec.pricePaid : 0,
        grantedReason: rec.grantedReason === 'legacy_uid' ? 'legacy_uid' : 'purchased',
        ...(rec.legacyProtected ? { legacyProtected: true } : {}),
      };
    }
  }

  const sortedBuildings = [...(placedBuildings || [])].sort(
    (a, b) => (a?.createdAt || 0) - (b?.createdAt || 0)
  );

  for (const b of sortedBuildings) {
    if (!b || !Number.isFinite(b.tileX) || !Number.isFinite(b.tileY)) continue;
    const fp = getFootprintSizeForScan(b.type);
    const w = b.width || fp.width;
    const h = b.height || fp.height;

    let touchesFarm = false;
    const touchedParcels = new Map<string, LandParcelDefinition>();
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const tx = Math.round(b.tileX) + dx;
        const ty = Math.round(b.tileY) + dy;
        if (isTileInAnyFarmPlot(tx, ty)) {
          touchesFarm = true;
          break;
        }
        const parcel = getLandParcelAtTile(tx, ty);
        if (parcel && !touchedParcels.has(parcel.id)) {
          touchedParcels.set(parcel.id, parcel);
        }
      }
      if (touchesFarm) break;
    }
    if (touchesFarm || touchedParcels.size === 0) continue;

    const verifiedUid =
      typeof b.ownerId === 'string' && b.ownerId.trim().length > 0 ? b.ownerId.trim() : '';

    for (const parcel of touchedParcels.values()) {
      const existing = nextParcels[parcel.id];
      if (existing?.grantedReason === 'purchased') {
        continue;
      }

      if (!verifiedUid) {
        if (!existing || !existing.legacyProtected || existing.ownerId !== LEGACY_PROTECTED_OWNER_ID) {
          nextParcels[parcel.id] = {
            parcelId: parcel.id,
            ownerId: LEGACY_PROTECTED_OWNER_ID,
            ownerName: 'မူလပိုင်ရှင် (Legacy Protected)',
            purchasedAt: typeof b.createdAt === 'number' ? b.createdAt : 0,
            pricePaid: 0,
            grantedReason: 'legacy_uid',
            legacyProtected: true,
          };
          changed = true;
        }
        continue;
      }

      if (!existing) {
        const resolvedName = sanitizeOwnerDisplayName(
          resolveOwnerName?.(verifiedUid, b) || b.placedBy,
          'Settler'
        );
        nextParcels[parcel.id] = {
          parcelId: parcel.id,
          ownerId: verifiedUid,
          ownerName: resolvedName,
          purchasedAt: typeof b.createdAt === 'number' ? b.createdAt : 0,
          pricePaid: 0,
          grantedReason: 'legacy_uid',
        };
        changed = true;
      } else if (existing.grantedReason === 'legacy_uid' && !existing.legacyProtected && existing.ownerId !== verifiedUid) {
        nextParcels[parcel.id] = {
          parcelId: parcel.id,
          ownerId: LEGACY_PROTECTED_OWNER_ID,
          ownerName: 'ပူးတွဲမူလပိုင်ရှင် (Legacy Protected)',
          purchasedAt: existing.purchasedAt || 0,
          pricePaid: 0,
          grantedReason: 'legacy_uid',
          legacyProtected: true,
        };
        changed = true;
      }
    }
  }

  return { nextParcels, changed };
}
