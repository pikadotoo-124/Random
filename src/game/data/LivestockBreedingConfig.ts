/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LIVESTOCK_ECONOMY_CONFIG } from './LivestockEconomy';
import type {
  LivestockFeedItemId,
  LivestockGrowthStage,
  LivestockKind,
  RanchAnimalRecord,
  RanchBreedingJobRecord,
} from '../types';

/**
 * Step 89: Configurable Animal Feeding, Growth Progression & Breeding Rules
 *
 * Single source of truth for feed prices, gestation periods, cooldowns, hunger policy,
 * and game-day growth thresholds — linked directly to Step 87 `LIVESTOCK_ECONOMY_CONFIG`
 * so no numbers are scattered or hardcoded across server/UI code.
 *
 * No-Death Guarantee:
 * - Unfed animals NEVER die, get deleted, or get force-sold.
 * - Hunger simply pauses growth progression & breeding readiness until fed again.
 */

export interface LivestockBreedingRuntimeSpec {
  animalType: LivestockKind;
  feedItemId: LivestockFeedItemId;
  feedPrice: number;
  dailyFeedUnits: number;
  offspringKind: 'chick' | 'piglet' | 'calf';
  offspringLabel: string;
  offspringLabelMy: string;
  growthMinDays: number;
  growthMaxDays: number;
  gestationGameDays: number;
  cooldownDays: number;
  breedingCost: number;
  requiresOppositeGender: boolean;
  maxOffspringPerCycle: number;
  autoDieWhenUnfed: false;
}

export const LIVESTOCK_FEED_ITEM_IDS: readonly LivestockFeedItemId[] = [
  'chicken_feed',
  'pig_feed',
  'cow_feed',
];

export const RANCH_CARE_MAX_HUNGER_LEVEL = 3;
export const RANCH_CARE_SCHEMA_VERSION = 1;
export const RANCH_BREEDING_STORAGE_KEY = 'ranchBreedingJobs_v1';
export const RANCH_CARE_STATE_STORAGE_KEY = 'ranchCareState_v1';

export const LIVESTOCK_BREEDING_RUNTIME_CONFIG: Readonly<
  Record<LivestockKind, LivestockBreedingRuntimeSpec>
> = {
  chicken: {
    animalType: 'chicken',
    feedItemId: LIVESTOCK_ECONOMY_CONFIG.chicken.feedRequirement.feedItemId,
    feedPrice: LIVESTOCK_ECONOMY_CONFIG.chicken.feedRequirement.feedUnitCost, // 10 Gold
    dailyFeedUnits: LIVESTOCK_ECONOMY_CONFIG.chicken.feedRequirement.dailyFeedUnits,
    offspringKind: LIVESTOCK_ECONOMY_CONFIG.chicken.breeding.offspringKind,
    offspringLabel: 'Chick',
    offspringLabelMy: 'ကြက်ပေါက်',
    growthMinDays: LIVESTOCK_ECONOMY_CONFIG.chicken.growthDurationDays.min, // 2
    growthMaxDays: LIVESTOCK_ECONOMY_CONFIG.chicken.growthDurationDays.max, // 3
    gestationGameDays: 1,
    cooldownDays: LIVESTOCK_ECONOMY_CONFIG.chicken.breeding.cooldownDays, // 4
    breedingCost: LIVESTOCK_ECONOMY_CONFIG.chicken.breeding.breedingCost, // 50
    requiresOppositeGender: LIVESTOCK_ECONOMY_CONFIG.chicken.breeding.requiresOppositeGender,
    maxOffspringPerCycle: LIVESTOCK_ECONOMY_CONFIG.chicken.breeding.maxOffspringPerCycle,
    autoDieWhenUnfed: false,
  },
  pig: {
    animalType: 'pig',
    feedItemId: LIVESTOCK_ECONOMY_CONFIG.pig.feedRequirement.feedItemId,
    feedPrice: LIVESTOCK_ECONOMY_CONFIG.pig.feedRequirement.feedUnitCost, // 60 Gold
    dailyFeedUnits: LIVESTOCK_ECONOMY_CONFIG.pig.feedRequirement.dailyFeedUnits,
    offspringKind: LIVESTOCK_ECONOMY_CONFIG.pig.breeding.offspringKind,
    offspringLabel: 'Piglet',
    offspringLabelMy: 'ဝက်ပေါက်',
    growthMinDays: LIVESTOCK_ECONOMY_CONFIG.pig.growthDurationDays.min, // 14
    growthMaxDays: LIVESTOCK_ECONOMY_CONFIG.pig.growthDurationDays.max, // 21
    gestationGameDays: 3,
    cooldownDays: LIVESTOCK_ECONOMY_CONFIG.pig.breeding.cooldownDays, // 7
    breedingCost: LIVESTOCK_ECONOMY_CONFIG.pig.breeding.breedingCost, // 250
    requiresOppositeGender: LIVESTOCK_ECONOMY_CONFIG.pig.breeding.requiresOppositeGender,
    maxOffspringPerCycle: LIVESTOCK_ECONOMY_CONFIG.pig.breeding.maxOffspringPerCycle,
    autoDieWhenUnfed: false,
  },
  cow: {
    animalType: 'cow',
    feedItemId: LIVESTOCK_ECONOMY_CONFIG.cow.feedRequirement.feedItemId,
    feedPrice: LIVESTOCK_ECONOMY_CONFIG.cow.feedRequirement.feedUnitCost, // 85 Gold
    dailyFeedUnits: LIVESTOCK_ECONOMY_CONFIG.cow.feedRequirement.dailyFeedUnits,
    offspringKind: LIVESTOCK_ECONOMY_CONFIG.cow.breeding.offspringKind,
    offspringLabel: 'Calf',
    offspringLabelMy: 'နွားပေါက်',
    growthMinDays: LIVESTOCK_ECONOMY_CONFIG.cow.growthDurationDays.min, // 5
    growthMaxDays: LIVESTOCK_ECONOMY_CONFIG.cow.growthDurationDays.max, // 7
    gestationGameDays: 2,
    cooldownDays: LIVESTOCK_ECONOMY_CONFIG.cow.breeding.cooldownDays, // 10
    breedingCost: LIVESTOCK_ECONOMY_CONFIG.cow.breeding.breedingCost, // 500
    requiresOppositeGender: LIVESTOCK_ECONOMY_CONFIG.cow.breeding.requiresOppositeGender,
    maxOffspringPerCycle: LIVESTOCK_ECONOMY_CONFIG.cow.breeding.maxOffspringPerCycle,
    autoDieWhenUnfed: false,
  },
};

export const FEED_ITEM_TO_KIND: Readonly<Record<LivestockFeedItemId, LivestockKind>> = {
  chicken_feed: 'chicken',
  pig_feed: 'pig',
  cow_feed: 'cow',
};

export const ANIMAL_LABEL_MY: Readonly<Record<LivestockKind, string>> = {
  chicken: 'ကြက်',
  pig: 'ဝက်',
  cow: 'နွား',
};

export const FEED_LABEL_MY: Readonly<Record<LivestockFeedItemId, string>> = {
  chicken_feed: 'ကြက်စာ',
  pig_feed: 'ဝက်စာ',
  cow_feed: 'နွားစာ',
};

export function isLivestockFeedItemId(value: unknown): value is LivestockFeedItemId {
  return value === 'chicken_feed' || value === 'pig_feed' || value === 'cow_feed';
}

export function getFeedItemForAnimal(kind: LivestockKind): LivestockFeedItemId {
  return LIVESTOCK_BREEDING_RUNTIME_CONFIG[kind].feedItemId;
}

export function getFeedUnitPrice(feedItemId: LivestockFeedItemId): number {
  const kind = FEED_ITEM_TO_KIND[feedItemId];
  return LIVESTOCK_BREEDING_RUNTIME_CONFIG[kind].feedPrice;
}

/**
 * Deterministic growth duration within Step 87 [min, max] game-day range for each animal instance,
 * ensuring stability across reloads, restarts, and offline calculations.
 */
export function resolveTargetGrowthDays(kind: LivestockKind, animalId: string): number {
  const spec = LIVESTOCK_BREEDING_RUNTIME_CONFIG[kind];
  const span = Math.max(0, spec.growthMaxDays - spec.growthMinDays);
  if (span === 0) return spec.growthMinDays;
  let hash = 2166136261;
  for (let i = 0; i < animalId.length; i++) {
    hash ^= animalId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return spec.growthMinDays + (Math.abs(hash) % (span + 1));
}

export function computeGrowthStageFromProgress(progress: number): LivestockGrowthStage {
  if (progress >= 100) return 'adult';
  if (progress >= 40) return 'juvenile';
  return 'baby';
}

export function isAnimalReadyForBreeding(
  animal: RanchAnimalRecord,
  currentGameDay: number,
  activeJobs?: RanchBreedingJobRecord[]
): { eligible: boolean; reasonMy?: string } {
  if (animal.sold || animal.status !== 'owned') {
    return { eligible: false, reasonMy: 'မပိုင်ဆိုင်သော တိရစ္ဆာန်' };
  }
  if (animal.growthStage !== 'adult') {
    return { eligible: false, reasonMy: 'အရွယ်ရောက်ပြီးမှသာ မျိုးပွားနိုင်သည်' };
  }
  if (animal.activeBreedingJobId) {
    return { eligible: false, reasonMy: 'မျိုးပွားခြင်း လုပ်ဆောင်နေဆဲ' };
  }
  if (
    activeJobs &&
    activeJobs.some(
      (j) =>
        (j.status === 'gestating' || j.status === 'waiting_capacity') &&
        (j.maleAnimalId === animal.animalId || j.femaleAnimalId === animal.animalId)
    )
  ) {
    return { eligible: false, reasonMy: 'မျိုးပွားခြင်း လုပ်ဆောင်နေဆဲ' };
  }
  if (animal.breedingStatus.cooldownUntilDay > currentGameDay) {
    const left = Math.ceil(animal.breedingStatus.cooldownUntilDay - currentGameDay);
    return { eligible: false, reasonMy: `အနားယူချိန် ${left} ရက်ကျန်` };
  }
  if (!animal.isFedToday || animal.healthStatus === 'hungry' || (animal.hungerLevel ?? 0) > 0) {
    return { eligible: false, reasonMy: 'အစာကျွေးပြီးမှသာ မျိုးပွားနိုင်သည်' };
  }
  return { eligible: true };
}
