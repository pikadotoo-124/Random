/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { MapSystem } from '../systems/MapSystem';
import type {
  BuildingType,
  FenceRotation,
  HouseBuildingType,
  HouseInteriorPrivacy,
  HouseInteriorRecord,
  InteriorFurnitureType,
  ItemId,
  PlacedBuilding,
  PlacedInteriorFurniture,
} from '../types';

export interface InteriorFurnitureSpec {
  type: InteriorFurnitureType;
  title: string;
  shortName: string;
  icon: string;
  description: string;
  isSolid: boolean;
  supportsRotation: boolean;
  emitsWarmGlow?: boolean;
  buyPrice: number;
  sellPrice: number;
  craftIngredients: Array<{ itemId: ItemId; quantity: number }>;
  originY: number;
}

export const INTERIOR_FURNITURE_CATALOG: Record<InteriorFurnitureType, InteriorFurnitureSpec> = {
  furn_bed_cozy: {
    type: 'furn_bed_cozy',
    title: 'သစ်သားကုတင် (Oak Cozy Bed)',
    shortName: 'ကုတင်',
    icon: '🛏️',
    description: 'နွေးထွေးသော စောင်နှင့် ခေါင်းအုံးပါဝင်သည့် အိမ်တွင်းသစ်သားကုတင်။ [R] ဖြင့် ဦးတည်ရာ လှည့်နိုင်သည်။',
    isSolid: true,
    supportsRotation: true,
    buyPrice: 65,
    sellPrice: 28,
    craftIngredients: [
      { itemId: 'wood', quantity: 8 },
      { itemId: 'fiber', quantity: 6 },
    ],
    originY: 0.72,
  },
  furn_table_wood: {
    type: 'furn_table_wood',
    title: 'အိမ်တွင်းသစ်သားစားပွဲ (Oak Dining Table)',
    shortName: 'စားပွဲ',
    icon: '🪵',
    description: 'လက်ဖက်ရည်အိုးနှင့် ဖယောင်းတိုင်တင်ထားသော နွေးထွေးသည့် သစ်သားစားပွဲ။',
    isSolid: true,
    supportsRotation: true,
    buyPrice: 38,
    sellPrice: 16,
    craftIngredients: [
      { itemId: 'wood', quantity: 6 },
      { itemId: 'fiber', quantity: 1 },
    ],
    originY: 0.72,
  },
  furn_chair_wood: {
    type: 'furn_chair_wood',
    title: 'သစ်သားထိုင်ခုံ (Cottage Chair)',
    shortName: 'ထိုင်ခုံ',
    icon: '🪑',
    description: 'စားပွဲနှင့် မီးလင်းဖိုဘေးတွင် ထားရှိနိုင်သော ကျေးလက်သစ်သားထိုင်ခုံ။',
    isSolid: true,
    supportsRotation: true,
    buyPrice: 20,
    sellPrice: 8,
    craftIngredients: [{ itemId: 'wood', quantity: 3 }],
    originY: 0.74,
  },
  furn_sofa_cozy: {
    type: 'furn_sofa_cozy',
    title: 'ဆိုဖာထိုင်ခုံ (Cozy Sofa)',
    shortName: 'ဆိုဖာ',
    icon: '🛋️',
    description: 'ဧည့်ခန်းတွင် သက်တောင့်သက်သာ အပန်းဖြေရန် ကူရှင်ဆိုဖာခုံ။',
    isSolid: true,
    supportsRotation: true,
    buyPrice: 75,
    sellPrice: 32,
    craftIngredients: [
      { itemId: 'wood', quantity: 7 },
      { itemId: 'fiber', quantity: 8 },
    ],
    originY: 0.74,
  },
  furn_bookshelf: {
    type: 'furn_bookshelf',
    title: 'စာအုပ်စင် (Oak Bookshelf)',
    shortName: 'စာအုပ်စင်',
    icon: '📚',
    description: 'စာအုပ်များနှင့် အလှဆင်အိုးလေးများ စီထားသည့် သစ်သားစာအုပ်စင်။',
    isSolid: true,
    supportsRotation: true,
    buyPrice: 54,
    sellPrice: 22,
    craftIngredients: [
      { itemId: 'wood', quantity: 8 },
      { itemId: 'fiber', quantity: 2 },
    ],
    originY: 0.8,
  },
  furn_fireplace: {
    type: 'furn_fireplace',
    title: 'ကျောက်မီးလင်းဖို (Stone Hearth)',
    shortName: 'မီးလင်းဖို',
    icon: '🔥',
    description: 'အိမ်တွင်းကို နွေးထွေးသော ရွှေရောင်အလင်းပေးသည့် ကျောက်သားမီးလင်းဖို။',
    isSolid: true,
    supportsRotation: true,
    emitsWarmGlow: true,
    buyPrice: 95,
    sellPrice: 40,
    craftIngredients: [
      { itemId: 'stone', quantity: 10 },
      { itemId: 'wood', quantity: 4 },
    ],
    originY: 0.82,
  },
  furn_plant_potted: {
    type: 'furn_plant_potted',
    title: 'အိမ်တွင်းအလှပန်းအိုး (Potted Fern)',
    shortName: 'အိမ်တွင်းပန်းအိုး',
    icon: '🪴',
    description: 'ပြတင်းပေါက်နှင့် ထောင့်များတွင် စိမ်းလန်းစေသော အိမ်တွင်းပန်းအိုး။',
    isSolid: true,
    supportsRotation: true,
    buyPrice: 22,
    sellPrice: 9,
    craftIngredients: [
      { itemId: 'fiber', quantity: 4 },
      { itemId: 'stone', quantity: 1 },
    ],
    originY: 0.78,
  },
  furn_rug_warm: {
    type: 'furn_rug_warm',
    title: 'ရက်လုပ်ကော်ဇော (Cozy Woven Rug)',
    shortName: 'ကော်ဇော',
    icon: '🧶',
    description: 'ဖြတ်လျှောက်နိုင်ပြီး ဧည့်ခန်းနှင့် အိပ်ခန်းကို နွေးထွေးစေသော ယက်လုပ်ကော်ဇော။',
    isSolid: false,
    supportsRotation: true,
    buyPrice: 28,
    sellPrice: 12,
    craftIngredients: [{ itemId: 'fiber', quantity: 6 }],
    originY: 0.52,
  },
  furn_lamp_warm: {
    type: 'furn_lamp_warm',
    title: 'အိမ်တွင်းမီးအိမ် (Warm Floor Lamp)',
    shortName: 'အိမ်တွင်းမီးအိမ်',
    icon: '🛋️',
    description: 'ညအချိန် နွေးထွေးသော အဝါရောင်မီးအလင်းပေးသည့် သစ်သားမီးအိမ်တိုင်။',
    isSolid: true,
    supportsRotation: true,
    emitsWarmGlow: true,
    buyPrice: 36,
    sellPrice: 15,
    craftIngredients: [
      { itemId: 'wood', quantity: 4 },
      { itemId: 'fiber', quantity: 3 },
    ],
    originY: 0.82,
  },
  furn_cabinet_oak: {
    type: 'furn_cabinet_oak',
    title: 'သစ်သားဗီရို (Oak Sideboard Cabinet)',
    shortName: 'သစ်သားဗီရို',
    icon: '🗄️',
    description: 'ပန်းကန်ခွက်ယောက်နှင့် အသုံးအဆောင်များ တင်ဆင်နိုင်သော သစ်သားဗီရို။',
    isSolid: true,
    supportsRotation: true,
    buyPrice: 48,
    sellPrice: 20,
    craftIngredients: [
      { itemId: 'wood', quantity: 7 },
      { itemId: 'stone', quantity: 2 },
    ],
    originY: 0.78,
  },
  furn_cat_bed: {
    type: 'furn_cat_bed',
    title: 'ကြောင်အိပ်ယာခြင်း (Cat Sleeping Basket)',
    shortName: 'ကြောင်အိပ်ယာ',
    icon: '🧺',
    description: 'ကြောင်မွေးမြူရန် လိုအပ်သော သက်တောင့်သက်သာ ကြိမ်ယက်ကြောင်အိပ်ယာ။ (တစ်ခုလျှင် ကြောင် ၁ ကောင်)',
    isSolid: true,
    supportsRotation: false,
    buyPrice: 600,
    sellPrice: 250,
    craftIngredients: [
      { itemId: 'wood', quantity: 5 },
      { itemId: 'fiber', quantity: 8 },
    ],
    originY: 0.68,
  },
};

export const INTERIOR_FURNITURE_TYPES = Object.keys(
  INTERIOR_FURNITURE_CATALOG
) as InteriorFurnitureType[];

export const INTERIOR_FURNITURE_SET = new Set<string>(INTERIOR_FURNITURE_TYPES);

export function isInteriorFurnitureType(value: unknown): value is InteriorFurnitureType {
  return typeof value === 'string' && INTERIOR_FURNITURE_SET.has(value);
}

export function isHouseType(type: BuildingType | string | undefined): type is HouseBuildingType {
  return type === 'house_small' || type === 'house_medium' || type === 'house_large';
}

export function normalizeHouseType(type: unknown): HouseBuildingType {
  if (type === 'house_medium' || type === 'house_large') return type;
  return 'house_small';
}

export function normalizeHousePrivacy(privacy: unknown): HouseInteriorPrivacy {
  return privacy === 'everyone' ? 'everyone' : 'owner_only';
}

export function normalizeFurnitureRotation(rot: unknown): FenceRotation {
  const n = typeof rot === 'number' && Number.isFinite(rot) ? Math.floor(rot) : 0;
  return (((n % 4) + 4) % 4) as FenceRotation;
}

export interface InteriorWallSegment {
  tx: number;
  ty: number;
  kind: 'solid_wall' | 'arch_door';
}

export interface HouseInteriorTemplate {
  houseType: HouseBuildingType;
  titleMy: string;
  width: number;
  height: number;
  doorTile: { tx: number; ty: number };
  spawnTile: { tx: number; ty: number };
  floorTheme: 'honey_oak' | 'warm_cedar' | 'walnut_manor';
  windowSpotsNW: number[]; // tileX indices along back-left (top) wall ty = 0
  windowSpotsNE: number[]; // tileY indices along back-right (top-right) wall tx = 0
  interiorPartitionSegments: InteriorWallSegment[];
  zoneLabels: Array<{ labelMy: string; tx: number; ty: number }>;
  starterFurniture: PlacedInteriorFurniture[];
}

export const HOUSE_INTERIOR_TEMPLATES: Record<HouseBuildingType, HouseInteriorTemplate> = {
  house_small: {
    houseType: 'house_small',
    titleMy: 'သစ်သားအိမ်ငယ် အတွင်းခန်း',
    width: 7,
    height: 7,
    doorTile: { tx: 3, ty: 6 },
    spawnTile: { tx: 3, ty: 5 },
    floorTheme: 'honey_oak',
    windowSpotsNW: [1, 5],
    windowSpotsNE: [2, 4],
    interiorPartitionSegments: [],
    zoneLabels: [{ labelMy: 'နွေးထွေးသော နေထိုင်ခန်း', tx: 3, ty: 2 }],
    starterFurniture: [
      { id: 'starter_sm_rug', type: 'furn_rug_warm', tileX: 3, tileY: 3, rotation: 0, isStarter: true },
      { id: 'starter_sm_fireplace', type: 'furn_fireplace', tileX: 3, tileY: 0, rotation: 0, isStarter: true },
      { id: 'starter_sm_bed', type: 'furn_bed_cozy', tileX: 1, tileY: 1, rotation: 0, isStarter: true },
      { id: 'starter_sm_table', type: 'furn_table_wood', tileX: 5, tileY: 2, rotation: 0, isStarter: true },
      { id: 'starter_sm_chair', type: 'furn_chair_wood', tileX: 5, tileY: 3, rotation: 2, isStarter: true },
      { id: 'starter_sm_plant', type: 'furn_plant_potted', tileX: 6, tileY: 0, rotation: 0, isStarter: true },
      { id: 'starter_sm_lamp', type: 'furn_lamp_warm', tileX: 0, tileY: 1, rotation: 0, isStarter: true },
    ],
  },
  house_medium: {
    houseType: 'house_medium',
    titleMy: 'နှစ်ထပ်သစ်သားအိမ် အတွင်းခန်း',
    width: 9,
    height: 8,
    doorTile: { tx: 4, ty: 7 },
    spawnTile: { tx: 4, ty: 6 },
    floorTheme: 'warm_cedar',
    windowSpotsNW: [1, 4, 7],
    windowSpotsNE: [2, 5],
    interiorPartitionSegments: [
      { tx: 5, ty: 0, kind: 'solid_wall' },
      { tx: 5, ty: 1, kind: 'solid_wall' },
      { tx: 5, ty: 2, kind: 'arch_door' },
      { tx: 5, ty: 3, kind: 'solid_wall' },
    ],
    zoneLabels: [
      { labelMy: 'ဧည့်ခန်းနှင့် မီးလင်းဖို', tx: 2, ty: 3 },
      { labelMy: 'အိပ်ခန်းနားနေဆောင်', tx: 7, ty: 1 },
    ],
    starterFurniture: [
      { id: 'starter_md_rug', type: 'furn_rug_warm', tileX: 2, tileY: 4, rotation: 0, isStarter: true },
      { id: 'starter_md_fireplace', type: 'furn_fireplace', tileX: 2, tileY: 0, rotation: 0, isStarter: true },
      { id: 'starter_md_sofa', type: 'furn_sofa_cozy', tileX: 2, tileY: 2, rotation: 0, isStarter: true },
      { id: 'starter_md_table', type: 'furn_table_wood', tileX: 2, tileY: 4, rotation: 0, isStarter: true },
      { id: 'starter_md_chair_1', type: 'furn_chair_wood', tileX: 1, tileY: 4, rotation: 1, isStarter: true },
      { id: 'starter_md_bookshelf', type: 'furn_bookshelf', tileX: 4, tileY: 0, rotation: 0, isStarter: true },
      { id: 'starter_md_bed', type: 'furn_bed_cozy', tileX: 7, tileY: 1, rotation: 0, isStarter: true },
      { id: 'starter_md_lamp', type: 'furn_lamp_warm', tileX: 8, tileY: 0, rotation: 0, isStarter: true },
      { id: 'starter_md_plant', type: 'furn_plant_potted', tileX: 0, tileY: 5, rotation: 0, isStarter: true },
    ],
  },
  house_large: {
    houseType: 'house_large',
    titleMy: 'စံအိမ်ကြီး အတွင်းခန်း',
    width: 11,
    height: 10,
    doorTile: { tx: 5, ty: 9 },
    spawnTile: { tx: 5, ty: 8 },
    floorTheme: 'walnut_manor',
    windowSpotsNW: [1, 4, 7, 9],
    windowSpotsNE: [2, 5, 7],
    interiorPartitionSegments: [
      { tx: 6, ty: 0, kind: 'solid_wall' },
      { tx: 6, ty: 1, kind: 'solid_wall' },
      { tx: 6, ty: 2, kind: 'arch_door' },
      { tx: 6, ty: 3, kind: 'solid_wall' },
      { tx: 6, ty: 4, kind: 'solid_wall' },
      { tx: 7, ty: 4, kind: 'solid_wall' },
      { tx: 8, ty: 4, kind: 'arch_door' },
      { tx: 9, ty: 4, kind: 'solid_wall' },
      { tx: 10, ty: 4, kind: 'solid_wall' },
    ],
    zoneLabels: [
      { labelMy: 'ဧည့်ခန်းမကြီး', tx: 3, ty: 4 },
      { labelMy: 'အိပ်ခန်းဆောင်', tx: 8, ty: 2 },
    ],
    starterFurniture: [
      { id: 'starter_lg_rug_living', type: 'furn_rug_warm', tileX: 3, tileY: 4, rotation: 0, isStarter: true },
      { id: 'starter_lg_rug_bed', type: 'furn_rug_warm', tileX: 8, tileY: 2, rotation: 1, isStarter: true },
      { id: 'starter_lg_fireplace', type: 'furn_fireplace', tileX: 3, tileY: 0, rotation: 0, isStarter: true },
      { id: 'starter_lg_sofa', type: 'furn_sofa_cozy', tileX: 3, tileY: 2, rotation: 0, isStarter: true },
      { id: 'starter_lg_table', type: 'furn_table_wood', tileX: 3, tileY: 5, rotation: 0, isStarter: true },
      { id: 'starter_lg_chair_l', type: 'furn_chair_wood', tileX: 2, tileY: 5, rotation: 1, isStarter: true },
      { id: 'starter_lg_chair_r', type: 'furn_chair_wood', tileX: 4, tileY: 5, rotation: 3, isStarter: true },
      { id: 'starter_lg_bookshelf', type: 'furn_bookshelf', tileX: 1, tileY: 0, rotation: 0, isStarter: true },
      { id: 'starter_lg_cabinet', type: 'furn_cabinet_oak', tileX: 5, tileY: 0, rotation: 0, isStarter: true },
      { id: 'starter_lg_bed', type: 'furn_bed_cozy', tileX: 9, tileY: 1, rotation: 0, isStarter: true },
      { id: 'starter_lg_lamp_bed', type: 'furn_lamp_warm', tileX: 10, tileY: 0, rotation: 0, isStarter: true },
      { id: 'starter_lg_lamp_hall', type: 'furn_lamp_warm', tileX: 0, tileY: 6, rotation: 0, isStarter: true },
      { id: 'starter_lg_plant_1', type: 'furn_plant_potted', tileX: 0, tileY: 1, rotation: 0, isStarter: true },
      { id: 'starter_lg_plant_2', type: 'furn_plant_potted', tileX: 9, tileY: 7, rotation: 0, isStarter: true },
    ],
  },
};

export function getHouseInteriorTemplate(houseType: HouseBuildingType | BuildingType): HouseInteriorTemplate {
  return HOUSE_INTERIOR_TEMPLATES[normalizeHouseType(houseType)];
}

export function createDefaultHouseInterior(building: Pick<PlacedBuilding, 'id' | 'type' | 'ownerId' | 'placedBy'>): HouseInteriorRecord {
  const houseType = normalizeHouseType(building.type);
  const template = HOUSE_INTERIOR_TEMPLATES[houseType];
  return {
    houseId: building.id,
    houseType,
    ownerId: building.ownerId || '',
    ownerName: building.placedBy || 'ပိုင်ရှင်',
    visitorPrivacy: 'owner_only',
    furniture: template.starterFurniture.map((f) => ({ ...f })),
    updatedAt: Date.now(),
  };
}

export function normalizePlacedInteriorFurniture(raw: any): PlacedInteriorFurniture | null {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (!isInteriorFurnitureType(raw.type)) return null;
  const tileX = typeof raw.tileX === 'number' && Number.isFinite(raw.tileX) ? Math.round(raw.tileX) : -1;
  const tileY = typeof raw.tileY === 'number' && Number.isFinite(raw.tileY) ? Math.round(raw.tileY) : -1;
  if (tileX < 0 || tileY < 0) return null;
  return {
    id: raw.id.trim(),
    type: raw.type,
    tileX,
    tileY,
    rotation: normalizeFurnitureRotation(raw.rotation),
    ...(raw.isStarter ? { isStarter: true } : {}),
  };
}

export function normalizeHouseInteriorRecord(
  raw: any,
  fallbackBuilding?: Pick<PlacedBuilding, 'id' | 'type' | 'ownerId' | 'placedBy'>
): HouseInteriorRecord | null {
  if (!raw || typeof raw !== 'object') {
    return fallbackBuilding ? createDefaultHouseInterior(fallbackBuilding) : null;
  }
  const houseId =
    typeof raw.houseId === 'string' && raw.houseId.trim()
      ? raw.houseId.trim()
      : fallbackBuilding?.id || '';
  if (!houseId) return null;
  const houseType = normalizeHouseType(fallbackBuilding?.type || raw.houseType);
  const template = HOUSE_INTERIOR_TEMPLATES[houseType];

  const furniture: PlacedInteriorFurniture[] = [];
  const seenIds = new Set<string>();
  if (Array.isArray(raw.furniture)) {
    for (const item of raw.furniture) {
      const clean = normalizePlacedInteriorFurniture(item);
      if (!clean) continue;
      if (clean.tileX >= template.width || clean.tileY >= template.height) continue;
      if (seenIds.has(clean.id)) continue;
      seenIds.add(clean.id);
      furniture.push(clean);
    }
  }

  return {
    houseId,
    houseType,
    ownerId:
      typeof raw.ownerId === 'string' && raw.ownerId.trim()
        ? raw.ownerId.trim()
        : fallbackBuilding?.ownerId || '',
    ownerName:
      typeof raw.ownerName === 'string' && raw.ownerName.trim()
        ? raw.ownerName.trim()
        : fallbackBuilding?.placedBy || 'ပိုင်ရှင်',
    visitorPrivacy: normalizeHousePrivacy(raw.visitorPrivacy),
    furniture,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : Date.now(),
  };
}

export function isInteriorPartitionWallTile(
  houseType: HouseBuildingType,
  tx: number,
  ty: number
): boolean {
  const template = HOUSE_INTERIOR_TEMPLATES[houseType];
  return template.interiorPartitionSegments.some(
    (seg) => seg.kind === 'solid_wall' && seg.tx === tx && seg.ty === ty
  );
}

export function isInteriorDoorClearanceTile(
  houseType: HouseBuildingType,
  tx: number,
  ty: number
): boolean {
  const template = HOUSE_INTERIOR_TEMPLATES[houseType];
  if (tx === template.doorTile.tx && ty === template.doorTile.ty) return true;
  if (tx === template.spawnTile.tx && ty === template.spawnTile.ty) return true;
  // Also preserve arch doorway walkability
  return template.interiorPartitionSegments.some(
    (seg) => seg.kind === 'arch_door' && seg.tx === tx && seg.ty === ty
  );
}

export function validateInteriorFurniturePlacement(params: {
  houseType: HouseBuildingType;
  existingFurniture: ReadonlyArray<PlacedInteriorFurniture>;
  candidate: PlacedInteriorFurniture;
  excludeFurnitureId?: string;
}): { allowed: boolean; code?: string; reason?: string } {
  const { houseType, existingFurniture, candidate, excludeFurnitureId } = params;
  const template = HOUSE_INTERIOR_TEMPLATES[houseType];
  const spec = INTERIOR_FURNITURE_CATALOG[candidate.type];
  if (!spec) {
    return { allowed: false, code: 'INVALID_FURNITURE', reason: 'ပရိဘောဂ အမျိုးအစား မမှန်ကန်ပါ' };
  }

  const tx = Math.round(candidate.tileX);
  const ty = Math.round(candidate.tileY);

  if (tx < 0 || ty < 0 || tx >= template.width || ty >= template.height) {
    return { allowed: false, code: 'OUT_OF_BOUNDS', reason: 'အခန်းနယ်နိမိတ် အပြင်ဘက်တွင် ချ၍မရပါ' };
  }

  if (isInteriorPartitionWallTile(houseType, tx, ty)) {
    return { allowed: false, code: 'WALL_BLOCKED', reason: 'အခန်းနံရံပေါ်တွင် ပရိဘောဂ ချ၍မရပါ' };
  }

  // Solid furniture cannot block the entrance/exit doorway or spawn landing tile or room archways
  if (spec.isSolid && isInteriorDoorClearanceTile(houseType, tx, ty)) {
    return { allowed: false, code: 'DOOR_BLOCKED', reason: 'တံခါးဝနှင့် ဝင်ထွက်လမ်းပေါ်တွင် ပရိဘောဂ ပိတ်ဆို့၍မရပါ' };
  }

  // Cannot stack same layer (rug on rug, or solid on solid)
  for (const other of existingFurniture) {
    if (excludeFurnitureId && other.id === excludeFurnitureId) continue;
    if (other.tileX !== tx || other.tileY !== ty) continue;
    const otherSpec = INTERIOR_FURNITURE_CATALOG[other.type];
    const otherSolid = Boolean(otherSpec?.isSolid);
    if (spec.isSolid && otherSolid) {
      return { allowed: false, code: 'TILE_OCCUPIED', reason: 'ဤနေရာတွင် အခြားပရိဘောဂ ရှိနေပြီးဖြစ်သည်' };
    }
    if (!spec.isSolid && !otherSolid) {
      return { allowed: false, code: 'RUG_OCCUPIED', reason: 'ဤနေရာတွင် ကော်ဇောခင်းထားပြီးဖြစ်သည်' };
    }
  }

  return { allowed: true };
}

export function isInteriorTileWalkable(
  houseType: HouseBuildingType,
  furniture: ReadonlyArray<PlacedInteriorFurniture>,
  tx: number,
  ty: number
): boolean {
  const template = HOUSE_INTERIOR_TEMPLATES[houseType];
  const ix = Math.round(tx);
  const iy = Math.round(ty);
  if (ix < 0 || iy < 0 || ix >= template.width || iy >= template.height) {
    return false;
  }
  if (isInteriorPartitionWallTile(houseType, ix, iy)) {
    return false;
  }
  for (const item of furniture) {
    if (item.tileX === ix && item.tileY === iy) {
      const spec = INTERIOR_FURNITURE_CATALOG[item.type];
      if (spec?.isSolid) return false;
    }
  }
  return true;
}

export function findNearestInteriorWalkableTile(
  houseType: HouseBuildingType,
  furniture: ReadonlyArray<PlacedInteriorFurniture>,
  targetX: number,
  targetY: number
): { tileX: number; tileY: number } {
  const template = HOUSE_INTERIOR_TEMPLATES[houseType];
  const cx = Math.max(0, Math.min(template.width - 1, Math.round(targetX)));
  const cy = Math.max(0, Math.min(template.height - 1, Math.round(targetY)));
  if (isInteriorTileWalkable(houseType, furniture, cx, cy)) {
    return { tileX: cx, tileY: cy };
  }
  for (let r = 1; r <= Math.max(template.width, template.height); r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (isInteriorTileWalkable(houseType, furniture, nx, ny)) {
          return { tileX: nx, tileY: ny };
        }
      }
    }
  }
  return { tileX: template.spawnTile.tx, tileY: template.spawnTile.ty };
}

export function hasNonStarterFurniture(interior?: HouseInteriorRecord | null): boolean {
  if (!interior || !Array.isArray(interior.furniture)) return false;
  return interior.furniture.some((f) => !f.isStarter);
}

/**
 * Exterior door coordinates on the `left -> bottom` (South +Y) facade of a placed house.
 */
export function getHouseDoorFrontAnchor(building: Pick<PlacedBuilding, 'tileX' | 'tileY' | 'width' | 'height'>): {
  doorTileX: number;
  doorTileY: number;
  preferredExitTileX: number;
  preferredExitTileY: number;
} {
  const doorTileX = building.tileX + (building.width || 2) * 0.67;
  const doorTileY = building.tileY + (building.height || 2) - 0.15;
  return {
    doorTileX,
    doorTileY,
    preferredExitTileX: Math.round(building.tileX + Math.max(0, Math.floor((building.width || 2) * 0.65))),
    preferredExitTileY: building.tileY + (building.height || 2),
  };
}

export function isPlayerNearHouseDoor(
  building: Pick<PlacedBuilding, 'type' | 'tileX' | 'tileY' | 'width' | 'height'>,
  playerTileX: number,
  playerTileY: number
): { near: boolean; distance: number } {
  if (!isHouseType(building.type)) {
    return { near: false, distance: Number.POSITIVE_INFINITY };
  }
  const { doorTileX, doorTileY } = getHouseDoorFrontAnchor(building);
  const doorDist = Math.hypot(playerTileX - doorTileX, playerTileY - (doorTileY + 0.72));
  const centerX = building.tileX + building.width / 2;
  const centerY = building.tileY + building.height / 2;
  const centerDist = Math.hypot(playerTileX - centerX, playerTileY - centerY);
  const maxDoorDist = 1.65;
  const maxCenterDist = Math.max(1.9, Math.max(building.width, building.height) * 0.76);
  const near = doorDist <= maxDoorDist || centerDist <= maxCenterDist;
  return { near, distance: Math.min(doorDist, centerDist) };
}

export function resolveHouseOutdoorExitTile(
  building: Pick<PlacedBuilding, 'tileX' | 'tileY' | 'width' | 'height'>,
  mapSystem: MapSystem
): { tileX: number; tileY: number } {
  const { preferredExitTileX, preferredExitTileY } = getHouseDoorFrontAnchor(building);
  const candidates: Array<[number, number]> = [
    [preferredExitTileX, preferredExitTileY],
    [building.tileX + Math.max(0, Math.floor(building.width / 2)), preferredExitTileY],
    [building.tileX, preferredExitTileY],
    [building.tileX + building.width - 1, preferredExitTileY],
    [building.tileX - 1, building.tileY + building.height - 1],
    [building.tileX + building.width, building.tileY + building.height - 1],
    [preferredExitTileX, building.tileY - 1],
  ];
  for (const [cx, cy] of candidates) {
    if (mapSystem.isWalkable(cx, cy)) {
      return { tileX: cx, tileY: cy };
    }
  }
  const safe = mapSystem.findNearestWalkableTile(preferredExitTileX, preferredExitTileY);
  return { tileX: safe.tileX, tileY: safe.tileY };
}
