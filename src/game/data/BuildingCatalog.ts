/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AUNTY_GYI_CATALOG, ITEMS, MERCHANT_CATALOG } from '../constants';
import { CROP_CATALOG_LIST } from '../farming/cropCatalog';
import { BuildingType, ItemId } from '../types';

export type BuildMenuCategoryId =
  | 'houses'
  | 'fencing'
  | 'lighting_fire'
  | 'tools_weapons'
  | 'decoration';

export interface BuildMenuCategoryDef {
  id: BuildMenuCategoryId;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
}

export interface ModularBuildingSpec {
  type: BuildingType;
  title: string;
  shortName: string;
  sizeLabel: string;
  icon: string;
  category: BuildMenuCategoryId | 'storage';
  description: string;
  footprint: { width: number; height: number };
  supportsRotation: boolean;
  isFencingConnectable: boolean;
  isGate?: boolean;
  isNonSolid?: boolean;
  farmPlotAllowed?: boolean;
  hiddenFromBuildMenu?: boolean;
  recipeId?: string;
  craftIngredients: Array<{ itemId: ItemId; count: number; name: string; icon: string }>;
  shopHint?: string;
}

export const BUILD_MENU_CATEGORIES: readonly BuildMenuCategoryDef[] = [
  {
    id: 'houses',
    label: 'အိမ်များ (Houses)',
    shortLabel: 'အိမ်များ',
    icon: '🏡',
    description: 'အိမ်ရာဇုန် (Homestead District) အတွင်း နေထိုင်ရန် အိမ်အမျိုးအစားများ',
  },
  {
    id: 'fencing',
    label: 'ခြံစည်းရိုးနှင့် တံခါး (Fences & Gates)',
    shortLabel: 'ခြံစည်းရိုး',
    icon: '🚪',
    description: 'အလိုအလျောက်ချိတ်ဆက်နိုင်သော ခြံစည်းရိုး၊ တံခါးနှင့် တိုင်အမျိုးအစားများ',
  },
  {
    id: 'lighting_fire',
    label: 'မီးအိမ်နှင့် မီးဖို (Lighting & Fire)',
    shortLabel: 'မီးဖို/မီးအိမ်',
    icon: '🔥',
    description: 'ချက်ပြုတ်ရန် မီးဖိုနှင့် ညဘက်အလင်းပေးသော မီးအိမ်တိုင်များ',
  },
  {
    id: 'tools_weapons',
    label: 'လက်နက်နှင့် ကိရိယာ (Tools & Gear)',
    shortLabel: 'ကိရိယာ',
    icon: '🎣',
    description: 'ငါးမျှားတံနှင့် လုပ်ငန်းသုံးကိရိယာများ ဖန်တီး/စစ်ဆေးရန်',
  },
  {
    id: 'decoration',
    label: 'အလှဆင်ပစ္စည်း (Decoration)',
    shortLabel: 'အလှဆင်',
    icon: '🪴',
    description: 'အိမ်ခြံဝင်းကို လှပစေသော ပန်းအိုး၊ ပန်းခင်းနှင့် ထိုင်ခုံများ',
  },
];

export const MODULAR_BUILDING_CATALOG: Record<BuildingType, ModularBuildingSpec> = {
  house_small: {
    type: 'house_small',
    title: 'သစ်သားအိမ်ငယ်',
    shortName: 'အိမ်ငယ်',
    sizeLabel: '၂×၂ ကွက်',
    icon: '🏡',
    category: 'houses',
    description: 'နွေးထွေးသော အမိုး၊ ပြတင်းပေါက်နှင့် မီးလင်းဖို ပါရှိသည့် သက်တောင့်သက်သာ သစ်သားအိမ်ငယ်။',
    footprint: { width: 2, height: 2 },
    supportsRotation: false,
    isFencingConnectable: false,
    recipeId: 'craft_house',
    craftIngredients: [
      { itemId: 'wood', count: 15, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 8, name: 'ကျောက်တုံး', icon: '🪨' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 120 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  house_medium: {
    type: 'house_medium',
    title: 'နှစ်ထပ်သစ်သားအိမ်',
    shortName: 'နှစ်ထပ်အိမ်',
    sizeLabel: '၃×၂ ကွက်',
    icon: '🏘️',
    category: 'houses',
    description: 'ကျယ်ဝန်းသော နှစ်ထပ်သစ်သားနှင့် ကျောက်သားစပ် လူနေအိမ်ကောင်း။',
    footprint: { width: 3, height: 2 },
    supportsRotation: false,
    isFencingConnectable: false,
    recipeId: 'craft_house_medium',
    craftIngredients: [
      { itemId: 'wood', count: 25, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 14, name: 'ကျောက်တုံး', icon: '🪨' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 220 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  house_large: {
    type: 'house_large',
    title: 'စံအိမ်ကြီး',
    shortName: 'စံအိမ်ကြီး',
    sizeLabel: '၃×၃ ကွက်',
    icon: '🏰',
    category: 'houses',
    description: 'ခမ်းနားထည်ဝါသော ဥယျာဉ်စံအိမ်ကြီး။ ခိုင်ခံ့သော ကျောက်အုတ်မြစ်နှင့် နှစ်ထပ်ခေါင်မိုး ပါရှိသည်။',
    footprint: { width: 3, height: 3 },
    supportsRotation: false,
    isFencingConnectable: false,
    recipeId: 'craft_house_large',
    craftIngredients: [
      { itemId: 'wood', count: 40, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 24, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 10, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 360 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  fence_wood: {
    type: 'fence_wood',
    title: 'သစ်သားခြံစည်းရိုး',
    shortName: 'ခြံစည်းရိုး',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪵',
    category: 'fencing',
    description: 'ဘေးချင်းကပ် ခြံစည်းရိုး၊ တံခါးနှင့် တိုင်များဖြင့် အလိုအလျောက် ချိတ်ဆက်ကာရံနိုင်သည်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: true,
    farmPlotAllowed: true,
    recipeId: 'craft_fence',
    craftIngredients: [
      { itemId: 'wood', count: 2, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'fiber', count: 1, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 8 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  fence_gate: {
    type: 'fence_gate',
    title: 'ခြံစည်းရိုးတံခါး (Gate)',
    shortName: 'ခြံတံခါး',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🚪',
    category: 'fencing',
    description: 'ခြံစည်းရိုးတန်းနှင့် ချိတ်ဆက်တပ်ဆင်နိုင်ပြီး [E] ဖြင့် ဖွင့်/ပိတ် ဖြတ်သန်းနိုင်သော တံခါး။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: true,
    isGate: true,
    farmPlotAllowed: true,
    recipeId: 'craft_fence_gate',
    craftIngredients: [
      { itemId: 'wood', count: 3, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 1, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 1, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 16 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  fence_gate_post: {
    type: 'fence_gate_post',
    title: 'ခြံတံခါးတိုင် (Gate Post)',
    shortName: 'တံခါးတိုင်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪵',
    category: 'fencing',
    description: 'တံခါးပေါက်ဘေးနှင့် ခြံဝင်ပေါက်များတွင် လှပခိုင်ခံ့စွာ တပ်ဆင်နိုင်သော မီးအိမ်ထိပ်တိုင်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: true,
    farmPlotAllowed: true,
    recipeId: 'craft_fence_gate_post',
    craftIngredients: [
      { itemId: 'wood', count: 2, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 1, name: 'ကျောက်တုံး', icon: '🪨' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 10 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  fence_corner_post: {
    type: 'fence_corner_post',
    title: 'ခြံထောင့်တိုင် (Corner Post)',
    shortName: 'ထောင့်တိုင်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🧱',
    category: 'fencing',
    description: 'ခြံစည်းရိုး ထောင့်ချိုးများတွင် ကျောက်ခြေခံတိုင်ဖြင့် သပ်ရပ်စွာ ချိတ်ဆက်ပေးသည်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: true,
    farmPlotAllowed: true,
    recipeId: 'craft_fence_corner_post',
    craftIngredients: [
      { itemId: 'wood', count: 2, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 2, name: 'ကျောက်တုံး', icon: '🪨' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 12 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  campfire: {
    type: 'campfire',
    title: 'မီးဖို (Campfire)',
    shortName: 'မီးဖို',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🔥',
    category: 'lighting_fire',
    description: 'အသားနှင့် ငါးများ ကင်ချက်ရန်နှင့် ညအခါ အနွေးဓာတ်ရရှိစေရန် ကျောက်စီမီးဖို။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    recipeId: 'craft_campfire',
    craftIngredients: [
      { itemId: 'wood', count: 5, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 2, name: 'ကျောက်တုံး', icon: '🪨' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 18 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  lantern: {
    type: 'lantern',
    title: 'မီးအိမ်တိုင် (Lantern)',
    shortName: 'မီးအိမ်တိုင်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🏮',
    category: 'lighting_fire',
    description: 'ညအခါ မိမိခြံဝင်းကို ရွှေဝါရောင် လင်းထိန်စေရန် သစ်သားမီးတိုင်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    recipeId: 'craft_lantern',
    craftIngredients: [
      { itemId: 'wood', count: 4, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 2, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 2, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 30 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_bench: {
    type: 'decor_bench',
    title: 'ဥယျာဉ်ထိုင်ခုံ',
    shortName: 'ဥယျာဉ်ထိုင်ခုံ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪑',
    category: 'decoration',
    description: 'အိမ်ခြံဝင်းအပြင်တွင် အပန်းဖြေအလှဆင်ရန် သစ်သားထိုင်ခုံ။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင် / အလှဆင်ပစ္စည်း',
  },
  decor_flower_pot: {
    type: 'decor_flower_pot',
    title: 'ပန်းအိုးအလှ',
    shortName: 'ပန်းအိုးအလှ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪴',
    category: 'decoration',
    description: 'အိမ်ရှေ့နှင့် ခြံဝင်းအလှဆင်ရန် ရောင်စုံပန်းအိုးငယ်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 15 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_flowerbed: {
    type: 'decor_flowerbed',
    title: 'ပန်းခင်းငယ်',
    shortName: 'ပန်းခင်းငယ်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌷',
    category: 'decoration',
    description: 'ခြံဝင်းထဲတွင် စိုက်ပျိုးအလှဆင်နိုင်သော သစ်သားဘောင်ပန်းခင်း။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 24 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_flower_stand: {
    type: 'decor_flower_stand',
    title: 'ပန်းစင်အလှ',
    shortName: 'ပန်းစင်အလှ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '💐',
    category: 'decoration',
    description: 'ပန်းမျိုးစုံ တင်ဆင်နိုင်သော သစ်သားပန်းစင်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 32 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  // Strictly hidden from Build Menu UI — existing placed chests remain 100% interactive & persistent.
  storage_box: {
    type: 'storage_box',
    title: 'သိုလှောင်သေတ္တာ',
    shortName: 'သိုလှောင်သေတ္တာ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '📦',
    category: 'storage',
    description: 'ပိုလျှံသော ပစ္စည်းများနှင့် သယံဇာတများကို လုံခြုံစွာ သိမ်းဆည်းနိုင်သည့် သစ်သားသေတ္တာ။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    hiddenFromBuildMenu: true,
    craftIngredients: [
      { itemId: 'wood', count: 8, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'fiber', count: 2, name: 'အမျှင်', icon: '🌾' },
    ],
  },
};

export function getModularBuildingSpec(type: BuildingType): ModularBuildingSpec {
  return MODULAR_BUILDING_CATALOG[type] || MODULAR_BUILDING_CATALOG.house_small;
}

export function getVisibleBuildMenuSpecs(category?: BuildMenuCategoryId): ModularBuildingSpec[] {
  return Object.values(MODULAR_BUILDING_CATALOG).filter(
    (spec) => !spec.hiddenFromBuildMenu && (!category || spec.category === category)
  );
}

export interface ShopDirectoryMerchant {
  id: string;
  name: string;
  npcName: string;
  coords: { x: number; y: number };
  specialty: string;
  icon: string;
  accentColor: string;
}

export const SHOP_DIRECTORY_MERCHANTS: readonly ShopDirectoryMerchant[] = [
  {
    id: 'barnaby_general',
    name: 'ဘားနဘီ၏ အထွေထွေကုန်စုံဆိုင်',
    npcName: 'ဘားနဘီ (ကုန်သည်)',
    coords: { x: 24, y: 28 },
    specialty: 'အိမ်၊ ခြံစည်းရိုး၊ မီးအိမ်၊ အလှဆင်ပစ္စည်း၊ ကိရိယာ ဝယ်ယူ & အစားအစာ/သယံဇာတ ရောင်းချရန်',
    icon: '🏪',
    accentColor: 'amber',
  },
  {
    id: 'maya_grocery',
    name: 'မာယာ၏ ကုန်စိမ်းနှင့်သစ်သီးဆိုင်',
    npcName: 'မာယာ (ကုန်စိမ်းသည်)',
    coords: { x: 24, y: 35 },
    specialty: 'ကင်ပြီးသား အစားအစာ၊ ငါး၊ အသားနှင့် သယံဇာတများ ရောင်းချ/ဝယ်ယူရန်',
    icon: '🥬',
    accentColor: 'emerald',
  },
  {
    id: 'aria_market',
    name: 'အာရီယာ၏ ဈေးဆိုင်တန်း',
    npcName: 'အာရီယာ (ဈေးသည်)',
    coords: { x: 35, y: 33 },
    specialty: 'ချက်ပြုတ်ပြီး အစားအစာများနှင့် ရွာထွက်ကုန်ပစ္စည်းများ အရောင်းအဝယ်',
    icon: '🧺',
    accentColor: 'orange',
  },
  {
    id: 'aunty_gyi_clothing',
    name: 'Aunty Gyi Clothing Boutique',
    npcName: 'အန်တီကြီး (ဖက်ရှင်ဆိုင်)',
    coords: { x: 27, y: 25 },
    specialty: 'ဝတ်စုံ (Suits)၊ ဦးထုပ်၊ ဖိနပ်၊ ဘောင်းဘီ၊ အင်္ကျီနှင့် အသုံးအဆောင်များ ဝယ်ယူရန်',
    icon: '👗',
    accentColor: 'pink',
  },
];

export type ShopInfoGroupId =
  | 'food'
  | 'raw_materials'
  | 'building_materials'
  | 'tools_weapons'
  | 'clothing';

export interface ShopDirectoryEntry {
  id: string;
  name: string;
  icon: string;
  group: ShopInfoGroupId;
  buyPrice?: number;
  sellPrice?: number;
  shopLabel: string;
  note?: string;
}

export const SHOP_DIRECTORY_GROUP_LABELS: Record<ShopInfoGroupId, { label: string; icon: string }> = {
  food: { label: 'အစားအသောက် (Food)', icon: '🍖' },
  raw_materials: { label: 'ကုန်ကြမ်းပစ္စည်း (Raw Materials)', icon: '🪵' },
  building_materials: { label: 'ဆောက်လုပ်ရေးနှင့် အလှဆင် (Building)', icon: '🏠' },
  tools_weapons: { label: 'ကိရိယာနှင့် လက်နက် (Tools & Gear)', icon: '🎣' },
  clothing: { label: 'အဝတ်အထည် (Clothing)', icon: '👗' },
};

export function buildShopDirectoryEntries(): ShopDirectoryEntry[] {
  const entries: ShopDirectoryEntry[] = [];
  const tradeableMarketPlace = 'ဘားနဘီ (24,28) / မာယာ (24,35) / အာရီယာ (35,33)';

  // 1. Food & Hunt Meat items
  for (const id of ['cooked_meat', 'grilled_fish', 'meat', 'fish', 'boar_meat', 'leopard_meat'] as ItemId[]) {
    const def = ITEMS[id];
    const cat = MERCHANT_CATALOG.find((c) => c.id === id);
    entries.push({
      id,
      name: def.name,
      icon: def.icon,
      group: 'food',
      buyPrice: cat?.price,
      sellPrice: def.sellPrice,
      shopLabel: tradeableMarketPlace,
      note:
        id === 'cooked_meat' || id === 'grilled_fish'
          ? 'မီးဖိုတွင် ချက်ပြုတ်ပြီး ရောင်းချပါက ရွှေပိုရသည်'
          : id === 'boar_meat'
          ? 'တောအုပ်အတွင်း တောဝက် အမဲလိုက်ရာမှ ရရှိပြီး ဆိုင်သို့ ရောင်းချနိုင်သည်'
          : id === 'leopard_meat'
          ? 'တောနက်/တောင်ခြေရှိ ကျားသစ် အမဲလိုက်ရာမှ ရရှိပြီး ဆိုင်သို့ ရောင်းချနိုင်သည်'
          : 'မီးဖိုတွင် ချက်ပြုတ်၍ သို့မဟုတ် အစိမ်းအတိုင်း ရောင်းချနိုင်သည်',
    });
  }

  // 2. Raw materials & Rare Drops / Night Mushrooms
  for (const id of ['wood', 'stone', 'fiber', 'crocodile_hide', 'night_mushroom'] as ItemId[]) {
    const def = ITEMS[id];
    const cat = MERCHANT_CATALOG.find((c) => c.id === id);
    entries.push({
      id,
      name: def.name,
      icon: def.icon,
      group: 'raw_materials',
      buyPrice: cat?.price,
      sellPrice: def.sellPrice,
      shopLabel: tradeableMarketPlace,
      note:
        id === 'crocodile_hide'
          ? 'မှန်ကြည်ရေကန်နှင့် တောင်ဘက်တောအုပ်ရေကန်ရှိ မိချောင်းကို လှံဖြင့် အမဲလိုက်၍ ရရှိသည်'
          : id === 'night_mushroom'
          ? 'ညအချိန် တောအုပ်သစ်ပင်အောက်တွင်သာ ခူးဆွတ်နိုင်သော ရှားပါးမှို (ဖန်တီး၍မရပါ)'
          : 'တောအုပ်နှင့် ကျောက်ဆောင်များမှ စုဆောင်းနိုင်သည်',
    });
  }

  // 2B. Farming Crops (20 Species) -> Food (grains, vegetables, fruits) & Raw Materials (decorative flowers)
  for (const crop of CROP_CATALOG_LIST) {
    entries.push({
      id: crop.cropItemId,
      name: `${crop.nameMy} (${crop.nameEn})`,
      icon: crop.cropIcon,
      group: crop.category === 'flowers' ? 'raw_materials' : 'food',
      sellPrice: crop.sellPrice,
      shopLabel: tradeableMarketPlace,
      note: `🌱 မျိုးစေ့ဝယ်ဈေး: 🪙 ${crop.seedPrice} • ကြီးထွားချိန် ${crop.growthDays} ရက် • ထွက်နှုန်း x${crop.harvestYield}`,
    });
  }

  // 3. Building & Decor items (excluding storage_box from build directory)
  for (const cat of MERCHANT_CATALOG) {
    if (
      cat.category !== 'building_materials' &&
      cat.category !== 'decoration' &&
      cat.category !== 'garden_plants'
    ) {
      continue;
    }
    if (cat.id === 'wood' || cat.id === 'stone' || cat.id === 'fiber' || cat.id === 'storage_box') {
      continue;
    }
    const def = ITEMS[cat.id];
    entries.push({
      id: cat.id,
      name: def.name,
      icon: def.icon,
      group: 'building_materials',
      buyPrice: cat.price,
      sellPrice: def.sellPrice,
      shopLabel: tradeableMarketPlace,
    });
  }

  // 4. Tools & Weapons
  for (const id of ['hunting_spear', 'rod_basic', 'axe_basic', 'pickaxe_basic', 'scythe_basic'] as ItemId[]) {
    const def = ITEMS[id];
    const cat = MERCHANT_CATALOG.find((c) => c.id === id);
    entries.push({
      id,
      name: def.name,
      icon: def.icon,
      group: 'tools_weapons',
      buyPrice: cat?.price,
      sellPrice: def.sellPrice,
      shopLabel: def.isStarterTool ? 'မွေးရာပါ အခြေခံကိရိယာ (အခမဲ့)' : tradeableMarketPlace,
      note: def.isStarterTool
        ? 'ရောင်းချ/စွန့်ပစ်၍ မရပါ'
        : id === 'hunting_spear'
        ? 'မိချောင်းနှင့် တောရိုင်းအမဲလိုက်လှံ — ဆိုင်တွင် 400🪙 ဖြင့် ဝယ်ယူ သို့မဟုတ် လက်မှုခုံတွင် သယံဇာတ ၅၀ (သစ် ၂၄ + ကျောက် ၁၆ + အမျှင် ၁၀) ဖြင့် ဖန်တီးနိုင်သည်'
        : 'ဆိုင်မှဝယ်ယူ သို့မဟုတ် ဖန်တီးနိုင်သည်',
    });
  }

  // 5. Clothing (Aunty Gyi Boutique)
  for (const c of AUNTY_GYI_CATALOG) {
    entries.push({
      id: c.itemId,
      name: c.displayNameMy || c.displayName,
      icon: c.icon,
      group: 'clothing',
      buyPrice: c.goldPrice,
      shopLabel: 'Aunty Gyi Boutique (27, 25)',
      note: 'ဝတ်စုံဆိုင်တွင်သာ ဝယ်ယူနိုင်သည်',
    });
  }

  return entries;
}
