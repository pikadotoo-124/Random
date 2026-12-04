/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MODULAR_BUILDING_CATALOG } from '../data/BuildingCatalog';
import {
  BuildingType,
  CollectionHomeItem,
  CollectionOtherAssetItem,
  CollectionVehicleCategoryId,
  CollectionVehicleSlot,
  PlacedBuilding,
  PlayerCollectionsSnapshot,
  ProfilePostSectionState,
} from '../types';

export const HOUSE_BUILDING_TYPES: ReadonlySet<BuildingType> = new Set<BuildingType>([
  'house_small',
  'house_medium',
  'house_large',
]);

export interface VehicleSlotTemplate {
  categoryId: CollectionVehicleCategoryId;
  displayName: string;
  displayNameMy: string;
  icon: string;
  movementMode: 'MOUNT' | 'MOTORCYCLE' | 'BICYCLE';
}

export const VEHICLE_SLOT_TEMPLATES: readonly VehicleSlotTemplate[] = [
  {
    categoryId: 'horse',
    displayName: 'Horse',
    displayNameMy: 'မြင်း',
    icon: '🐎',
    movementMode: 'MOUNT',
  },
  {
    categoryId: 'motorcycle',
    displayName: 'Motorcycle',
    displayNameMy: 'ဆိုင်ကယ်',
    icon: '🏍️',
    movementMode: 'MOTORCYCLE',
  },
  {
    categoryId: 'bicycle',
    displayName: 'Bicycle',
    displayNameMy: 'စက်ဘီး',
    icon: '🚲',
    movementMode: 'BICYCLE',
  },
];

export const EMPTY_PROFILE_POST_SECTION_STATE: ProfilePostSectionState = {
  posts: [],
  canPost: false,
  placeholderTitle: 'ပရိုဖိုင် ပို့စ်များ (Profile Posts)',
  placeholderSubtitle:
    'အနာဂတ် Update တွင် ကစားသမားများ ဓာတ်ပုံနှင့် မှတ်တမ်းပို့စ်များ တင်နိုင်မည့် စနစ်ကို ထည့်သွင်းပေးပါမည်။',
};

export function isVerifiedHouseBuilding(
  building: PlacedBuilding | null | undefined,
  targetUid: string | null | undefined
): boolean {
  if (!building || !targetUid) return false;
  if (!HOUSE_BUILDING_TYPES.has(building.type)) return false;
  if (typeof building.id !== 'string' || !building.id || building.id.startsWith('town_')) {
    return false;
  }
  // Strict server-style UID ownership check: NEVER claim unowned or another player's house
  return typeof building.ownerId === 'string' && building.ownerId === targetUid;
}

export function buildVerifiedCollections(params: {
  targetUid: string | null | undefined;
  placedBuildings: readonly PlacedBuilding[];
  ownedVehicleIds?: readonly string[] | null;
  ownedOtherAssetIds?: readonly string[] | null;
}): PlayerCollectionsSnapshot {
  const { targetUid, placedBuildings, ownedVehicleIds, ownedOtherAssetIds } = params;

  // 1. Homes — strictly owned by targetUid and deduplicated by building id
  const seenHouseIds = new Set<string>();
  const homes: CollectionHomeItem[] = [];

  for (const building of placedBuildings || []) {
    if (!isVerifiedHouseBuilding(building, targetUid)) continue;
    if (seenHouseIds.has(building.id)) continue;
    seenHouseIds.add(building.id);

    const spec = MODULAR_BUILDING_CATALOG[building.type];
    homes.push({
      id: building.id,
      buildingType: building.type as 'house_small' | 'house_medium' | 'house_large',
      displayName: spec?.title || 'ကိုယ်ပိုင်အိမ်',
      typeLabel: spec?.shortName || 'အိမ်',
      sizeLabel: spec?.sizeLabel || `${building.width}×${building.height}`,
      icon: spec?.icon || '🏡',
      createdAt: typeof building.createdAt === 'number' ? building.createdAt : 0,
    });
  }

  homes.sort((a, b) => a.createdAt - b.createdAt);

  // 2. Vehicles — pre-defined modular slots (no fake ownership; owned only when verified)
  const verifiedVehicleSet = new Set(
    (ownedVehicleIds || [])
      .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      .map((id) => id.trim().toLowerCase())
  );

  const vehicles: CollectionVehicleSlot[] = VEHICLE_SLOT_TEMPLATES.map((tpl) => ({
    id: `vehicle_slot_${tpl.categoryId}`,
    categoryId: tpl.categoryId,
    displayName: tpl.displayName,
    displayNameMy: tpl.displayNameMy,
    icon: tpl.icon,
    movementMode: tpl.movementMode,
    owned: verifiedVehicleSet.has(tpl.categoryId),
  }));

  // 3. Other Assets — extensible modular list (empty unless verified)
  const seenOtherIds = new Set<string>();
  const otherAssets: CollectionOtherAssetItem[] = [];
  for (const rawId of ownedOtherAssetIds || []) {
    if (typeof rawId !== 'string') continue;
    const cleanId = rawId.trim();
    if (!cleanId || seenOtherIds.has(cleanId)) continue;
    seenOtherIds.add(cleanId);
    otherAssets.push({
      id: cleanId,
      displayName: cleanId,
      displayNameMy: cleanId,
      categoryLabel: 'Collectible',
      icon: '🎖️',
      owned: true,
    });
  }

  return {
    homes,
    vehicles,
    otherAssets,
  };
}
