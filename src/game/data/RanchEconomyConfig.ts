/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LIVESTOCK_ECONOMY_CONFIG } from './LivestockEconomy';
import type {
  LivestockKind,
  RanchBuildingType,
  RanchEconomyLifetimeTotals,
  RanchEconomyPlayerLedger,
  RanchEconomySummarySnapshot,
  RanchEconomyTimeWindow,
  RanchProductItemId,
  RanchProductStorageMap,
} from '../types';

/**
 * Step 90: Single Source of Truth for Animal Product Production, Storage Capacity,
 * Product Sale Prices, Live Animal Sale Prices & Economy Dashboard Math.
 *
 * All prices and production rates link directly to Step 87 `LIVESTOCK_ECONOMY_CONFIG`
 * so no economy values are duplicated or scattered across code.
 */

export const RANCH_PRODUCT_STORAGE_KEY = 'ranchProductStorage_v1';
export const RANCH_ECONOMY_LEDGER_KEY = 'ranchEconomyLedger_v1';
export const RANCH_ECONOMY_SCHEMA_VERSION = 1;
export const RANCH_ECONOMY_MAX_TX_HISTORY = 500;

export const RANCH_PRODUCT_ITEM_IDS: readonly RanchProductItemId[] = ['egg', 'milk'];

export interface RanchProductSpec {
  productId: RanchProductItemId;
  animalType: 'chicken' | 'cow';
  buildingType: 'chicken_coop' | 'cow_barn';
  name: string;
  labelMy: string;
  unitLabelMy: string;
  emoji: string;
  minUnitsPerGameDay: number;
  maxUnitsPerGameDay: number;
  sellPrice: number;
  storageCapacity: number;
}

export const RANCH_PRODUCT_STORAGE_CAPACITY: Readonly<Record<RanchBuildingType, number>> = {
  chicken_coop: 120,
  cow_barn: 90,
  pig_pen: 0,
};

export const RANCH_PRODUCT_SPECS: Readonly<Record<RanchProductItemId, RanchProductSpec>> = {
  egg: {
    productId: 'egg',
    animalType: 'chicken',
    buildingType: 'chicken_coop',
    name: LIVESTOCK_ECONOMY_CONFIG.chicken.dailyProduction.productLabel || 'Fresh Egg',
    labelMy: 'ကြက်ဥ',
    unitLabelMy: 'လုံး',
    emoji: '🥚',
    minUnitsPerGameDay: LIVESTOCK_ECONOMY_CONFIG.chicken.dailyProduction.minUnitsPerGameDay, // 1
    maxUnitsPerGameDay: LIVESTOCK_ECONOMY_CONFIG.chicken.dailyProduction.maxUnitsPerGameDay, // 2
    sellPrice: LIVESTOCK_ECONOMY_CONFIG.chicken.dailyProduction.unitPrice, // 25
    storageCapacity: RANCH_PRODUCT_STORAGE_CAPACITY.chicken_coop, // 120
  },
  milk: {
    productId: 'milk',
    animalType: 'cow',
    buildingType: 'cow_barn',
    name: LIVESTOCK_ECONOMY_CONFIG.cow.dailyProduction.productLabel || 'Fresh Milk',
    labelMy: 'နွားနို့',
    unitLabelMy: 'ဘူး',
    emoji: '🥛',
    minUnitsPerGameDay: LIVESTOCK_ECONOMY_CONFIG.cow.dailyProduction.minUnitsPerGameDay, // 2
    maxUnitsPerGameDay: LIVESTOCK_ECONOMY_CONFIG.cow.dailyProduction.maxUnitsPerGameDay, // 3
    sellPrice: LIVESTOCK_ECONOMY_CONFIG.cow.dailyProduction.unitPrice, // 150
    storageCapacity: RANCH_PRODUCT_STORAGE_CAPACITY.cow_barn, // 90
  },
};

export const RANCH_LIVE_SALE_PRICES: Readonly<Record<LivestockKind, number>> = {
  chicken: LIVESTOCK_ECONOMY_CONFIG.chicken.adultSalePrice, // 750
  pig: LIVESTOCK_ECONOMY_CONFIG.pig.adultSalePrice, // 6000
  cow: LIVESTOCK_ECONOMY_CONFIG.cow.adultSalePrice, // 9000
};

export function isRanchProductItemId(value: unknown): value is RanchProductItemId {
  return value === 'egg' || value === 'milk';
}

export function getProductSpecForBuilding(
  buildingType: RanchBuildingType
): RanchProductSpec | null {
  if (buildingType === 'chicken_coop') return RANCH_PRODUCT_SPECS.egg;
  if (buildingType === 'cow_barn') return RANCH_PRODUCT_SPECS.milk;
  return null;
}

export function getProductSpecForAnimal(animalType: LivestockKind): RanchProductSpec | null {
  if (animalType === 'chicken') return RANCH_PRODUCT_SPECS.egg;
  if (animalType === 'cow') return RANCH_PRODUCT_SPECS.milk;
  return null;
}

export function getProductSellPrice(productId: RanchProductItemId): number {
  return RANCH_PRODUCT_SPECS[productId].sellPrice;
}

export function getLiveAnimalSalePrice(animalType: LivestockKind): number {
  return RANCH_LIVE_SALE_PRICES[animalType];
}

export function createEmptyEconomyTotals(): RanchEconomyLifetimeTotals {
  return {
    eggsProduced: 0,
    milkProduced: 0,
    eggsCollected: 0,
    milkCollected: 0,
    productSaleGold: 0,
    liveAnimalSaleGold: 0,
    feedPurchaseGold: 0,
    animalPurchaseGold: 0,
  };
}

/**
 * Pure Dashboard summary calculation shared by server, UI, and tests.
 *
 * Strictly enforces:
 * - Total Revenue = productSaleGold + liveAnimalSaleGold
 * - Net Profit = Total Revenue - Actual Feed Purchase Cost (never double-deducted)
 * - Animal Purchase Cost is reported separately and NEVER double-subtracted from Net Profit.
 */
export function computeRanchEconomySummary(params: {
  ledger: RanchEconomyPlayerLedger | null | undefined;
  productStorage: RanchProductStorageMap;
  ownerId: string;
  currentGameDay: number;
  window: RanchEconomyTimeWindow;
}): RanchEconomySummarySnapshot {
  const currentGameDay = Math.max(1, Math.floor(params.currentGameDay));
  let pendingEggs = 0;
  let pendingMilk = 0;
  for (const rec of Object.values(params.productStorage || {})) {
    if (!rec || rec.ownerId !== params.ownerId) continue;
    if (rec.productId === 'egg') pendingEggs += Math.max(0, Math.floor(rec.pendingCount || 0));
    if (rec.productId === 'milk') pendingMilk += Math.max(0, Math.floor(rec.pendingCount || 0));
  }

  const totals = params.ledger?.totals;
  if (params.window === 'all' && totals) {
    const totalRevenue = totals.productSaleGold + totals.liveAnimalSaleGold;
    return {
      window: 'all',
      currentGameDay,
      eggsProduced: totals.eggsProduced,
      milkProduced: totals.milkProduced,
      eggsCollected: totals.eggsCollected,
      milkCollected: totals.milkCollected,
      pendingEggs,
      pendingMilk,
      productSaleGold: totals.productSaleGold,
      liveAnimalSaleGold: totals.liveAnimalSaleGold,
      totalRevenue,
      feedPurchaseGold: totals.feedPurchaseGold,
      netProfit: totalRevenue - totals.feedPurchaseGold,
      animalPurchaseGold: totals.animalPurchaseGold,
    };
  }

  const minDay = params.window === 'today' ? currentGameDay : currentGameDay - 6;
  let eggsProduced = 0;
  let milkProduced = 0;
  let eggsCollected = 0;
  let milkCollected = 0;
  let productSaleGold = 0;
  let liveAnimalSaleGold = 0;
  let feedPurchaseGold = 0;
  let animalPurchaseGold = 0;

  for (const tx of params.ledger?.transactions || []) {
    if (tx.gameDay < minDay || tx.gameDay > currentGameDay) continue;
    if (tx.type === 'product_produced') {
      if (tx.productId === 'egg') eggsProduced += tx.quantity;
      if (tx.productId === 'milk') milkProduced += tx.quantity;
    } else if (tx.type === 'product_collected') {
      if (tx.productId === 'egg') eggsCollected += tx.quantity;
      if (tx.productId === 'milk') milkCollected += tx.quantity;
    } else if (tx.type === 'product_sale') {
      productSaleGold += tx.goldAmount;
    } else if (tx.type === 'live_animal_sale') {
      liveAnimalSaleGold += tx.goldAmount;
    } else if (tx.type === 'feed_purchase') {
      feedPurchaseGold += tx.goldAmount;
    } else if (tx.type === 'animal_purchase') {
      animalPurchaseGold += tx.goldAmount;
    }
  }

  const totalRevenue = productSaleGold + liveAnimalSaleGold;
  return {
    window: params.window,
    currentGameDay,
    eggsProduced,
    milkProduced,
    eggsCollected,
    milkCollected,
    pendingEggs,
    pendingMilk,
    productSaleGold,
    liveAnimalSaleGold,
    totalRevenue,
    feedPurchaseGold,
    netProfit: totalRevenue - feedPurchaseGold,
    animalPurchaseGold,
  };
}
