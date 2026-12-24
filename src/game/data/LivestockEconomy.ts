/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  LivestockKind,
  LivestockMerchantDef,
  LivestockSaleCategory,
  RanchAnimalRecord,
  RanchPlotType,
} from '../types';

/**
 * Step 87: Configurable Livestock Economy Foundation
 *
 * All animal purchase prices, growth durations, production rates, breeding rules,
 * feed costs, sale prices, and capacity limits live here so Steps 88–90 can read
 * a single authoritative source of truth without hardcoding numbers.
 *
 * Economy Note:
 * - Gross Daily Revenue = daily product units * unit price (BEFORE feed cost).
 * - Net Daily Revenue   = Gross Daily Revenue - Daily Feed Cost.
 * - Break-even Days     = calculated separately for Gross and Net so balance is transparent.
 * - Auto-death is strictly FALSE for all species (unfed animals pause production in Step 89).
 * - Single-sale guard prevents earning both `live_animal_sale` and `meat_product_sale`
 *   from the same animal instance in future Step 90.
 */

export interface LivestockDailyProductionConfig {
  enabled: boolean;
  productId: 'egg' | 'milk' | null;
  productLabel: string | null;
  unitLabel: string | null;
  minUnitsPerGameDay: number;
  maxUnitsPerGameDay: number;
  avgUnitsPerGameDay: number;
  unitPrice: number;
  storageTarget: 'coop' | 'barn' | null;
}

export interface LivestockBreedingConfig {
  enabled: boolean;
  minAgeDays: number;
  cooldownDays: number;
  offspringKind: 'chick' | 'piglet' | 'calf';
  offspringLabel: string;
  offspringGrowthMinDays: number;
  offspringGrowthMaxDays: number;
  requiredCount: number;
  requiresOppositeGender: boolean;
  breedingCost: number;
  maxOffspringPerCycle: number;
}

export interface LivestockFeedRequirementConfig {
  feedItemId: 'chicken_feed' | 'pig_feed' | 'cow_feed';
  feedLabel: string;
  dailyFeedUnits: number;
  feedUnitCost: number;
  feedCostPerDay: number;
  pauseProductionWhenUnfed: boolean;
  autoDieWhenUnfed: false;
}

export interface LivestockProductionPauseRules {
  pauseWhenGrowing: boolean;
  pauseWhenNoStructure: boolean;
  pauseWhenUnfed: boolean;
  pauseWhenSold: boolean;
  preserveHealthOnPause: boolean;
}

export interface LivestockEconomyConfig {
  animalType: LivestockKind;
  name: string;
  pluralName: string;
  emoji: string;
  categoryLabel: string;
  description: string;
  requiredPlotType: RanchPlotType;
  recommendedPlotId: string;
  requiredStructureType: 'coop' | 'pig_pen' | 'barn';
  requiredStructureLabel: string;
  purchasePrice: number;
  growthDurationDays: {
    min: number;
    max: number;
    avg: number;
  };
  productionStartAgeDays: number;
  dailyProduction: LivestockDailyProductionConfig;
  breeding: LivestockBreedingConfig;
  adultSalePrice: number;
  saleCategory: 'live_animal_sale';
  futureMeatProductSaleCategory: 'meat_product_sale';
  feedRequirement: LivestockFeedRequirementConfig;
  productionPauseRules: LivestockProductionPauseRules;
  maxPerPlot: number;
  maxPerPlayer: number;
  defaultGender: 'male' | 'female';
}

export const LIVESTOCK_ECONOMY_CONFIG: Record<LivestockKind, LivestockEconomyConfig> = {
  chicken: {
    animalType: 'chicken',
    name: 'Chicken',
    pluralName: 'Chickens',
    emoji: '🐔',
    categoryLabel: 'Poultry & Eggs',
    description:
      'Low entry cost, fast 2–3 game-day growth, and steady daily egg production (Step 88–89). Great starter livestock.',
    requiredPlotType: 'chicken_coop',
    recommendedPlotId: 'ranch_chicken_area',
    requiredStructureType: 'coop',
    requiredStructureLabel: 'Chicken Coop',
    purchasePrice: 500,
    growthDurationDays: { min: 2, max: 3, avg: 2.5 },
    productionStartAgeDays: 3,
    dailyProduction: {
      enabled: true,
      productId: 'egg',
      productLabel: 'Fresh Egg',
      unitLabel: 'eggs',
      minUnitsPerGameDay: 1,
      maxUnitsPerGameDay: 2,
      avgUnitsPerGameDay: 1.5,
      unitPrice: 25,
      storageTarget: 'coop',
    },
    breeding: {
      enabled: true,
      minAgeDays: 3,
      cooldownDays: 4,
      offspringKind: 'chick',
      offspringLabel: 'Chick',
      offspringGrowthMinDays: 2,
      offspringGrowthMaxDays: 3,
      requiredCount: 2,
      requiresOppositeGender: true,
      breedingCost: 50,
      maxOffspringPerCycle: 1,
    },
    adultSalePrice: 750,
    saleCategory: 'live_animal_sale',
    futureMeatProductSaleCategory: 'meat_product_sale',
    feedRequirement: {
      feedItemId: 'chicken_feed',
      feedLabel: 'Poultry Feed',
      dailyFeedUnits: 1,
      feedUnitCost: 10,
      feedCostPerDay: 10,
      pauseProductionWhenUnfed: true,
      autoDieWhenUnfed: false,
    },
    productionPauseRules: {
      pauseWhenGrowing: true,
      pauseWhenNoStructure: true,
      pauseWhenUnfed: true,
      pauseWhenSold: true,
      preserveHealthOnPause: true,
    },
    maxPerPlot: 20,
    maxPerPlayer: 40,
    defaultGender: 'female',
  },
  pig: {
    animalType: 'pig',
    name: 'Pig',
    pluralName: 'Pigs',
    emoji: '🐷',
    categoryLabel: 'Swine & Livestock',
    description:
      'Long-term investment livestock with 14–21 game-day maturation. No fast daily eggs/milk — earns profit from adult resale or future meat processing (single-sale rule applies).',
    requiredPlotType: 'pig_pen',
    recommendedPlotId: 'ranch_pig_area',
    requiredStructureType: 'pig_pen',
    requiredStructureLabel: 'Pig Pen',
    purchasePrice: 2000,
    growthDurationDays: { min: 14, max: 21, avg: 17.5 },
    productionStartAgeDays: 21,
    dailyProduction: {
      enabled: false,
      productId: null,
      productLabel: null,
      unitLabel: null,
      minUnitsPerGameDay: 0,
      maxUnitsPerGameDay: 0,
      avgUnitsPerGameDay: 0,
      unitPrice: 0,
      storageTarget: null,
    },
    breeding: {
      enabled: true,
      minAgeDays: 14,
      cooldownDays: 7,
      offspringKind: 'piglet',
      offspringLabel: 'Piglet',
      offspringGrowthMinDays: 14,
      offspringGrowthMaxDays: 21,
      requiredCount: 2,
      requiresOppositeGender: true,
      breedingCost: 250,
      maxOffspringPerCycle: 1,
    },
    adultSalePrice: 6000,
    saleCategory: 'live_animal_sale',
    futureMeatProductSaleCategory: 'meat_product_sale',
    feedRequirement: {
      feedItemId: 'pig_feed',
      feedLabel: 'Swine Feed',
      dailyFeedUnits: 1,
      feedUnitCost: 60,
      feedCostPerDay: 60,
      pauseProductionWhenUnfed: true,
      autoDieWhenUnfed: false,
    },
    productionPauseRules: {
      pauseWhenGrowing: true,
      pauseWhenNoStructure: true,
      pauseWhenUnfed: true,
      pauseWhenSold: true,
      preserveHealthOnPause: true,
    },
    maxPerPlot: 12,
    maxPerPlayer: 24,
    defaultGender: 'male',
  },
  cow: {
    animalType: 'cow',
    name: 'Cow',
    pluralName: 'Cows',
    emoji: '🐄',
    categoryLabel: 'Dairy Cattle',
    description:
      'High-investment dairy livestock taking 5–7 game days to mature, producing rich fresh milk daily (Step 88–89) with strong adult resale value.',
    requiredPlotType: 'cow_pasture',
    recommendedPlotId: 'ranch_cow_pasture',
    requiredStructureType: 'barn',
    requiredStructureLabel: 'Cattle Barn',
    purchasePrice: 4000,
    growthDurationDays: { min: 5, max: 7, avg: 6 },
    productionStartAgeDays: 7,
    dailyProduction: {
      enabled: true,
      productId: 'milk',
      productLabel: 'Fresh Milk',
      unitLabel: 'bottles',
      minUnitsPerGameDay: 2,
      maxUnitsPerGameDay: 3,
      avgUnitsPerGameDay: 2.5,
      unitPrice: 150,
      storageTarget: 'barn',
    },
    breeding: {
      enabled: true,
      minAgeDays: 7,
      cooldownDays: 10,
      offspringKind: 'calf',
      offspringLabel: 'Calf',
      offspringGrowthMinDays: 5,
      offspringGrowthMaxDays: 7,
      requiredCount: 2,
      requiresOppositeGender: true,
      breedingCost: 500,
      maxOffspringPerCycle: 1,
    },
    adultSalePrice: 9000,
    saleCategory: 'live_animal_sale',
    futureMeatProductSaleCategory: 'meat_product_sale',
    feedRequirement: {
      feedItemId: 'cow_feed',
      feedLabel: 'Cattle Fodder',
      dailyFeedUnits: 1,
      feedUnitCost: 85,
      feedCostPerDay: 85,
      pauseProductionWhenUnfed: true,
      autoDieWhenUnfed: false,
    },
    productionPauseRules: {
      pauseWhenGrowing: true,
      pauseWhenNoStructure: true,
      pauseWhenUnfed: true,
      pauseWhenSold: true,
      preserveHealthOnPause: true,
    },
    maxPerPlot: 12,
    maxPerPlayer: 24,
    defaultGender: 'female',
  },
};

export const LIVESTOCK_KINDS: LivestockKind[] = ['chicken', 'pig', 'cow'];

export function isLivestockKind(value: unknown): value is LivestockKind {
  return value === 'chicken' || value === 'pig' || value === 'cow';
}

export function getLivestockConfig(kind: LivestockKind): LivestockEconomyConfig {
  return LIVESTOCK_ECONOMY_CONFIG[kind];
}

export interface LivestockEconomyCalculation {
  animalType: LivestockKind;
  count: number;
  totalInvestment: number;
  dailyProductionMin: number;
  dailyProductionMax: number;
  dailyProductionAvg: number;
  grossDailyRevenueMin: number;
  grossDailyRevenueMax: number;
  grossDailyRevenueAvg: number;
  dailyFeedCost: number;
  netDailyRevenueMin: number;
  netDailyRevenueMax: number;
  netDailyRevenueAvg: number;
  /** Days of production needed to recover purchase investment from GROSS revenue (before feed cost) */
  breakEvenProductionDaysGross: number | null;
  /** Days of production needed to recover purchase investment from NET revenue (after feed cost) */
  breakEvenProductionDaysNet: number | null;
  adultSaleValueTotal: number;
  adultSaleGrossProfit: number;
  estimatedGrowthFeedCostAvg: number;
  adultSaleNetProfitAfterGrowthFeed: number;
  adultSaleRoiPercentGross: number;
  adultSaleRoiPercentNet: number;
}

/**
 * Pure calculation helper explicitly separating Gross Revenue vs Feed Cost vs Net Profit.
 */
export function calculateLivestockEconomics(
  kind: LivestockKind,
  rawCount = 1
): LivestockEconomyCalculation {
  const cfg = LIVESTOCK_ECONOMY_CONFIG[kind];
  const count = Math.max(1, Math.floor(Number.isFinite(rawCount) ? rawCount : 1));
  const totalInvestment = cfg.purchasePrice * count;

  const dailyProductionMin = cfg.dailyProduction.enabled
    ? cfg.dailyProduction.minUnitsPerGameDay * count
    : 0;
  const dailyProductionMax = cfg.dailyProduction.enabled
    ? cfg.dailyProduction.maxUnitsPerGameDay * count
    : 0;
  const dailyProductionAvg = cfg.dailyProduction.enabled
    ? cfg.dailyProduction.avgUnitsPerGameDay * count
    : 0;

  const grossDailyRevenueMin = dailyProductionMin * cfg.dailyProduction.unitPrice;
  const grossDailyRevenueMax = dailyProductionMax * cfg.dailyProduction.unitPrice;
  const grossDailyRevenueAvg = Math.round(dailyProductionAvg * cfg.dailyProduction.unitPrice);

  const dailyFeedCost = cfg.feedRequirement.feedCostPerDay * count;

  const netDailyRevenueMin = grossDailyRevenueMin - dailyFeedCost;
  const netDailyRevenueMax = grossDailyRevenueMax - dailyFeedCost;
  const netDailyRevenueAvg = grossDailyRevenueAvg - dailyFeedCost;

  const breakEvenProductionDaysGross =
    grossDailyRevenueAvg > 0 ? Number((totalInvestment / grossDailyRevenueAvg).toFixed(1)) : null;
  const breakEvenProductionDaysNet =
    netDailyRevenueAvg > 0 ? Number((totalInvestment / netDailyRevenueAvg).toFixed(1)) : null;

  const adultSaleValueTotal = cfg.adultSalePrice * count;
  const adultSaleGrossProfit = adultSaleValueTotal - totalInvestment;
  const estimatedGrowthFeedCostAvg = Math.round(dailyFeedCost * cfg.growthDurationDays.avg);
  const adultSaleNetProfitAfterGrowthFeed = adultSaleGrossProfit - estimatedGrowthFeedCostAvg;
  const adultSaleRoiPercentGross = Number(((adultSaleGrossProfit / totalInvestment) * 100).toFixed(1));
  const adultSaleRoiPercentNet = Number(
    ((adultSaleNetProfitAfterGrowthFeed / totalInvestment) * 100).toFixed(1)
  );

  return {
    animalType: kind,
    count,
    totalInvestment,
    dailyProductionMin,
    dailyProductionMax,
    dailyProductionAvg,
    grossDailyRevenueMin,
    grossDailyRevenueMax,
    grossDailyRevenueAvg,
    dailyFeedCost,
    netDailyRevenueMin,
    netDailyRevenueMax,
    netDailyRevenueAvg,
    breakEvenProductionDaysGross,
    breakEvenProductionDaysNet,
    adultSaleValueTotal,
    adultSaleGrossProfit,
    estimatedGrowthFeedCostAvg,
    adultSaleNetProfitAfterGrowthFeed,
    adultSaleRoiPercentGross,
    adultSaleRoiPercentNet,
  };
}

/**
 * Single-sale guard for future Step 90.
 * Guarantees an animal can NEVER be sold twice or earn both `live_animal_sale` and `meat_product_sale`.
 */
export function canSellAnimalOnce(
  record: Pick<RanchAnimalRecord, 'status' | 'sold' | 'soldCategory' | 'growthStage'>,
  category: LivestockSaleCategory
): { ok: boolean; reason?: string } {
  if (record.sold || record.status === 'sold' || record.soldCategory !== null) {
    return {
      ok: false,
      reason: 'ဤတိရစ္ဆာန်ကို ရောင်းချပြီးသား ဖြစ်ပါသည် (တစ်ကြိမ်သာ ရောင်းချနိုင်ပါသည်)',
    };
  }
  if (record.growthStage !== 'adult') {
    return {
      ok: false,
      reason: 'အရွယ်ရောက်ပြီးသား တိရစ္ဆာန်များကိုသာ ရောင်းချနိုင်ပါသည်',
    };
  }
  if (category !== 'live_animal_sale' && category !== 'meat_product_sale') {
    return {
      ok: false,
      reason: 'မမှန်ကန်သော ရောင်းချမှုအမျိုးအစား ဖြစ်ပါသည်',
    };
  }
  return { ok: true };
}

/**
 * 3 Distinct Livestock Merchants consolidated into the Step 92 Central Livestock Market
 * on verified open dry grass directly north of the Grand Ranch Main Road (y = -10).
 * - Horseshoe courtyard arrangement (NOT a straight line on the road).
 * - Zero overlap with RANCH_PLOTS, main roads, trails, water, cliffs, or Town/Farm NPCs.
 * - Existing IDs, npcKeys, names, prices, and economy configs are 100% preserved.
 */
export const LIVESTOCK_MERCHANTS: LivestockMerchantDef[] = [
  {
    id: 'merchant_ranch_pig',
    npcKey: 'npc_ranch_pig_merchant',
    name: 'U Ba Htwe',
    nameMy: 'ဦးဘထွေး',
    shortName: 'Pig Merchant',
    shortLabelMy: 'ဝက်ရောင်းဆိုင်',
    title: 'Swine & Livestock Dealer',
    categoryLabel: 'Pigs & Swine',
    animalType: 'pig',
    tileX: 43,
    tileY: -12,
    facing: 'down',
    accentColor: '#c26b5c',
    greeting:
      'ကျန်းမာသန်စွမ်းသော မွေးမြူရေးဝက်များကို ရောင်းချပေးနေပါတယ်။ ရေရှည်ရင်းနှီးမြှုပ်နှံမှုအတွက် အထူးသင့်တော်ပါတယ်!',
    signLabel: 'Pig Merchant',
  },
  {
    id: 'merchant_ranch_cow',
    npcKey: 'npc_ranch_cow_merchant',
    name: 'Daw Khin Mya',
    nameMy: 'ဒေါ်ခင်မြ',
    shortName: 'Cow Merchant',
    shortLabelMy: 'နွားရောင်းဆိုင်',
    title: 'Dairy Cattle Specialist',
    categoryLabel: 'Cows & Dairy',
    animalType: 'cow',
    tileX: 49,
    tileY: -13,
    facing: 'down',
    accentColor: '#4e7999',
    greeting:
      'နို့ထွက်ကောင်းသော မွေးမြူရေးနွားမများနှင့် သန့်ရှင်းသော နွားမျိုးကောင်းများကို ရရှိနိုင်ပါပြီ!',
    signLabel: 'Cow Merchant',
  },
  {
    id: 'merchant_ranch_chicken',
    npcKey: 'npc_ranch_chicken_merchant',
    name: 'Ko Phyo',
    nameMy: 'ကိုဖြိုး',
    shortName: 'Chicken Merchant',
    shortLabelMy: 'ကြက်ရောင်းဆိုင်',
    title: 'Poultry & Hatchery Keeper',
    categoryLabel: 'Chickens & Poultry',
    animalType: 'chicken',
    tileX: 55,
    tileY: -12,
    facing: 'down',
    accentColor: '#d98a2b',
    greeting:
      'ကြီးထွားမြန်ပြီး ဥထွက်ကောင်းသော ကြက်ကလေးများကို တန်ဖိုးသင့်တင့်စွာ ဝယ်ယူနိုင်ပါတယ်!',
    signLabel: 'Chicken Merchant',
  },
];

export const LIVESTOCK_MERCHANT_BY_ID = new Map<string, LivestockMerchantDef>(
  LIVESTOCK_MERCHANTS.map((m) => [m.id, m])
);

export const LIVESTOCK_MERCHANT_BY_TYPE = new Map<LivestockKind, LivestockMerchantDef>(
  LIVESTOCK_MERCHANTS.map((m) => [m.animalType, m])
);
