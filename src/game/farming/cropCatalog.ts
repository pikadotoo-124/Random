/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CropGrowthStage } from '../types';

export type CropCategoryId = 'grain_basic' | 'vegetables' | 'fruits_vines' | 'flowers';
export type SeedShopSource = 'farmer_npc' | 'town_center';

export type CropSpeciesId =
  | 'rice'
  | 'wheat'
  | 'corn'
  | 'potato'
  | 'soybean'
  | 'tomato'
  | 'chili'
  | 'eggplant'
  | 'cucumber'
  | 'pumpkin'
  | 'grape'
  | 'strawberry'
  | 'watermelon'
  | 'melon'
  | 'blueberry'
  | 'sunflower'
  | 'tulip'
  | 'rose'
  | 'lavender'
  | 'chrysanthemum';

export type CropSeedItemId = `seed_${CropSpeciesId}`;
export type CropHarvestItemId = `crop_${CropSpeciesId}`;

export interface CropCategoryDefinition {
  id: CropCategoryId;
  name: string;
  nameEn: string;
  icon: string;
  description: string;
}

export interface CropCatalogEntry {
  id: CropSpeciesId;
  seedItemId: CropSeedItemId;
  cropItemId: CropHarvestItemId;
  category: CropCategoryId;
  nameMy: string;
  nameEn: string;
  seedNameMy: string;
  seedIcon: string;
  cropIcon: string;
  growthDays: number;
  harvestYield: number;
  sellPrice: number;
  seedPrice: number;
  seedShopSource: SeedShopSource;
  accentColor: string;
  foliageColor: string;
  descriptionMy: string;
  visualArchetype:
    | 'paddy_grain'
    | 'wheat_grain'
    | 'tall_corn'
    | 'leafy_tuber'
    | 'bush_pod'
    | 'vine_trellis_red'
    | 'pepper_bush'
    | 'eggplant_bush'
    | 'vine_trellis_green'
    | 'ground_gourd'
    | 'grape_trellis'
    | 'berry_runner'
    | 'ground_melon_striped'
    | 'ground_melon_golden'
    | 'berry_shrub'
    | 'flower_sunflower'
    | 'flower_tulip'
    | 'flower_rose'
    | 'flower_lavender'
    | 'flower_chrysanthemum';
}

/**
 * Step 61 Seed Price Formula:
 * 1% of expected harvest revenue (harvestYield * sellPrice), rounded up to nearest integer Gold >= 1g.
 */
export function computeSeedPrice(harvestYield: number, sellPrice: number): number {
  const totalHarvestValue = Math.max(0, harvestYield) * Math.max(0, sellPrice);
  return Math.max(1, Math.ceil(totalHarvestValue * 0.01));
}

export const CROP_CATEGORIES: ReadonlyArray<CropCategoryDefinition> = [
  {
    id: 'grain_basic',
    name: 'ကောက်ပဲသီးနှံများ',
    nameEn: 'Grain & Basic Crops',
    icon: '🌾',
    description: 'အခြေခံစားသောက်ကုန် စပါး၊ ဂျုံ၊ ပြောင်း၊ အာလူးနှင့် ပဲပုပ်',
  },
  {
    id: 'vegetables',
    name: 'ဟင်းသီးဟင်းရွက်များ',
    nameEn: 'Vegetables',
    icon: '🍅',
    description: 'လတ်ဆတ်သော ခရမ်းချဉ်သီး၊ ငရုတ်၊ ခရမ်း၊ သခွားနှင့် ဖရုံသီး',
  },
  {
    id: 'fruits_vines',
    name: 'သစ်သီးနှင့် နွယ်ပင်များ',
    nameEn: 'Fruits & Vines',
    icon: '🍇',
    description: 'တန်ဖိုးမြင့် စပျစ်၊ စတော်ဘယ်ရီ၊ ဖရဲ၊ သခွားမွှေးနှင့် ဘလူးဘယ်ရီ',
  },
  {
    id: 'flowers',
    name: 'အလှစိုက်ပန်းများ',
    nameEn: 'Decorative Flowers',
    icon: '🌻',
    description: 'နေကြာ၊ ကျူးလစ်၊ နှင်းဆီ၊ လာဗင်ဒါနှင့် ဂန္ဓမာပန်းများ',
  },
];

interface RawCropSpec {
  id: CropSpeciesId;
  category: CropCategoryId;
  nameMy: string;
  nameEn: string;
  seedIcon: string;
  cropIcon: string;
  growthDays: number;
  harvestYield: number;
  sellPrice: number;
  seedShopSource: SeedShopSource;
  accentColor: string;
  foliageColor: string;
  descriptionMy: string;
  visualArchetype: CropCatalogEntry['visualArchetype'];
}

const RAW_CROP_SPECS: ReadonlyArray<RawCropSpec> = [
  // A. Grain & Basic Crops (5)
  {
    id: 'rice',
    category: 'grain_basic',
    nameMy: 'စပါး',
    nameEn: 'Rice',
    seedIcon: '🌱',
    cropIcon: '🌾',
    growthDays: 3,
    harvestYield: 3,
    sellPrice: 20,
    seedShopSource: 'farmer_npc',
    accentColor: '#eab308',
    foliageColor: '#4d7c0f',
    descriptionMy: 'ရေကြိုက်သော ရွှေဝါရောင် စပါးနှံများ (၃ ရက်)',
    visualArchetype: 'paddy_grain',
  },
  {
    id: 'wheat',
    category: 'grain_basic',
    nameMy: 'ဂျုံ',
    nameEn: 'Wheat',
    seedIcon: '🌱',
    cropIcon: '🌾',
    growthDays: 2,
    harvestYield: 3,
    sellPrice: 20,
    seedShopSource: 'farmer_npc',
    accentColor: '#f59e0b',
    foliageColor: '#65a30d',
    descriptionMy: 'ကြီးထွားမြန်ဆန်သော ရွှေဂျုံပင် (၂ ရက်)',
    visualArchetype: 'wheat_grain',
  },
  {
    id: 'corn',
    category: 'grain_basic',
    nameMy: 'ပြောင်း',
    nameEn: 'Corn',
    seedIcon: '🌱',
    cropIcon: '🌽',
    growthDays: 3,
    harvestYield: 2,
    sellPrice: 24,
    seedShopSource: 'farmer_npc',
    accentColor: '#facc15',
    foliageColor: '#15803d',
    descriptionMy: 'ပင်စည်မြင့်မားပြီး အနှံချိုမြိန်သော ပြောင်းဖူး (၃ ရက်)',
    visualArchetype: 'tall_corn',
  },
  {
    id: 'potato',
    category: 'grain_basic',
    nameMy: 'အာလူး',
    nameEn: 'Potato',
    seedIcon: '🥔',
    cropIcon: '🥔',
    growthDays: 4,
    harvestYield: 3,
    sellPrice: 25,
    seedShopSource: 'town_center',
    accentColor: '#d97706',
    foliageColor: '#16a34a',
    descriptionMy: 'မြေအောက်ဥ ထွက်နှုန်းကောင်းသော အာလူး (၄ ရက်)',
    visualArchetype: 'leafy_tuber',
  },
  {
    id: 'soybean',
    category: 'grain_basic',
    nameMy: 'ပဲပုပ်',
    nameEn: 'Soybean',
    seedIcon: '🫘',
    cropIcon: '🫘',
    growthDays: 4,
    harvestYield: 2,
    sellPrice: 28,
    seedShopSource: 'town_center',
    accentColor: '#a3e635',
    foliageColor: '#15803d',
    descriptionMy: 'အာဟာရပြည့်ဝသော ပဲပုပ်ပင် (၄ ရက်)',
    visualArchetype: 'bush_pod',
  },

  // B. Vegetables (5)
  {
    id: 'tomato',
    category: 'vegetables',
    nameMy: 'ခရမ်းချဉ်သီး',
    nameEn: 'Tomato',
    seedIcon: '🌱',
    cropIcon: '🍅',
    growthDays: 4,
    harvestYield: 3,
    sellPrice: 28,
    seedShopSource: 'farmer_npc',
    accentColor: '#ef4444',
    foliageColor: '#166534',
    descriptionMy: 'တိုင်ထောင်နွယ်ပင်တွင် နီရဲစွာသီးသော ခရမ်းချဉ်သီး (၄ ရက်)',
    visualArchetype: 'vine_trellis_red',
  },
  {
    id: 'chili',
    category: 'vegetables',
    nameMy: 'ငရုတ်သီး',
    nameEn: 'Chili',
    seedIcon: '🌱',
    cropIcon: '🌶️',
    growthDays: 5,
    harvestYield: 3,
    sellPrice: 32,
    seedShopSource: 'town_center',
    accentColor: '#dc2626',
    foliageColor: '#15803d',
    descriptionMy: 'အနီရောင်တောက်ပပြီး စပ်ရှိန်းသော ငရုတ်သီး (၅ ရက်)',
    visualArchetype: 'pepper_bush',
  },
  {
    id: 'eggplant',
    category: 'vegetables',
    nameMy: 'ခရမ်းသီး',
    nameEn: 'Eggplant',
    seedIcon: '🌱',
    cropIcon: '🍆',
    growthDays: 5,
    harvestYield: 2,
    sellPrice: 35,
    seedShopSource: 'farmer_npc',
    accentColor: '#7e22ce',
    foliageColor: '#166534',
    descriptionMy: 'ခရမ်းရောင်တောက်ပသော ခရမ်းသီးရှည် (၅ ရက်)',
    visualArchetype: 'eggplant_bush',
  },
  {
    id: 'cucumber',
    category: 'vegetables',
    nameMy: 'သခွားသီး',
    nameEn: 'Cucumber',
    seedIcon: '🌱',
    cropIcon: '🥒',
    growthDays: 4,
    harvestYield: 3,
    sellPrice: 25,
    seedShopSource: 'farmer_npc',
    accentColor: '#22c55e',
    foliageColor: '#15803d',
    descriptionMy: 'တိုင်ထောင်နွယ်တွင် လန်းဆန်းစွာသီးသော သခွားသီး (၄ ရက်)',
    visualArchetype: 'vine_trellis_green',
  },
  {
    id: 'pumpkin',
    category: 'vegetables',
    nameMy: 'ဖရုံသီး',
    nameEn: 'Pumpkin',
    seedIcon: '🌱',
    cropIcon: '🎃',
    growthDays: 6,
    harvestYield: 2,
    sellPrice: 45,
    seedShopSource: 'town_center',
    accentColor: '#f97316',
    foliageColor: '#166534',
    descriptionMy: 'မြေလျှောက်နွယ်တွင် ကြီးမားစွာသီးသော ဖရုံသီး (၆ ရက်)',
    visualArchetype: 'ground_gourd',
  },

  // C. Fruits & Vines (5)
  {
    id: 'grape',
    category: 'fruits_vines',
    nameMy: 'စပျစ်သီး',
    nameEn: 'Grape',
    seedIcon: '🌱',
    cropIcon: '🍇',
    growthDays: 7,
    harvestYield: 4,
    sellPrice: 35,
    seedShopSource: 'town_center',
    accentColor: '#9333ea',
    foliageColor: '#15803d',
    descriptionMy: 'စပျစ်စင်ပေါ်တွင် အခိုင်လိုက်သီးသော တန်ဖိုးမြင့် စပျစ်သီး (၇ ရက်)',
    visualArchetype: 'grape_trellis',
  },
  {
    id: 'strawberry',
    category: 'fruits_vines',
    nameMy: 'စတော်ဘယ်ရီ',
    nameEn: 'Strawberry',
    seedIcon: '🌱',
    cropIcon: '🍓',
    growthDays: 5,
    harvestYield: 3,
    sellPrice: 30,
    seedShopSource: 'farmer_npc',
    accentColor: '#f43f5e',
    foliageColor: '#16a34a',
    descriptionMy: 'ချိုမွှေးပြီး အရည်ရွှမ်းသော စတော်ဘယ်ရီသီး (၅ ရက်)',
    visualArchetype: 'berry_runner',
  },
  {
    id: 'watermelon',
    category: 'fruits_vines',
    nameMy: 'ဖရဲသီး',
    nameEn: 'Watermelon',
    seedIcon: '🌱',
    cropIcon: '🍉',
    growthDays: 7,
    harvestYield: 2,
    sellPrice: 65,
    seedShopSource: 'town_center',
    accentColor: '#ef4444',
    foliageColor: '#15803d',
    descriptionMy: 'အစင်းကြောင်းများနှင့် အချိုဆုံး ဖရဲသီး (၇ ရက်)',
    visualArchetype: 'ground_melon_striped',
  },
  {
    id: 'melon',
    category: 'fruits_vines',
    nameMy: 'သခွားမွှေး',
    nameEn: 'Melon',
    seedIcon: '🌱',
    cropIcon: '🍈',
    growthDays: 6,
    harvestYield: 2,
    sellPrice: 50,
    seedShopSource: 'farmer_npc',
    accentColor: '#bef264',
    foliageColor: '#16a34a',
    descriptionMy: 'ရနံ့သင်းကြိုင်သော ရွှေဝါသခွားမွှေးသီး (၆ ရက်)',
    visualArchetype: 'ground_melon_golden',
  },
  {
    id: 'blueberry',
    category: 'fruits_vines',
    nameMy: 'ဘလူးဘယ်ရီ',
    nameEn: 'Blueberry',
    seedIcon: '🌱',
    cropIcon: '🫐',
    growthDays: 8,
    harvestYield: 3,
    sellPrice: 40,
    seedShopSource: 'town_center',
    accentColor: '#3b82f6',
    foliageColor: '#166534',
    descriptionMy: 'ချုံပုတ်တွင် အပြာရောင်သီးသော ဘလူးဘယ်ရီသီး (၈ ရက်)',
    visualArchetype: 'berry_shrub',
  },

  // D. Decorative Flowers (5)
  {
    id: 'sunflower',
    category: 'flowers',
    nameMy: 'နေကြာ',
    nameEn: 'Sunflower',
    seedIcon: '🌱',
    cropIcon: '🌻',
    growthDays: 3,
    harvestYield: 2,
    sellPrice: 22,
    seedShopSource: 'farmer_npc',
    accentColor: '#facc15',
    foliageColor: '#16a34a',
    descriptionMy: 'နေရောင်ကို မျက်နှာမူပွင့်သော ရွှေနေကြာပန်း (၃ ရက်)',
    visualArchetype: 'flower_sunflower',
  },
  {
    id: 'tulip',
    category: 'flowers',
    nameMy: 'ကျူးလစ်',
    nameEn: 'Tulip',
    seedIcon: '🌱',
    cropIcon: '🌷',
    growthDays: 4,
    harvestYield: 2,
    sellPrice: 28,
    seedShopSource: 'farmer_npc',
    accentColor: '#fb7185',
    foliageColor: '#15803d',
    descriptionMy: 'ခွက်ပုံသဏ္ဌာန် ပွင့်ဖတ်လှပသော ကျူးလစ်ပန်း (၄ ရက်)',
    visualArchetype: 'flower_tulip',
  },
  {
    id: 'rose',
    category: 'flowers',
    nameMy: 'နှင်းဆီ',
    nameEn: 'Rose',
    seedIcon: '🌱',
    cropIcon: '🌹',
    growthDays: 6,
    harvestYield: 2,
    sellPrice: 40,
    seedShopSource: 'town_center',
    accentColor: '#e11d48',
    foliageColor: '#166534',
    descriptionMy: 'မွှေးပျံ့လှပသော နှင်းဆီနီပန်း (၆ ရက်)',
    visualArchetype: 'flower_rose',
  },
  {
    id: 'lavender',
    category: 'flowers',
    nameMy: 'လာဗင်ဒါ',
    nameEn: 'Lavender',
    seedIcon: '🌱',
    cropIcon: '🪻',
    growthDays: 5,
    harvestYield: 3,
    sellPrice: 32,
    seedShopSource: 'town_center',
    accentColor: '#a855f7',
    foliageColor: '#4d7c0f',
    descriptionMy: 'ခရမ်းနုရောင် ရနံ့သင်းသော လာဗင်ဒါပန်းခိုင် (၅ ရက်)',
    visualArchetype: 'flower_lavender',
  },
  {
    id: 'chrysanthemum',
    category: 'flowers',
    nameMy: 'ဂန္ဓမာ',
    nameEn: 'Chrysanthemum',
    seedIcon: '🌱',
    cropIcon: '🌼',
    growthDays: 7,
    harvestYield: 2,
    sellPrice: 45,
    seedShopSource: 'town_center',
    accentColor: '#fde047',
    foliageColor: '#15803d',
    descriptionMy: 'ပွင့်ချပ်ထပ်များနှင့် တင့်တယ်သော ဂန္ဓမာပန်း (၇ ရက်)',
    visualArchetype: 'flower_chrysanthemum',
  },
];

export const CROP_CATALOG_LIST: ReadonlyArray<CropCatalogEntry> = RAW_CROP_SPECS.map((spec) => ({
  ...spec,
  seedItemId: `seed_${spec.id}` as CropSeedItemId,
  cropItemId: `crop_${spec.id}` as CropHarvestItemId,
  seedNameMy: `${spec.nameMy} မျိုးစေ့`,
  seedPrice: computeSeedPrice(spec.harvestYield, spec.sellPrice),
}));

export const CROP_CATALOG: Readonly<Record<CropSpeciesId, CropCatalogEntry>> = CROP_CATALOG_LIST.reduce(
  (acc, crop) => {
    acc[crop.id] = crop;
    return acc;
  },
  {} as Record<CropSpeciesId, CropCatalogEntry>
);

const SEED_ID_TO_CROP: Record<string, CropCatalogEntry> = {};
const HARVEST_ID_TO_CROP: Record<string, CropCatalogEntry> = {};

for (const crop of CROP_CATALOG_LIST) {
  SEED_ID_TO_CROP[crop.seedItemId] = crop;
  HARVEST_ID_TO_CROP[crop.cropItemId] = crop;
}

export const CROP_GROWTH_STAGE_LABELS_MY: Readonly<Record<CropGrowthStage, string>> = {
  0: 'မျိုးစေ့ချပြီး (Seed Planted)',
  1: 'အညှောက်ပေါက်စ (Sprouting)',
  2: 'ကြီးထွားနေဆဲ (Growing)',
  3: 'ရင့်ကျက်ခါနီး (Mature)',
  4: 'ရိတ်သိမ်းနိုင်ပြီ (Ready to Harvest)',
};

export function getCropById(cropId: string): CropCatalogEntry | undefined {
  return (CROP_CATALOG as Record<string, CropCatalogEntry | undefined>)[cropId];
}

export function getCropBySeedItemId(itemId: string): CropCatalogEntry | undefined {
  return SEED_ID_TO_CROP[itemId];
}

export function getCropByHarvestItemId(itemId: string): CropCatalogEntry | undefined {
  return HARVEST_ID_TO_CROP[itemId];
}

export function isSeedItemId(itemId: string): itemId is CropSeedItemId {
  return Boolean(SEED_ID_TO_CROP[itemId]);
}

export function isHarvestCropItemId(itemId: string): itemId is CropHarvestItemId {
  return Boolean(HARVEST_ID_TO_CROP[itemId]);
}

export const FARMER_NPC_SEEDS: ReadonlyArray<CropCatalogEntry> = CROP_CATALOG_LIST.filter(
  (c) => c.seedShopSource === 'farmer_npc'
);

export const TOWN_CENTER_SEEDS: ReadonlyArray<CropCatalogEntry> = CROP_CATALOG_LIST.filter(
  (c) => c.seedShopSource === 'town_center'
);

export function getSeedShopSource(itemId: string): SeedShopSource | undefined {
  return SEED_ID_TO_CROP[itemId]?.seedShopSource;
}

export function getCropSpriteTextureKey(cropId: CropSpeciesId, stage: CropGrowthStage): string {
  return `crop_${cropId}_s${stage}`;
}

export type CropSwayKind = 'tall_stalk' | 'trellis_vine' | 'leafy_bush' | 'ground_gourd' | 'floral_stem';
export type CropHarvestEffectKind = 'grain_reap' | 'tuber_dig' | 'vine_pick' | 'bush_pick' | 'gourd_lift' | 'flower_clip';

export interface CropSwayProfile {
  kind: CropSwayKind;
  rotAmpByStage: readonly [number, number, number, number, number];
  breathScaleAmp: number;
  speedMul: number;
}

export interface CropHarvestEffectProfile {
  kind: CropHarvestEffectKind;
  particleColorHex: number;
  burstCount: number;
  showCutStubble: boolean;
}

export function getCropSwayProfile(cropId: string): CropSwayProfile {
  const entry = getCropById(cropId);
  const arch = entry?.visualArchetype;

  if (arch === 'ground_gourd' || arch === 'ground_melon_striped' || arch === 'ground_melon_golden') {
    return {
      kind: 'ground_gourd',
      rotAmpByStage: [0, 0.018, 0.015, 0.009, 0.007],
      breathScaleAmp: 0.024,
      speedMul: 0.72,
    };
  }
  if (arch === 'paddy_grain' || arch === 'wheat_grain' || arch === 'tall_corn') {
    return {
      kind: 'tall_stalk',
      rotAmpByStage: [0, 0.03, 0.048, 0.062, 0.074],
      breathScaleAmp: 0.012,
      speedMul: arch === 'tall_corn' ? 0.92 : 1.15,
    };
  }
  if (arch === 'vine_trellis_red' || arch === 'vine_trellis_green' || arch === 'grape_trellis') {
    return {
      kind: 'trellis_vine',
      rotAmpByStage: [0, 0.025, 0.022, 0.024, 0.026],
      breathScaleAmp: 0.015,
      speedMul: 0.85,
    };
  }
  if (
    arch === 'flower_sunflower' ||
    arch === 'flower_tulip' ||
    arch === 'flower_rose' ||
    arch === 'flower_lavender' ||
    arch === 'flower_chrysanthemum'
  ) {
    return {
      kind: 'floral_stem',
      rotAmpByStage: [0, 0.028, 0.042, 0.054, 0.064],
      breathScaleAmp: 0.014,
      speedMul: 1.08,
    };
  }
  return {
    kind: 'leafy_bush',
    rotAmpByStage: [0, 0.024, 0.032, 0.038, 0.044],
    breathScaleAmp: 0.018,
    speedMul: 0.96,
  };
}

export function getCropHarvestEffectProfile(cropId: string): CropHarvestEffectProfile {
  const entry = getCropById(cropId);
  const colorNum = entry?.accentColor
    ? Number.parseInt(entry.accentColor.replace('#', ''), 16) || 0xfde047
    : 0xfde047;

  if (!entry) {
    return {
      kind: 'bush_pick',
      particleColorHex: 0xfde047,
      burstCount: 7,
      showCutStubble: false,
    };
  }

  if (entry.visualArchetype === 'leafy_tuber') {
    return {
      kind: 'tuber_dig',
      particleColorHex: colorNum,
      burstCount: 8,
      showCutStubble: false,
    };
  }
  if (
    entry.visualArchetype === 'paddy_grain' ||
    entry.visualArchetype === 'wheat_grain' ||
    entry.visualArchetype === 'tall_corn'
  ) {
    return {
      kind: 'grain_reap',
      particleColorHex: colorNum,
      burstCount: 8,
      showCutStubble: true,
    };
  }
  if (
    entry.visualArchetype === 'ground_gourd' ||
    entry.visualArchetype === 'ground_melon_striped' ||
    entry.visualArchetype === 'ground_melon_golden'
  ) {
    return {
      kind: 'gourd_lift',
      particleColorHex: colorNum,
      burstCount: 7,
      showCutStubble: true,
    };
  }
  if (
    entry.visualArchetype === 'vine_trellis_red' ||
    entry.visualArchetype === 'vine_trellis_green' ||
    entry.visualArchetype === 'grape_trellis'
  ) {
    return {
      kind: 'vine_pick',
      particleColorHex: colorNum,
      burstCount: 8,
      showCutStubble: false,
    };
  }
  if (entry.category === 'flowers') {
    return {
      kind: 'flower_clip',
      particleColorHex: colorNum,
      burstCount: 9,
      showCutStubble: true,
    };
  }

  return {
    kind: 'bush_pick',
    particleColorHex: colorNum,
    burstCount: 7,
    showCutStubble: false,
  };
}
