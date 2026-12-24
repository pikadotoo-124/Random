/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  CatBreedId,
  DogBreedId,
  PetBreedDef,
  PetBreedId,
  PetFoodDef,
  PetFoodItemId,
  PetSpecies,
} from '../types';

/**
 * Step 95: Town Center Premium Pet Shop Configuration
 * Located on prime open grass right on the SW main cobbled boulevard (tx: 19..21, ty: 33..34),
 * zero overlap with roads, Grocery (23..25, 33..34), West Market (12..14, 33..34), or Pocket Park.
 */
export const PET_SHOP_CONFIG = {
  id: 'town_pet_shop',
  nameMy: 'အိမ်မွေးတိရစ္ဆာန်ဆိုင်',
  nameEn: 'Pet Shop',
  displayLabel: '🐾 အိမ်မွေးတိရစ္ဆာန်ဆိုင် (Pet Shop)',
  buildingTex: 'obj_house_pet_shop',
  bounds: {
    minX: 19,
    minY: 33,
    maxX: 21,
    maxY: 34,
  },
  merchant: {
    id: 'merchant_pet_shop',
    npcKey: 'npc_pet_merchant',
    nameMy: 'မမြတ်နိုး',
    nameEn: 'Ma Myat Noe',
    labelMy: 'မမြတ်နိုး • အိမ်မွေးတိရစ္ဆာန်ဆိုင်',
    tileX: 20,
    tileY: 35,
    facing: 'down' as const,
    accentColor: '#f59e0b',
    greetingMy:
      'မင်္ဂလာပါ! ချစ်စရာ ခွေးနှင့်ကြောင်လေးများနှင့် အာဟာရပြည့် အစာများကို ရွေးချယ်ဝယ်ယူနိုင်ပါတယ်ရှင့်။',
  },
  displayPets: [
    { species: 'dog' as PetSpecies, breedId: 'shiba_inu' as PetBreedId, tileX: 19.1, tileY: 35.45 },
    { species: 'cat' as PetSpecies, breedId: 'bengal' as PetBreedId, tileX: 21.15, tileY: 35.35 },
  ],
} as const;

/** Initial per-player ownership limits (future-slot expandable architecture) */
export const MAX_DOGS_PER_PLAYER = 1;
export const MAX_CATS_PER_PLAYER = 1;
export const PET_HUNGRY_THRESHOLD = 35;

/**
 * 5 Distinct Dog Breeds (Cosmetic quality tiers only — zero gameplay advantage).
 */
export const DOG_BREEDS: readonly PetBreedDef[] = [
  {
    id: 'shiba_inu',
    species: 'dog',
    nameEn: 'Shiba Inu',
    nameMy: 'ရှီဘာအီနု (Shiba Inu)',
    qualityTier: 'standard',
    qualityLabelMy: 'ချစ်စရာအလတ်စား',
    priceGold: 5000,
    descriptionMy: 'ချစ်စရာကောင်းသော လိမ္မော်ရောင်အမွေးနှင့် အမြီးကောက်လေးပါသည့် အလတ်စားခွေးလေး။',
    spriteKey: 'pet_dog_shiba_inu',
    scale: 0.94,
    coatPrimary: '#d98a3c',
    coatSecondary: '#f7ebd4',
    accentColor: '#9c5221',
    eyeColor: '#2a1d14',
  },
  {
    id: 'beagle',
    species: 'dog',
    nameEn: 'Beagle',
    nameMy: 'ဘီဂယ်လ် (Beagle)',
    qualityTier: 'fine',
    qualityLabelMy: 'နားရှည်သွက်လက်',
    priceGold: 12000,
    descriptionMy: 'နားရွက်ရှည်ရှည်၊ အညိုနှင့် အဖြူအကွက်လှပပြီး ရင်းနှီးလွယ်သော ခွေးအမျိုးအစား။',
    spriteKey: 'pet_dog_beagle',
    scale: 0.96,
    coatPrimary: '#8c532c',
    coatSecondary: '#f5f0e6',
    accentColor: '#2d241e',
    eyeColor: '#362214',
  },
  {
    id: 'corgi',
    species: 'dog',
    nameEn: 'Corgi',
    nameMy: 'ကော်ဂီ (Corgi)',
    qualityTier: 'deluxe',
    qualityLabelMy: 'ခြေတိုချစ်စဖွယ်',
    priceGold: 22000,
    descriptionMy: 'ခြေထောက်တိုတို၊ ကိုယ်ထည်ရှည်ရှည်နှင့် နားထောင်ထောင် ချစ်စဖွယ် ကော်ဂီလေး။',
    spriteKey: 'pet_dog_corgi',
    scale: 0.92,
    coatPrimary: '#e08e36',
    coatSecondary: '#fbf6ed',
    accentColor: '#a6571f',
    eyeColor: '#2d1c10',
  },
  {
    id: 'golden_retriever',
    species: 'dog',
    nameEn: 'Golden Retriever',
    nameMy: 'ဂိုးဒင်း ရီထရီဗာ',
    qualityTier: 'premium',
    qualityLabelMy: 'ရွှေရောင်အမွေးရှည်',
    priceGold: 32000,
    descriptionMy: 'နူးညံ့တောက်ပသော ရွှေရောင်အမွေးရှည်နှင့် သစ္စာရှိသည့် Premium အိမ်မွေးခွေး။',
    spriteKey: 'pet_dog_golden_retriever',
    scale: 1.08,
    coatPrimary: '#d9a441',
    coatSecondary: '#f7dfa4',
    accentColor: '#a87020',
    eyeColor: '#2e1e10',
  },
  {
    id: 'husky',
    species: 'dog',
    nameEn: 'Husky',
    nameMy: 'ဟပ်စကီး (Husky)',
    qualityTier: 'signature',
    qualityLabelMy: 'ထူးခြားအလှဆုံး',
    priceGold: 45000,
    descriptionMy: 'ထူထဲသော အမွေး၊ ထင်ရှားသောမျက်နှာကွက်နှင့် ကြည်လင်ပြာလဲ့သော မျက်လုံးပိုင်ရှင်။',
    spriteKey: 'pet_dog_husky',
    scale: 1.1,
    coatPrimary: '#636d7a',
    coatSecondary: '#f3f6fa',
    accentColor: '#2f3742',
    eyeColor: '#56b4e9',
  },
];

/**
 * 5 Distinct Cat Breeds (Cosmetic quality tiers only — zero gameplay advantage).
 */
export const CAT_BREEDS: readonly PetBreedDef[] = [
  {
    id: 'domestic_shorthair',
    species: 'cat',
    nameEn: 'Domestic Shorthair',
    nameMy: 'အိမ်မွေးကြောင် (Shorthair)',
    qualityTier: 'standard',
    qualityLabelMy: 'သဘာဝကျချစ်စရာ',
    priceGold: 5000,
    descriptionMy: 'သဘာဝကျပြီး နေအိမ်နှင့် လိုက်ဖက်သည့် အလတ်စား အိမ်မွေးကြောင်လေး။',
    spriteKey: 'pet_cat_domestic_shorthair',
    scale: 0.9,
    coatPrimary: '#b8824e',
    coatSecondary: '#f2e4ce',
    accentColor: '#5e3d21',
    eyeColor: '#4c7c44',
  },
  {
    id: 'british_shorthair',
    species: 'cat',
    nameEn: 'British Shorthair',
    nameMy: 'ဗြိတိသျှ ရှော့ထဲယား',
    qualityTier: 'fine',
    qualityLabelMy: 'မျက်နှာဝိုင်းထူထဲ',
    priceGold: 12000,
    descriptionMy: 'မျက်နှာဝိုင်းဝိုင်း၊ နူးညံ့ထူထဲသော မီးခိုးပြာရောင်အမွေးနှင့် တည်ငြိမ်လှပသည့် ကြောင်။',
    spriteKey: 'pet_cat_british_shorthair',
    scale: 0.94,
    coatPrimary: '#6f7b87',
    coatSecondary: '#b3bdc7',
    accentColor: '#454f59',
    eyeColor: '#d99a26',
  },
  {
    id: 'persian',
    species: 'cat',
    nameEn: 'Persian',
    nameMy: 'ပါရှန်းကြောင် (Persian)',
    qualityTier: 'deluxe',
    qualityLabelMy: 'အမွေးရှည်မျက်နှာပြည့်',
    priceGold: 22000,
    descriptionMy: 'တိမ်တိုက်ကဲ့သို့ နူးညံ့ထူထဲသော အဖြူရောင်အမွေးရှည်နှင့် Premium အသွင်အပြင်။',
    spriteKey: 'pet_cat_persian',
    scale: 0.96,
    coatPrimary: '#f2ede6',
    coatSecondary: '#ffffff',
    accentColor: '#cfc4b6',
    eyeColor: '#3b82c4',
  },
  {
    id: 'maine_coon',
    species: 'cat',
    nameEn: 'Maine Coon',
    nameMy: 'မိန်းကွန်း (Maine Coon)',
    qualityTier: 'premium',
    qualityLabelMy: 'ကိုယ်ထည်ကြီးနားထောင်',
    priceGold: 32000,
    descriptionMy: 'ကိုယ်ထည်ကြီးမားခမ်းနားပြီး နားဖျားအမွေးစုလေးများနှင့် အမြီးဖွားဖွား Premium ကြောင်။',
    spriteKey: 'pet_cat_maine_coon',
    scale: 1.06,
    coatPrimary: '#7d5a3b',
    coatSecondary: '#e8dcc8',
    accentColor: '#3e2918',
    eyeColor: '#69994a',
  },
  {
    id: 'bengal',
    species: 'cat',
    nameEn: 'Bengal',
    nameMy: 'ဘင်္ဂေါကြောင် (Bengal)',
    qualityTier: 'signature',
    qualityLabelMy: 'အစက်အပြောက်ထူးခြား',
    priceGold: 45000,
    descriptionMy: 'ကျားသစ်ကဲ့သို့ ထူးခြားလှပသည့် ရွှေညိုရောင် အစက်အပြောက်အမွေးနှင့် အထူးကြောင်။',
    spriteKey: 'pet_cat_bengal',
    scale: 0.98,
    coatPrimary: '#d49538',
    coatSecondary: '#f5deb3',
    accentColor: '#4f2c14',
    eyeColor: '#4fa357',
  },
];

export const ALL_PET_BREEDS: readonly PetBreedDef[] = [...DOG_BREEDS, ...CAT_BREEDS];

export const PET_BREED_BY_ID = new Map<string, PetBreedDef>(
  ALL_PET_BREEDS.map((b) => [b.id, b])
);

export function getPetBreedDef(breedId: string | undefined): PetBreedDef | undefined {
  return breedId ? PET_BREED_BY_ID.get(breedId) : undefined;
}

export function isDogBreedId(id: string): id is DogBreedId {
  return DOG_BREEDS.some((b) => b.id === id);
}

export function isCatBreedId(id: string): id is CatBreedId {
  return CAT_BREEDS.some((b) => b.id === id);
}

/**
 * 6 Distinct Species-Specific Pet Foods (Exact Step 95 Pricing)
 */
export const PET_FOOD_CATALOG: readonly PetFoodDef[] = [
  {
    id: 'dog_food_basic',
    species: 'dog',
    tier: 'basic',
    nameEn: 'Basic Dog Food',
    nameMy: 'ခွေးစာ (အခြေခံ)',
    priceGold: 100,
    hungerRestore: 40,
    happinessBonus: 8,
    sparkleBurst: false,
    icon: '🦴',
    descriptionMy: 'ခွေးလေးများအတွက် အခြေခံအာဟာရပြည့် အစာ။ (Hunger +40)',
  },
  {
    id: 'dog_food_premium',
    species: 'dog',
    tier: 'premium',
    nameEn: 'Premium Dog Food',
    nameMy: 'ခွေးစာ (အထူး)',
    priceGold: 500,
    hungerRestore: 75,
    happinessBonus: 18,
    sparkleBurst: false,
    icon: '🥩',
    descriptionMy: 'အရသာကောင်းမွန်ပြီး အမွေးလှစေသော အထူးခွေးစာ။ (Hunger +75)',
  },
  {
    id: 'dog_food_luxury',
    species: 'dog',
    tier: 'luxury',
    nameEn: 'Luxury Dog Food',
    nameMy: 'ခွေးစာ (အဆင့်မြင့်)',
    priceGold: 1500,
    hungerRestore: 100,
    happinessBonus: 30,
    sparkleBurst: true,
    icon: '🍗',
    descriptionMy: 'ခွေးလေး အလွန်နှစ်သက်ပြီး Sparkle Animation ပါဝင်သော Luxury အစာ။ (Hunger +100)',
  },
  {
    id: 'cat_food_basic',
    species: 'cat',
    tier: 'basic',
    nameEn: 'Basic Cat Food',
    nameMy: 'ကြောင်စာ (အခြေခံ)',
    priceGold: 100,
    hungerRestore: 40,
    happinessBonus: 8,
    sparkleBurst: false,
    icon: '🐟',
    descriptionMy: 'ကြောင်လေးများအတွက် အခြေခံငါးအရသာ အစာ။ (Hunger +40)',
  },
  {
    id: 'cat_food_premium',
    species: 'cat',
    tier: 'premium',
    nameEn: 'Premium Cat Food',
    nameMy: 'ကြောင်စာ (အထူး)',
    priceGold: 500,
    hungerRestore: 75,
    happinessBonus: 18,
    sparkleBurst: false,
    icon: '🍤',
    descriptionMy: 'ပုစွန်နှင့် ငါးဆီပါဝင်သည့် အထူးကြောင်စာ။ (Hunger +75)',
  },
  {
    id: 'cat_food_luxury',
    species: 'cat',
    tier: 'luxury',
    nameEn: 'Luxury Cat Food',
    nameMy: 'ကြောင်စာ (အဆင့်မြင့်)',
    priceGold: 1500,
    hungerRestore: 100,
    happinessBonus: 30,
    sparkleBurst: true,
    icon: '🍣',
    descriptionMy: 'ကြောင်လေး အလွန်နှစ်သက်ပြီး Sparkle Animation ပါဝင်သော Luxury အစာ။ (Hunger +100)',
  },
];

export const PET_FOOD_BY_ID = new Map<PetFoodItemId, PetFoodDef>(
  PET_FOOD_CATALOG.map((f) => [f.id, f])
);

export function getPetFoodDef(itemId: string | undefined): PetFoodDef | undefined {
  return itemId ? PET_FOOD_BY_ID.get(itemId as PetFoodItemId) : undefined;
}

export function isPetFoodForSpecies(itemId: string, species: PetSpecies): boolean {
  const def = getPetFoodDef(itemId);
  return Boolean(def && def.species === species);
}

/**
 * Validates and sanitizes custom Pet Names (safe characters, 1–18 chars).
 */
export function validatePetName(raw: unknown): { ok: boolean; name?: string; reason?: string } {
  if (typeof raw !== 'string') {
    return { ok: false, reason: 'အမည်ကို စာသားအဖြစ် ထည့်သွင်းပါ' };
  }
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>`]/g, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length < 1) {
    return { ok: false, reason: 'အိမ်မွေးတိရစ္ဆာန်အမည် ထည့်သွင်းပါ' };
  }
  if (cleaned.length > 18) {
    return { ok: false, reason: 'အမည်သည် အက္ခရာ ၁၈ လုံးထက် မကျော်ရပါ' };
  }
  const lower = cleaned.toLowerCase();
  const blocked = ['admin', 'system', 'gm', 'fuck', 'shit'];
  if (blocked.some((w) => lower === w)) {
    return { ok: false, reason: 'သင့်တော်သော အမည်တစ်ခု ရွေးချယ်ပါ' };
  }
  return { ok: true, name: cleaned };
}

/** Deterministic furniture/pet purchase price constants */
export const DOG_HOUSE_PRICE_GOLD = 800;
export const CAT_BED_PRICE_GOLD = 600;
