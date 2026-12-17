/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  INTERIOR_FURNITURE_CATALOG,
  createDefaultHouseInterior,
  hasNonStarterFurniture,
  isHouseType,
  normalizeFurnitureRotation,
  normalizeHouseInteriorRecord,
  normalizeHousePrivacy,
  resolveHouseOutdoorExitTile,
  validateInteriorFurniturePlacement,
} from '../../src/game/data/HouseInteriorCatalog';
import { createAuthoritativeServerMap } from '../../src/game/systems/LandOwnershipSystem';
import type { MapSystem } from '../../src/game/systems/MapSystem';
import type { PlayerPresenceState } from '../../src/game/multiplayer/types';
import type {
  FenceRotation,
  HouseInteriorPrivacy,
  HouseInteriorRecord,
  InteriorFurnitureType,
  PlacedBuilding,
  PlacedInteriorFurniture,
} from '../../src/game/types';

export function hydrateHouseInteriorsMap(
  raw: unknown,
  placedBuildings: ReadonlyArray<PlacedBuilding>
): Record<string, HouseInteriorRecord> {
  const out: Record<string, HouseInteriorRecord> = {};
  const buildingById = new Map<string, PlacedBuilding>();
  for (const b of placedBuildings) {
    if (b && typeof b.id === 'string' && isHouseType(b.type)) {
      buildingById.set(b.id, b);
    }
  }

  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [id, val] of Object.entries(raw as Record<string, unknown>)) {
      const building = buildingById.get(id);
      if (!building) continue;
      const clean = normalizeHouseInteriorRecord(val, building);
      if (clean) {
        out[id] = clean;
      }
    }
  }

  for (const building of buildingById.values()) {
    if (!out[building.id]) {
      out[building.id] = createDefaultHouseInterior(building);
    }
  }

  return out;
}

export function getOrCreateHouseInteriorRecord(
  map: Record<string, HouseInteriorRecord>,
  building: PlacedBuilding
): { interior: HouseInteriorRecord; created: boolean } {
  const existing = map[building.id];
  if (existing) {
    // Keep owner info fresh in sync with building record
    if (building.ownerId && existing.ownerId !== building.ownerId) {
      existing.ownerId = building.ownerId;
    }
    if (building.placedBy && existing.ownerName !== building.placedBy) {
      existing.ownerName = building.placedBy;
    }
    return { interior: existing, created: false };
  }
  const created = createDefaultHouseInterior(building);
  map[building.id] = created;
  return { interior: created, created: true };
}

export function canPlayerEnterHouseInterior(params: {
  building: PlacedBuilding | undefined;
  interior: HouseInteriorRecord | undefined;
  playerId: string;
}): { allowed: boolean; code?: string; reason?: string } {
  const { building, interior, playerId } = params;
  if (!building || !isHouseType(building.type)) {
    return {
      allowed: false,
      code: 'HOUSE_NOT_FOUND',
      reason: 'အိမ်အဆောက်အအုံ ရှာမတွေ့ပါ',
    };
  }
  const ownerId = building.ownerId || interior?.ownerId || '';
  if (ownerId && ownerId === playerId) {
    return { allowed: true };
  }
  const privacy: HouseInteriorPrivacy = normalizeHousePrivacy(interior?.visitorPrivacy);
  if (privacy === 'everyone') {
    return { allowed: true };
  }
  return {
    allowed: false,
    code: 'HOUSE_PRIVATE',
    reason: '🔒 ဤအိမ်သည် ပိုင်ရှင်သာ ဝင်ရောက်ခွင့်ပြုထားပါသည်',
  };
}

export function getHouseOccupants(
  players: Iterable<PlayerPresenceState>,
  houseId: string
): PlayerPresenceState[] {
  const out: PlayerPresenceState[] = [];
  for (const p of players) {
    if (p && p.interiorHouseId === houseId) {
      out.push(p);
    }
  }
  return out;
}

export function buildFurnitureCandidate(params: {
  interior: HouseInteriorRecord;
  furnitureId?: unknown;
  type: InteriorFurnitureType;
  tileX: unknown;
  tileY: unknown;
  rotation?: unknown;
}): {
  ok: boolean;
  isMove: boolean;
  existingIndex: number;
  prevItem?: PlacedInteriorFurniture;
  candidate?: PlacedInteriorFurniture;
  code?: string;
  reason?: string;
} {
  const { interior, furnitureId, type, tileX, tileY, rotation } = params;
  const spec = INTERIOR_FURNITURE_CATALOG[type];
  if (!spec) {
    return {
      ok: false,
      isMove: false,
      existingIndex: -1,
      code: 'INVALID_FURNITURE',
      reason: 'ပရိဘောဂ အမျိုးအစား မမှန်ကန်ပါ',
    };
  }
  const cleanX = typeof tileX === 'number' && Number.isFinite(tileX) ? Math.round(tileX) : -1;
  const cleanY = typeof tileY === 'number' && Number.isFinite(tileY) ? Math.round(tileY) : -1;
  const cleanRot: FenceRotation = normalizeFurnitureRotation(rotation);

  const cleanId = typeof furnitureId === 'string' && furnitureId.trim() ? furnitureId.trim().slice(0, 80) : '';
  const existingIndex = cleanId ? interior.furniture.findIndex((f) => f.id === cleanId) : -1;
  const isMove = existingIndex !== -1;
  const prevItem = isMove ? interior.furniture[existingIndex] : undefined;

  if (isMove && prevItem && prevItem.type !== type) {
    return {
      ok: false,
      isMove: true,
      existingIndex,
      code: 'FURNITURE_TYPE_MISMATCH',
      reason: 'ပရိဘောဂ အမျိုးအစား မကိုက်ညီပါ',
    };
  }

  const nextId = cleanId || `furn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const candidate: PlacedInteriorFurniture = {
    id: nextId,
    type,
    tileX: cleanX,
    tileY: cleanY,
    rotation: cleanRot,
    ...(prevItem?.isStarter ? { isStarter: true } : {}),
  };

  const check = validateInteriorFurniturePlacement({
    houseType: interior.houseType,
    existingFurniture: interior.furniture,
    candidate,
    excludeFurnitureId: isMove ? nextId : undefined,
  });

  if (!check.allowed) {
    return {
      ok: false,
      isMove,
      existingIndex,
      prevItem,
      code: check.code || 'PLACEMENT_INVALID',
      reason: check.reason || 'ဤနေရာတွင် ပရိဘောဂ ချ၍မရပါ',
    };
  }

  return {
    ok: true,
    isMove,
    existingIndex,
    prevItem,
    candidate,
  };
}

export function canDismantleHouseInteriorCheck(
  building: PlacedBuilding,
  interior?: HouseInteriorRecord | null
): { allowed: boolean; code?: string; reason?: string } {
  if (!isHouseType(building.type)) return { allowed: true };
  if (hasNonStarterFurniture(interior)) {
    return {
      allowed: false,
      code: 'HOUSE_INTERIOR_NOT_EMPTY',
      reason: 'အိမ်ထဲတွင် ကိုယ်ပိုင်ပရိဘောဂများ ရှိနေပါသေးသည် — အရင်သိမ်းဆည်းပါ',
    };
  }
  return { allowed: true };
}

let cachedServerMap: MapSystem | null = null;
function getCachedServerMap(): MapSystem {
  if (!cachedServerMap) {
    cachedServerMap = createAuthoritativeServerMap();
  }
  return cachedServerMap;
}

export function resolveSafeOutdoorExitForHouse(building: Pick<PlacedBuilding, 'tileX' | 'tileY' | 'width' | 'height'>): {
  tileX: number;
  tileY: number;
} {
  return resolveHouseOutdoorExitTile(building, getCachedServerMap());
}
