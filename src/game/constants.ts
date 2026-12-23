/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AnimalKind,
  AnimalSpeciesConfig,
  ClothingCategoryDef,
  ClothingEquipmentSlot,
  ClothingItemDefinition,
  CraftingRecipe,
  FarmPlotDefinition,
  ItemDefinition,
  ItemId,
  MovementMode,
  ShopCatalogEntry,
  ShopCategoryDef,
  ZoneDefinition,
} from './types';
import { CROP_CATALOG_LIST } from './farming/cropCatalog';
import { NATURE_PARK_BOUNDS } from './data/NatureParkConfig';
import {
  NORTHERN_HIGHLANDS_BOUNDS,
  NORTHERN_RANCH_BOUNDS,
  RANCH_EXPANSION_WEST_BOUNDS,
} from './data/NorthernRanchConfig';
import { INTERIOR_FURNITURE_CATALOG, INTERIOR_FURNITURE_TYPES } from './data/HouseInteriorCatalog';

export const MAP_CONFIG = {
  MIN_X: -64,
  MAX_X: 119,
  MIN_Y: -68,
  MAX_Y: 184,
  WIDTH: 184, // tx: -64..119 (Westward Expansion preserving -32..119)
  HEIGHT: 253, // ty: -68..184 (Step 85 Northward Expansion preserving 0..184 & Silverbrook Creek)
  TILE_WIDTH: 64,
  TILE_HEIGHT: 32,
  ORIGIN_X: 256 * 32, // Horizontal offset keeping all tiles (-64..119, -68..184) at positive X
  ORIGIN_Y: 100,
};

/**
 * Canonical World Compass & Coordinate Alignment:
 * - North (မြောက်): -ty (W / Up)    -> Isometric Screen Upper-Right
 * - South (တောင်):  +ty (S / Down)  -> Isometric Screen Lower-Left
 * - West  (အနောက်): -tx (A / Left)  -> Isometric Screen Upper-Left
 * - East  (အရှေ့):  +tx (D / Right) -> Isometric Screen Lower-Right
 */
export const WORLD_COMPASS = {
  NORTH: { axis: 'y' as const, delta: -1, labelEn: 'N', labelMy: 'မြောက်', screenHint: '↗' },
  SOUTH: { axis: 'y' as const, delta: 1, labelEn: 'S', labelMy: 'တောင်', screenHint: '↙' },
  WEST: { axis: 'x' as const, delta: -1, labelEn: 'W', labelMy: 'အနောက်', screenHint: '↖' },
  EAST: { axis: 'x' as const, delta: 1, labelEn: 'E', labelMy: 'အရှေ့', screenHint: '↘' },
} as const;

export const TOWN_PROTECTED_BOUNDS = {
  minX: 10,
  minY: 20,
  maxX: 39,
  maxY: 40,
};

export const BUILDABLE_ZONE_BOUNDS = {
  id: 'building_area',
  name: 'အခြေချရပ်ကွက် (Homestead District)',
  minX: 40,
  minY: 40,
  maxX: 114,
  maxY: 114,
};

/**
 * Centralized movement speed tiers (tiles per second) for future vehicles & mounts.
 * Gameplay currently locks active mode to WALK (3.8 tiles/sec).
 */
export const MOVEMENT_SPEEDS: Record<MovementMode, number> = {
  WALK: 3.8,
  BICYCLE: 6.4,
  MOTORCYCLE: 9.2,
  MOUNT: 5.8,
};

export const DEFAULT_MOVEMENT_MODE: MovementMode = 'WALK';

/**
 * Step 84: High-definition 3x character & clothing spritesheet contract
 * (96x132 per frame rendered at scale 1/3 => exact 32x44 logical world footprint).
 */
export const CHARACTER_SPRITE_RES_MULTIPLIER = 3;
export const CHARACTER_FRAME_WIDTH = 32 * CHARACTER_SPRITE_RES_MULTIPLIER;
export const CHARACTER_FRAME_HEIGHT = 44 * CHARACTER_SPRITE_RES_MULTIPLIER;
export const CHARACTER_WORLD_SCALE = 1 / CHARACTER_SPRITE_RES_MULTIPLIER;

/**
 * Guaranteed non-purchasable, non-sellable, non-discardable starter equipment.
 */
export const STARTER_TOOLS: readonly ItemId[] = ['axe_basic', 'pickaxe_basic', 'scythe_basic'];

export function isStarterTool(itemId: string): boolean {
  return (STARTER_TOOLS as readonly string[]).includes(itemId);
}

export const MERCHANT_LOCATION = {
  id: 'shop_general',
  name: 'ဘားနဘီ ကုန်စုံဆိုင် (Barnaby)',
  tileX: 24,
  tileY: 28,
  interactionRange: 2.05,
};

export const AUNTY_GYI_LOCATION = {
  id: 'shop_clothing',
  name: 'Aunty Gyi',
  tileX: 27,
  tileY: 25,
  interactionRange: 1.95,
} as const;

export const CLOTHING_CATEGORIES: readonly ClothingCategoryDef[] = [
  { id: 'suits', label: 'Suits', labelMy: 'ဝတ်စုံအပြည့်', equipmentSlot: 'suit', icon: '👗' },
  { id: 'hats', label: 'Hats', labelMy: 'ဦးထုပ်', equipmentSlot: 'hat', icon: '👒' },
  { id: 'shoes', label: 'Shoes', labelMy: 'ဖိနပ်', equipmentSlot: 'shoes', icon: '👞' },
  { id: 'tshirts', label: 'T-Shirts', labelMy: 'တီရှပ်အင်္ကျီ', equipmentSlot: 'tshirt', icon: '👕' },
  { id: 'pants', label: 'Pants', labelMy: 'ဘောင်းဘီ', equipmentSlot: 'pants', icon: '👖' },
  { id: 'accessories', label: 'Accessories', labelMy: 'အလှဆင်ပစ္စည်း', equipmentSlot: 'accessory', icon: '👜' },
] as const;

/**
 * Future layered clothing draw order above base male/female character sprite.
 */
export const CLOTHING_RENDER_LAYER_ORDER: readonly ClothingEquipmentSlot[] = [
  'shoes',
  'pants',
  'tshirt',
  'suit',
  'hat',
  'accessory',
] as const;

export const CLOTHING_SLOT_INFO: Record<
  ClothingEquipmentSlot,
  { label: string; labelMy: string; icon: string }
> = {
  hat: { label: 'Hat', labelMy: 'ဦးထုပ်', icon: '👒' },
  tshirt: { label: 'T-Shirt', labelMy: 'တီရှပ်', icon: '👕' },
  suit: { label: 'Suit', labelMy: 'ဝတ်စုံအပြည့်', icon: '👗' },
  pants: { label: 'Pants', labelMy: 'ဘောင်းဘီ', icon: '👖' },
  shoes: { label: 'Shoes', labelMy: 'ဖိနပ်', icon: '👞' },
  accessory: { label: 'Accessory', labelMy: 'အလှဆင်', icon: '👜' },
};

/**
 * Aunty Gyi Boutique Expanded Catalog (28 items across 6 categories).
 * Preserves all 12 original starter items, IDs, slots, and gold prices intact.
 */
export const AUNTY_GYI_CATALOG: readonly ClothingItemDefinition[] = [
  // 1. Suits (5 items)
  {
    itemId: 'suit_noble_coat',
    displayName: 'City Heritage Coat',
    displayNameMy: 'မြို့တော်ကုတ်ဝတ်စုံ',
    description: 'ရွှေကြယ်သီးနှင့် နက်ပြာရောင် ခမ်းနားသည့် ဂျာကင်ဝတ်စုံအပြည့်',
    category: 'suits',
    applicableGender: 'male',
    goldPrice: 90,
    icon: '🧥',
    spriteRef: 'cloth_suit_noble_coat',
    equipmentSlot: 'suit',
  },
  {
    itemId: 'suit_rose_dress',
    displayName: 'Rose Boutique Gown',
    displayNameMy: 'နှင်းဆီပွဲတက်ဂါဝန်',
    description: 'ခရမ်းနု-ပန်းရောင် ဖဲကြိုးပါ သပ်ရပ်လှပသော ဂါဝန်ရှည်',
    category: 'suits',
    applicableGender: 'female',
    goldPrice: 90,
    icon: '👗',
    spriteRef: 'cloth_suit_rose_dress',
    equipmentSlot: 'suit',
  },
  {
    itemId: 'suit_emerald_blazer',
    displayName: 'Emerald Town Blazer',
    displayNameMy: 'မြစိမ်းမြို့တော်ဘလေဇာ',
    description: 'ခေတ်မီသပ်ရပ်သော မြစိမ်းရောင် ကုတ်အင်္ကျီနှင့် ဘောင်းဘီဝတ်စုံ',
    category: 'suits',
    applicableGender: 'both',
    goldPrice: 105,
    icon: '🧥',
    spriteRef: 'cloth_suit_emerald_blazer',
    equipmentSlot: 'suit',
  },
  {
    itemId: 'suit_sunflower_sundress',
    displayName: 'Sunflower Meadow Dress',
    displayNameMy: 'နေကြာဥယျာဉ်ဂါဝန်',
    description: 'နွေဦးနေရောင်နှင့် လိုက်ဖက်သော အဝါရောင်ပန်းပွင့်ဂါဝန်လှလှ',
    category: 'suits',
    applicableGender: 'female',
    goldPrice: 85,
    icon: '🌻',
    spriteRef: 'cloth_suit_sunflower_sundress',
    equipmentSlot: 'suit',
  },
  {
    itemId: 'suit_autumn_trench',
    displayName: 'Autumn Traveler Trench',
    displayNameMy: 'ခရီးသွားကုတ်ရှည်ဝတ်စုံ',
    description: 'သားရေခါးပတ်ပါ နွေးထွေးကျော့ရှင်းသည့် ကာကီရောင် ကုတ်ရှည်',
    category: 'suits',
    applicableGender: 'both',
    goldPrice: 115,
    icon: '🧥',
    spriteRef: 'cloth_suit_autumn_trench',
    equipmentSlot: 'suit',
  },

  // 2. Hats (5 items)
  {
    itemId: 'hat_straw_sun',
    displayName: 'Straw Sun Hat',
    displayNameMy: 'ကောက်ရိုးနေကာဦးထုပ်',
    description: 'ဖဲပြားနီလေးပါဝင်သော ပေါ့ပါးအေးမြသည့် ကောက်ရိုးဦးထုပ်',
    category: 'hats',
    applicableGender: 'both',
    goldPrice: 35,
    icon: '👒',
    spriteRef: 'cloth_hat_straw_sun',
    equipmentSlot: 'hat',
  },
  {
    itemId: 'hat_plum_beret',
    displayName: 'Boutique Plum Beret',
    displayNameMy: 'ခရမ်းရောင်ဘယ်ရက်ဦးထုပ်',
    description: 'မြို့လယ်ဖက်ရှင်ဆန်ဆန် ခရမ်းနုရောင် ဘယ်ရက်ဦးထုပ်',
    category: 'hats',
    applicableGender: 'both',
    goldPrice: 45,
    icon: '🧢',
    spriteRef: 'cloth_hat_plum_beret',
    equipmentSlot: 'hat',
  },
  {
    itemId: 'hat_moss_flatcap',
    displayName: 'Forest Moss Flatcap',
    displayNameMy: 'သံလွင်စိမ်းဦးထုပ်ပြား',
    description: 'သိုးမွှေးသား နူးညံ့သည့် ဂန္ထဝင် အစိမ်းရင့် Flatcap ဦးထုပ်',
    category: 'hats',
    applicableGender: 'both',
    goldPrice: 42,
    icon: '🧢',
    spriteRef: 'cloth_hat_moss_flatcap',
    equipmentSlot: 'hat',
  },
  {
    itemId: 'hat_cream_beanie',
    displayName: 'Cream Knit Beanie',
    displayNameMy: 'နို့နှစ်ရောင်သိုးမွှေးဦးထုပ်',
    description: 'ဆောင်းညအေးအေးများအတွက် နွေးထွေးနူးညံ့သော သိုးမွှေးဦးထုပ်',
    category: 'hats',
    applicableGender: 'both',
    goldPrice: 36,
    icon: '🧶',
    spriteRef: 'cloth_hat_cream_beanie',
    equipmentSlot: 'hat',
  },
  {
    itemId: 'hat_daisy_headband',
    displayName: 'Daisy Garden Ribbon',
    displayNameMy: 'ဒေစီပန်းဘီးကုတ်',
    description: 'ဒေစီပန်းဖြူပွင့်လေးများ စီချယ်ထားသော ဆံပင်အလှဆင်ဘီးကုတ်',
    category: 'hats',
    applicableGender: 'female',
    goldPrice: 38,
    icon: '🌼',
    spriteRef: 'cloth_hat_daisy_headband',
    equipmentSlot: 'hat',
  },

  // 3. Shoes (4 items)
  {
    itemId: 'shoes_leather_boots',
    displayName: 'Trail Leather Boots',
    displayNameMy: 'သားရေဘွတ်ဖိနပ်',
    description: 'တောတောင်နှင့် မြို့တွင်းလျှောက်လှမ်းရန် ခိုင်ခံ့သည့် သားရေညိုဖိနပ်',
    category: 'shoes',
    applicableGender: 'both',
    goldPrice: 30,
    icon: '🥾',
    spriteRef: 'cloth_shoes_leather_boots',
    equipmentSlot: 'shoes',
  },
  {
    itemId: 'shoes_sky_sneakers',
    displayName: 'Sky Canvas Sneakers',
    displayNameMy: 'မိုးပြာစနီကာဖိနပ်',
    description: 'အဖြူရောင်ခွာပါ သက်တောင့်သက်သာ မိုးပြာစနီကာဖိနပ်',
    category: 'shoes',
    applicableGender: 'both',
    goldPrice: 40,
    icon: '👟',
    spriteRef: 'cloth_shoes_sky_sneakers',
    equipmentSlot: 'shoes',
  },
  {
    itemId: 'shoes_espresso_loafers',
    displayName: 'Espresso Penny Loafers',
    displayNameMy: 'ကော်ဖီရောင်ရှူးဖိနပ်',
    description: 'သပ်ရပ်ခမ်းနားသော အညိုရင့် သားရေ Loafer ဖိနပ်',
    category: 'shoes',
    applicableGender: 'both',
    goldPrice: 44,
    icon: '👞',
    spriteRef: 'cloth_shoes_espresso_loafers',
    equipmentSlot: 'shoes',
  },
  {
    itemId: 'shoes_ivory_maryjanes',
    displayName: 'Ivory Blossom Flats',
    displayNameMy: 'ဆင်စွယ်ရောင်ပွဲတက်ဖိနပ်',
    description: 'ပုလဲသီးကြိုးလေးပါ ချစ်စဖွယ် ဆင်စွယ်ရောင် ဖိနပ်ပါး',
    category: 'shoes',
    applicableGender: 'female',
    goldPrice: 42,
    icon: '🩰',
    spriteRef: 'cloth_shoes_ivory_maryjanes',
    equipmentSlot: 'shoes',
  },

  // 4. T-Shirts (5 items)
  {
    itemId: 'tshirt_coral_sunset',
    displayName: 'Coral Sunset Tee',
    displayNameMy: 'သန္တာရောင်တီရှပ်',
    description: 'နေဝင်ဆည်းဆာအရောင် နွေးထွေးတောက်ပသည့် ချည်သားတီရှပ်',
    category: 'tshirts',
    applicableGender: 'both',
    goldPrice: 25,
    icon: '👕',
    spriteRef: 'cloth_tshirt_coral_sunset',
    equipmentSlot: 'tshirt',
  },
  {
    itemId: 'tshirt_mint_breeze',
    displayName: 'Mint Breeze Tee',
    displayNameMy: 'စိမ်းနုရောင်တီရှပ်',
    description: 'လန်းဆန်းစေသော စိမ်းပြာနုရောင် ပေါ့ပါးတီရှပ်',
    category: 'tshirts',
    applicableGender: 'both',
    goldPrice: 32,
    icon: '👚',
    spriteRef: 'cloth_tshirt_mint_breeze',
    equipmentSlot: 'tshirt',
  },
  {
    itemId: 'tshirt_cream_cardigan',
    displayName: 'Cream Knit Cardigan',
    displayNameMy: 'မလိုင်ရောင်ကာဒီဂန်',
    description: 'အတွင်းအင်္ကျီနှင့် တွဲဝတ်ရန် နူးညံ့သော ဆွယ်တာကာဒီဂန်',
    category: 'tshirts',
    applicableGender: 'both',
    goldPrice: 48,
    icon: '🧶',
    spriteRef: 'cloth_tshirt_cream_cardigan',
    equipmentSlot: 'tshirt',
  },
  {
    itemId: 'tshirt_indigo_workshirt',
    displayName: 'Indigo Field Shirt',
    displayNameMy: 'မဲနယ်ရောင်ရှပ်အင်္ကျီ',
    description: 'လက်ခေါက်တင်ထားသော သပ်ရပ်သည့် ချည်သားအိတ်ကပ်ရှပ်',
    category: 'tshirts',
    applicableGender: 'both',
    goldPrice: 40,
    icon: '👔',
    spriteRef: 'cloth_tshirt_indigo_workshirt',
    equipmentSlot: 'tshirt',
  },
  {
    itemId: 'tshirt_blossom_blouse',
    displayName: 'Cherry Blossom Blouse',
    displayNameMy: 'ချယ်ရီပန်းဘလောက်စ်',
    description: 'လည်စည်းဖဲပြားပါ ပန်းနုရောင် ချယ်ရီဘလောက်စ်အင်္ကျီ',
    category: 'tshirts',
    applicableGender: 'female',
    goldPrice: 45,
    icon: '👚',
    spriteRef: 'cloth_tshirt_blossom_blouse',
    equipmentSlot: 'tshirt',
  },

  // 5. Pants (5 items)
  {
    itemId: 'pants_classic_denim',
    displayName: 'Classic Denim Jeans',
    displayNameMy: 'ဂျင်းဘောင်းဘီရှည်',
    description: 'နေ့စဉ်ဝတ်ဆင်ရန် သပ်ရပ်ခိုင်ခံ့သော နက်ပြာဂျင်းဘောင်းဘီ',
    category: 'pants',
    applicableGender: 'both',
    goldPrice: 30,
    icon: '👖',
    spriteRef: 'cloth_pants_classic_denim',
    equipmentSlot: 'pants',
  },
  {
    itemId: 'pants_olive_chino',
    displayName: 'Olive Meadow Pants',
    displayNameMy: 'သံလွင်ရောင်ဘောင်းဘီ',
    description: 'သဘာဝမြက်ခင်းစိမ်းနှင့် လိုက်ဖက်သော သံလွင်ရောင်ဘောင်းဘီ',
    category: 'pants',
    applicableGender: 'both',
    goldPrice: 38,
    icon: '🩳',
    spriteRef: 'cloth_pants_olive_chino',
    equipmentSlot: 'pants',
  },
  {
    itemId: 'pants_charcoal_slacks',
    displayName: 'Charcoal City Slacks',
    displayNameMy: 'မီးခိုးရင့်ဘောင်းဘီရှည်',
    description: 'ဘလေဇာနှင့် ရှပ်အင်္ကျီများနှင့် တွဲဖက်ဝတ်ဆင်ရန် စမတ်ကျသောဘောင်းဘီ',
    category: 'pants',
    applicableGender: 'both',
    goldPrice: 44,
    icon: '👖',
    spriteRef: 'cloth_pants_charcoal_slacks',
    equipmentSlot: 'pants',
  },
  {
    itemId: 'pants_khaki_shorts',
    displayName: 'Summer Khaki Shorts',
    displayNameMy: 'ကာကီဘောင်းဘီတို',
    description: 'နွေရာသီခရီးထွက်ရန် ပေါ့ပါးအေးမြသော ဒူးဖုံးဘောင်းဘီတို',
    category: 'pants',
    applicableGender: 'both',
    goldPrice: 34,
    icon: '🩳',
    spriteRef: 'cloth_pants_khaki_shorts',
    equipmentSlot: 'pants',
  },
  {
    itemId: 'pants_pleated_skirt',
    displayName: 'Navy Pleated Skirt',
    displayNameMy: 'နက်ပြာရောင်အတွန့်စကတ်',
    description: 'ခါးစည်းသပ်ရပ်ပြီး အတွန့်လှလှပါဝင်သော နက်ပြာရောင်စကတ်',
    category: 'pants',
    applicableGender: 'female',
    goldPrice: 42,
    icon: '👗',
    spriteRef: 'cloth_pants_pleated_skirt',
    equipmentSlot: 'pants',
  },

  // 6. Accessories (4 items)
  {
    itemId: 'acc_crimson_scarf',
    displayName: 'Cozy Crimson Scarf',
    displayNameMy: 'ပဝါနီလေး',
    description: 'လည်ပင်းတွင် နွေးထွေးလှပစွာ ပတ်နိုင်သည့် ကြက်သွေးရောင်ပဝါ',
    category: 'accessories',
    applicableGender: 'both',
    goldPrice: 28,
    icon: '🧣',
    spriteRef: 'cloth_acc_crimson_scarf',
    equipmentSlot: 'accessory',
  },
  {
    itemId: 'acc_satchel_bag',
    displayName: 'Boutique Satchel',
    displayNameMy: 'သားရေလွယ်အိတ်',
    description: 'ရွှေကွင်းပါ ခရီးဆောင်သားရေလွယ်အိတ်လှလှ',
    category: 'accessories',
    applicableGender: 'both',
    goldPrice: 42,
    icon: '👜',
    spriteRef: 'cloth_acc_satchel_bag',
    equipmentSlot: 'accessory',
  },
  {
    itemId: 'acc_amber_backpack',
    displayName: 'Explorer Canvas Pack',
    displayNameMy: 'စွန့်စားသူကျောပိုးအိတ်',
    description: 'သားရေကြိုးပတ်ပါ တောတောင်ခရီးသွား ကျောပိုးအိတ်',
    category: 'accessories',
    applicableGender: 'both',
    goldPrice: 54,
    icon: '🎒',
    spriteRef: 'cloth_acc_amber_backpack',
    equipmentSlot: 'accessory',
  },
  {
    itemId: 'acc_floral_ribbon',
    displayName: 'Golden Bow Necktie',
    displayNameMy: 'ရွှေဖဲကြိုးလည်စည်း',
    description: 'ပွဲတက်ဝတ်စုံနှင့် တီရှပ်များတွင် အလှဆင်နိုင်သည့် ဖဲကြိုးလည်စည်း',
    category: 'accessories',
    applicableGender: 'both',
    goldPrice: 30,
    icon: '🎀',
    spriteRef: 'cloth_acc_floral_ribbon',
    equipmentSlot: 'accessory',
  },
] as const;

export const AUNTY_GYI_CATALOG_MAP: Record<string, ClothingItemDefinition> = Object.fromEntries(
  AUNTY_GYI_CATALOG.map((item) => [item.itemId, item])
);

export function getClothingItemById(itemId: string | null | undefined): ClothingItemDefinition | undefined {
  if (!itemId || typeof itemId !== 'string') return undefined;
  return AUNTY_GYI_CATALOG_MAP[itemId];
}

export const CRAFTING_STATION_LOCATION = {
  id: 'craft_station',
  name: 'လက်မှုလုပ်ငန်းခုံ (Crafting Station)',
  tileX: 33,
  tileY: 25,
  interactionRange: 2.05,
};

export const LOWER_FOREST_POND_CONFIG = {
  id: 'lower_forest_pond',
  name: 'တောင်ဘက်တောအုပ်ရေကန် (Lower Forest Pond)',
  centerX: 11,
  centerY: 98,
  radiusX: 6.2,
  radiusY: 4.4,
} as const;

export const WEST_LAGOON_CONFIG = {
  id: 'west_sunset_lagoon',
  name: 'နေဝင်ဆည်းဆာ ရေအိုင် (West Sunset Lagoon)',
  centerX: -43,
  centerY: 64,
  radiusX: 7.4,
  radiusY: 5.8,
} as const;

export const SW_GLADE_POND_CONFIG = {
  id: 'sw_glade_pond',
  name: 'အနောက်တောင် ရေကြည်အိုင် (Southwest Glade Pond)',
  centerX: -38,
  centerY: 132,
  radiusX: 5.8,
  radiusY: 4.4,
} as const;

export const SOUTH_MEADOW_POND_CONFIG = {
  id: 'south_meadow_pond',
  name: 'တောင်ဘက် မြက်ခင်းရေကန် (South Meadow Pond)',
  centerX: 20,
  centerY: 156,
  radiusX: 7.0,
  radiusY: 5.0,
} as const;

export interface MushroomCatalogEntry {
  id: ItemId;
  name: string;
  nightOnly: boolean;
  underForestTree: boolean;
  sellPrice: number;
  respawnSeconds: number;
  maxActiveNodes: number;
}

export const MUSHROOM_CATALOG: readonly MushroomCatalogEntry[] = [
  {
    id: 'night_mushroom',
    name: 'ညမှိုထူး (Moonlight Night Mushroom)',
    nightOnly: true,
    underForestTree: true,
    sellPrice: 35,
    respawnSeconds: 45,
    maxActiveNodes: 16,
  },
] as const;

export function getResourceSourceHintMy(itemId: ItemId): string {
  switch (itemId) {
    case 'wood':
      return 'သစ်ပင်ခုတ်ယူရန် (Axe)';
    case 'stone':
      return 'ကျောက်တုံးခွဲရန် (Pickaxe)';
    case 'fiber':
      return 'ခြုံပုတ်/မြက်ရိတ်ရန် (Scythe)';
    case 'meat':
      return 'တောယုန်/သမင် အမဲလိုက်ရန်';
    case 'boar_meat':
      return 'တောအုပ်ထဲရှိ တောဝက် (Wild Boar) အမဲလိုက်ရန်';
    case 'leopard_meat':
      return 'တောနက်နှင့် တောင်ခြေရှိ ကျားသစ် (Leopard) အမဲလိုက်ရန်';
    case 'crocodile_hide':
      return 'မှန်ကြည်ရေကန် သို့ တောင်ဘက်တောအုပ်ရေကန်ရှိ မိချောင်းကို လှံဖြင့် အမဲလိုက်ရန်';
    case 'night_mushroom':
      return 'ညအချိန် တောအုပ်သစ်ပင်အောက်တွင်သာ ခူးဆွတ်နိုင်သည် (ဖန်တီး၍မရပါ)';
    case 'hunting_spear':
      return 'ဆိုင်တွင် 400🪙 ဖြင့် ဝယ်ယူရန် သို့ လက်မှုခုံတွင် ဖန်တီးရန်';
    case 'fish':
      return 'ရေကန်/တံတားတွင် ငါးမျှားရန်';
    default:
      return 'သယံဇာတစုဆောင်းရန်';
  }
}

export const ANIMAL_SPECIES: Record<AnimalKind, AnimalSpeciesConfig> = {
  rabbit: {
    id: 'rabbit',
    label: 'တောယုန် (Wild Rabbit)',
    textureKey: 'res_animal_rabbit',
    yieldItem: 'meat',
    futureMeatItem: 'rabbit_meat',
    scale: 0.78,
    originY: 0.83,
  },
  deer: {
    id: 'deer',
    label: 'တောသမင် (Wild Deer)',
    textureKey: 'res_animal_deer',
    yieldItem: 'meat',
    futureMeatItem: 'venison',
    scale: 1,
    originY: 0.88,
  },
};

/**
 * Step 53 Unlock (Server-Authoritative Ready):
 * Now that Durable Object authoritative Gold & Inventory Ledgers (`verifiedGoldUids`,
 * `verifiedInventoryUids`) and Firestore client-write rules lockdown are in place,
 * Farm Plot purchases (5,000 - 12,000 Gold) are unlocked and enforced strictly on the server DO.
 */
export const FARM_PLOT_PURCHASES_LOCKED = false;
export const FARM_PLOT_PURCHASE_LOCK_REASON =
  'Gold Ledger လုံခြုံရေး (Firestore Client Write Lock နှင့် Server Inventory Verification) အပြီးသတ် မပြင်ဆင်ရသေးမီ မြေကွက်အသစ် ဝယ်ယူမှုကို ယာယီပိတ်ထားပါသည်';

export const FARM_PLOTS: FarmPlotDefinition[] = [
  {
    id: 'farm_plot_1',
    zoneId: 'farm_district',
    bounds: { minX: 45, minY: 76, maxX: 52, maxY: 81 },
    gateTile: { x: 48, y: 76, side: 'north' },
    signTile: { x: 47, y: 75 },
    tileCount: 48,
    purchasePrice: 12000,
    purchasedByDefault: false,
    label: 'စိုက်ပျိုးမြေကွက် ၁ (West Plot)',
  },
  {
    id: 'farm_plot_2',
    zoneId: 'farm_district',
    bounds: { minX: 45, minY: 87, maxX: 52, maxY: 92 },
    gateTile: { x: 48, y: 87, side: 'north' },
    signTile: { x: 47, y: 86 },
    tileCount: 48,
    purchasePrice: 12000,
    purchasedByDefault: false,
    label: 'စိုက်ပျိုးမြေကွက် ၂ (South Plot)',
  },
  {
    id: 'farm_plot_3',
    zoneId: 'farm_district',
    bounds: { minX: 58, minY: 73, maxX: 64, maxY: 77 },
    gateTile: { x: 58, y: 75, side: 'west' },
    signTile: { x: 57, y: 74 },
    tileCount: 35,
    purchasePrice: 10000,
    purchasedByDefault: false,
    label: 'စိုက်ပျိုးမြေကွက် ၃ (River North Plot)',
  },
  {
    id: 'farm_plot_4',
    zoneId: 'farm_district',
    bounds: { minX: 58, minY: 79, maxX: 63, maxY: 82 },
    gateTile: { x: 58, y: 80, side: 'west' },
    signTile: { x: 57, y: 81 },
    tileCount: 24,
    purchasePrice: 5000,
    purchasedByDefault: false,
    label: 'စိုက်ပျိုးမြေကွက် ၄ (River South Plot)',
  },
  {
    id: 'farm_plot_5',
    zoneId: 'farm_district',
    bounds: { minX: 72, minY: 72, maxX: 77, maxY: 76 },
    gateTile: { x: 72, y: 74, side: 'west' },
    signTile: { x: 71, y: 73 },
    tileCount: 30,
    purchasePrice: 8000,
    purchasedByDefault: false,
    label: 'စိုက်ပျိုးမြေကွက် ၅ (East Riverbank Plot)',
  },
];

export const ITEMS: Record<ItemId, ItemDefinition> = {
  wood: {
    id: 'wood',
    name: 'သစ်သား (Timber)',
    category: 'resource',
    description: 'သစ်ပင်များမှ ခုတ်ယူရရှိသော ခိုင်ခံ့သည့် သစ်လုံးများ။ အဆောက်အအုံနှင့် မီးဖိုဆောက်လုပ်ရာတွင် သုံးသည်။',
    icon: '🪵',
    sellPrice: 2,
    buyPrice: 4,
    maxStack: 999,
  },
  stone: {
    id: 'stone',
    name: 'ကျောက်တုံး (Stone)',
    category: 'resource',
    description: 'ကျောက်ဆောင်များမှ တူးဖော်ရရှိသော ကျောက်တုံး။ ခိုင်ခံ့သော အုတ်မြစ်နှင့် မီးဖိုများအတွက် သုံးသည်။',
    icon: '🪨',
    sellPrice: 3,
    buyPrice: 6,
    maxStack: 999,
  },
  fiber: {
    id: 'fiber',
    name: 'အမျှင် (Plant Fiber)',
    category: 'resource',
    description: 'ခြုံပုတ်များမှ ရရှိသော သဘာဝအပင်မျှင်။ ကြိုးနှင့် ခြံစည်းရိုးများ ပြုလုပ်ရာတွင် သုံးသည်။',
    icon: '🌾',
    sellPrice: 1,
    buyPrice: 3,
    maxStack: 999,
  },
  meat: {
    id: 'meat',
    name: 'အသားစိမ်း (Raw Meat)',
    category: 'food',
    description: 'တောရိုင်းတိရစ္ဆာန်များမှ ရရှိသော အသား။ မီးဖိုတွင် ချက်ပြုတ်စားသောက်နိုင်သည်။',
    icon: '🥩',
    sellPrice: 5,
    buyPrice: 10,
    maxStack: 99,
  },
  fish: {
    id: 'fish',
    name: 'ငါးလတ် (Fresh Fish)',
    category: 'food',
    description: 'ရေကန်နှင့် မြစ်ထဲမှ မျှားယူရရှိသော ငါး။ မီးဖိုတွင် ကင်စားနိုင်သည်။',
    icon: '🐟',
    sellPrice: 6,
    buyPrice: 12,
    maxStack: 99,
  },
  cooked_meat: {
    id: 'cooked_meat',
    name: 'အသားကင် (Roasted Steak)',
    category: 'food',
    description: 'မီးဖိုပေါ်တွင် မွှေးကြိုင်စွာ ကင်ထားသော အသား။',
    icon: '🍖',
    sellPrice: 12,
    buyPrice: 20,
    maxStack: 99,
  },
  grilled_fish: {
    id: 'grilled_fish',
    name: 'ငါးကင် (Grilled Fish)',
    category: 'food',
    description: 'မီးကျီးခဲပေါ်တွင် ရွှေဝါရောင်သန်းအောင် ကင်ထားသော ငါးကင်။',
    icon: '🍱',
    sellPrice: 15,
    buyPrice: 25,
    maxStack: 99,
  },
  boar_meat: {
    id: 'boar_meat',
    name: 'တောဝက်သား (Wild Boar Meat)',
    category: 'food',
    description: 'တောအုပ်ထဲရှိ တောဝက်များထံမှ ရရှိသော အသား။ ဆိုင်တွင် ရောင်းချ၍ ရွှေရနိုင်သည်။',
    icon: '🥓',
    sellPrice: 12,
    maxStack: 99,
  },
  leopard_meat: {
    id: 'leopard_meat',
    name: 'ကျားသစ်သား (Leopard Meat)',
    category: 'food',
    description: 'တောနက်နှင့် တောင်ခြေရှိ ကျားသစ်များထံမှ ရရှိသော ရှားပါးအသား။',
    icon: '🍗',
    sellPrice: 18,
    maxStack: 99,
  },
  crocodile_hide: {
    id: 'crocodile_hide',
    name: 'မိချောင်းသားရေ (Crocodile Hide)',
    category: 'resource',
    description: 'မိချောင်းများကို အမဲလိုက်ခြင်းဖြင့်သာ ရရှိသော ခိုင်ခံ့သည့် သားရေ။ ဆိုင်တွင် 25🪙 ဖြင့် ရောင်းချနိုင်သည်။',
    icon: '🐊',
    sellPrice: 25,
    maxStack: 99,
  },
  night_mushroom: {
    id: 'night_mushroom',
    name: 'ညမှိုထူး (Night Mushroom)',
    category: 'resource',
    description: 'ညအချိန် တောအုပ်သစ်ပင်အောက်တွင်သာ ပေါက်ရောက်သော အလင်းဖျော့ညမှို။ ဖန်တီး၍မရဘဲ ဆိုင်တွင် ဈေးကောင်း (35🪙) ဖြင့် ရောင်းချနိုင်သည်။',
    icon: '🍄',
    sellPrice: 35,
    maxStack: 99,
  },
  axe_basic: {
    id: 'axe_basic',
    name: 'ပုဆိန် (Basic Axe)',
    category: 'tool',
    description: 'အခြေခံ သစ်ခုတ်ကိရိယာ။ သစ်ပင်များကို လျင်မြန်စွာ ခုတ်ယူနိုင်သည် (ရောင်းချ/စွန့်ပစ်၍မရပါ)။',
    icon: '🪓',
    sellPrice: 0,
    maxStack: 1,
    isStarterTool: true,
  },
  pickaxe_basic: {
    id: 'pickaxe_basic',
    name: 'ပေါက်တူး (Basic Pickaxe)',
    category: 'tool',
    description: 'အခြေခံ ကျောက်တူးကိရိယာ။ ကျောက်တုံးများကို လွယ်ကူစွာ ခွဲထုတ်နိုင်သည် (ရောင်းချ/စွန့်ပစ်၍မရပါ)။',
    icon: '⛏️',
    sellPrice: 0,
    maxStack: 1,
    isStarterTool: true,
  },
  scythe_basic: {
    id: 'scythe_basic',
    name: 'တံစဉ် (Basic Scythe)',
    category: 'tool',
    description: 'အခြေခံ မြက်/ခြုံရှင်းကိရိယာ။ ခြုံပုတ်နှင့် အပင်မျှင်များကို လျင်မြန်စွာ ရိတ်သိမ်းနိုင်သည် (ရောင်းချ/စွန့်ပစ်၍မရပါ)။',
    icon: '🗡️',
    sellPrice: 0,
    maxStack: 1,
    isStarterTool: true,
  },
  rod_basic: {
    id: 'rod_basic',
    name: 'ငါးမျှားတံ (Fishing Rod)',
    category: 'tool',
    description: 'ရေကန်နှင့် မြစ်ကမ်းမှ ငါးမျှားနိုင်သော ငါးမျှားတံ။ မြို့လယ်ဆိုင်တွင် ဝယ်ယူ သို့မဟုတ် ဖန်တီးနိုင်သည်။',
    icon: '🎣',
    sellPrice: 10,
    buyPrice: 25,
    maxStack: 1,
  },
  hunting_spear: {
    id: 'hunting_spear',
    name: 'မိချောင်းထိုးလှံ (Hunting Spear)',
    category: 'tool',
    description: 'မိချောင်း (34 DMG · ၃ ချက်) နှင့် တောရိုင်းတိရစ္ဆာန်များကို အမဲလိုက်ရန် အထူးလှံရှည်။ ဆိုင်တွင် 400🪙 ဖြင့် ဝယ်ယူ သို့မဟုတ် လက်မှုခုံ [33,25] တွင် သယံဇာတ ၅၀ ဖြင့် ဖန်တီးနိုင်သည်။',
    icon: '🔱',
    sellPrice: 150,
    buyPrice: 400,
    maxStack: 1,
  },
  fence_wood: {
    id: 'fence_wood',
    name: 'သစ်သားခြံစည်းရိုး (Fence)',
    category: 'building',
    description: 'အိမ်ခြံဝင်းကို သပ်ရပ်စွာ ကာရံနိုင်သော ၁×၁ သစ်သားခြံစည်းရိုး။',
    icon: '🪵',
    sellPrice: 3,
    buyPrice: 8,
    maxStack: 99,
  },
  fence_gate: {
    id: 'fence_gate',
    name: 'ခြံစည်းရိုးတံခါး (Fence Gate)',
    category: 'building',
    description: 'ခြံစည်းရိုးတန်းနှင့် အလိုအလျောက် ချိတ်ဆက်ပြီး [E] ဖြင့် ဖွင့်/ပိတ် ဖြတ်သန်းနိုင်သော သစ်သားတံခါး (၁×၁)။',
    icon: '🚪',
    sellPrice: 6,
    buyPrice: 16,
    maxStack: 99,
  },
  fence_gate_tall: {
    id: 'fence_gate_tall',
    name: 'သစ်သားတံခါးမြင့် (Tall Wooden Gate)',
    category: 'building',
    description: 'ခြံစည်းရိုးတန်းနှင့် ချိတ်ဆက်၍ [E] ဖြင့် ဖွင့်/ပိတ်နိုင်သော အမိုးခုံးသစ်သားတံခါးမြင့် (၁×၁)။',
    icon: '🪵',
    sellPrice: 11,
    buyPrice: 24,
    maxStack: 99,
  },
  fence_gate_double: {
    id: 'fence_gate_double',
    name: 'နှစ်ချပ်သစ်သားတံခါး (Rustic Double Gate)',
    category: 'building',
    description: 'ခြံဝင်းအဝင်တွင် နှစ်ခြမ်းဖွင့်နိုင်သော ကျေးလက်စတိုင် သစ်သားတံခါးကြီး (၁×၁)။',
    icon: '🚪',
    sellPrice: 15,
    buyPrice: 32,
    maxStack: 99,
  },
  fence_gate_decorative: {
    id: 'fence_gate_decorative',
    name: 'ပန်းကနုတ်တံခါး (Decorative Wooden Gate)',
    category: 'building',
    description: 'ဥယျာဉ်ခြံစည်းရိုးနှင့် လိုက်ဖက်သော အလှပန်းကနုတ်ပါ သစ်သားတံခါး (၁×၁)။',
    icon: '🌿',
    sellPrice: 13,
    buyPrice: 28,
    maxStack: 99,
  },
  fence_gate_heavy: {
    id: 'fence_gate_heavy',
    name: 'လယ်ယာခြံတံခါးကြီး (Heavy Farm Gate)',
    category: 'building',
    description: 'သံမဏိကွင်းနှင့် သစ်သားထူဖြင့် ခိုင်ခံ့စွာ ပြုလုပ်ထားသော လယ်ယာခြံတံခါး (၁×၁)။',
    icon: '🛡️',
    sellPrice: 17,
    buyPrice: 36,
    maxStack: 99,
  },
  fence_gate_post: {
    id: 'fence_gate_post',
    name: 'ခြံတံခါးတိုင် (Gate Post)',
    category: 'building',
    description: 'ခြံစည်းရိုးတံခါးဘေးတွင် ခိုင်ခံ့စွာ စိုက်ထူနိုင်သော မီးအိမ်ပါ တံခါးတိုင် (၁×၁)။',
    icon: '🪵',
    sellPrice: 4,
    buyPrice: 10,
    maxStack: 99,
  },
  fence_corner_post: {
    id: 'fence_corner_post',
    name: 'ခြံထောင့်တိုင် (Corner Post)',
    category: 'building',
    description: 'ခြံစည်းရိုး ထောင့်ချိုးများတွင် စိုက်ထူနိုင်ပြီး မီးအိမ် ၁ ခုနှင့် တစ်ကွက်တည်း ပေါင်းစပ်တပ်ဆင်နိုင်သော ထောင့်တိုင် (၁×၁)။',
    icon: '🧱',
    sellPrice: 5,
    buyPrice: 12,
    maxStack: 99,
  },
  house_small: {
    id: 'house_small',
    name: 'သစ်သားအိမ်ငယ် (Cottage)',
    category: 'building',
    description: 'နွေးထွေးသော ၂×၂ သစ်သားအိမ်ငယ်။',
    icon: '🏡',
    sellPrice: 50,
    buyPrice: 120,
    maxStack: 10,
  },
  house_medium: {
    id: 'house_medium',
    name: 'နှစ်ထပ်အိမ် (Manor)',
    category: 'building',
    description: 'ကျယ်ဝန်းသော ၃×၂ နှစ်ထပ်သစ်သားနှင့် ကျောက်သားစပ် လူနေအိမ်။',
    icon: '🏘️',
    sellPrice: 95,
    buyPrice: 220,
    maxStack: 10,
  },
  house_large: {
    id: 'house_large',
    name: 'စံအိမ်ကြီး (Grand Villa)',
    category: 'building',
    description: 'ခမ်းနားထည်ဝါသော ၃×၃ ဥယျာဉ်စံအိမ်ကြီး။',
    icon: '🏰',
    sellPrice: 160,
    buyPrice: 360,
    maxStack: 10,
  },
  campfire: {
    id: 'campfire',
    name: 'မီးဖို (Campfire)',
    category: 'building',
    description: 'အသား/ငါး ကင်ရန်နှင့် ညအခါ အနွေးဓာတ်ရရှိစေရန် ၁×၁ ကျောက်စီမီးဖို။',
    icon: '🔥',
    sellPrice: 8,
    buyPrice: 18,
    maxStack: 20,
  },
  storage_box: {
    id: 'storage_box',
    name: 'သိုလှောင်သေတ္တာ (Chest)',
    category: 'building',
    description: 'ပိုလျှံသော ပစ္စည်းများ သိမ်းဆည်းနိုင်သည့် ၁×၁ သစ်သားသေတ္တာ။',
    icon: '📦',
    sellPrice: 15,
    buyPrice: 35,
    maxStack: 20,
  },
  lantern: {
    id: 'lantern',
    name: 'မီးအိမ်တိုင် (Lantern)',
    category: 'building',
    description: 'ညအခါ ရွှေဝါရောင် အလင်းရောင်ပေးသည့် ၁×၁ မီးအိမ်တိုင် (ခြံထောင့်တိုင်ပေါ်တွင်လည်း ပေါင်းစပ်တပ်ဆင်နိုင်သည်)။',
    icon: '🏮',
    sellPrice: 12,
    buyPrice: 30,
    maxStack: 20,
  },
  lamp_tall_wood: {
    id: 'lamp_tall_wood',
    name: 'သစ်သားမီးတိုင်မြင့် (Tall Wooden Post Lamp)',
    category: 'building',
    description: 'ညအခါ အိမ်ခြံဝင်းနှင့် လမ်းဘေးကို နွေးထွေးစွာ လင်းပေးသော မီးတိုင်မြင့် (ခြံထောင့်တိုင်ပေါ် ပေါင်းစပ်နိုင်သည်)။',
    icon: '🕯️',
    sellPrice: 18,
    buyPrice: 38,
    maxStack: 20,
  },
  lamp_rustic_farm: {
    id: 'lamp_rustic_farm',
    name: 'ကျေးလက်လယ်ယာမီးအိမ် (Rustic Farm Lantern)',
    category: 'building',
    description: 'ကြေးနီအမိုးပါ ကျေးလက်မီးအိမ်တိုင်။ မိမိခြံထောင့်တိုင်ပေါ်တွင်လည်း တိုက်ရိုက်တပ်ဆင်နိုင်သည်။',
    icon: '🏮',
    sellPrice: 16,
    buyPrice: 34,
    maxStack: 20,
  },
  lamp_garden: {
    id: 'lamp_garden',
    name: 'ဥယျာဉ်မီးတိုင် (Garden Lamp Post)',
    category: 'building',
    description: 'ပန်းခင်းနှင့် ဥယျာဉ်လမ်းကြားအတွက် လှပသော မီးတိုင် (ခြံထောင့်တိုင်ပေါ် ပေါင်းစပ်နိုင်သည်)။',
    icon: '✨',
    sellPrice: 20,
    buyPrice: 42,
    maxStack: 20,
  },
  lamp_stone_wood: {
    id: 'lamp_stone_wood',
    name: 'ကျောက်သစ်သားမီးတိုင် (Stone & Wood Lantern)',
    category: 'building',
    description: 'ကျောက်အောက်ခြေနှင့် သစ်သားတိုင်တွဲ မီးအိမ်ကြီး (ခြံထောင့်တိုင်ပေါ် ပေါင်းစပ်နိုင်သည်)။',
    icon: '🪔',
    sellPrice: 21,
    buyPrice: 45,
    maxStack: 20,
  },
  lamp_fence_small: {
    id: 'lamp_fence_small',
    name: 'ခြံတိုင်တင်မီးအိမ်ငယ် (Fence Cap Lamp)',
    category: 'building',
    description: 'ခြံထောင့်တိုင်များပေါ်တွင် ဦးထုပ်သဖွယ် တပ်ဆင်ရန် သီးသန့်ဒီဇိုင်းထုတ်ထားသော မီးအိမ်ငယ် (၁×၁)။',
    icon: '💡',
    sellPrice: 10,
    buyPrice: 22,
    maxStack: 30,
  },
  decor_bench: {
    id: 'decor_bench',
    name: 'သစ်သားထိုင်ခုံ (Wooden Bench)',
    category: 'building',
    description: 'အိမ်ခြံဝင်းအပြင်တွင် အပန်းဖြေရန် ထားရှိနိုင်သော ၁×၁ သစ်သားထိုင်ခုံ။',
    icon: '🪑',
    sellPrice: 12,
    buyPrice: 28,
    maxStack: 20,
  },
  decor_stone_bench: {
    id: 'decor_stone_bench',
    name: 'ကျောက်ထိုင်ခုံ (Stone Garden Bench)',
    category: 'building',
    description: 'ဥယျာဉ်နှင့် ပန်းခင်းကြားတွင် ထားရှိရန် ခိုင်ခံ့သော ၁×၁ ကျောက်ထိုင်ခုံ။',
    icon: '🪨',
    sellPrice: 18,
    buyPrice: 38,
    maxStack: 20,
  },
  decor_wood_table: {
    id: 'decor_wood_table',
    name: 'ကျေးလက်သစ်သားစားပွဲ (Wooden Country Table)',
    category: 'building',
    description: 'ခြံဝင်းနှင့် စားသောက်နားနေခန်းအပြင်တွင် ထားရှိနိုင်သော သစ်သားစားပွဲ။',
    icon: '🪵',
    sellPrice: 19,
    buyPrice: 40,
    maxStack: 20,
  },
  decor_picnic_set: {
    id: 'decor_picnic_set',
    name: 'အပန်းဖြေစားပွဲနှင့်ထိုင်ခုံ (Picnic Set)',
    category: 'building',
    description: 'မိသားစုနှင့် မိတ်ဆွေများ နားနေနိုင်သော စားပွဲနှင့် ခုံတန်းတွဲ (၁×၁)။',
    icon: '🧺',
    sellPrice: 24,
    buyPrice: 52,
    maxStack: 20,
  },
  decor_flower_pot: {
    id: 'decor_flower_pot',
    name: 'ပန်းအိုးအလှ (Flower Pot)',
    category: 'building',
    description: 'အိမ်ရှေ့နှင့် ခြံဝင်းအလှဆင်ရန် ဖြတ်လျှောက်နိုင်သော ရောင်စုံပန်းအိုးငယ် (၁×၁)။',
    icon: '🪴',
    sellPrice: 7,
    buyPrice: 15,
    maxStack: 30,
  },
  decor_flowerbed: {
    id: 'decor_flowerbed',
    name: 'ပန်းခင်းငယ် (Flowerbed)',
    category: 'building',
    description: 'ခြံဝင်းထဲတွင် စိုက်ပျိုးအလှဆင်နိုင်သော ၁×၁ သစ်သားဘောင်ပန်းခင်း (ဖြတ်လျှောက်နိုင်သည်)။',
    icon: '🌷',
    sellPrice: 11,
    buyPrice: 24,
    maxStack: 30,
  },
  decor_flower_stand: {
    id: 'decor_flower_stand',
    name: 'ပန်းစင်အလှ (Flower Stand)',
    category: 'building',
    description: 'ပန်းမျိုးစုံ တင်ဆင်နိုင်သော ၁×၁ သစ်သားပန်းစင်။',
    icon: '💐',
    sellPrice: 14,
    buyPrice: 32,
    maxStack: 20,
  },
  decor_wildflower_patch: {
    id: 'decor_wildflower_patch',
    name: 'တောပန်းရောင်စုံခင်း (Wildflower Patch)',
    category: 'building',
    description: 'မြက်ခင်းပေါ်တွင် သဘာဝဆန်ဆန် ပေါက်ရောက်သော ဖြတ်လျှောက်နိုင်သည့် တောပန်းခင်း (၁×၁)။',
    icon: '🌼',
    sellPrice: 4,
    buyPrice: 8,
    maxStack: 50,
  },
  decor_colorful_flowers: {
    id: 'decor_colorful_flowers',
    name: 'ရောင်စုံပန်းပွင့်အုပ် (Colorful Flowers)',
    category: 'building',
    description: 'အဝါ၊ ပန်းရောင်၊ အပြာ ပန်းပွင့်များစုစည်းထားသော ဖြတ်လျှောက်နိုင်သည့် ပန်းအုပ် (၁×၁)။',
    icon: '🌸',
    sellPrice: 5,
    buyPrice: 12,
    maxStack: 50,
  },
  decor_rose_bush: {
    id: 'decor_rose_bush',
    name: 'နှင်းဆီပန်းပင် (Rose Bush)',
    category: 'building',
    description: 'အနီနှင့် ပန်းရောင်နှင်းဆီပွင့်များ ဝေဆာနေသော ဖြတ်လျှောက်နိုင်သည့် နှင်းဆီခြုံ (၁×၁)။',
    icon: '🌹',
    sellPrice: 8,
    buyPrice: 18,
    maxStack: 30,
  },
  decor_sunflower_cluster: {
    id: 'decor_sunflower_cluster',
    name: 'နေကြာပန်းစု (Sunflower Cluster)',
    category: 'building',
    description: 'နေရောင်အောက်တွင် တောက်ပသော ရွှေဝါရောင်နေကြာပန်းအုပ် (ဖြတ်လျှောက်နိုင်သည်)။',
    icon: '🌻',
    sellPrice: 7,
    buyPrice: 16,
    maxStack: 30,
  },
  decor_lavender_patch: {
    id: 'decor_lavender_patch',
    name: 'လာဗင်ဒါပန်းခင်း (Lavender Patch)',
    category: 'building',
    description: 'မွှေးပျံ့သော ခရမ်းရောင်လာဗင်ဒါပန်းခင်း (ဖြတ်လျှောက်နိုင်သည်)။',
    icon: '🪻',
    sellPrice: 7,
    buyPrice: 16,
    maxStack: 30,
  },
  decor_white_blossom: {
    id: 'decor_white_blossom',
    name: 'စံပယ်ပန်းဖြူခင်း (White Blossom Patch)',
    category: 'building',
    description: 'သန့်စင်ဖြူဖွေးသော ပန်းပွင့်အုပ်ငယ် (ဖြတ်လျှောက်နိုင်သည်)။',
    icon: '🤍',
    sellPrice: 6,
    buyPrice: 14,
    maxStack: 30,
  },
  decor_dense_flowers: {
    id: 'decor_dense_flowers',
    name: 'ပန်းဥယျာဉ်ကွက် (Dense Garden Flowers)',
    category: 'building',
    description: 'ပန်းမျိုးစုံ ထူထပ်စွာ ပွင့်ဖူးနေသော ဥယျာဉ်ပန်းကွက် (ဖြတ်လျှောက်နိုင်သည်)။',
    icon: '🌺',
    sellPrice: 10,
    buyPrice: 22,
    maxStack: 30,
  },
  decor_wood_flower_pot: {
    id: 'decor_wood_flower_pot',
    name: 'သစ်သားစည်ပန်းအိုး (Wooden Flower Planter Pot)',
    category: 'building',
    description: 'သစ်သားစည်ပိုင်းထဲတွင် ပန်းရောင်စုံ စိုက်ထားသော ဖြတ်လျှောက်နိုင်သည့် ပန်းအိုး။',
    icon: '🪴',
    sellPrice: 8,
    buyPrice: 18,
    maxStack: 30,
  },
  decor_stone_flower_pot: {
    id: 'decor_stone_flower_pot',
    name: 'ကျောက်ပန်းအိုး (Stone Flower Pot)',
    category: 'building',
    description: 'ကျောက်သားပန်းအိုးဖြင့် လှပစွာ စိုက်ထားသော ဖြတ်လျှောက်နိုင်သည့် ပန်းအိုး။',
    icon: '🏺',
    sellPrice: 9,
    buyPrice: 20,
    maxStack: 30,
  },
  decor_ground_flower: {
    id: 'decor_ground_flower',
    name: 'မြက်ခင်းပန်းပွင့် (Meadow Sprout & Flowers)',
    category: 'building',
    description: 'မြက်ခင်းစပ်နှင့် လမ်းဘေးတွင် အလှဆင်နိုင်သော ပန်းပင်ပေါက်ငယ် (ဖြတ်လျှောက်နိုင်သည်)။',
    icon: '🌱',
    sellPrice: 4,
    buyPrice: 10,
    maxStack: 50,
  },
  decor_tree_small: {
    id: 'decor_tree_small',
    name: 'ဥယျာဉ်သစ်ပင်ငယ် (Small Garden Tree)',
    category: 'building',
    description: 'ခြံဝင်းအရိပ်ရစေရန် စိုက်ပျိုးနိုင်သော စိမ်းလန်းသည့် သစ်ပင်ငယ် (၁×၁)။',
    icon: '🌳',
    sellPrice: 20,
    buyPrice: 45,
    maxStack: 20,
  },
  decor_tree_blossom: {
    id: 'decor_tree_blossom',
    name: 'ချယ်ရီပန်းပင် (Blossom Tree)',
    category: 'building',
    description: 'ပန်းရောင်ပွင့်ဖတ်များ ဝေဆာနေသော အလှဆင်သစ်ပင် (၁×၁)။',
    icon: '🌸',
    sellPrice: 30,
    buyPrice: 65,
    maxStack: 20,
  },
  decor_bush_green: {
    id: 'decor_bush_green',
    name: 'ဥယျာဉ်ခြုံပုတ်စိမ်း (Green Garden Bush)',
    category: 'building',
    description: 'ခြံစည်းရိုးဘေးနှင့် အိမ်ရှေ့တွင် ညီညာစွာ စိုက်ပျိုးနိုင်သော ခြုံပုတ်စိမ်း (၁×၁)။',
    icon: '🌿',
    sellPrice: 9,
    buyPrice: 20,
    maxStack: 30,
  },
  decor_tree_fruit: {
    id: 'decor_tree_fruit',
    name: 'သီးပင်အလှ (Decorative Fruit Tree)',
    category: 'building',
    description: 'သစ်သီးရောင်စုံ သီးနေသော ကျေးလက်ဥယျာဉ် သစ်ပင် (၁×၁)။',
    icon: '🍎',
    sellPrice: 35,
    buyPrice: 75,
    maxStack: 20,
  },
  decor_tree_tall_pine: {
    id: 'decor_tree_tall_pine',
    name: 'ထင်းရှူးပင်ငယ် (Tall Pine Tree)',
    category: 'building',
    description: 'တောအုပ်ဆန်ဆန် အရိပ်အာဝါသပေးသော ထင်းရှူးပင် (၁×၁)။',
    icon: '🌲',
    sellPrice: 25,
    buyPrice: 55,
    maxStack: 20,
  },
  decor_bush_round: {
    id: 'decor_bush_round',
    name: 'ပန်းပွင့်ခြုံလုံး (Flowering Round Bush)',
    category: 'building',
    description: 'သပ်ရပ်စွာ ပုံသွင်းထားသော ပန်းပွင့်ပါ ခြုံပုတ်လုံး (၁×၁)။',
    icon: '🪴',
    sellPrice: 11,
    buyPrice: 24,
    maxStack: 30,
  },
  decor_wood_planter: {
    id: 'decor_wood_planter',
    name: 'သစ်သားပန်းဘောင်စင် (Wooden Planter Box)',
    category: 'building',
    description: 'ခြံဝင်းနှင့် စားသောက်ဆိုင်အပြင်တွင် အလှဆင်ရန် သစ်သားပန်းဘောင်စင် (၁×၁)။',
    icon: '🪴',
    sellPrice: 12,
    buyPrice: 26,
    maxStack: 20,
  },
  decor_stone_planter: {
    id: 'decor_stone_planter',
    name: 'ကျောက်ပန်းဘောင်စင် (Stone Planter Box)',
    category: 'building',
    description: 'ကျောက်သားဘောင်ခတ် ပန်းပင်စိုက်ဘောင် (၁×၁)။',
    icon: '🪨',
    sellPrice: 14,
    buyPrice: 30,
    maxStack: 20,
  },
  decor_flower_basket: {
    id: 'decor_flower_basket',
    name: 'ပန်းခြင်းအလှ (Flower Basket)',
    category: 'building',
    description: 'ကျေးလက်ပုံစံ ယက်လုပ်ထားသော ဖြတ်လျှောက်နိုင်သည့် ပန်းခြင်းငယ် (၁×၁)။',
    icon: '🧺',
    sellPrice: 8,
    buyPrice: 18,
    maxStack: 30,
  },
  decor_stone_cluster: {
    id: 'decor_stone_cluster',
    name: 'ကျောက်ခဲအလှစု (Garden Pebbles & Moss)',
    category: 'building',
    description: 'မြက်ခင်းနှင့် ရေကန်စပ်အနီးတွင် အလှဆင်ရန် ဖြတ်လျှောက်နိုင်သည့် ကျောက်စရစ်ခဲစု (၁×၁)။',
    icon: '🪨',
    sellPrice: 6,
    buyPrice: 14,
    maxStack: 30,
  },
  decor_garden_post: {
    id: 'decor_garden_post',
    name: 'ဥယျာဉ်သစ်သားတိုင် (Garden Wooden Post)',
    category: 'building',
    description: 'လမ်းညွှန်နှင့် ခြံဝင်းအလှဆင်ရန် သစ်သားတိုင်ငယ် (၁×၁)။',
    icon: '🪵',
    sellPrice: 7,
    buyPrice: 16,
    maxStack: 30,
  },
  decor_hay_bale: {
    id: 'decor_hay_bale',
    name: 'ကောက်ရိုးထုံး (Hay Bale)',
    category: 'building',
    description: 'လယ်ယာခြံဝင်းနှင့် စပါးကျီဘေးတွင် ထားရှိနိုင်သော ရွှေဝါရောင် ကောက်ရိုးထုံး (၁×၁)။',
    icon: '🌾',
    sellPrice: 7,
    buyPrice: 16,
    maxStack: 30,
  },
  decor_farm_sign: {
    id: 'decor_farm_sign',
    name: 'လယ်ယာသစ်သားဆိုင်းဘုတ် (Wooden Farm Sign)',
    category: 'building',
    description: 'စိုက်ပျိုးခြံဝင်းအပြင်တွင် အလှဆင်စိုက်ထူနိုင်သော သစ်သားဆိုင်းဘုတ် (၁×၁)။',
    icon: '🪧',
    sellPrice: 11,
    buyPrice: 24,
    maxStack: 20,
  },
  decor_water_barrel: {
    id: 'decor_water_barrel',
    name: 'သစ်သားရေစည် (Wooden Water Barrel)',
    category: 'building',
    description: 'လယ်ယာနှင့် အိမ်ဘေးတွင် ထားရှိနိုင်သော သံကွင်းပတ် သစ်သားရေစည် (၁×၁)။',
    icon: '🛢️',
    sellPrice: 10,
    buyPrice: 22,
    maxStack: 20,
  },
  decor_produce_crates: {
    id: 'decor_produce_crates',
    name: 'သီးနှံသစ်သားသေတ္တာ (Produce Harvest Crates)',
    category: 'building',
    description: 'ဟင်းသီးဟင်းရွက်နှင့် သီးနှံများ ထည့်ထားသော ဈေးတန်းသေတ္တာအတွဲ (၁×၁)။',
    icon: '🧺',
    sellPrice: 12,
    buyPrice: 25,
    maxStack: 20,
  },
  house_sign: {
    id: 'house_sign',
    name: 'အိမ်ပိုင်ရှင်ဆိုင်းဘုတ် (House Ownership Sign)',
    category: 'building',
    description: 'မိမိအိမ်ရှေ့ (၂ ကွက်အတွင်း) တွင် စိုက်ထူပြီး အိမ်ပိုင်ရှင်အမည်ကို ပြသနိုင်သော ၁×၁ ဆိုင်းဘုတ် (300🪙)။',
    icon: '🪧',
    sellPrice: 150,
    buyPrice: 300,
    maxStack: 20,
  },
  wooden_mailbox: {
    id: 'wooden_mailbox',
    name: 'သစ်သားစာတိုက်ပုံး (Wooden Mailbox)',
    category: 'building',
    description: 'မိမိအိမ်ခြံဝင်းရှေ့တွင် ထားရှိပြီး အခြားကစားသမားများထံမှ လက်ဆောင်ပါဆယ်များ လက်ခံနိုင်သည့် ၁×၁ စာတိုက်ပုံး (တစ်ဦးလျှင် ၁ ခုသာ)။',
    icon: '📬',
    sellPrice: 60,
    buyPrice: 150,
    maxStack: 5,
  },
  path_dirt_natural: {
    id: 'path_dirt_natural',
    name: 'သဘာဝမြေလမ်း (Natural Dirt Path)',
    category: 'building',
    description: 'အိမ်ရှေ့နှင့် ခြံဝင်းအတွင်း သဘာဝကျကျ ခင်းကျင်းနိုင်သော ဖြတ်လျှောက်နိုင်သည့် မြေသားလမ်း (၁×၁)။ ဘေးကပ်လျက်လမ်းများနှင့် အလိုအလျောက် ချိတ်ဆက်ပေးသည်။',
    icon: '🟤',
    sellPrice: 3,
    buyPrice: 6,
    maxStack: 99,
  },
  path_stone_rustic: {
    id: 'path_stone_rustic',
    name: 'ကျောက်ပြားလမ်း (Rustic Stone Path)',
    category: 'building',
    description: 'ပုံစံမတူသော ကျောက်ပြားများနှင့် ရေညှိစိမ်းများဖြင့် ခင်းကျင်းနိုင်သော ဖြတ်လျှောက်နိုင်သည့် ကျောက်လမ်း (၁×၁)။',
    icon: '🪨',
    sellPrice: 5,
    buyPrice: 10,
    maxStack: 99,
  },
  path_wood_walkway: {
    id: 'path_wood_walkway',
    name: 'သစ်သားလျှောက်လမ်း (Rustic Wooden Walkway)',
    category: 'building',
    description: 'ရေကန်စပ်၊ ဥယျာဉ်နှင့် အိမ်အဝင်အထွက်များတွင် ခင်းကျင်းနိုင်သော ဖြတ်လျှောက်နိုင်သည့် သစ်သားပြားလမ်း (၁×၁)။',
    icon: '🪵',
    sellPrice: 6,
    buyPrice: 12,
    maxStack: 99,
  },
  chicken_feed: {
    id: 'chicken_feed',
    name: 'ကြက်စာ (Chicken Feed)',
    category: 'resource',
    description: 'မွေးမြူရေးကြက်များအတွက် အာဟာရပြည့် ကြက်စာ။ တစ်ကောင်လျှင် တစ်နေ့ ၁ ထုပ် အသုံးပြုသည်။',
    icon: '🌾',
    sellPrice: 5,
    buyPrice: 10,
    maxStack: 99,
  },
  pig_feed: {
    id: 'pig_feed',
    name: 'ဝက်စာ (Pig Feed)',
    category: 'resource',
    description: 'မွေးမြူရေးဝက်များအတွက် ဖွံ့ဖြိုးစေသော ဝက်စာ။ တစ်ကောင်လျှင် တစ်နေ့ ၁ ထုပ် အသုံးပြုသည်။',
    icon: '🥔',
    sellPrice: 30,
    buyPrice: 60,
    maxStack: 99,
  },
  cow_feed: {
    id: 'cow_feed',
    name: 'နွားစာ (Cow Feed)',
    category: 'resource',
    description: 'မွေးမြူရေးနွားများအတွက် မြက်ခြောက်နှင့် အာဟာရစာ။ တစ်ကောင်လျှင် တစ်နေ့ ၁ ထုပ် အသုံးပြုသည်။',
    icon: '🌿',
    sellPrice: 42,
    buyPrice: 85,
    maxStack: 99,
  },
  egg: {
    id: 'egg',
    name: 'ကြက်ဥ (Fresh Egg)',
    category: 'food',
    description: 'ကြက်ခြံမှ လတ်ဆတ်စွာ ရရှိသော မွေးမြူရေးကြက်ဥ။ တစ်လုံးလျှင် ၂၅ Gold ဖြင့် ရောင်းချနိုင်သည်။',
    icon: '🥚',
    sellPrice: 25,
    buyPrice: 0,
    maxStack: 99,
  },
  milk: {
    id: 'milk',
    name: 'နွားနို့ (Fresh Milk)',
    category: 'food',
    description: 'နွားတင်းကုပ်မှ လတ်ဆတ်စွာ ရရှိသော နွားနို့ဘူး။ တစ်ဘူးလျှင် ၁၅၀ Gold ဖြင့် ရောင်းချနိုင်သည်။',
    icon: '🥛',
    sellPrice: 150,
    buyPrice: 0,
    maxStack: 99,
  },
  ...(Object.fromEntries(
    INTERIOR_FURNITURE_TYPES.map((furnType) => {
      const spec = INTERIOR_FURNITURE_CATALOG[furnType];
      return [
        furnType,
        {
          id: furnType,
          name: spec.title,
          category: 'building' as const,
          description: spec.description,
          icon: spec.icon,
          sellPrice: spec.sellPrice,
          buyPrice: spec.buyPrice,
          maxStack: 20,
        } satisfies ItemDefinition,
      ];
    })
  ) as Record<string, ItemDefinition>),
  ...(Object.fromEntries(
    CROP_CATALOG_LIST.flatMap((crop) => [
      [
        crop.seedItemId,
        {
          id: crop.seedItemId,
          name: `${crop.seedNameMy} (${crop.nameEn} Seed)`,
          category: 'seed' as const,
          description: `${crop.descriptionMy} — ထွက်နှုန်း x${crop.harvestYield} • ရောင်းဈေး ${crop.sellPrice}🪙/ခု`,
          icon: crop.seedIcon,
          sellPrice: Math.max(1, Math.floor(crop.seedPrice)),
          buyPrice: crop.seedPrice,
          maxStack: 99,
        } satisfies ItemDefinition,
      ],
      [
        crop.cropItemId,
        {
          id: crop.cropItemId,
          name: `${crop.nameMy} (${crop.nameEn})`,
          category: 'crop' as const,
          description: `${crop.descriptionMy} — ဆိုင်တွင် ၁ ခုလျှင် ${crop.sellPrice}🪙 ဖြင့် ရောင်းချနိုင်သည်။`,
          icon: crop.cropIcon,
          sellPrice: crop.sellPrice,
          maxStack: 99,
        } satisfies ItemDefinition,
      ],
    ])
  ) as Record<string, ItemDefinition>),
} as Record<ItemId, ItemDefinition>;

export const SHOP_CATEGORIES: ShopCategoryDef[] = [
  {
    id: 'seeds',
    label: 'မျိုးစေ့ဆိုင် (Seed Shop)',
    shortLabel: 'မျိုးစေ့',
    icon: '🌱',
  },
  {
    id: 'building_materials',
    label: 'အိမ်ဆောက်ပစ္စည်း (Building)',
    shortLabel: 'အိမ်ဆောက်',
    icon: '🏠',
  },
  {
    id: 'decoration',
    label: 'အလှဆင်နှင့် မီးအိမ် (Decor & Lamps)',
    shortLabel: 'အလှဆင်',
    icon: '🏮',
  },
  {
    id: 'garden_plants',
    label: 'ပန်းနှင့် သစ်ပင် (Flowers & Trees)',
    shortLabel: 'ပန်း/သစ်ပင်',
    icon: '🪴',
  },
  {
    id: 'tools_equipment',
    label: 'လက်နက်နှင့် ကိရိယာ (Weapons & Tools)',
    shortLabel: 'လက်နက်/ကိရိယာ',
    icon: '🔱',
  },
];

export const MERCHANT_CATALOG: ShopCatalogEntry[] = [
  // 1. Building Materials (Houses, Fences, 5 Wooden Gates, Campfire)
  { id: 'wood', price: 4, category: 'building_materials' },
  { id: 'stone', price: 6, category: 'building_materials' },
  { id: 'fiber', price: 3, category: 'building_materials' },
  { id: 'fence_wood', price: 8, category: 'building_materials' },
  { id: 'fence_gate', price: 16, category: 'building_materials' },
  { id: 'fence_gate_tall', price: 24, category: 'building_materials' },
  { id: 'fence_gate_double', price: 32, category: 'building_materials' },
  { id: 'fence_gate_decorative', price: 28, category: 'building_materials' },
  { id: 'fence_gate_heavy', price: 36, category: 'building_materials' },
  { id: 'fence_gate_post', price: 10, category: 'building_materials' },
  { id: 'fence_corner_post', price: 12, category: 'building_materials' },
  { id: 'campfire', price: 18, category: 'building_materials' },
  { id: 'storage_box', price: 35, category: 'building_materials' },
  { id: 'house_small', price: 120, category: 'building_materials' },
  { id: 'house_medium', price: 220, category: 'building_materials' },
  { id: 'house_large', price: 360, category: 'building_materials' },

  // 2. Decoration (Lamps, Furniture, Farm & Garden Structures)
  { id: 'lantern', price: 30, category: 'decoration' },
  { id: 'lamp_tall_wood', price: 38, category: 'decoration' },
  { id: 'lamp_rustic_farm', price: 34, category: 'decoration' },
  { id: 'lamp_garden', price: 42, category: 'decoration' },
  { id: 'lamp_stone_wood', price: 45, category: 'decoration' },
  { id: 'lamp_fence_small', price: 22, category: 'decoration' },
  { id: 'decor_bench', price: 28, category: 'decoration' },
  { id: 'decor_stone_bench', price: 38, category: 'decoration' },
  { id: 'decor_wood_table', price: 40, category: 'decoration' },
  { id: 'decor_picnic_set', price: 52, category: 'decoration' },
  { id: 'decor_wood_planter', price: 26, category: 'decoration' },
  { id: 'decor_stone_planter', price: 30, category: 'decoration' },
  { id: 'decor_garden_post', price: 16, category: 'decoration' },
  { id: 'decor_hay_bale', price: 16, category: 'decoration' },
  { id: 'decor_farm_sign', price: 24, category: 'decoration' },
  { id: 'decor_water_barrel', price: 22, category: 'decoration' },
  { id: 'decor_produce_crates', price: 25, category: 'decoration' },
  { id: 'house_sign', price: 300, category: 'decoration' },
  { id: 'wooden_mailbox', price: 150, category: 'decoration' },
  { id: 'path_dirt_natural', price: 6, category: 'decoration' },
  { id: 'path_stone_rustic', price: 10, category: 'decoration' },
  { id: 'path_wood_walkway', price: 12, category: 'decoration' },
  ...INTERIOR_FURNITURE_TYPES.map((furnType) => ({
    id: furnType as ItemId,
    price: INTERIOR_FURNITURE_CATALOG[furnType].buyPrice,
    category: 'decoration' as const,
  })),

  // 3. Garden & Plants (Flowers, Trees, Bushes, Garden Pebbles & Flower Baskets)
  { id: 'decor_flower_pot', price: 15, category: 'garden_plants' },
  { id: 'decor_flowerbed', price: 24, category: 'garden_plants' },
  { id: 'decor_flower_stand', price: 32, category: 'garden_plants' },
  { id: 'decor_wildflower_patch', price: 8, category: 'garden_plants' },
  { id: 'decor_colorful_flowers', price: 12, category: 'garden_plants' },
  { id: 'decor_rose_bush', price: 18, category: 'garden_plants' },
  { id: 'decor_sunflower_cluster', price: 16, category: 'garden_plants' },
  { id: 'decor_lavender_patch', price: 16, category: 'garden_plants' },
  { id: 'decor_white_blossom', price: 14, category: 'garden_plants' },
  { id: 'decor_dense_flowers', price: 22, category: 'garden_plants' },
  { id: 'decor_wood_flower_pot', price: 18, category: 'garden_plants' },
  { id: 'decor_stone_flower_pot', price: 20, category: 'garden_plants' },
  { id: 'decor_ground_flower', price: 10, category: 'garden_plants' },
  { id: 'decor_flower_basket', price: 18, category: 'garden_plants' },
  { id: 'decor_stone_cluster', price: 14, category: 'garden_plants' },
  { id: 'decor_tree_small', price: 45, category: 'garden_plants' },
  { id: 'decor_tree_blossom', price: 65, category: 'garden_plants' },
  { id: 'decor_bush_green', price: 20, category: 'garden_plants' },
  { id: 'decor_tree_fruit', price: 75, category: 'garden_plants' },
  { id: 'decor_tree_tall_pine', price: 55, category: 'garden_plants' },
  { id: 'decor_bush_round', price: 24, category: 'garden_plants' },

  // 4. Tools & Equipment (Strictly excludes Starter Tools)
  { id: 'rod_basic', price: 25, category: 'tools_equipment' },
  { id: 'hunting_spear', price: 400, category: 'tools_equipment' },
  { id: 'cooked_meat', price: 20, category: 'tools_equipment' },
  { id: 'grilled_fish', price: 25, category: 'tools_equipment' },

  // 5. Farming Seed Shop (20 crops across 4 categories)
  ...CROP_CATALOG_LIST.map((crop) => ({
    id: crop.seedItemId,
    price: crop.seedPrice,
    category: 'seeds' as const,
  })),
];

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'craft_rod',
    resultItem: 'rod_basic',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 4 },
      { item: 'fiber', quantity: 4 },
    ],
  },
  {
    id: 'craft_hunting_spear',
    resultItem: 'hunting_spear',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 24 },
      { item: 'stone', quantity: 16 },
      { item: 'fiber', quantity: 10 },
    ],
    requiresWorkbench: true,
  },
  {
    id: 'craft_fence',
    resultItem: 'fence_wood',
    resultCount: 2,
    ingredients: [
      { item: 'wood', quantity: 2 },
      { item: 'fiber', quantity: 1 },
    ],
  },
  {
    id: 'craft_fence_gate',
    resultItem: 'fence_gate',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 3 },
      { item: 'stone', quantity: 1 },
      { item: 'fiber', quantity: 1 },
    ],
  },
  {
    id: 'craft_fence_gate_tall',
    resultItem: 'fence_gate_tall',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 4 },
      { item: 'stone', quantity: 2 },
      { item: 'fiber', quantity: 1 },
    ],
  },
  {
    id: 'craft_fence_gate_double',
    resultItem: 'fence_gate_double',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 5 },
      { item: 'stone', quantity: 2 },
      { item: 'fiber', quantity: 2 },
    ],
  },
  {
    id: 'craft_fence_gate_decorative',
    resultItem: 'fence_gate_decorative',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 4 },
      { item: 'stone', quantity: 2 },
      { item: 'fiber', quantity: 2 },
    ],
  },
  {
    id: 'craft_fence_gate_heavy',
    resultItem: 'fence_gate_heavy',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 6 },
      { item: 'stone', quantity: 3 },
      { item: 'fiber', quantity: 2 },
    ],
  },
  {
    id: 'craft_fence_gate_post',
    resultItem: 'fence_gate_post',
    resultCount: 2,
    ingredients: [
      { item: 'wood', quantity: 2 },
      { item: 'stone', quantity: 1 },
    ],
  },
  {
    id: 'craft_fence_corner_post',
    resultItem: 'fence_corner_post',
    resultCount: 2,
    ingredients: [
      { item: 'wood', quantity: 2 },
      { item: 'stone', quantity: 2 },
    ],
  },
  {
    id: 'craft_campfire',
    resultItem: 'campfire',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 5 },
      { item: 'stone', quantity: 2 },
    ],
  },
  {
    id: 'craft_house',
    resultItem: 'house_small',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 15 },
      { item: 'stone', quantity: 8 },
    ],
  },
  {
    id: 'craft_house_medium',
    resultItem: 'house_medium',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 25 },
      { item: 'stone', quantity: 14 },
    ],
  },
  {
    id: 'craft_house_large',
    resultItem: 'house_large',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 40 },
      { item: 'stone', quantity: 24 },
      { item: 'fiber', quantity: 10 },
    ],
  },
  {
    id: 'craft_storage',
    resultItem: 'storage_box',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 8 },
      { item: 'fiber', quantity: 2 },
    ],
  },
  {
    id: 'craft_lantern',
    resultItem: 'lantern',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 4 },
      { item: 'stone', quantity: 2 },
      { item: 'fiber', quantity: 2 },
    ],
  },
  {
    id: 'craft_lamp_tall_wood',
    resultItem: 'lamp_tall_wood',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 5 },
      { item: 'stone', quantity: 2 },
      { item: 'fiber', quantity: 2 },
    ],
  },
  {
    id: 'craft_lamp_rustic_farm',
    resultItem: 'lamp_rustic_farm',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 4 },
      { item: 'stone', quantity: 2 },
      { item: 'fiber', quantity: 2 },
    ],
  },
  {
    id: 'craft_lamp_garden',
    resultItem: 'lamp_garden',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 4 },
      { item: 'stone', quantity: 3 },
      { item: 'fiber', quantity: 2 },
    ],
  },
  {
    id: 'craft_lamp_stone_wood',
    resultItem: 'lamp_stone_wood',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 3 },
      { item: 'stone', quantity: 4 },
      { item: 'fiber', quantity: 2 },
    ],
  },
  {
    id: 'craft_lamp_fence_small',
    resultItem: 'lamp_fence_small',
    resultCount: 1,
    ingredients: [
      { item: 'wood', quantity: 2 },
      { item: 'stone', quantity: 1 },
      { item: 'fiber', quantity: 1 },
    ],
  },
  {
    id: 'cook_meat',
    resultItem: 'cooked_meat',
    resultCount: 1,
    ingredients: [{ item: 'meat', quantity: 1 }],
    requiresCampfire: true,
  },
  {
    id: 'cook_fish',
    resultItem: 'grilled_fish',
    resultCount: 1,
    ingredients: [{ item: 'fish', quantity: 1 }],
    requiresCampfire: true,
  },
  {
    id: 'craft_path_dirt_natural',
    resultItem: 'path_dirt_natural',
    resultCount: 4,
    ingredients: [
      { item: 'fiber', quantity: 2 },
      { item: 'stone', quantity: 1 },
    ],
  },
  {
    id: 'craft_path_stone_rustic',
    resultItem: 'path_stone_rustic',
    resultCount: 4,
    ingredients: [
      { item: 'stone', quantity: 2 },
      { item: 'fiber', quantity: 1 },
    ],
  },
  {
    id: 'craft_path_wood_walkway',
    resultItem: 'path_wood_walkway',
    resultCount: 4,
    ingredients: [
      { item: 'wood', quantity: 2 },
      { item: 'fiber', quantity: 1 },
    ],
  },
  ...INTERIOR_FURNITURE_TYPES.map((furnType): CraftingRecipe => {
    const spec = INTERIOR_FURNITURE_CATALOG[furnType];
    const largePiece =
      furnType === 'furn_bed_cozy' ||
      furnType === 'furn_sofa_cozy' ||
      furnType === 'furn_bookshelf' ||
      furnType === 'furn_fireplace' ||
      furnType === 'furn_cabinet_oak';
    return {
      id: `craft_${furnType}`,
      resultItem: furnType,
      resultCount: 1,
      ingredients: spec.craftIngredients.map((ing) => ({
        item: ing.itemId,
        quantity: ing.quantity,
      })),
      ...(largePiece ? { requiresWorkbench: true } : {}),
    };
  }),
];

export const ZONES: ZoneDefinition[] = [
  {
    id: 'main_city',
    name: 'ဗဟိုမြို့တော်ရွာ (Village Town Center)',
    description: 'Random City ၏ အချက်အချာကျသော ကျေးရွာဗဟို။ ကုန်စုံဆိုင်၊ မြို့တော်ခန်းမ၊ တည်းခိုခန်း၊ လက်မှုလုပ်ငန်းခုံနှင့် ပန်းခြံငယ်များ တည်ရှိသည်။',
    minX: 10,
    minY: 20,
    maxX: 39,
    maxY: 40,
    color: '#d97706',
  },
  {
    id: 'forest',
    name: 'တောအုပ်စိမ်း (Whispering Forest)',
    description: 'အရိပ်ကောင်းသော သစ်ပင်များနှင့် ဘယ်ရီခြုံပုတ်များ ပေါများသည့် တောအုပ်ကြီး။',
    minX: 38,
    minY: 4,
    maxX: 114,
    maxY: 48,
    color: '#15803d',
  },
  {
    id: 'lake',
    name: 'မှန်ကြည်ရေကန် (Mirror Lake)',
    description: 'ငါးများ ပေါများပြီး သဲသောင်ကမ်းခြေနှင့် အနောက်ဘက် ရေလက်ကြားများရှိသည့် ကြည်လင်သော သဘာဝရေကန်။',
    minX: -24,
    minY: 44,
    maxX: 40,
    maxY: 84,
    color: '#0284c7',
  },
  {
    id: 'grassland',
    name: 'ပန်းခင်းမြက်ခင်းပြင် (Wild Meadows)',
    description: 'တောယုန်နှင့် တောသမင်များ လွတ်လပ်စွာ ကျက်စားနေသော မြက်ခင်းပြင်။',
    minX: -28,
    minY: 4,
    maxX: 36,
    maxY: 36,
    color: '#65a30d',
  },
  {
    id: 'farm_district',
    name: 'စိုက်ပျိုးရေးရပ်ကွက် (Farm District)',
    description: 'ရွာရေတွင်း၊ လယ်သမားကြီးဆိုင်နှင့် စနစ်တကျ ပိုင်းခြားထားသော စိုက်ပျိုးမြေကွက်များ တည်ရှိရာဇုန်။',
    minX: 33,
    minY: 71,
    maxX: 83,
    maxY: 96,
    color: '#16a34a',
  },
  {
    id: 'building_area',
    name: 'အခြေချရပ်ကွက် (Homestead District)',
    description: 'ကိုယ်ပိုင်အိမ်များ၊ ခြံစည်းရိုးများနှင့် ဥယျာဉ်အလှဆင်ပစ္စည်းများ ဆောက်လုပ်နိုင်သော မြေနေရာ။',
    minX: 38,
    minY: 38,
    maxX: 114,
    maxY: 114,
    color: '#854d0e',
  },
  {
    id: 'south_nature_park',
    name: NATURE_PARK_BOUNDS.name,
    description: 'ကစားကွင်း၊ ဒန်း၊ စီးဆော၊ လျှောစီး၊ ပန်းခြံခုံတန်းများနှင့် အပန်းဖြေမြက်ခင်းပြင် ပါဝင်သော အများပြည်သူ သဘာဝဥယျာဉ်။',
    minX: NATURE_PARK_BOUNDS.minX,
    minY: NATURE_PARK_BOUNDS.minY,
    maxX: NATURE_PARK_BOUNDS.maxX,
    maxY: NATURE_PARK_BOUNDS.maxY,
    color: '#10b981',
  },
  {
    id: 'west_commons',
    name: 'အနောက်ဘက် လွင်ပြင်နှင့် ကမ်းခြေ (Western Commons & Sunset Shores)',
    description: 'မြို့တော်အနောက်ဘက်နှင့် နေဝင်ဆည်းဆာရေအိုင်တစ်ဝိုက်ရှိ စိမ်းလန်းသော တောတန်းနှင့် မြက်ခင်းလွင်ပြင်။',
    minX: -64,
    minY: 0,
    maxX: 9,
    maxY: 148,
    color: '#4d7c0f',
  },
  {
    id: 'south_frontier',
    name: 'တောင်ဘက် မြက်ခင်းနှင့် တောင်ခြေ (Southern Meadowlands)',
    description: 'သဘာဝဥယျာဉ်တောင်ဘက်ရှိ ကျယ်ပြန့်သော စိမ်းလန်းမြက်ခင်းပြင်နှင့် တောင်ခြေလမ်းများ။',
    minX: -64,
    minY: 115,
    maxX: 119,
    maxY: 184,
    color: '#16a34a',
  },
  {
    id: 'northern_ranch',
    name: NORTHERN_RANCH_BOUNDS.name,
    description: 'သစ်တောလမ်းများကို ဖြတ်သန်းရောက်ရှိနိုင်သော ကျယ်ဝန်းသည့် မြောက်ဘက် စားကျက်မြက်ခင်းပြင်နှင့် အနာဂတ်မွေးမြူရေးဇုန်။',
    minX: NORTHERN_RANCH_BOUNDS.minX,
    minY: NORTHERN_RANCH_BOUNDS.minY,
    maxX: NORTHERN_RANCH_BOUNDS.maxX,
    maxY: NORTHERN_RANCH_BOUNDS.maxY,
    color: '#84cc16',
  },
  {
    id: 'west_ranch_expansion',
    name: RANCH_EXPANSION_WEST_BOUNDS.name,
    description: 'Player အများအပြား သီးခြားဝယ်ယူပိုင်ဆိုင်နိုင်သော အနောက်ဘက် နွား၊ ဝက်၊ ကြက် မွေးမြူရေး တိုးချဲ့မြေကွက်များ။',
    minX: RANCH_EXPANSION_WEST_BOUNDS.minX,
    minY: RANCH_EXPANSION_WEST_BOUNDS.minY,
    maxX: RANCH_EXPANSION_WEST_BOUNDS.maxX,
    maxY: RANCH_EXPANSION_WEST_BOUNDS.maxY,
    color: '#84cc16',
  },
  {
    id: 'northern_highlands',
    name: NORTHERN_HIGHLANDS_BOUNDS.name,
    description: 'မွေးမြူရေးဇုန်အလွန် မြောက်ဘက်အစွန်ရှိ သစ်တောနယ်နိမိတ်၊ ကျောက်တောင်နှင့် တောင်တန်းကြီးများ။',
    minX: NORTHERN_HIGHLANDS_BOUNDS.minX,
    minY: NORTHERN_HIGHLANDS_BOUNDS.minY,
    maxX: NORTHERN_HIGHLANDS_BOUNDS.maxX,
    maxY: NORTHERN_HIGHLANDS_BOUNDS.maxY,
    color: '#166534',
  },
  {
    id: 'gathering_area',
    name: 'ကျောက်တောင်နှင့် ဆင်ခြေဖုံး (Quarry & Outskirts)',
    description: 'ကျောက်တုံးများနှင့် သဘာဝသယံဇာတများ ကြွယ်ဝသည့် ကျောက်တောင်ဆင်ခြေဖုံး နယ်မြေ။',
    minX: MAP_CONFIG.MIN_X,
    minY: MAP_CONFIG.MIN_Y,
    maxX: MAP_CONFIG.MAX_X,
    maxY: MAP_CONFIG.MAX_Y,
    color: '#78716c',
  },
];

export interface ZoneSignpostDef {
  id: string;
  zoneId: string;
  tileX: number;
  tileY: number;
  label: string;
  shortLabel: string;
  color: string;
  facing: 'right' | 'left';
  hint: string;
}

export const ZONE_SIGNPOSTS: ZoneSignpostDef[] = [
  {
    id: 'sign_town_north',
    zoneId: 'main_city',
    tileX: 28,
    tileY: 20,
    label: '🏘️ ဗဟိုမြို့တော် (Town Center)',
    shortLabel: 'Town Center',
    color: '#fde047',
    facing: 'left',
    hint: 'မြောက်ဘက်: မြက်ခင်းပြင် | တောင်ဘက်: ဗဟိုမြို့တော်',
  },
  {
    id: 'sign_wild_meadows',
    zoneId: 'grassland',
    tileX: 29,
    tileY: 18,
    label: '🌿 မြက်ခင်းပြင် (Wild Meadows)',
    shortLabel: 'Wild Meadows',
    color: '#bef264',
    facing: 'left',
    hint: 'မြောက်ဘက်: မြက်ခင်းပြင်နှင့် တောင်ပေါ်ရေကန်',
  },
  {
    id: 'sign_mirror_lake',
    zoneId: 'lake',
    tileX: 9,
    tileY: 33,
    label: '🌊 မှန်ကြည်ရေကန် (Mirror Lake)',
    shortLabel: 'Mirror Lake',
    color: '#7dd3fc',
    facing: 'left',
    hint: 'အနောက်ဘက်လမ်းအတိုင်း မှန်ကြည်ရေကန်နှင့် အနောက်ကမ်းခြေသို့',
  },
  {
    id: 'sign_west_commons',
    zoneId: 'west_commons',
    tileX: -16,
    tileY: 29,
    label: '🌾 အနောက်ဘက် လွင်ပြင် (Western Commons)',
    shortLabel: 'Western Commons',
    color: '#bef264',
    facing: 'left',
    hint: 'တောင်ဘက်: မှန်ကြည်ရေကန် နေဝင်ဆည်းဆာတံတား | မြောက်ဘက်: မြက်ခင်းပြင်',
  },
  {
    id: 'sign_whispering_forest',
    zoneId: 'forest',
    tileX: 41,
    tileY: 29,
    label: '🌲 တောအုပ်စိမ်း (Whispering Forest)',
    shortLabel: 'Whispering Forest',
    color: '#86efac',
    facing: 'right',
    hint: 'အရှေ့ဘက်: တောအုပ်စိမ်းနှင့် Emerald Lake',
  },
  {
    id: 'sign_quarry',
    zoneId: 'gathering_area',
    tileX: 58,
    tileY: 23,
    label: '⛰️ ကျောက်တောင်နယ်မြေ (Quarry)',
    shortLabel: 'Quarry',
    color: '#d6d3d1',
    facing: 'right',
    hint: 'မြောက်ဘက်တောင်ကြားလမ်း: ကျောက်တောင်နယ်မြေ',
  },
  {
    id: 'sign_homestead',
    zoneId: 'building_area',
    tileX: 39,
    tileY: 41,
    label: '🏡 အခြေချရပ်ကွက် (Homestead District)',
    shortLabel: 'Homestead District',
    color: '#fdba74',
    facing: 'right',
    hint: 'အိမ်ခြံမြေကွက်များနှင့် အလှဆင်ဧရိယာ',
  },
  {
    id: 'sign_farm_district',
    zoneId: 'farm_district',
    tileX: 43,
    tileY: 71,
    label: '🌾 စိုက်ပျိုးရေးရပ်ကွက် (Farm District)',
    shortLabel: 'Farm District',
    color: '#4ade80',
    facing: 'right',
    hint: 'ရွာရေတွင်းနှင့် စိုက်ပျိုးမြေကွက် ၅ ကွက်',
  },
  {
    id: 'sign_lower_forest_pond',
    zoneId: 'gathering_area',
    tileX: 29,
    tileY: 98,
    label: '🐊 တောင်ဘက်တောအုပ်ရေကန် (Lower Forest Pond)',
    shortLabel: 'Forest Pond',
    color: '#2dd4bf',
    facing: 'left',
    hint: 'အနောက်ဘက် တောအုပ်လမ်းအတိုင်း တောင်ဘက်တောအုပ်ရေကန်သို့',
  },
  {
    id: 'sign_west_sunset_shores',
    zoneId: 'west_commons',
    tileX: -34,
    tileY: 29,
    label: '🌅 အနောက်ဘက် နေဝင်ဆည်းဆာရေအိုင် (West Sunset Lagoon)',
    shortLabel: 'West Lagoon',
    color: '#38bdf8',
    facing: 'left',
    hint: 'အနောက်ဘက်သို့ ဆက်လျှောက်ပါက နေဝင်ဆည်းဆာရေအိုင်နှင့် အနောက်တောင်လွင်ပြင်သို့',
  },
  {
    id: 'sign_south_nature_park',
    zoneId: 'south_nature_park',
    tileX: 68,
    tileY: 115,
    label: '🌳 တောင်ဘက် သဘာဝဥယျာဉ် (South Nature Park)',
    shortLabel: 'Nature Park',
    color: '#34d399',
    facing: 'right',
    hint: 'တောင်ဘက်သို့: ကစားကွင်း (ဒန်း/စီးဆော/လျှောစီး)၊ ပန်းခြံနှင့် အပန်းဖြေကန်',
  },
  {
    id: 'sign_northern_ranch_west',
    zoneId: 'northern_ranch',
    tileX: 34,
    tileY: 6,
    label: '🌾 မြောက်ဘက် မွေးမြူရေးဇုန် (Northern Ranch Zone)',
    shortLabel: 'Northern Ranch',
    color: '#a3e635',
    facing: 'left',
    hint: 'မြို့လယ်မှ သစ်တောလမ်းအတိုင်း မြောက်ဘက် မွေးမြူရေးမြက်ခင်းပြင်သို့',
  },
  {
    id: 'sign_northern_ranch_central',
    zoneId: 'northern_ranch',
    tileX: 59,
    tileY: 6,
    label: '🌿 အခြေချရပ်ကွက်-မွေးမြူရေးဇုန် လမ်း (Forest Trail)',
    shortLabel: 'Ranch Entrance',
    color: '#bef264',
    facing: 'left',
    hint: 'အခြေချရပ်ကွက်ဘေး သစ်တောလမ်းမှ မွေးမြူရေးဇုန်သို့',
  },
  {
    id: 'sign_northern_ranch_east',
    zoneId: 'northern_ranch',
    tileX: 93,
    tileY: 6,
    label: '🌲 အရှေ့ဘက် သစ်တောဝင်ပေါက် (East Forest Route)',
    shortLabel: 'East Ranch Trail',
    color: '#86efac',
    facing: 'left',
    hint: 'Emerald Glade Lake အရှေ့ဘက်သစ်တောလမ်းမှ မွေးမြူရေးဇုန်သို့',
  },
];

export type BridgeStyle = 'main' | 'rustic' | 'pier';

export interface ScenicPierDefinition {
  id: string;
  name: string;
  approachTrailTiles: ReadonlyArray<readonly [number, number]>;
  deckTiles: ReadonlyArray<readonly [number, number]>;
  fishSpots: ReadonlyArray<readonly [number, number]>;
}

/**
 * Curated Wooden Fishing Piers & Scenic Bridge Overlook Alcoves across lakes and Silverbrook River.
 * Shared single source of truth across MapSystem, ResourceSystem, WorldComposition, and WorldScene.
 */
export const SCENIC_FISHING_PIERS: readonly ScenicPierDefinition[] = [
  {
    id: 'pier_mirror_lake_east',
    name: 'မှန်ကြည်ရေကန် အရှေ့ဘက် ငါးမျှားတံတား (Mirror Lake Grand Pier)',
    approachTrailTiles: [
      [35, 61],
      [34, 61],
    ],
    deckTiles: [
      // Entry stem & threshold promenade
      [33, 61],
      [32, 60],
      [32, 61],
      [32, 62],
      [31, 60],
      [31, 61],
      [31, 62],
      // Main Grand Waterfront Plaza & Gazebo Promenade (4x5 over deep lake water)
      [27, 59],
      [28, 59],
      [29, 59],
      [30, 59],
      [27, 60],
      [28, 60],
      [29, 60],
      [30, 60],
      [27, 61],
      [28, 61],
      [29, 61],
      [30, 61],
      [27, 62],
      [28, 62],
      [29, 62],
      [30, 62],
      [27, 63],
      [28, 63],
      [29, 63],
      [30, 63],
      // Outer Sunset Fishing Balcony
      [26, 60],
      [26, 61],
      [26, 62],
    ],
    fishSpots: [
      [25, 61],
      [28, 64],
    ],
  },
  {
    id: 'pier_mirror_lake_north',
    name: 'မှန်ကြည်ရေကန် မြောက်ဘက် ငါးမျှားစင် (Mirror Lake North Cove Pier)',
    approachTrailTiles: [
      [12, 50],
      [12, 51],
      [11, 51],
      [11, 52],
      [10, 52],
      [10, 53],
      [10, 54],
      [10, 55],
      [10, 56],
    ],
    deckTiles: [
      [11, 56],
      [12, 56],
      [13, 56],
      [14, 55],
      [15, 55],
      [14, 56],
      [15, 56],
      [14, 57],
      [15, 57],
    ],
    fishSpots: [
      [16, 56],
      [15, 58],
    ],
  },
  {
    id: 'pier_emerald_glade_south',
    name: 'တောအုပ်ရေကန် ငါးမျှားစင် (Emerald Glade Pavilion Pier)',
    approachTrailTiles: [
      [82, 29],
      [82, 28],
    ],
    deckTiles: [
      [82, 27],
      [82, 26],
      [82, 25],
      // Expanded Glade Pavilion Waterfront Deck (5x3 over water)
      [80, 22],
      [81, 22],
      [82, 22],
      [83, 22],
      [84, 22],
      [80, 23],
      [81, 23],
      [82, 23],
      [83, 23],
      [84, 23],
      [80, 24],
      [81, 24],
      [82, 24],
      [83, 24],
      [84, 24],
    ],
    fishSpots: [
      [79, 23],
      [82, 21],
    ],
  },
  {
    id: 'pier_highland_spring_south',
    name: 'တောင်ပေါ်စမ်းရေကန် ငါးမျှားစင် (Highland Spring Pier)',
    approachTrailTiles: [
      [25, 16],
      [25, 17],
      [25, 18],
      [25, 19],
      [25, 20],
      [24, 20],
      [23, 20],
      [22, 20],
      [21, 20],
      [20, 20],
      [19, 20],
      [18, 20],
      [17, 20],
      [16, 20],
      [15, 20],
      [15, 19],
    ],
    deckTiles: [
      [15, 18],
      [15, 17],
      [14, 15],
      [15, 15],
      [16, 15],
      [14, 16],
      [15, 16],
      [16, 16],
    ],
    fishSpots: [
      [13, 15],
      [15, 14],
    ],
  },
  {
    id: 'pier_mirror_lake_west',
    name: 'မှန်ကြည်ရေကန် အနောက်ဘက် နေဝင်ဆည်းဆာတံတား (Mirror Lake Sunset Pier)',
    approachTrailTiles: [
      [-18, 63],
      [-17, 63],
      [-16, 63],
    ],
    deckTiles: [
      [-15, 63],
      [-14, 63],
      [-13, 63],
      // Expanded Sunset Cove Waterfront Plaza (4x5 over deep lake water)
      [-12, 61],
      [-11, 61],
      [-10, 61],
      [-9, 61],
      [-12, 62],
      [-11, 62],
      [-10, 62],
      [-9, 62],
      [-12, 63],
      [-11, 63],
      [-10, 63],
      [-9, 63],
      [-12, 64],
      [-11, 64],
      [-10, 64],
      [-9, 64],
      [-12, 65],
      [-11, 65],
      [-10, 65],
      [-9, 65],
    ],
    fishSpots: [
      [-8, 63],
      [-10, 66],
    ],
  },
  {
    id: 'pier_silverbrook_lookout',
    name: 'ငွေချောင်းတံတား ရှုခင်းသာစင် (Silverbrook River Overlook Deck)',
    approachTrailTiles: [],
    deckTiles: [
      [88, 69],
      [89, 69],
      [90, 69],
      [91, 69],
    ],
    fishSpots: [[89, 68]],
  },
];
