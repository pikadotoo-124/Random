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
  | 'flowers_plants'
  | 'trees_bushes'
  | 'garden_decor'
  | 'lighting'
  | 'outdoor_furniture'
  | 'farm_decor'
  | 'tools_weapons';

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
  isInteractive?: boolean;
  isLamp?: boolean;
  canCombineWithFenceCorner?: boolean;
  emitsNightLight?: boolean;
  farmPlotAllowed?: boolean;
  hiddenFromBuildMenu?: boolean;
  priceCoins?: number;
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
    label: 'ခြံစည်းရိုးနှင့် တံခါး (Fencing & Gates)',
    shortLabel: 'ခြံစည်းရိုး/တံခါး',
    icon: '🚪',
    description: 'အလိုအလျောက်ချိတ်ဆက်နိုင်သော ခြံစည်းရိုး၊ သစ်သားတံခါး ၅ မျိုးနှင့် တိုင်များ',
  },
  {
    id: 'flowers_plants',
    label: 'ပန်းနှင့် အပင်များ (Flowers & Plants)',
    shortLabel: 'ပန်း/အပင်',
    icon: '🌷',
    description: 'ဖြတ်လျှောက်နိုင်သော (Non-solid) ရောင်စုံပန်းခင်း၊ ပန်းအိုးနှင့် တောပန်းအုပ်များ',
  },
  {
    id: 'trees_bushes',
    label: 'သစ်ပင်နှင့် ခြုံပုတ် (Trees & Bushes)',
    shortLabel: 'သစ်ပင်/ခြုံပုတ်',
    icon: '🌳',
    description: 'ဥယျာဉ်အရိပ်ရ သစ်ပင်ငယ်၊ ချယ်ရီပန်းပင်၊ သီးပင်နှင့် ခြုံပုတ်အလှများ',
  },
  {
    id: 'garden_decor',
    label: 'ဥယျာဉ်အလှဆင် (Garden Decor)',
    shortLabel: 'ဥယျာဉ်',
    icon: '💐',
    description: 'ပန်းစင်၊ ပန်းဘောင်၊ ကျောက်စရစ်ခဲစု၊ ပန်းခြင်းနှင့် အိမ်ပိုင်ရှင်ဆိုင်းဘုတ်',
  },
  {
    id: 'lighting',
    label: 'မီးအိမ်နှင့် မီးဖို (Lighting)',
    shortLabel: 'မီးအိမ်/မီးဖို',
    icon: '🏮',
    description: 'ညအခါ နွေးထွေးစွာ လင်းပေးသော မီးအိမ်တိုင်များ (ခြံထောင့်တိုင်နှင့် ပေါင်းစပ်နိုင်) နှင့် မီးဖို',
  },
  {
    id: 'outdoor_furniture',
    label: 'ပြင်ပထိုင်ခုံနှင့် စားပွဲ (Furniture)',
    shortLabel: 'ထိုင်ခုံ/စားပွဲ',
    icon: '🪑',
    description: 'ဥယျာဉ်နှင့် အိမ်ရှေ့တွင် အပန်းဖြေနားနေရန် ထိုင်ခုံနှင့် စားပွဲများ',
  },
  {
    id: 'farm_decor',
    label: 'လယ်ယာအလှဆင် (Farm Decor)',
    shortLabel: 'လယ်ယာအလှ',
    icon: '🌾',
    description: 'ကောက်ရိုးထုံး၊ ရေစည်၊ သီးနှံသေတ္တာနှင့် လယ်ယာဆိုင်းဘုတ်များ',
  },
  {
    id: 'tools_weapons',
    label: 'လက်နက်နှင့် ကိရိယာ (Tools & Gear)',
    shortLabel: 'ကိရိယာ',
    icon: '🎣',
    description: 'ငါးမျှားတံ၊ အမဲလိုက်လှံနှင့် လုပ်ငန်းသုံးကိရိယာများ ဖန်တီး/စစ်ဆေးရန်',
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
    priceCoins: 120,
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
    priceCoins: 220,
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
    priceCoins: 360,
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
    priceCoins: 8,
    recipeId: 'craft_fence',
    craftIngredients: [
      { itemId: 'wood', count: 2, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'fiber', count: 1, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 8 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  fence_gate: {
    type: 'fence_gate',
    title: 'ခြံစည်းရိုးတံခါး (Fence Gate)',
    shortName: 'ခြံတံခါး',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🚪',
    category: 'fencing',
    description: 'ခြံစည်းရိုးတန်းနှင့် ချိတ်ဆက်တပ်ဆင်နိုင်ပြီး [E] ဖြင့် ဖွင့်/ပိတ် ဖြတ်သန်းနိုင်သော တံခါး။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: true,
    isGate: true,
    isInteractive: true,
    farmPlotAllowed: true,
    priceCoins: 16,
    recipeId: 'craft_fence_gate',
    craftIngredients: [
      { itemId: 'wood', count: 3, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 1, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 1, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 16 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  fence_gate_tall: {
    type: 'fence_gate_tall',
    title: 'သစ်သားတံခါးမြင့် (Tall Gate)',
    shortName: 'တံခါးမြင့်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪵',
    category: 'fencing',
    description: 'အမိုးခုံးဘောင်ပါ သစ်သားတံခါးမြင့်။ [E] ဖြင့် ဖွင့်/ပိတ် ဖြတ်သန်းနိုင်သည်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: true,
    isGate: true,
    isInteractive: true,
    farmPlotAllowed: true,
    priceCoins: 24,
    recipeId: 'craft_fence_gate_tall',
    craftIngredients: [
      { itemId: 'wood', count: 4, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 2, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 1, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 24 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  fence_gate_double: {
    type: 'fence_gate_double',
    title: 'နှစ်ချပ်သစ်သားတံခါး (Double Gate)',
    shortName: 'နှစ်ချပ်တံခါး',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🚪',
    category: 'fencing',
    description: 'ခြံဝင်းအဝင်ပေါက်အတွက် နှစ်ခြမ်းဖွင့်နိုင်သော ကျေးလက်သစ်သားတံခါးကြီး။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: true,
    isGate: true,
    isInteractive: true,
    farmPlotAllowed: true,
    priceCoins: 32,
    recipeId: 'craft_fence_gate_double',
    craftIngredients: [
      { itemId: 'wood', count: 5, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 2, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 2, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 32 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  fence_gate_decorative: {
    type: 'fence_gate_decorative',
    title: 'ပန်းကနုတ်တံခါး (Decorative Gate)',
    shortName: 'ပန်းကနုတ်တံခါး',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌿',
    category: 'fencing',
    description: 'ဥယျာဉ်ခြံစည်းရိုးအတွက် အလှပန်းကနုတ်တပ် သစ်သားတံခါး။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: true,
    isGate: true,
    isInteractive: true,
    farmPlotAllowed: true,
    priceCoins: 28,
    recipeId: 'craft_fence_gate_decorative',
    craftIngredients: [
      { itemId: 'wood', count: 4, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 2, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 2, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 28 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  fence_gate_heavy: {
    type: 'fence_gate_heavy',
    title: 'လယ်ယာခြံတံခါးကြီး (Heavy Gate)',
    shortName: 'ခြံတံခါးကြီး',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🛡️',
    category: 'fencing',
    description: 'သံမဏိပတ်ထားသော ခိုင်ခံ့သည့် လယ်ယာသုံး သစ်သားတံခါးကြီး။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: true,
    isGate: true,
    isInteractive: true,
    farmPlotAllowed: true,
    priceCoins: 36,
    recipeId: 'craft_fence_gate_heavy',
    craftIngredients: [
      { itemId: 'wood', count: 6, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 3, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 2, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 36 🪙 ဖြင့် ဝယ်နိုင်သည်',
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
    priceCoins: 10,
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
    description: 'ခြံစည်းရိုး ထောင့်ချိုးများတွင် ချိတ်ဆက်ပေးပြီး မီးအိမ် ၁ ခုနှင့် တစ်ကွက်တည်း ပေါင်းစပ်နိုင်သည်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: true,
    farmPlotAllowed: true,
    priceCoins: 12,
    recipeId: 'craft_fence_corner_post',
    craftIngredients: [
      { itemId: 'wood', count: 2, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 2, name: 'ကျောက်တုံး', icon: '🪨' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 12 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },

  // --- Lighting Category ---
  campfire: {
    type: 'campfire',
    title: 'မီးဖို (Campfire)',
    shortName: 'မီးဖို',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🔥',
    category: 'lighting',
    description: 'အသားနှင့် ငါးများ ကင်ချက်ရန်နှင့် ညအခါ အနွေးဓာတ်ရရှိစေရန် ကျောက်စီမီးဖို။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: true,
    emitsNightLight: true,
    priceCoins: 18,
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
    category: 'lighting',
    description: 'ညအခါ ရွှေဝါရောင် လင်းထိန်စေသည့် မီးတိုင် (ခြံထောင့်တိုင်ပေါ်တွင်လည်း ပေါင်းစပ်တပ်ဆင်နိုင်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isLamp: true,
    canCombineWithFenceCorner: true,
    emitsNightLight: true,
    priceCoins: 30,
    recipeId: 'craft_lantern',
    craftIngredients: [
      { itemId: 'wood', count: 4, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 2, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 2, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 30 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  lamp_tall_wood: {
    type: 'lamp_tall_wood',
    title: 'သစ်သားမီးတိုင်မြင့် (Tall Wooden Post Lamp)',
    shortName: 'မီးတိုင်မြင့်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🕯️',
    category: 'lighting',
    description: 'လမ်းဘေးနှင့် ခြံဝင်းအဝင်ကို နွေးထွေးစွာ လင်းပေးသော မီးတိုင်မြင့် (ခြံထောင့်တိုင်ပေါ် ပေါင်းစပ်နိုင်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isLamp: true,
    canCombineWithFenceCorner: true,
    emitsNightLight: true,
    priceCoins: 38,
    recipeId: 'craft_lamp_tall_wood',
    craftIngredients: [
      { itemId: 'wood', count: 5, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 2, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 2, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 38 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  lamp_rustic_farm: {
    type: 'lamp_rustic_farm',
    title: 'ကျေးလက်လယ်ယာမီးအိမ် (Rustic Farm Lantern)',
    shortName: 'လယ်ယာမီးအိမ်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🏮',
    category: 'lighting',
    description: 'ကြေးနီအမိုးပါ ကျေးလက်မီးအိမ်တိုင် (ခြံထောင့်တိုင်ပေါ် ပေါင်းစပ်နိုင်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isLamp: true,
    canCombineWithFenceCorner: true,
    emitsNightLight: true,
    priceCoins: 34,
    recipeId: 'craft_lamp_rustic_farm',
    craftIngredients: [
      { itemId: 'wood', count: 4, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 2, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 2, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 34 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  lamp_garden: {
    type: 'lamp_garden',
    title: 'ဥယျာဉ်မီးတိုင် (Garden Lamp Post)',
    shortName: 'ဥယျာဉ်မီးတိုင်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '✨',
    category: 'lighting',
    description: 'ပန်းခင်းကြားအတွက် နှစ်လိုဖွယ် ဥယျာဉ်မီးတိုင် (ခြံထောင့်တိုင်ပေါ် ပေါင်းစပ်နိုင်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isLamp: true,
    canCombineWithFenceCorner: true,
    emitsNightLight: true,
    priceCoins: 42,
    recipeId: 'craft_lamp_garden',
    craftIngredients: [
      { itemId: 'wood', count: 4, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 3, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 2, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 42 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  lamp_stone_wood: {
    type: 'lamp_stone_wood',
    title: 'ကျောက်သစ်သားမီးတိုင် (Stone & Wood Lantern)',
    shortName: 'ကျောက်မီးတိုင်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪔',
    category: 'lighting',
    description: 'ကျောက်အောက်ခြေနှင့် သစ်သားမီးအိမ် (ခြံထောင့်တိုင်ပေါ် ပေါင်းစပ်နိုင်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isLamp: true,
    canCombineWithFenceCorner: true,
    emitsNightLight: true,
    priceCoins: 45,
    recipeId: 'craft_lamp_stone_wood',
    craftIngredients: [
      { itemId: 'wood', count: 3, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 4, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 2, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 45 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  lamp_fence_small: {
    type: 'lamp_fence_small',
    title: 'ခြံတိုင်တင်မီးအိမ်ငယ် (Small Fence Cap Lamp)',
    shortName: 'တိုင်တင်မီးငယ်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '💡',
    category: 'lighting',
    description: 'ခြံထောင့်တိုင်များပေါ်တွင် အလှဆင်တပ်ဆင်ရန် သီးသန့်မီးအိမ်ငယ်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isLamp: true,
    canCombineWithFenceCorner: true,
    emitsNightLight: true,
    priceCoins: 22,
    recipeId: 'craft_lamp_fence_small',
    craftIngredients: [
      { itemId: 'wood', count: 2, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'stone', count: 1, name: 'ကျောက်တုံး', icon: '🪨' },
      { itemId: 'fiber', count: 1, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 22 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },

  // --- Flowers & Plants (All Non-Solid Pass-Through, No Auto [E] Banner) ---
  decor_flower_pot: {
    type: 'decor_flower_pot',
    title: 'ပန်းအိုးအလှ (Flower Pot)',
    shortName: 'ပန်းအိုးအလှ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪴',
    category: 'flowers_plants',
    description: 'အိမ်ရှေ့နှင့် ခြံဝင်းအလှဆင်ရန် ဖြတ်လျှောက်နိုင်သော ရောင်စုံပန်းအိုးငယ်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 15,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 15 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_flowerbed: {
    type: 'decor_flowerbed',
    title: 'ပန်းခင်းငယ် (Flowerbed)',
    shortName: 'ပန်းခင်းငယ်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌷',
    category: 'flowers_plants',
    description: 'ခြံဝင်းထဲတွင် စိုက်ပျိုးအလှဆင်နိုင်သော ဖြတ်လျှောက်နိုင်သည့် ပန်းခင်း။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 24,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 24 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_wildflower_patch: {
    type: 'decor_wildflower_patch',
    title: 'တောပန်းရောင်စုံခင်း (Wildflower Patch)',
    shortName: 'တောပန်းခင်း',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌼',
    category: 'flowers_plants',
    description: 'မြက်ခင်းပေါ်တွင် ဖြတ်လျှောက်နိုင်သော သဘာဝတောပန်းအုပ်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 8,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 8 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_colorful_flowers: {
    type: 'decor_colorful_flowers',
    title: 'ရောင်စုံပန်းပွင့်အုပ် (Colorful Flowers)',
    shortName: 'ရောင်စုံပန်း',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌸',
    category: 'flowers_plants',
    description: 'ရောင်စုံပွင့်ဖူးနေသော ဖြတ်လျှောက်နိုင်သည့် ပန်းပင်အုပ်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 12,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 12 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_rose_bush: {
    type: 'decor_rose_bush',
    title: 'နှင်းဆီပန်းပင် (Rose Bush)',
    shortName: 'နှင်းဆီပင်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌹',
    category: 'flowers_plants',
    description: 'နှင်းဆီပန်းနီ ပွင့်ဖူးနေသော ဖြတ်လျှောက်နိုင်သည့် ပန်းပင်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 18,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 18 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_sunflower_cluster: {
    type: 'decor_sunflower_cluster',
    title: 'နေကြာပန်းစု (Sunflower Cluster)',
    shortName: 'နေကြာပန်း',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌻',
    category: 'flowers_plants',
    description: 'ရွှေဝါရောင် နေကြာပန်းအုပ် (ဖြတ်လျှောက်နိုင်သည်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 16,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 16 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_lavender_patch: {
    type: 'decor_lavender_patch',
    title: 'လာဗင်ဒါပန်းခင်း (Lavender Patch)',
    shortName: 'လာဗင်ဒါပန်း',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪻',
    category: 'flowers_plants',
    description: 'ခရမ်းရောင် လာဗင်ဒါပန်းခင်း (ဖြတ်လျှောက်နိုင်သည်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 16,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 16 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_white_blossom: {
    type: 'decor_white_blossom',
    title: 'စံပယ်ပန်းဖြူခင်း (White Blossom Patch)',
    shortName: 'စံပယ်ပန်းဖြူ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🤍',
    category: 'flowers_plants',
    description: 'စံပယ်ပန်းဖြူပွင့်အုပ် (ဖြတ်လျှောက်နိုင်သည်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 14,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 14 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_dense_flowers: {
    type: 'decor_dense_flowers',
    title: 'ပန်းဥယျာဉ်ကွက် (Dense Garden Flowers)',
    shortName: 'ပန်းဥယျာဉ်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌺',
    category: 'flowers_plants',
    description: 'ပန်းမျိုးစုံ ထူထပ်စွာ ပွင့်ဖူးနေသော ပန်းကွက် (ဖြတ်လျှောက်နိုင်သည်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 22,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 22 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_wood_flower_pot: {
    type: 'decor_wood_flower_pot',
    title: 'သစ်သားစည်ပန်းအိုး (Wood Barrel Pot)',
    shortName: 'သစ်သားပန်းအိုး',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪴',
    category: 'flowers_plants',
    description: 'သစ်သားစည်ပိုင်းပန်းအိုး (ဖြတ်လျှောက်နိုင်သည်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 18,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 18 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_stone_flower_pot: {
    type: 'decor_stone_flower_pot',
    title: 'ကျောက်ပန်းအိုး (Stone Flower Pot)',
    shortName: 'ကျောက်ပန်းအိုး',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🏺',
    category: 'flowers_plants',
    description: 'ကျောက်သားပန်းအိုး (ဖြတ်လျှောက်နိုင်သည်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 20,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 20 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_ground_flower: {
    type: 'decor_ground_flower',
    title: 'မြက်ခင်းပန်းပွင့် (Meadow Sprout)',
    shortName: 'မြက်ခင်းပန်း',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌱',
    category: 'flowers_plants',
    description: 'မြက်ခင်းစပ်အလှဆင် ပန်းပင်ပေါက်ငယ် (ဖြတ်လျှောက်နိုင်သည်)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 10,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 10 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },

  // --- Trees & Bushes (Solid Decorative Trees & Hedges) ---
  decor_tree_small: {
    type: 'decor_tree_small',
    title: 'ဥယျာဉ်သစ်ပင်ငယ် (Small Tree)',
    shortName: 'သစ်ပင်ငယ်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌳',
    category: 'trees_bushes',
    description: 'ခြံဝင်းအရိပ်ရ စိမ်းလန်းသည့် သစ်ပင်ငယ်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 45,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 45 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_tree_blossom: {
    type: 'decor_tree_blossom',
    title: 'ချယ်ရီပန်းပင် (Blossom Tree)',
    shortName: 'ချယ်ရီပင်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌸',
    category: 'trees_bushes',
    description: 'ပန်းရောင်ပွင့်ဖတ်များ ဝေဆာနေသော ချယ်ရီပင်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 65,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 65 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_bush_green: {
    type: 'decor_bush_green',
    title: 'ဥယျာဉ်ခြုံပုတ်စိမ်း (Green Bush)',
    shortName: 'ခြုံပုတ်စိမ်း',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌿',
    category: 'trees_bushes',
    description: 'ခြံစည်းရိုးဘေးတွင် ညီညာစွာ စိုက်ပျိုးနိုင်ပြီး ဖြတ်လျှောက်နိုင်သော ခြုံပုတ်စိမ်း။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 20,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 20 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_tree_fruit: {
    type: 'decor_tree_fruit',
    title: 'သီးပင်အလှ (Fruit Tree)',
    shortName: 'သီးပင်အလှ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🍎',
    category: 'trees_bushes',
    description: 'သစ်သီးရောင်စုံ သီးနေသော ကျေးလက်ဥယျာဉ် သစ်ပင်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 75,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 75 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_tree_tall_pine: {
    type: 'decor_tree_tall_pine',
    title: 'ထင်းရှူးပင်ငယ် (Pine Tree)',
    shortName: 'ထင်းရှူးပင်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌲',
    category: 'trees_bushes',
    description: 'တောအုပ်ဆန်ဆန် အရိပ်အာဝါသပေးသော ထင်းရှူးပင်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 55,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 55 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_bush_round: {
    type: 'decor_bush_round',
    title: 'ပန်းပွင့်ခြုံလုံး (Flowering Bush)',
    shortName: 'ပန်းခြုံလုံး',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪴',
    category: 'trees_bushes',
    description: 'သပ်ရပ်စွာ ပုံသွင်းထားပြီး ဖြတ်လျှောက်နိုင်သော ပန်းပွင့်ပါ ခြုံပုတ်လုံး။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 24,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 24 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },

  // --- Garden Decor ---
  decor_flower_stand: {
    type: 'decor_flower_stand',
    title: 'ပန်းစင်အလှ',
    shortName: 'ပန်းစင်အလှ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '💐',
    category: 'garden_decor',
    description: 'ပန်းမျိုးစုံ တင်ဆင်နိုင်သော သစ်သားပန်းစင်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 32,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 32 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_wood_planter: {
    type: 'decor_wood_planter',
    title: 'သစ်သားပန်းဘောင်စင် (Wood Planter)',
    shortName: 'သစ်သားပန်းဘောင်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪴',
    category: 'garden_decor',
    description: 'ခြံဝင်းနှင့် စားသောက်ဆိုင်အပြင်တွင် အလှဆင်ရန် သစ်သားပန်းဘောင်စင်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 26,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 26 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_stone_planter: {
    type: 'decor_stone_planter',
    title: 'ကျောက်ပန်းဘောင်စင် (Stone Planter)',
    shortName: 'ကျောက်ပန်းဘောင်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪨',
    category: 'garden_decor',
    description: 'ကျောက်သားဘောင်ခတ် ပန်းပင်စိုက်ဘောင်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 30,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 30 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_flower_basket: {
    type: 'decor_flower_basket',
    title: 'ပန်းခြင်းအလှ (Flower Basket)',
    shortName: 'ပန်းခြင်းအလှ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🧺',
    category: 'garden_decor',
    description: 'ကျေးလက်ပုံစံ ယက်လုပ်ထားသော ဖြတ်လျှောက်နိုင်သည့် ပန်းခြင်းငယ်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 18,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 18 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_stone_cluster: {
    type: 'decor_stone_cluster',
    title: 'ကျောက်ခဲအလှစု (Garden Pebbles)',
    shortName: 'ကျောက်ခဲအလှစု',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪨',
    category: 'garden_decor',
    description: 'မြက်ခင်းနှင့် ရေကန်စပ်အနီးတွင် အလှဆင်ရန် ဖြတ်လျှောက်နိုင်သည့် ကျောက်စရစ်ခဲစု။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 14,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 14 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_garden_post: {
    type: 'decor_garden_post',
    title: 'ဥယျာဉ်သစ်သားတိုင် (Garden Post)',
    shortName: 'ဥယျာဉ်တိုင်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪵',
    category: 'garden_decor',
    description: 'လမ်းညွှန်နှင့် ခြံဝင်းအလှဆင်ရန် သစ်သားတိုင်ငယ်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 16,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 16 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  house_sign: {
    type: 'house_sign',
    title: 'အိမ်ပိုင်ရှင်ဆိုင်းဘုတ်',
    shortName: 'ပိုင်ရှင်ဆိုင်းဘုတ်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪧',
    category: 'garden_decor',
    description: 'မိမိပိုင်ဆိုင်သော အိမ်ဘေး ၂ ကွက်အတွင်း စိုက်ထူ၍ ပိုင်ရှင်အမည်ကို ပြသနိုင်သော ဆိုင်းဘုတ်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    isInteractive: true,
    priceCoins: 300,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 300 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  wooden_mailbox: {
    type: 'wooden_mailbox',
    title: 'သစ်သားစာတိုက်ပုံး (Wooden Mailbox)',
    shortName: 'စာတိုက်ပုံး',
    sizeLabel: '၁×၁ ကွက်',
    icon: '📬',
    category: 'garden_decor',
    description: 'မိမိအိမ်ခြံဝင်းရှေ့တွင် ထားရှိပြီး မိတ်ဆွေများထံမှ လက်ဆောင်ပါဆယ်များ လက်ခံနိုင်သော သစ်သားစာတိုက်ပုံး (တစ်ဦးလျှင် ၁ ခုသာ)။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    isInteractive: true,
    priceCoins: 150,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 150 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  path_dirt_natural: {
    type: 'path_dirt_natural',
    title: 'သဘာဝမြေလမ်း (Natural Dirt Path)',
    shortName: 'မြေသားလမ်း',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🟤',
    category: 'garden_decor',
    description: 'မြက်ပင်ငယ်များနှင့် ကျောက်စရစ်စများပါဝင်သော သဘာဝမြေသားလမ်း။ ဘေးကပ်လျက်လမ်းများနှင့် အလိုအလျောက် ချိတ်ဆက်ပြီး ဖြတ်လျှောက်နိုင်သည်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 6,
    recipeId: 'craft_path_dirt_natural',
    craftIngredients: [
      { itemId: 'fiber', name: 'အမျှင်', icon: '🌿', count: 2 },
      { itemId: 'stone', name: 'ကျောက်တုံး', icon: '🪨', count: 1 },
    ],
    shopHint: 'ဖန်တီးလျှင် ၄ ကွက်ရရှိသည် (သို့) ဘားနဘီဆိုင်တွင် 6 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  path_stone_rustic: {
    type: 'path_stone_rustic',
    title: 'ကျောက်ပြားလမ်း (Rustic Stone Path)',
    shortName: 'ကျောက်ပြားလမ်း',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪨',
    category: 'garden_decor',
    description: 'ပုံစံမတူသော ကျောက်ပြားများနှင့် ရေညှိစိမ်းများဖြင့် ခင်းကျင်းထားသော ဖြတ်လျှောက်နိုင်သည့် ကျောက်လမ်း။ ဘေးကပ်လျက်လမ်းများနှင့် ချိတ်ဆက်သည်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 10,
    recipeId: 'craft_path_stone_rustic',
    craftIngredients: [
      { itemId: 'stone', name: 'ကျောက်တုံး', icon: '🪨', count: 2 },
      { itemId: 'fiber', name: 'အမျှင်', icon: '🌿', count: 1 },
    ],
    shopHint: 'ဖန်တီးလျှင် ၄ ကွက်ရရှိသည် (သို့) ဘားနဘီဆိုင်တွင် 10 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  path_wood_walkway: {
    type: 'path_wood_walkway',
    title: 'သစ်သားလျှောက်လမ်း (Rustic Wooden Walkway)',
    shortName: 'သစ်သားလမ်း',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪵',
    category: 'garden_decor',
    description: 'အိမ်အဝင်၊ ဥယျာဉ်နှင့် ရေကန်စပ်အနီး ခင်းကျင်းနိုင်သော ဖြတ်လျှောက်နိုင်သည့် သစ်သားပြားလမ်း။ [R] ဖြင့် အလျားလိုက်/ထောင့်ဖြတ် လှည့်နိုင်သည်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: true,
    isFencingConnectable: false,
    isNonSolid: true,
    isInteractive: false,
    priceCoins: 12,
    recipeId: 'craft_path_wood_walkway',
    craftIngredients: [
      { itemId: 'wood', name: 'သစ်သား', icon: '🪵', count: 2 },
      { itemId: 'fiber', name: 'အမျှင်', icon: '🌿', count: 1 },
    ],
    shopHint: 'ဖန်တီးလျှင် ၄ ကွက်ရရှိသည် (သို့) ဘားနဘီဆိုင်တွင် 12 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },

  // --- Outdoor Furniture ---
  decor_bench: {
    type: 'decor_bench',
    title: 'သစ်သားထိုင်ခုံ (Wooden Bench)',
    shortName: 'သစ်သားထိုင်ခုံ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪑',
    category: 'outdoor_furniture',
    description: 'အိမ်ခြံဝင်းအပြင်တွင် အပန်းဖြေအလှဆင်ရန် သစ်သားထိုင်ခုံ။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 28,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 28 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_stone_bench: {
    type: 'decor_stone_bench',
    title: 'ကျောက်ထိုင်ခုံ (Stone Bench)',
    shortName: 'ကျောက်ထိုင်ခုံ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪨',
    category: 'outdoor_furniture',
    description: 'ဥယျာဉ်နှင့် ပန်းခင်းကြားတွင် ထားရှိရန် ခိုင်ခံ့သော ကျောက်ထိုင်ခုံ။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 38,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 38 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_wood_table: {
    type: 'decor_wood_table',
    title: 'ကျေးလက်သစ်သားစားပွဲ (Wooden Table)',
    shortName: 'သစ်သားစားပွဲ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪵',
    category: 'outdoor_furniture',
    description: 'ခြံဝင်းနှင့် စားသောက်နားနေခန်းအပြင်တွင် ထားရှိနိုင်သော သစ်သားစားပွဲ။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 40,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 40 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_picnic_set: {
    type: 'decor_picnic_set',
    title: 'အပန်းဖြေစားပွဲတွဲ (Picnic Set)',
    shortName: 'အပန်းဖြေစားပွဲ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🧺',
    category: 'outdoor_furniture',
    description: 'မိသားစုနှင့် မိတ်ဆွေများ နားနေနိုင်သော စားပွဲနှင့် ခုံတန်းတွဲ။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 52,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 52 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },

  // --- Farm Decor ---
  decor_hay_bale: {
    type: 'decor_hay_bale',
    title: 'ကောက်ရိုးထုံး (Hay Bale)',
    shortName: 'ကောက်ရိုးထုံး',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🌾',
    category: 'farm_decor',
    description: 'လယ်ယာခြံဝင်းနှင့် စပါးကျီဘေးတွင် ထားရှိနိုင်သော ရွှေဝါရောင် ကောက်ရိုးထုံး။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 16,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 16 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_farm_sign: {
    type: 'decor_farm_sign',
    title: 'လယ်ယာသစ်သားဆိုင်းဘုတ် (Farm Sign)',
    shortName: 'လယ်ယာဆိုင်းဘုတ်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🪧',
    category: 'farm_decor',
    description: 'စိုက်ပျိုးခြံဝင်းအပြင်တွင် အလှဆင်စိုက်ထူနိုင်သော သစ်သားဆိုင်းဘုတ်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 24,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 24 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_water_barrel: {
    type: 'decor_water_barrel',
    title: 'သစ်သားရေစည် (Water Barrel)',
    shortName: 'သစ်သားရေစည်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🛢️',
    category: 'farm_decor',
    description: 'လယ်ယာနှင့် အိမ်ဘေးတွင် ထားရှိနိုင်သော သံကွင်းပတ် သစ်သားရေစည်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 22,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 22 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  decor_produce_crates: {
    type: 'decor_produce_crates',
    title: 'သီးနှံသစ်သားသေတ္တာ (Produce Crates)',
    shortName: 'သီးနှံသေတ္တာ',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🧺',
    category: 'farm_decor',
    description: 'ဟင်းသီးဟင်းရွက်နှင့် သီးနှံများ ထည့်ထားသော ဈေးတန်းသေတ္တာအတွဲ။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 25,
    craftIngredients: [],
    shopHint: 'ဘားနဘီဆိုင်တွင် 25 🪙 ဖြင့် ဝယ်နိုင်သည်',
  },
  dog_house: {
    type: 'dog_house',
    title: 'သစ်သားခွေးအိမ် (Dog House)',
    shortName: 'ခွေးအိမ်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🐕',
    category: 'houses',
    description: 'ခွေးမွေးမြူရန် လိုအပ်သော သစ်သားခွေးအိမ်။ မိမိခြံအတွင်း တည်ဆောက်၊ ရွှေ့ပြောင်း၊ ဖျက်သိမ်းနိုင်သည်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 800,
    recipeId: 'craft_dog_house',
    craftIngredients: [
      { itemId: 'wood', count: 12, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'fiber', count: 6, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 800 🪙 ဖြင့် ဝယ်နိုင်သည် သို့မဟုတ် လက်မှုဖန်တီးနိုင်သည်',
  },
  cat_house: {
    type: 'cat_house',
    title: 'သစ်သားကြောင်အိမ် (Cat House)',
    shortName: 'ကြောင်အိမ်',
    sizeLabel: '၁×၁ ကွက်',
    icon: '🐈',
    category: 'houses',
    description: 'ကြောင်မွေးမြူရန် နှစ်ထပ်ပုံစံ ချစ်စရာသစ်သားကြောင်အိမ်။ မိမိခြံအတွင်း တည်ဆောက်၊ ရွှေ့ပြောင်း၊ ဖျက်သိမ်းနိုင်သည်။',
    footprint: { width: 1, height: 1 },
    supportsRotation: false,
    isFencingConnectable: false,
    isNonSolid: false,
    priceCoins: 800,
    recipeId: 'craft_cat_house',
    craftIngredients: [
      { itemId: 'wood', count: 10, name: 'သစ်သား', icon: '🪵' },
      { itemId: 'fiber', count: 8, name: 'အမျှင်', icon: '🌾' },
    ],
    shopHint: 'ဘားနဘီဆိုင်တွင် 800 🪙 ဖြင့် ဝယ်နိုင်သည် သို့မဟုတ် လက်မှုဖန်တီးနိုင်သည်',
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
    isInteractive: true,
    hiddenFromBuildMenu: true,
    priceCoins: 35,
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
    id: 'myat_noe_pet_shop',
    name: 'အိမ်မွေးတိရစ္ဆာန်ဆိုင် (Pet Shop)',
    npcName: 'မမြတ်နိုး (Pet Shop)',
    coords: { x: 20, y: 35 },
    specialty: 'ခွေး ၅ မျိုး၊ ကြောင် ၅ မျိုး၊ ခွေးစာနှင့် ကြောင်စာများ ဝယ်ယူရန်',
    icon: '🐾',
    accentColor: 'amber',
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
  {
    id: 'farmer_thomas_seeds',
    name: 'လယ်သမားကြီး၏ အခြေခံမျိုးစေ့ဆိုင်',
    npcName: 'သောမတ်စ် (လယ်သမား NPC)',
    coords: { x: 39, y: 90 },
    specialty: 'စပါး၊ ဂျုံ၊ ပြောင်း၊ ခရမ်းချဉ်၊ သခွား အစရှိသော အခြေခံမျိုးစေ့ ၁၀ မျိုး ဝယ်ယူရန်',
    icon: '🌾',
    accentColor: 'emerald',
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
    const seedSellerLabel =
      crop.seedShopSource === 'farmer_npc'
        ? 'လယ်သမား NPC (39,90)'
        : 'ဘားနဘီဆိုင် (24,28)';
    entries.push({
      id: crop.cropItemId,
      name: `${crop.nameMy} (${crop.nameEn})`,
      icon: crop.cropIcon,
      group: crop.category === 'flowers' ? 'raw_materials' : 'food',
      sellPrice: crop.sellPrice,
      shopLabel: `${seedSellerLabel} • ရောင်း: မြို့လယ်ဈေး`,
      note: `🌱 မျိုးစေ့ (${seedSellerLabel}): 🪙 ${crop.seedPrice} • ကြီးထွားချိန် ${crop.growthDays} ရက် • ထွက်နှုန်း x${crop.harvestYield}`,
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
