/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { LivestockKind, RanchAnimalActivity } from '../types';

/**
 * Step 92: Central Livestock Market Configuration & Deterministic Display Animals
 *
 * Placed on a verified open dry-grass meadow directly north of the Grand Ranch Main Road
 * (y = -10) inside NORTHERN_RANCH_BOUNDS (16..108, -32..4).
 * - Zero overlap with all 7 RANCH_PLOTS, main roads, forest passes, water, or cliffs.
 * - Horseshoe/courtyard arrangement (NOT a straight line on the road):
 *     West Stall (Pig):       U Ba Htwe    at (43, -12) — display pen (42..45, -15..-13)
 *     Center Pavilion (Cow):  Daw Khin Mya at (49, -13) — display paddock (50..53, -14..-13)
 *     East Stall (Chicken):   Ko Phyo      at (55, -12) — display run (54..57, -13..-12)
 *
 * STRICT ISOLATION GUARANTEE:
 * - Market display animals are purely client-local visual/decorative props.
 * - They are NEVER added to `ranchAnimals`, `ranchAnimalStates`, `ranchBuildings`,
 *   Save V2, Firebase, NetworkSystem, or Cloudflare Durable Object state.
 * - They consume ZERO player capacity and generate ZERO extra WebSocket/DO traffic.
 * - Every multiplayer client computes the identical position/facing/activity from the
 *   same deterministic world clock phase seed.
 */

export const CENTRAL_LIVESTOCK_MARKET_BOUNDS = {
  id: 'central_livestock_market',
  name: 'ဗဟို တိရစ္ဆာန်ဈေးကွက် (Central Livestock Market)',
  minX: 42,
  minY: -15,
  maxX: 57,
  maxY: -11,
  entryTile: { x: 49, y: -10 },
} as const;

export interface MarketStallDef {
  id: string;
  merchantId: string;
  animalType: LivestockKind;
  label: string;
  labelMy: string;
  /** Merchant NPC standing position (must stay grass, non-road, non-plot, walkable front tile) */
  npcTileX: number;
  npcTileY: number;
  /** Visual stall structure anchor in tile coordinates */
  structureTileX: number;
  structureTileY: number;
  textureKey: string;
  textureScale: number;
  originY: number;
  /** Dedicated fenced display pen bounds in continuous tile space */
  penBounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  /** Visual ground pad center & corner fence tiles (purely decorative) */
  penStyle: 'pig_pen' | 'cow_paddock' | 'chicken_run';
  accentColor: string;
  /** Lantern world glow offset relative to stall sprite top */
  lanternOffset: { x: number; y: number };
}

export const CENTRAL_MARKET_STALLS: readonly MarketStallDef[] = [
  {
    id: 'market_stall_pig',
    merchantId: 'merchant_ranch_pig',
    animalType: 'pig',
    label: 'Pig Stall',
    labelMy: 'ဝက်ရောင်းဆိုင်',
    npcTileX: 43,
    npcTileY: -12,
    structureTileX: 43,
    structureTileY: -12.35,
    textureKey: 'ranch_market_stall_pig',
    textureScale: 0.96,
    originY: 0.78,
    penBounds: {
      minX: 42.3,
      maxX: 45.6,
      minY: -14.7,
      maxY: -13.15,
    },
    penStyle: 'pig_pen',
    accentColor: '#c26b5c',
    lanternOffset: { x: 24, y: -44 },
  },
  {
    id: 'market_stall_cow',
    merchantId: 'merchant_ranch_cow',
    animalType: 'cow',
    label: 'Central Cattle Pavilion',
    labelMy: 'နွားရောင်းဆိုင်',
    npcTileX: 49,
    npcTileY: -13,
    structureTileX: 49,
    structureTileY: -13.2,
    textureKey: 'ranch_market_pavilion',
    textureScale: 0.98,
    originY: 0.76,
    penBounds: {
      minX: 50.25,
      maxX: 53.65,
      minY: -13.9,
      maxY: -12.65,
    },
    penStyle: 'cow_paddock',
    accentColor: '#4e7999',
    lanternOffset: { x: -34, y: -56 },
  },
  {
    id: 'market_stall_chicken',
    merchantId: 'merchant_ranch_chicken',
    animalType: 'chicken',
    label: 'Chicken Stall',
    labelMy: 'ကြက်ရောင်းဆိုင်',
    npcTileX: 55,
    npcTileY: -12,
    structureTileX: 55,
    structureTileY: -12.35,
    textureKey: 'ranch_market_stall_chicken',
    textureScale: 0.96,
    originY: 0.78,
    penBounds: {
      minX: 54.45,
      maxX: 57.2,
      minY: -13.05,
      maxY: -12.15,
    },
    penStyle: 'chicken_run',
    accentColor: '#d98a2b',
    lanternOffset: { x: -24, y: -44 },
  },
] as const;

export const MARKET_STALL_BY_MERCHANT_ID: ReadonlyMap<string, MarketStallDef> = new Map(
  CENTRAL_MARKET_STALLS.map((s) => [s.merchantId, s])
);

/**
 * Purely decorative market props (non-blocking scenic countryside accents around the courtyard).
 */
export interface MarketPropPlacement {
  id: string;
  tx: number;
  ty: number;
  tex: string;
  scale: number;
  originY: number;
  solid?: boolean;
}

export const CENTRAL_MARKET_DECOR_PROPS: readonly MarketPropPlacement[] = [
  { id: 'mkt_hay_w', tx: 42, ty: -12, tex: 'ranch_prop_hay_bale', scale: 0.92, originY: 0.8 },
  { id: 'mkt_sack_w', tx: 44, ty: -12, tex: 'ranch_prop_feed_sacks', scale: 0.9, originY: 0.82 },
  { id: 'mkt_sign_center', tx: 47, ty: -11, tex: 'ranch_prop_market_sign', scale: 0.96, originY: 0.88 },
  { id: 'mkt_milk_c', tx: 48, ty: -12, tex: 'ranch_prop_milk_cans', scale: 0.9, originY: 0.84 },
  { id: 'mkt_hay_c', tx: 52, ty: -12, tex: 'ranch_prop_hay_bale', scale: 0.88, originY: 0.8 },
  { id: 'mkt_barrel_e', tx: 53.6, ty: -12.3, tex: 'obj_barrel', scale: 0.8, originY: 0.82 },
  { id: 'mkt_eggs_e', tx: 56.3, ty: -11.3, tex: 'ranch_prop_egg_basket', scale: 0.88, originY: 0.82 },
  { id: 'mkt_flower_1', tx: 46, ty: -11, tex: 'obj_flower_bed', scale: 0.72, originY: 0.78 },
  { id: 'mkt_flower_2', tx: 53, ty: -11, tex: 'obj_flower_bed', scale: 0.72, originY: 0.78 },
];

/**
 * Purely visual decorative courtyard stepping stones linking the Main Road (y = -10)
 * cleanly to all 3 merchant stalls (y = -11).
 */
export const CENTRAL_MARKET_COURTYARD_TILES: readonly Readonly<{ tx: number; ty: number }>[] = [
  { tx: 43, ty: -11 },
  { tx: 44, ty: -11 },
  { tx: 45, ty: -11 },
  { tx: 47, ty: -11 },
  { tx: 48, ty: -11 },
  { tx: 49, ty: -11 },
  { tx: 49, ty: -12 },
  { tx: 50, ty: -11 },
  { tx: 51, ty: -11 },
  { tx: 53, ty: -11 },
  { tx: 54, ty: -11 },
  { tx: 55, ty: -11 },
];

export interface MarketDisplayAnimalDef {
  /** Strictly prefixed with `display_market_` so it can never collide with player animal IDs */
  id: string;
  stallId: string;
  animalType: LivestockKind;
  isDisplayOnly: true;
  /** Visual age scale (e.g. 0.72 for a cute display calf/chick alongside adults) */
  visualScaleMul: number;
  /** Waypoint loop strictly inside the stall's penBounds */
  waypoints: readonly Readonly<{ x: number; y: number }>[];
  phaseOffsetSec: number;
  speedTilesPerSec: number;
  cyclePeriodSec: number;
  idleActivity: RanchAnimalActivity;
  secondaryActivity: RanchAnimalActivity;
}

export const MARKET_DISPLAY_ANIMALS: readonly MarketDisplayAnimalDef[] = [
  // --- West Stall: Pig Pen (3 Display Pigs: walking, rooting, resting) ---
  {
    id: 'display_market_pig_1',
    stallId: 'market_stall_pig',
    animalType: 'pig',
    isDisplayOnly: true,
    visualScaleMul: 0.98,
    waypoints: [
      { x: 42.65, y: -13.6 },
      { x: 44.1, y: -13.45 },
      { x: 44.35, y: -14.25 },
      { x: 42.85, y: -14.35 },
    ],
    phaseOffsetSec: 0.8,
    speedTilesPerSec: 0.42,
    cyclePeriodSec: 22,
    idleActivity: 'root',
    secondaryActivity: 'head_bob',
  },
  {
    id: 'display_market_pig_2',
    stallId: 'market_stall_pig',
    animalType: 'pig',
    isDisplayOnly: true,
    visualScaleMul: 0.9,
    waypoints: [
      { x: 44.95, y: -13.55 },
      { x: 45.25, y: -14.3 },
      { x: 44.2, y: -14.4 },
    ],
    phaseOffsetSec: 6.4,
    speedTilesPerSec: 0.36,
    cyclePeriodSec: 26,
    idleActivity: 'rest',
    secondaryActivity: 'root',
  },
  {
    id: 'display_market_pig_3',
    stallId: 'market_stall_pig',
    animalType: 'pig',
    isDisplayOnly: true,
    visualScaleMul: 0.72,
    waypoints: [
      { x: 43.3, y: -14.05 },
      { x: 43.9, y: -13.5 },
      { x: 43.1, y: -13.4 },
    ],
    phaseOffsetSec: 12.1,
    speedTilesPerSec: 0.5,
    cyclePeriodSec: 18,
    idleActivity: 'head_bob',
    secondaryActivity: 'root',
  },

  // --- Center Pavilion: Cow Paddock (3 Display Cows: 2 adult + 1 calf) ---
  {
    id: 'display_market_cow_1',
    stallId: 'market_stall_cow',
    animalType: 'cow',
    isDisplayOnly: true,
    visualScaleMul: 1.0,
    waypoints: [
      { x: 50.65, y: -13.1 },
      { x: 52.1, y: -12.95 },
      { x: 52.25, y: -13.6 },
      { x: 50.75, y: -13.65 },
    ],
    phaseOffsetSec: 1.5,
    speedTilesPerSec: 0.32,
    cyclePeriodSec: 30,
    idleActivity: 'graze',
    secondaryActivity: 'tail_swish',
  },
  {
    id: 'display_market_cow_2',
    stallId: 'market_stall_cow',
    animalType: 'cow',
    isDisplayOnly: true,
    visualScaleMul: 0.96,
    waypoints: [
      { x: 52.85, y: -13.45 },
      { x: 53.35, y: -13.0 },
      { x: 52.55, y: -12.9 },
    ],
    phaseOffsetSec: 11.2,
    speedTilesPerSec: 0.25,
    cyclePeriodSec: 34,
    idleActivity: 'rest_lie',
    secondaryActivity: 'tail_swish',
  },
  {
    id: 'display_market_cow_3',
    stallId: 'market_stall_cow',
    animalType: 'cow',
    isDisplayOnly: true,
    visualScaleMul: 0.68,
    waypoints: [
      { x: 51.35, y: -13.25 },
      { x: 51.95, y: -13.55 },
      { x: 51.05, y: -13.5 },
    ],
    phaseOffsetSec: 19.7,
    speedTilesPerSec: 0.38,
    cyclePeriodSec: 24,
    idleActivity: 'graze',
    secondaryActivity: 'head_nod',
  },

  // --- East Stall: Chicken Run (3 Display Chickens: walking, pecking, flapping) ---
  {
    id: 'display_market_chicken_1',
    stallId: 'market_stall_chicken',
    animalType: 'chicken',
    isDisplayOnly: true,
    visualScaleMul: 1.0,
    waypoints: [
      { x: 54.75, y: -12.45 },
      { x: 55.65, y: -12.35 },
      { x: 55.9, y: -12.82 },
      { x: 54.85, y: -12.85 },
    ],
    phaseOffsetSec: 0.4,
    speedTilesPerSec: 0.56,
    cyclePeriodSec: 16,
    idleActivity: 'peck',
    secondaryActivity: 'look_around',
  },
  {
    id: 'display_market_chicken_2',
    stallId: 'market_stall_chicken',
    animalType: 'chicken',
    isDisplayOnly: true,
    visualScaleMul: 0.94,
    waypoints: [
      { x: 56.25, y: -12.42 },
      { x: 56.92, y: -12.38 },
      { x: 56.82, y: -12.88 },
      { x: 56.18, y: -12.82 },
    ],
    phaseOffsetSec: 5.3,
    speedTilesPerSec: 0.52,
    cyclePeriodSec: 18,
    idleActivity: 'peck',
    secondaryActivity: 'flap',
  },
  {
    id: 'display_market_chicken_3',
    stallId: 'market_stall_chicken',
    animalType: 'chicken',
    isDisplayOnly: true,
    visualScaleMul: 0.72,
    waypoints: [
      { x: 55.3, y: -12.75 },
      { x: 56.05, y: -12.6 },
      { x: 55.55, y: -12.3 },
    ],
    phaseOffsetSec: 9.8,
    speedTilesPerSec: 0.62,
    cyclePeriodSec: 15,
    idleActivity: 'rest',
    secondaryActivity: 'peck',
  },
] as const;

export interface MarketDisplayAnimalPose {
  tileX: number;
  tileY: number;
  facing: 'left' | 'right';
  activity: RanchAnimalActivity;
}

/**
 * Pure deterministic evaluator so every multiplayer peer sees identical market display
 * animal positions, facing, and behavior with ZERO extra WebSocket or Durable Object traffic.
 */
export function evaluateMarketDisplayAnimalPose(
  def: MarketDisplayAnimalDef,
  epochSeconds: number
): MarketDisplayAnimalPose {
  const pts = def.waypoints;
  const n = pts.length;
  if (n === 0) {
    return { tileX: 0, tileY: 0, facing: 'right', activity: def.idleActivity };
  }
  if (n === 1) {
    return { tileX: pts[0].x, tileY: pts[0].y, facing: 'right', activity: def.idleActivity };
  }

  const period = Math.max(6, def.cyclePeriodSec);
  const t = (((epochSeconds + def.phaseOffsetSec) % period) + period) % period;
  const segCount = n;
  const segDuration = period / segCount;
  const segIdx = Math.min(segCount - 1, Math.floor(t / segDuration));
  const localT = (t - segIdx * segDuration) / segDuration;

  const from = pts[segIdx];
  const to = pts[(segIdx + 1) % n];

  // Walk smoothly during the first 44% of each waypoint dwell window, then naturally pause & animate
  const walkRatio = 0.44;
  const facing: 'left' | 'right' = to.x < from.x - 0.01 ? 'left' : 'right';

  if (localT < walkRatio) {
    const u = localT / walkRatio;
    const ease = u * u * (3 - 2 * u);
    return {
      tileX: from.x + (to.x - from.x) * ease,
      tileY: from.y + (to.y - from.y) * ease,
      facing,
      activity: 'walk',
    };
  }

  const pauseProgress = (localT - walkRatio) / (1 - walkRatio);
  const useSecondary = pauseProgress > 0.62;
  return {
    tileX: to.x,
    tileY: to.y,
    facing: segIdx % 2 === 0 ? facing : facing === 'left' ? 'right' : 'left',
    activity: useSecondary ? def.secondaryActivity : def.idleActivity,
  };
}

/**
 * Checks if a tile falls inside any fenced display animal pen (soft barrier for players so they
 * admire display animals from outside the timber fence without walking through fences/animals).
 */
export function isTileInMarketDisplayPen(tx: number, ty: number): boolean {
  for (const stall of CENTRAL_MARKET_STALLS) {
    const b = stall.penBounds;
    if (tx >= b.minX + 0.15 && tx <= b.maxX - 0.15 && ty >= b.minY + 0.15 && ty <= b.maxY - 0.15) {
      return true;
    }
  }
  return false;
}

/**
 * Step 94: Strict exclusion helper ensuring ZERO trees, rocks, bushes, or clutter spawn
 * anywhere inside the Central Livestock Market or its 3 species display pens.
 */
export function isTileInCentralLivestockMarket(tx: number, ty: number, pad = 0): boolean {
  if (
    tx >= CENTRAL_LIVESTOCK_MARKET_BOUNDS.minX - pad &&
    tx <= CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxX + pad &&
    ty >= CENTRAL_LIVESTOCK_MARKET_BOUNDS.minY - pad &&
    ty <= CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxY + pad
  ) {
    return true;
  }
  for (const stall of CENTRAL_MARKET_STALLS) {
    const b = stall.penBounds;
    if (
      tx >= Math.floor(b.minX) - pad &&
      tx <= Math.ceil(b.maxX) + pad &&
      ty >= Math.floor(b.minY) - pad &&
      ty <= Math.ceil(b.maxY) + pad
    ) {
      return true;
    }
  }
  return false;
}
