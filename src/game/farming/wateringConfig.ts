/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const FARMING_SERVICE_ZONE = {
  zoneBounds: {
    minX: 33,
    minY: 85,
    maxX: 39,
    maxY: 93,
  },
  well: {
    id: 'farm_well',
    tileX: 35,
    tileY: 87,
    interactionRange: 2.35,
    label: 'ရွာရေတွင်း (Stone Well)',
  },
  farmer: {
    id: 'npc_farmer',
    tileX: 39,
    tileY: 90,
    interactionRange: 2.15,
    name: 'သောမတ်စ် (လယ်သမားကြီး)',
  },
  wellApronBounds: {
    minX: 34,
    minY: 86,
    maxX: 36,
    maxY: 88,
  },
  farmerApronBounds: {
    minX: 38,
    minY: 89,
    maxX: 39,
    maxY: 91,
  },
  props: [
    {
      tx: 34,
      ty: 86,
      tex: 'obj_barrel',
      originY: 0.85,
      solid: true,
      shadowScale: [0.92, 0.62] as [number, number],
    },
    {
      tx: 36,
      ty: 86,
      tex: 'obj_lantern',
      originY: 0.9,
      solid: true,
      shadowScale: [0.75, 0.5] as [number, number],
      hasLanternGlow: true,
      glowOffsetY: -24,
    },
    {
      tx: 38,
      ty: 89,
      tex: 'obj_crate_fruit',
      originY: 0.84,
      solid: true,
      shadowScale: [0.95, 0.64] as [number, number],
    },
    {
      tx: 38,
      ty: 91,
      tex: 'obj_lantern',
      originY: 0.9,
      solid: true,
      shadowScale: [0.75, 0.5] as [number, number],
      hasLanternGlow: true,
      glowOffsetY: -24,
    },
  ],
} as const;

export interface CountrysidePropSpec {
  tx: number;
  ty: number;
  tex: string;
  originY: number;
  solid: boolean;
  shadowScale: readonly [number, number];
  hasLanternGlow?: boolean;
  glowOffsetY?: number;
}

export const FARM_COUNTRYSIDE_MARKET_VENDOR = {
  id: 'npc_countryside_market_vendor',
  tileX: 26,
  tileY: 88,
  interactionRange: 2.0,
  spriteKey: 'npc_countryside_vendor',
  name: 'မခင်လှ (လယ်ယာဈေးသည်)',
  role: 'merchant' as const,
  color: '#fde68a',
  facing: 'down' as const,
  title: 'မခင်လှ၏ လယ်ယာဈေးတန်း (Countryside Market)',
  subtitle: 'စကားပြောရန် [E] နှိပ်ပါ',
  message:
    'လတ်ဆတ်တဲ့ လယ်ယာသီးနှံတွေနဲ့ ပန်းစည်းတွေ လာကြည့်ပါဦး! မျိုးစေ့ဝယ်ချင်ရင်တော့ လမ်းတစ်ဖက်က ရွာရေတွင်းဘေးမှာရှိတဲ့ လယ်သမားကြီး သောမတ်စ်ဆီ သွားနိုင်ပါတယ်နော် 🌾🌸',
} as const;

export const FARM_COUNTRYSIDE_PROPS: readonly CountrysidePropSpec[] = [
  // --- West Countryside Market (x = 24..29, y = 86..95) ---
  {
    tx: 25,
    ty: 87,
    tex: 'obj_countryside_horse_cart_produce',
    originY: 0.78,
    solid: true,
    shadowScale: [1.35, 0.84],
  },
  {
    tx: 27,
    ty: 92,
    tex: 'obj_countryside_horse_cart_flowers',
    originY: 0.78,
    solid: true,
    shadowScale: [1.35, 0.84],
  },
  {
    tx: 27,
    ty: 86,
    tex: 'obj_countryside_produce_crates',
    originY: 0.84,
    solid: true,
    shadowScale: [1.0, 0.65],
  },
  {
    tx: 28,
    ty: 87,
    tex: 'obj_countryside_lamp',
    originY: 0.9,
    solid: true,
    shadowScale: [0.78, 0.5],
    hasLanternGlow: true,
    glowOffsetY: -26,
  },
  {
    tx: 24,
    ty: 86,
    tex: 'obj_countryside_hay_bale',
    originY: 0.84,
    solid: true,
    shadowScale: [1.0, 0.65],
  },
  {
    tx: 25,
    ty: 92,
    tex: 'obj_countryside_wagon_wheel',
    originY: 0.84,
    solid: true,
    shadowScale: [0.95, 0.6],
  },
  {
    tx: 28,
    ty: 94,
    tex: 'obj_countryside_flower_barrel',
    originY: 0.84,
    solid: true,
    shadowScale: [0.9, 0.6],
  },
  {
    tx: 24,
    ty: 94,
    tex: 'obj_countryside_hay_bale',
    originY: 0.84,
    solid: true,
    shadowScale: [1.0, 0.65],
  },
  {
    tx: 26,
    ty: 95,
    tex: 'obj_countryside_bench',
    originY: 0.82,
    solid: true,
    shadowScale: [1.0, 0.6],
  },
  {
    tx: 24,
    ty: 89,
    tex: 'obj_countryside_wildflowers',
    originY: 0.72,
    solid: false,
    shadowScale: [0.8, 0.5],
  },
  {
    tx: 29,
    ty: 89,
    tex: 'obj_countryside_wildflowers',
    originY: 0.72,
    solid: false,
    shadowScale: [0.8, 0.5],
  },
  {
    tx: 25,
    ty: 95,
    tex: 'obj_countryside_wildflowers',
    originY: 0.72,
    solid: false,
    shadowScale: [0.8, 0.5],
  },
  {
    tx: 29,
    ty: 93,
    tex: 'obj_countryside_wildflowers',
    originY: 0.72,
    solid: false,
    shadowScale: [0.8, 0.5],
  },

  // --- East Covered Rest Pavilion & Service Yard (x = 32..39, y = 86..95) ---
  {
    tx: 35,
    ty: 93,
    tex: 'obj_countryside_pavilion',
    originY: 0.84,
    solid: true,
    shadowScale: [1.45, 0.9],
    hasLanternGlow: true,
    glowOffsetY: -36,
  },
  {
    tx: 34,
    ty: 93,
    tex: 'obj_countryside_bench',
    originY: 0.82,
    solid: true,
    shadowScale: [1.0, 0.6],
  },
  {
    tx: 36,
    ty: 93,
    tex: 'obj_countryside_bench',
    originY: 0.82,
    solid: true,
    shadowScale: [1.0, 0.6],
  },
  {
    tx: 35,
    ty: 95,
    tex: 'obj_countryside_rest_table',
    originY: 0.82,
    solid: true,
    shadowScale: [1.05, 0.65],
  },
  {
    tx: 33,
    ty: 94,
    tex: 'obj_countryside_lamp',
    originY: 0.9,
    solid: true,
    shadowScale: [0.78, 0.5],
    hasLanternGlow: true,
    glowOffsetY: -26,
  },
  {
    tx: 37,
    ty: 94,
    tex: 'obj_countryside_clay_pots',
    originY: 0.84,
    solid: true,
    shadowScale: [0.95, 0.62],
  },
  {
    tx: 32,
    ty: 92,
    tex: 'obj_countryside_sign_farm',
    originY: 0.88,
    solid: true,
    shadowScale: [0.82, 0.52],
  },
  {
    tx: 33,
    ty: 87,
    tex: 'obj_countryside_water_buckets',
    originY: 0.84,
    solid: true,
    shadowScale: [0.92, 0.6],
  },
  {
    tx: 37,
    ty: 86,
    tex: 'obj_countryside_produce_crates',
    originY: 0.84,
    solid: true,
    shadowScale: [1.0, 0.65],
  },
  {
    tx: 33,
    ty: 89,
    tex: 'obj_countryside_hay_bale',
    originY: 0.84,
    solid: true,
    shadowScale: [1.0, 0.65],
  },
  {
    tx: 33,
    ty: 91,
    tex: 'obj_countryside_flower_barrel',
    originY: 0.84,
    solid: true,
    shadowScale: [0.9, 0.6],
  },
];

export const FARMING_SERVICE_PROTECTED_TILES: ReadonlyArray<readonly [number, number]> = [
  [FARMING_SERVICE_ZONE.well.tileX, FARMING_SERVICE_ZONE.well.tileY],
  [FARMING_SERVICE_ZONE.farmer.tileX, FARMING_SERVICE_ZONE.farmer.tileY],
  [FARM_COUNTRYSIDE_MARKET_VENDOR.tileX, FARM_COUNTRYSIDE_MARKET_VENDOR.tileY],
  ...FARMING_SERVICE_ZONE.props.map((p) => [p.tx, p.ty] as const),
  ...FARM_COUNTRYSIDE_PROPS.map((p) => [p.tx, p.ty] as const),
];

/**
 * Total farm tiles across all 5 Farm Plots = 185 tiles.
 * Hard cap ensures players make strategic watering choices & refill at the Well rather than carrying infinite water.
 * Players without owned plots still carry BASE_HELPER_WATER_CAPACITY (10 units) so they can help water neighbors' crops.
 */
export const BASE_HELPER_WATER_CAPACITY = 10;
export const PLAYER_WATER_HARD_CAP = 60;

export function calculateMaxWaterCapacity(ownedPlotCount: number): number {
  const safeCount = Number.isFinite(ownedPlotCount) ? Math.max(0, Math.floor(ownedPlotCount)) : 0;
  return Math.min(PLAYER_WATER_HARD_CAP, BASE_HELPER_WATER_CAPACITY + safeCount * 10);
}
