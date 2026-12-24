/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Step 85.1: Northern Ranch Zone Terrain & Spatial Layout Correction
 * Pure geography & reserved-site configuration (NO livestock gameplay, buildings, or ownership yet).
 *
 * Spatial Relationship (South -> North):
 *   Town Center (10..39, 20..40) / Build Zone (40..114, 40..114)
 *     -> Forest Entrance & Woodland Trails (ty: 39..5 — Whispering Forest / Wild Meadows)
 *     -> Northern Ranch Grassland & 7 Reserved Sites (NORTHERN_RANCH_BOUNDS: 16..108, -32..4)
 *     -> Outer Forest Transition Belt (ty: -46..-33, plus West/East woodland wings)
 *     -> Massive Outer Mountains & Rocky Highlands (ty: -68..-47, NW & NE outer map rim)
 *
 * All existing world coordinates (tx: -64..119, ty: 0..184, ORIGIN_X, ORIGIN_Y),
 * Silverbrook Creek, lakes, bridges, Homestead District, Town Center, and Save V2 remain 100% unshifted.
 * ZERO water tiles are placed anywhere at ty < 0 or inside NORTHERN_RANCH_BOUNDS.
 */

export const NORTHERN_RANCH_BOUNDS = {
  id: 'northern_ranch',
  name: 'မြောက်ဘက် မွေးမြူရေးဇုန် (Northern Ranch Zone)',
  minX: 16,
  minY: -32,
  maxX: 108,
  maxY: 4,
} as const;

export const FOREST_TRANSITION_BOUNDS = {
  id: 'northern_forest_transition',
  name: 'မြောက်ဘက် သစ်တောနယ်နိမိတ် (Outer Forest Transition)',
  minX: -52,
  minY: -58,
  maxX: 112,
  maxY: -33,
} as const;

export const OUTER_MOUNTAIN_BOUNDS = {
  id: 'northern_outer_mountains',
  name: 'မြောက်ဘက် တောင်တန်းကြီး (Outer Mountain Ridge)',
  minX: -64,
  minY: -68,
  maxX: 119,
  maxY: -59,
} as const;

export const NORTHERN_HIGHLANDS_BOUNDS = {
  id: 'northern_highlands',
  name: 'မြောက်ဘက် တောင်တန်းနှင့် သစ်တော (Northern Highlands & Forest)',
  minX: -64,
  minY: -68,
  maxX: 119,
  maxY: -33,
} as const;

export type RanchReservedAreaKind =
  | 'cow_pasture'
  | 'pig_pen'
  | 'chicken_coop'
  | 'ranch_house'
  | 'workshop_storage'
  | 'future_expansion';

export interface RanchReservedAreaDef {
  id: string;
  kind: RanchReservedAreaKind;
  name: string;
  shortLabel: string;
  /** Axis-aligned outer reservation envelope (tile coords, inclusive) */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  /** Primary entrance anchor connected to the ranch road network */
  entryTile: readonly [number, number];
  /** Subtle world-map outline color (informational only — no purchase UI in Step 85.1) */
  mapStrokeColor: string;
  /** Organic corner rounding factor (0 = rect, 0.22..0.40 = soft natural meadow shape) */
  cornerRoundness: number;
}

/**
 * 7 preserved Reserved Site IDs repositioned cleanly inside the corrected Ranch Grassland (16..108 x -32..4),
 * immediately north of the Whispering Forest & Wild Meadows woodland entrance routes.
 * Placed cleanly clear of the Grand Main Road (y ~ -12..-8) and all 3 forest entrance routes:
 *   - Town Center Forest Route (x ~ 35..38)
 *   - Build Zone Central Forest Route (x ~ 60..63)
 *   - Build Zone East Forest Route (x ~ 86..89)
 */
export const RANCH_RESERVED_AREAS: readonly RanchReservedAreaDef[] = [
  {
    id: 'ranch_cow_pasture',
    kind: 'cow_pasture',
    name: 'နွားမွေးမြူရေး မြက်ခင်းပြင် (Cow Ranch Pasture)',
    shortLabel: 'နွားစားကျက်',
    minX: 43,
    minY: -31,
    maxX: 58,
    maxY: -16,
    entryTile: [57, -16],
    mapStrokeColor: 'rgba(132, 204, 22, 0.78)',
    cornerRoundness: 0.24,
  },
  {
    id: 'ranch_pig_area',
    kind: 'pig_pen',
    name: 'ဝက်မွေးမြူရေး မြေနေရာ (Pig Ranch Area)',
    shortLabel: 'ဝက်ခြံနေရာ',
    minX: 20,
    minY: -29,
    maxX: 36,
    maxY: -14,
    entryTile: [29, -14],
    mapStrokeColor: 'rgba(251, 146, 60, 0.74)',
    cornerRoundness: 0.32,
  },
  {
    id: 'ranch_chicken_area',
    kind: 'chicken_coop',
    name: 'ကြက်မွေးမြူရေး မြေနေရာ (Chicken Ranch Area)',
    shortLabel: 'ကြက်ခြံနေရာ',
    minX: 82,
    minY: -29,
    maxX: 101,
    maxY: -14,
    entryTile: [90, -14],
    mapStrokeColor: 'rgba(250, 204, 21, 0.74)',
    cornerRoundness: 0.32,
  },
  {
    id: 'ranch_house_site',
    kind: 'ranch_house',
    name: 'မွေးမြူရေးအိမ်ရာ မြေနေရာ (Ranch House Site)',
    shortLabel: 'အိမ်ရာနေရာ',
    minX: 18,
    minY: -6,
    maxX: 33,
    maxY: 3,
    entryTile: [26, -6],
    mapStrokeColor: 'rgba(244, 114, 182, 0.72)',
    cornerRoundness: 0.24,
  },
  {
    id: 'ranch_expansion_central',
    kind: 'future_expansion',
    name: 'အနာဂတ်တိုးချဲ့မြေကွက် (အလယ်) (Future Expansion Central)',
    shortLabel: 'တိုးချဲ့မြေ (လယ်)',
    minX: 40,
    minY: -6,
    maxX: 57,
    maxY: 3,
    entryTile: [49, -6],
    mapStrokeColor: 'rgba(163, 230, 53, 0.56)',
    cornerRoundness: 0.26,
  },
  {
    id: 'ranch_workshop_site',
    kind: 'workshop_storage',
    name: 'အလုပ်ရုံနှင့် သိုလှောင်ရုံနေရာ (Workshop & Storage Site)',
    shortLabel: 'အလုပ်ရုံ/သိုလှောင်',
    minX: 66,
    minY: -6,
    maxX: 84,
    maxY: 3,
    entryTile: [75, -6],
    mapStrokeColor: 'rgba(214, 211, 209, 0.74)',
    cornerRoundness: 0.22,
  },
  {
    id: 'ranch_expansion_east',
    kind: 'future_expansion',
    name: 'အနာဂတ်တိုးချဲ့မြေကွက် (အရှေ့) (Future Expansion East)',
    shortLabel: 'တိုးချဲ့မြေ (ရှေ့)',
    minX: 91,
    minY: -6,
    maxX: 106,
    maxY: 3,
    entryTile: [98, -6],
    mapStrokeColor: 'rgba(163, 230, 53, 0.56)',
    cornerRoundness: 0.26,
  },
] as const;

export function isTileInNorthernRanchZone(tx: number, ty: number): boolean {
  return (
    tx >= NORTHERN_RANCH_BOUNDS.minX &&
    tx <= NORTHERN_RANCH_BOUNDS.maxX &&
    ty >= NORTHERN_RANCH_BOUNDS.minY &&
    ty <= NORTHERN_RANCH_BOUNDS.maxY
  );
}

export function isTileInOuterMountainZone(tx: number, ty: number): boolean {
  return (
    ty <= OUTER_MOUNTAIN_BOUNDS.maxY ||
    (tx <= -56 && ty <= -4) ||
    (tx >= 114 && ty <= 6)
  );
}

export function isTileInForestTransitionZone(tx: number, ty: number): boolean {
  if (isTileInNorthernRanchZone(tx, ty) || isTileInOuterMountainZone(tx, ty)) return false;
  return ty < 0;
}

/**
 * Evaluates whether a tile sits inside an area's soft organic superellipse-like footprint.
 * Prevents stiff grid-box clearings while preserving generous usable ground inside each site.
 */
export function isTileInRanchAreaFootprint(
  area: RanchReservedAreaDef,
  tx: number,
  ty: number,
  pad = 0
): boolean {
  const minX = area.minX - pad;
  const maxX = area.maxX + pad;
  const minY = area.minY - pad;
  const maxY = area.maxY + pad;
  if (tx < minX || tx > maxX || ty < minY || ty > maxY) return false;

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const rx = Math.max(1, (maxX - minX) * 0.5);
  const ry = Math.max(1, (maxY - minY) * 0.5);
  const nx = Math.abs(tx - cx) / rx;
  const ny = Math.abs(ty - cy) / ry;

  const exponent = Math.max(2.6, 5.4 - area.cornerRoundness * 6.5);
  return Math.pow(nx, exponent) + Math.pow(ny, exponent) <= 1.02;
}

export function getRanchReservedAreaAt(
  tx: number,
  ty: number,
  pad = 0
): RanchReservedAreaDef | null {
  for (const area of RANCH_RESERVED_AREAS) {
    if (isTileInRanchAreaFootprint(area, tx, ty, pad)) {
      return area;
    }
  }
  return null;
}

export function isTileInRanchReservedArea(tx: number, ty: number, pad = 0): boolean {
  return getRanchReservedAreaAt(tx, ty, pad) !== null;
}

/**
 * Step 93: Multi-Player West Ranch Expansion Valley
 * Expands Ranch capacity to 6 Cow, 6 Pig, and 6 Chicken plots (18 species plots + 4 original = 22 total)
 * inside verified dry, flat grass strictly west of NORTHERN_RANCH_BOUNDS & TOWN_PROTECTED_BOUNDS.
 * ZERO water tiles, ZERO cliffs, ZERO changes to the 7 original RANCH_RESERVED_AREAS or MAP_CONFIG origin.
 */
export const RANCH_EXPANSION_WEST_BOUNDS = {
  id: 'west_ranch_expansion',
  name: 'အနောက်နှင့် မြောက်ဘက် မွေးမြူရေး တိုးချဲ့မြေကွက်များ (Ranch Expansion Valley)',
  minX: -32,
  minY: -54,
  maxX: 76,
  maxY: 2,
} as const;

export const RANCH_EXPANSION_AREAS: readonly RanchReservedAreaDef[] = [
  // Row 1 (West Meadow North, ty: -32..-24) — connects to Upper West Lane (ty: -23..-22)
  {
    id: 'ranch_cow_pasture_2',
    kind: 'cow_pasture',
    name: 'နွားမွေးမြူရေး မြက်ခင်းပြင် #2 (Cow Ranch Pasture #2)',
    shortLabel: 'နွားစားကျက် #2',
    minX: -28,
    minY: -32,
    maxX: -14,
    maxY: -24,
    entryTile: [-21, -24],
    mapStrokeColor: 'rgba(132, 204, 22, 0.78)',
    cornerRoundness: 0.16,
  },
  {
    id: 'ranch_cow_pasture_3',
    kind: 'cow_pasture',
    name: 'နွားမွေးမြူရေး မြက်ခင်းပြင် #3 (Cow Ranch Pasture #3)',
    shortLabel: 'နွားစားကျက် #3',
    minX: -11,
    minY: -32,
    maxX: 2,
    maxY: -24,
    entryTile: [-4, -24],
    mapStrokeColor: 'rgba(132, 204, 22, 0.78)',
    cornerRoundness: 0.16,
  },
  {
    id: 'ranch_chicken_area_2',
    kind: 'chicken_coop',
    name: 'ကြက်မွေးမြူရေး မြေကွက် #2 (Chicken Ranch Area #2)',
    shortLabel: 'ကြက်ခြံနေရာ #2',
    minX: 5,
    minY: -32,
    maxX: 14,
    maxY: -24,
    entryTile: [9, -24],
    mapStrokeColor: 'rgba(250, 204, 21, 0.74)',
    cornerRoundness: 0.18,
  },
  // Row 2 (West Meadow Mid-North, ty: -21..-13) — connects to Grand Ranch Main Road West (ty: -11..-9)
  {
    id: 'ranch_cow_pasture_4',
    kind: 'cow_pasture',
    name: 'နွားမွေးမြူရေး မြက်ခင်းပြင် #4 (Cow Ranch Pasture #4)',
    shortLabel: 'နွားစားကျက် #4',
    minX: -28,
    minY: -21,
    maxX: -14,
    maxY: -13,
    entryTile: [-21, -13],
    mapStrokeColor: 'rgba(132, 204, 22, 0.78)',
    cornerRoundness: 0.16,
  },
  {
    id: 'ranch_cow_pasture_5',
    kind: 'cow_pasture',
    name: 'နွားမွေးမြူရေး မြက်ခင်းပြင် #5 (Cow Ranch Pasture #5)',
    shortLabel: 'နွားစားကျက် #5',
    minX: -11,
    minY: -21,
    maxX: 2,
    maxY: -13,
    entryTile: [-4, -13],
    mapStrokeColor: 'rgba(132, 204, 22, 0.78)',
    cornerRoundness: 0.16,
  },
  {
    id: 'ranch_chicken_area_3',
    kind: 'chicken_coop',
    name: 'ကြက်မွေးမြူရေး မြေကွက် #3 (Chicken Ranch Area #3)',
    shortLabel: 'ကြက်ခြံနေရာ #3',
    minX: 5,
    minY: -21,
    maxX: 14,
    maxY: -13,
    entryTile: [9, -13],
    mapStrokeColor: 'rgba(250, 204, 21, 0.74)',
    cornerRoundness: 0.18,
  },
  // Row 3 (West Meadow South-Main, ty: -7..1 — well north of Town Center at ty>=20)
  {
    id: 'ranch_cow_pasture_6',
    kind: 'cow_pasture',
    name: 'နွားမွေးမြူရေး မြက်ခင်းပြင် #6 (Cow Ranch Pasture #6)',
    shortLabel: 'နွားစားကျက် #6',
    minX: -28,
    minY: -7,
    maxX: -14,
    maxY: 1,
    entryTile: [-21, -7],
    mapStrokeColor: 'rgba(132, 204, 22, 0.78)',
    cornerRoundness: 0.16,
  },
  {
    id: 'ranch_pig_area_2',
    kind: 'pig_pen',
    name: 'ဝက်မွေးမြူရေး မြေကွက် #2 (Pig Ranch Area #2)',
    shortLabel: 'ဝက်ခြံနေရာ #2',
    minX: -11,
    minY: -7,
    maxX: 0,
    maxY: 1,
    entryTile: [-5, -7],
    mapStrokeColor: 'rgba(251, 146, 60, 0.74)',
    cornerRoundness: 0.16,
  },
  {
    id: 'ranch_chicken_area_4',
    kind: 'chicken_coop',
    name: 'ကြက်မွေးမြူရေး မြေကွက် #4 (Chicken Ranch Area #4)',
    shortLabel: 'ကြက်ခြံနေရာ #4',
    minX: 3,
    minY: -7,
    maxX: 13,
    maxY: 1,
    entryTile: [8, -7],
    mapStrokeColor: 'rgba(250, 204, 21, 0.74)',
    cornerRoundness: 0.18,
  },
  // Step 94 Outer North Ridge Meadow (ty: -51..-43) — Relocated well away from Town Center!
  // Uses the sleek mountain-ridge margin opened up by tightening OUTER_MOUNTAIN_BOUNDS.maxY to -59.
  {
    id: 'ranch_pig_area_3',
    kind: 'pig_pen',
    name: 'ဝက်မွေးမြူရေး မြေကွက် #3 (Pig Ranch Area #3)',
    shortLabel: 'ဝက်ခြံနေရာ #3',
    minX: -28,
    minY: -51,
    maxX: -17,
    maxY: -43,
    entryTile: [-22, -43],
    mapStrokeColor: 'rgba(251, 146, 60, 0.74)',
    cornerRoundness: 0.16,
  },
  {
    id: 'ranch_pig_area_4',
    kind: 'pig_pen',
    name: 'ဝက်မွေးမြူရေး မြေကွက် #4 (Pig Ranch Area #4)',
    shortLabel: 'ဝက်ခြံနေရာ #4',
    minX: -14,
    minY: -51,
    maxX: -3,
    maxY: -43,
    entryTile: [-8, -43],
    mapStrokeColor: 'rgba(251, 146, 60, 0.74)',
    cornerRoundness: 0.16,
  },
  {
    id: 'ranch_pig_area_5',
    kind: 'pig_pen',
    name: 'ဝက်မွေးမြူရေး မြေကွက် #5 (Pig Ranch Area #5)',
    shortLabel: 'ဝက်ခြံနေရာ #5',
    minX: 0,
    minY: -51,
    maxX: 11,
    maxY: -43,
    entryTile: [6, -43],
    mapStrokeColor: 'rgba(251, 146, 60, 0.74)',
    cornerRoundness: 0.16,
  },
  {
    id: 'ranch_pig_area_6',
    kind: 'pig_pen',
    name: 'ဝက်မွေးမြူရေး မြေကွက် #6 (Pig Ranch Area #6)',
    shortLabel: 'ဝက်ခြံနေရာ #6',
    minX: 14,
    minY: -51,
    maxX: 25,
    maxY: -43,
    entryTile: [20, -43],
    mapStrokeColor: 'rgba(251, 146, 60, 0.74)',
    cornerRoundness: 0.16,
  },
  {
    id: 'ranch_chicken_area_5',
    kind: 'chicken_coop',
    name: 'ကြက်မွေးမြူရေး မြေကွက် #5 (Chicken Ranch Area #5)',
    shortLabel: 'ကြက်ခြံနေရာ #5',
    minX: 28,
    minY: -51,
    maxX: 38,
    maxY: -43,
    entryTile: [33, -43],
    mapStrokeColor: 'rgba(250, 204, 21, 0.74)',
    cornerRoundness: 0.18,
  },
  {
    id: 'ranch_chicken_area_6',
    kind: 'chicken_coop',
    name: 'ကြက်မွေးမြူရေး မြေကွက် #6 (Chicken Ranch Area #6)',
    shortLabel: 'ကြက်ခြံနေရာ #6',
    minX: 41,
    minY: -51,
    maxX: 51,
    maxY: -43,
    entryTile: [46, -43],
    mapStrokeColor: 'rgba(250, 204, 21, 0.74)',
    cornerRoundness: 0.18,
  },
  // Step 94: Right half of the split oversized cow pasture near Build Zone central entrance
  {
    id: 'ranch_cow_pasture_7',
    kind: 'cow_pasture',
    name: 'နွားမွေးမြူရေး မြက်ခင်းပြင် #7 (Cow Ranch Pasture #7)',
    shortLabel: 'နွားစားကျက် #7',
    minX: 61,
    minY: -31,
    maxX: 75,
    maxY: -14,
    entryTile: [68, -14],
    mapStrokeColor: 'rgba(132, 204, 22, 0.78)',
    cornerRoundness: 0.24,
  },
] as const;

export const ALL_RANCH_AREAS: readonly RanchReservedAreaDef[] = [
  ...RANCH_RESERVED_AREAS,
  ...RANCH_EXPANSION_AREAS,
];

export function isTileInWestRanchExpansionZone(tx: number, ty: number): boolean {
  return (
    tx >= RANCH_EXPANSION_WEST_BOUNDS.minX &&
    tx <= RANCH_EXPANSION_WEST_BOUNDS.maxX &&
    ty >= RANCH_EXPANSION_WEST_BOUNDS.minY &&
    ty <= RANCH_EXPANSION_WEST_BOUNDS.maxY
  );
}

export function isTileInAnyRanchZone(tx: number, ty: number): boolean {
  return isTileInNorthernRanchZone(tx, ty) || isTileInWestRanchExpansionZone(tx, ty);
}

export function isTileInRanchExpansionArea(tx: number, ty: number, pad = 0): boolean {
  for (const area of RANCH_EXPANSION_AREAS) {
    if (isTileInRanchAreaFootprint(area, tx, ty, pad)) {
      return true;
    }
  }
  return false;
}

export function isTileInAnyRanchArea(tx: number, ty: number, pad = 0): boolean {
  return isTileInRanchReservedArea(tx, ty, pad) || isTileInRanchExpansionArea(tx, ty, pad);
}

/**
 * Centerline Y for the Grand 3-tile-wide Ranch Main Road sweeping gently across the sunlit Ranch Grassland.
 * Oscillates cleanly between y=-11 and y=-9 (3 tiles wide => ty: -12..-8), clear of all 7 reserved sites.
 */
export function getRanchMainRoadCenterY(tx: number): number {
  return Math.round(-10.0 + Math.sin((tx - 24) * 0.085) * 1.1);
}

/**
 * Town Center Forest Route: smoothly curves NE from North Main Road (x=30..31, y=19)
 * through Wild Meadows & Woodland into the Ranch West Entrance gap (x=35..38, y=-10..4).
 */
export function getRanchWestPassRoadCenterX(ty: number): number {
  if (ty >= 16) return 31;
  const t = Math.max(0, Math.min(1, (16 - ty) / 26));
  const smooth = t * t * (3 - 2 * t);
  return Math.round(31 + smooth * 5.2 + Math.sin(t * Math.PI) * 0.9);
}

/**
 * Build Zone Central Forest Route: curves organically northward from Whispering Forest / East Main Road
 * (x~61, y=30) right into the Ranch Central Entrance gap (x=60..63, y=-10..4).
 */
export function getRanchCentralPassRoadCenterX(ty: number): number {
  const t = Math.max(0, Math.min(1, (30 - ty) / 40));
  return Math.round(61.5 + Math.sin(t * Math.PI * 1.4) * 1.15);
}

/**
 * Build Zone East Forest Route: winds northward from east of Emerald Glade Lake (x~99, y=13)
 * through Whispering Forest into the Ranch East Entrance gap (x=86..89, y=-10..4).
 */
export function getRanchEastPassRoadCenterX(ty: number): number {
  const t = Math.max(0, Math.min(1, (13 - ty) / 23));
  const smooth = t * t * (3 - 2 * t);
  return Math.round(99 - smooth * 11.5 - Math.sin(t * Math.PI) * 0.9);
}
