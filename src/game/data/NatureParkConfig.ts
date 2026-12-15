/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Step 77 & Step 78: Public South Nature Park & Children's Woodland Playground
 * Compact cozy woodland glade (tx: 50..90, ty: 116..142) immediately south of Homestead District (maxY: 114).
 * Public & unclaimable — players cannot purchase or build structures here.
 */
export const NATURE_PARK_BOUNDS = {
  id: 'south_nature_park',
  name: 'တောင်ဘက် သဘာဝဥယျာဉ် (South Nature Park)',
  minX: 50,
  minY: 116,
  maxX: 90,
  maxY: 142,
  lawnMinX: 52,
  lawnMinY: 117,
  lawnMaxX: 88,
  lawnMaxY: 140,
} as const;

export function isTileInNaturePark(tx: number, ty: number): boolean {
  return (
    tx >= NATURE_PARK_BOUNDS.minX &&
    tx <= NATURE_PARK_BOUNDS.maxX &&
    ty >= NATURE_PARK_BOUNDS.minY &&
    ty <= NATURE_PARK_BOUNDS.maxY
  );
}

export type PlaygroundAttractionKind = 'swing' | 'seesaw' | 'slide';
export type SeatFacingDirection = 'down' | 'left' | 'right' | 'up';

export interface SeatOffsetSpec {
  dx: number;
  dy: number;
  facing?: SeatFacingDirection;
}

export interface ParkSeatBenchDef {
  id: string;
  name: string;
  tileX: number;
  tileY: number;
  facing: SeatFacingDirection;
  seatOffsets: ReadonlyArray<SeatOffsetSpec>;
  kind: 'world';
  maxOccupants?: number;
  playgroundKind?: PlaygroundAttractionKind;
  isPlatform?: boolean;
  textureKey?: string;
  originY?: number;
  solid?: boolean;
}

export interface PlaygroundAttractionSpec {
  id: string;
  kind: PlaygroundAttractionKind;
  tx: number;
  ty: number;
  tex: string;
  label: string;
  seatCount: 1 | 2;
  seatOffsets: readonly [SeatOffsetSpec, SeatOffsetSpec];
  interactionRange: number;
  approachTiles: ReadonlyArray<readonly [number, number]>;
}

/**
 * Exact shared mechanical geometry for articulated Playground Rides so textures,
 * client animations, remote multiplayer sync, and automated tests use one source of truth.
 */
export const PLAYGROUND_GEOMETRY = {
  swing: {
    hookOffsetY: -72, // Relative to ground anchor (wx, wy + 16)
    ropeLength: 45,
    riderSeatDropPx: 3,
    maxAngleRad: 0.36,
    omega: 0.0033,
  },
  seesaw: {
    pivotOffsetY: -20, // Relative to ground anchor (wx, wy + 16)
    armX: 38,
    saddleLocalY: -2,
    riderSeatDropPx: 3,
    idleTiltRad: -0.15,
    singleTiltRad: 0.19,
    dualMaxTiltRad: 0.23,
    dualOmega: 0.0028,
    singleBounceOmega: 0.0036,
  },
  slide: {
    durationMs: 1450,
    finishMs: 1500,
    topDx: -16,
    topDy: -46,
    bottomDx: 22,
    bottomDy: -2,
  },
} as const;

export interface PlaygroundCoupledState {
  /** Rotation in radians for the animated moving part (swing seat/ropes or seesaw plank) */
  partAngleRad: number;
  /** Per-seat ground-relative rider coordinates `(wx + dx, wy + 16 + dy)` */
  seats: ReadonlyArray<{
    dx: number;
    dy: number;
    riderAngleDeg: number;
    slideFinished: boolean;
  }>;
}

/**
 * Pure deterministic coupled physics/animation solver for Swing, Seesaw, and Slide.
 * Guarantees the moving playground hardware and all riding player sprites move in 1:1 pixel lockstep.
 */
export function computePlaygroundCoupledState(
  kind: PlaygroundAttractionKind | undefined,
  occupancyMask: ReadonlyArray<string | null | undefined>,
  nowMs: number,
  rideStartedAt: number,
  phaseSeed = 0
): PlaygroundCoupledState {
  if (kind === 'swing') {
    const occupied = Boolean(occupancyMask[0]);
    const elapsed = Math.max(0, nowMs - (rideStartedAt || nowMs));
    const amp = occupied ? Math.min(1, 0.4 + elapsed / 650) : 0;
    const angle = amp > 0
      ? Math.sin(nowMs * PLAYGROUND_GEOMETRY.swing.omega + phaseSeed) *
        PLAYGROUND_GEOMETRY.swing.maxAngleRad *
        amp
      : 0;
    const { hookOffsetY, ropeLength, riderSeatDropPx } = PLAYGROUND_GEOMETRY.swing;
    const seatDx = -ropeLength * Math.sin(angle);
    const seatDy = hookOffsetY + ropeLength * Math.cos(angle) + riderSeatDropPx;
    const riderAngleDeg = (angle * 180 / Math.PI) * 0.45;
    return {
      partAngleRad: angle,
      seats: [
        { dx: seatDx, dy: seatDy, riderAngleDeg, slideFinished: false },
        { dx: seatDx, dy: seatDy, riderAngleDeg, slideFinished: false },
      ],
    };
  }

  if (kind === 'seesaw') {
    const hasLeft = Boolean(occupancyMask[0]);
    const hasRight = Boolean(occupancyMask[1]);
    const geo = PLAYGROUND_GEOMETRY.seesaw;
    let tiltRad: number = geo.idleTiltRad;

    if (hasLeft && hasRight) {
      tiltRad = Math.sin(nowMs * geo.dualOmega + phaseSeed) * geo.dualMaxTiltRad;
    } else if (hasLeft) {
      tiltRad = -geo.singleTiltRad + Math.sin(nowMs * geo.singleBounceOmega + phaseSeed) * 0.032;
    } else if (hasRight) {
      tiltRad = geo.singleTiltRad + Math.sin(nowMs * geo.singleBounceOmega + phaseSeed) * 0.032;
    }

    const cosT = Math.cos(tiltRad);
    const sinT = Math.sin(tiltRad);
    const projectSeat = (arm: number) => ({
      dx: arm * cosT - geo.saddleLocalY * sinT,
      dy: geo.pivotOffsetY + arm * sinT + geo.saddleLocalY * cosT + geo.riderSeatDropPx,
      riderAngleDeg: (tiltRad * 180 / Math.PI) * 0.35,
      slideFinished: false,
    });

    return {
      partAngleRad: tiltRad,
      seats: [projectSeat(-geo.armX), projectSeat(geo.armX)],
    };
  }

  if (kind === 'slide') {
    const geo = PLAYGROUND_GEOMETRY.slide;
    const elapsedMs = Math.max(0, nowMs - (rideStartedAt || nowMs));
    const t = Math.max(0, Math.min(1, elapsedMs / geo.durationMs));
    const dx = geo.topDx + (geo.bottomDx - geo.topDx) * t;
    const dy = geo.topDy + (geo.bottomDy - geo.topDy) * (t * t);
    const seat = {
      dx,
      dy,
      riderAngleDeg: t > 0.08 && t < 0.92 ? -10 : 0,
      slideFinished: elapsedMs >= geo.finishMs,
    };
    return {
      partAngleRad: 0,
      seats: [seat, seat],
    };
  }

  return {
    partAngleRad: 0,
    seats: [
      { dx: 0, dy: 0, riderAngleDeg: 0, slideFinished: false },
      { dx: 0, dy: 0, riderAngleDeg: 0, slideFinished: false },
    ],
  };
}

/**
 * Interactive multiplayer playground equipment in West Forest Playground Glade (tx: 56..64, ty: 127..135).
 * Character-proportioned to 32x44 player scale.
 */
export const NATURE_PARK_PLAYGROUND: readonly PlaygroundAttractionSpec[] = [
  {
    id: 'park_swing_west',
    kind: 'swing',
    tx: 57,
    ty: 128,
    tex: 'obj_park_swing_frame',
    label: 'ဒန်း (Woodland Swing)',
    seatCount: 1,
    seatOffsets: [
      { dx: 0, dy: -24, facing: 'down' },
      { dx: 0, dy: -24, facing: 'down' },
    ],
    interactionRange: 2.25,
    approachTiles: [
      [57, 129],
      [56, 128],
      [58, 128],
    ],
  },
  {
    id: 'park_swing_east',
    kind: 'swing',
    tx: 60,
    ty: 128,
    tex: 'obj_park_swing_frame',
    label: 'ဒန်း (Woodland Swing)',
    seatCount: 1,
    seatOffsets: [
      { dx: 0, dy: -24, facing: 'down' },
      { dx: 0, dy: -24, facing: 'down' },
    ],
    interactionRange: 2.25,
    approachTiles: [
      [60, 129],
      [59, 128],
      [61, 128],
    ],
  },
  {
    id: 'park_seesaw_main',
    kind: 'seesaw',
    tx: 59,
    ty: 134,
    tex: 'obj_park_seesaw_base',
    label: 'စီးဆော (Timber Seesaw)',
    seatCount: 2,
    seatOffsets: [
      { dx: -38, dy: -19, facing: 'right' },
      { dx: 38, dy: -19, facing: 'left' },
    ],
    interactionRange: 2.45,
    approachTiles: [
      [58, 134],
      [60, 134],
      [59, 135],
    ],
  },
  {
    id: 'park_slide_main',
    kind: 'slide',
    tx: 63,
    ty: 133,
    tex: 'obj_park_slide',
    label: 'လျှောစီး (Woodland Slide)',
    seatCount: 1,
    seatOffsets: [
      { dx: -16, dy: -46, facing: 'down' },
      { dx: -16, dy: -46, facing: 'down' },
    ],
    interactionRange: 2.35,
    approachTiles: [
      [62, 133],
      [63, 134],
      [64, 133],
    ],
  },
] as const;

/**
 * Step 79: Shared Landscape Geometry Constants for South Nature Park
 * Single source of truth for Circular Garden Pond, Wooden Pond Bridge, Central Fountain Plaza,
 * Stepping-Stone Flower Walks, Wooden Garden Boardwalks & Pond Koi Swimming Seeds.
 */
export const NATURE_PARK_FOUNTAIN_CENTER = { tx: 69, ty: 128 } as const;

export const NATURE_PARK_POND_SPEC = {
  centerX: 81,
  centerY: 130,
  radius: 3.2,
  bridgeRowY: 130,
  bridgeMinX: 78,
  bridgeMaxX: 84,
} as const;

export function isTileInNatureParkPondArea(tx: number, ty: number): boolean {
  return (
    Math.hypot(tx - NATURE_PARK_POND_SPEC.centerX, ty - NATURE_PARK_POND_SPEC.centerY) <=
    NATURE_PARK_POND_SPEC.radius
  );
}

export const NATURE_PARK_STEPPING_STONES: ReadonlyArray<readonly [number, number]> = [
  // North-West Flower Garden Walk
  [57, 121],
  [58, 122],
  [60, 122],
  [61, 123],
  [63, 123],
  [64, 124],
  // Central Lawn & Fountain Circular Accent Stones
  [67, 127],
  [71, 127],
  [68, 130],
  [72, 129],
  [70, 131],
  // South Flower Garden Curving Stones
  [64, 135],
  [67, 138],
  [76, 136],
] as const;

export const NATURE_PARK_WOOD_WALKWAYS: ReadonlyArray<readonly [number, number]> = [
  // Timber garden boardwalk segments near East Lawn & Pond Resting Deck
  [75, 126],
  [75, 127],
  [78, 135],
  [79, 135],
  [80, 135],
] as const;

export const NATURE_PARK_KOI_SEEDS: ReadonlyArray<readonly [number, number, number, number, 'fish' | 'koi']> = [
  [80, 128, 0.22, 0.14, 'koi'],
  [82, 129, -0.20, 0.16, 'fish'],
  [80, 131, 0.24, -0.15, 'fish'],
  [82, 132, -0.22, -0.14, 'koi'],
] as const;

export const NATURE_PARK_WATER_LILIES: ReadonlyArray<{ tx: number; ty: number; key: 'obj_lilypad' | 'obj_lilypad_cluster' }> = [
  { tx: 79, ty: 129, key: 'obj_lilypad_cluster' },
  { tx: 83, ty: 128, key: 'obj_lilypad' },
  { tx: 80, ty: 132, key: 'obj_lilypad' },
  { tx: 83, ty: 131, key: 'obj_lilypad_cluster' },
] as const;

/**
 * Character-proportioned 2-seater park benches arranged across shaded fountain, playground, and pondside viewpoints.
 */
export const NATURE_PARK_BENCHES: readonly ParkSeatBenchDef[] = [
  {
    id: 'park_bench_plaza_north',
    name: 'ပန်းခြံရေပန်းမြောက်ဘက် နားနေခုံ',
    tileX: 67,
    tileY: 125,
    facing: 'down',
    kind: 'world',
    textureKey: 'obj_park_bench',
    originY: 0.84,
    solid: true,
    seatOffsets: [
      { dx: -12, dy: -7, facing: 'down' },
      { dx: 12, dy: -1, facing: 'down' },
    ],
  },
  {
    id: 'park_bench_plaza_south',
    name: 'ပန်းခြံရေပန်းတောင်ဘက် နားနေခုံ',
    tileX: 72,
    tileY: 132,
    facing: 'up',
    kind: 'world',
    textureKey: 'obj_park_bench',
    originY: 0.84,
    solid: true,
    seatOffsets: [
      { dx: -12, dy: -7, facing: 'up' },
      { dx: 12, dy: -1, facing: 'up' },
    ],
  },
  {
    id: 'park_bench_playground',
    name: 'ကစားကွင်း ရှုခင်းကြည့်ထိုင်ခုံ',
    tileX: 61,
    tileY: 136,
    facing: 'up',
    kind: 'world',
    textureKey: 'obj_park_bench',
    originY: 0.84,
    solid: true,
    seatOffsets: [
      { dx: -12, dy: -7, facing: 'up' },
      { dx: 12, dy: -1, facing: 'up' },
    ],
  },
  {
    id: 'park_bench_pond',
    name: 'ရေကန်ဝိုင်းအရိပ်ခို ထိုင်ခုံ',
    tileX: 83,
    tileY: 135,
    facing: 'left',
    kind: 'world',
    textureKey: 'obj_park_bench',
    originY: 0.84,
    solid: true,
    seatOffsets: [
      { dx: -12, dy: -7, facing: 'left' },
      { dx: 12, dy: -1, facing: 'left' },
    ],
  },
] as const;

/**
 * Multi-player (>2 seats) resting & social gathering platforms in South Nature Park.
 * Up to 4 players can sit together simultaneously without overlapping sprites or ground props.
 */
export const NATURE_PARK_REST_PLATFORMS: readonly ParkSeatBenchDef[] = [
  {
    id: 'park_rest_blanket_main',
    name: 'သစ်ရိပ်မြက်ခင်း အပန်းဖြေ ဖျာကြီး (၄ ဦးထိုင်)',
    tileX: 73,
    tileY: 123,
    facing: 'down',
    kind: 'world',
    maxOccupants: 4,
    isPlatform: true,
    textureKey: 'obj_park_rest_blanket',
    originY: 0.56,
    solid: false,
    seatOffsets: [
      { dx: -22, dy: -14, facing: 'down' },
      { dx: 22, dy: -12, facing: 'left' },
      { dx: -20, dy: 4, facing: 'right' },
      { dx: 20, dy: 6, facing: 'up' },
    ],
  },
  {
    id: 'park_rest_deck_pond',
    name: 'ရေကန်ဘေးသစ်သား နားနေစင်မြင့် (၄ ဦးထိုင်)',
    tileX: 77,
    tileY: 135,
    facing: 'right',
    kind: 'world',
    maxOccupants: 4,
    isPlatform: true,
    textureKey: 'obj_park_rest_deck',
    originY: 0.62,
    solid: false,
    seatOffsets: [
      { dx: -23, dy: -15, facing: 'down' },
      { dx: 21, dy: -13, facing: 'left' },
      { dx: -21, dy: 4, facing: 'right' },
      { dx: 21, dy: 6, facing: 'up' },
    ],
  },
] as const;

/**
 * Convert playground attractions to bench-compatible seat definitions so server/client
 * occupancy, range checks, and cleanup automatically govern benches, rides, and multi-seat platforms.
 */
export const PLAYGROUND_SEAT_DEFS: readonly ParkSeatBenchDef[] = NATURE_PARK_PLAYGROUND.map((ride) => ({
  id: ride.id,
  name: ride.label,
  tileX: ride.tx,
  tileY: ride.ty,
  facing: 'down',
  kind: 'world',
  seatOffsets: ride.seatOffsets,
  maxOccupants: ride.seatCount,
  playgroundKind: ride.kind,
}));

export function getPlaygroundAttractionById(id: string): PlaygroundAttractionSpec | null {
  return NATURE_PARK_PLAYGROUND.find((r) => r.id === id) || null;
}

export interface NatureParkPropSpec {
  tx: number;
  ty: number;
  tex: string;
  originY: number;
  solid: boolean;
  protectedProp: boolean;
  shadowScale: [number, number];
  hasLanternGlow?: boolean;
  glowOffsetY?: number;
  glowScale?: number;
  sway?: 'flora';
  swayAmp?: number;
}

/**
 * Step 79 Master Landscape Design for South Nature Park:
 * - Zero spiky Christmas-tree conifers; replaced with wide Broadleaf Elms, Ancient Oaks, Giant Willows & Blossom Canopies
 * - Mixed leaf tones (light, deep, olive, warm yellow-green) & varied large/medium/small/flowering tree silhouettes
 * - Dedicated sculpted landscape flower beds (7+ bloom colors) + flowering bushes framing curved garden paths & central fountain
 * - Clear open Main Green Lawn, Shaded Resting Areas, and generous 2-3 tile walkable avenues
 */
export const NATURE_PARK_PROPS: readonly NatureParkPropSpec[] = [
  // 1. Giant Multi-Tile Broadleaf, Willow & Blossom Canopy Backdrop Trees (3-4 tile canopy overhang)
  { tx: 52, ty: 119, tex: 'obj_park_ancient_oak', originY: 0.89, solid: true, protectedProp: true, shadowScale: [2.15, 1.32] },
  { tx: 51, ty: 130, tex: 'obj_park_broadleaf_elm', originY: 0.89, solid: true, protectedProp: true, shadowScale: [2.1, 1.28] },
  { tx: 51, ty: 139, tex: 'obj_park_ancient_oak', originY: 0.89, solid: true, protectedProp: true, shadowScale: [2.15, 1.32] },
  { tx: 62, ty: 118, tex: 'obj_park_broadleaf_elm', originY: 0.89, solid: true, protectedProp: true, shadowScale: [2.1, 1.28] },
  { tx: 74, ty: 118, tex: 'obj_park_blossom_canopy', originY: 0.89, solid: true, protectedProp: true, shadowScale: [2.05, 1.26] },
  { tx: 87, ty: 120, tex: 'obj_park_ancient_oak', originY: 0.89, solid: true, protectedProp: true, shadowScale: [2.15, 1.32] },
  { tx: 88, ty: 130, tex: 'obj_park_giant_willow', originY: 0.89, solid: true, protectedProp: true, shadowScale: [2.1, 1.28] },
  { tx: 86, ty: 138, tex: 'obj_park_giant_willow', originY: 0.89, solid: true, protectedProp: true, shadowScale: [2.1, 1.28] },
  { tx: 63, ty: 140, tex: 'obj_park_broadleaf_elm', originY: 0.89, solid: true, protectedProp: true, shadowScale: [2.1, 1.28] },
  { tx: 75, ty: 140, tex: 'obj_park_ancient_oak', originY: 0.89, solid: true, protectedProp: true, shadowScale: [2.15, 1.32] },

  // 2. Medium, Small & Flowering Garden Trees (asymmetric depth layering & shade)
  { tx: 58, ty: 120, tex: 'obj_tree_blossom', originY: 0.88, solid: true, protectedProp: true, shadowScale: [1.38, 0.86] },
  { tx: 63, ty: 122, tex: 'obj_park_garden_tree_small', originY: 0.88, solid: true, protectedProp: true, shadowScale: [1.22, 0.78] },
  { tx: 54, ty: 125, tex: 'obj_tree_birch', originY: 0.88, solid: true, protectedProp: true, shadowScale: [1.35, 0.85] },
  { tx: 54, ty: 134, tex: 'obj_tree_willow', originY: 0.88, solid: true, protectedProp: true, shadowScale: [1.4, 0.88] },
  { tx: 80, ty: 119, tex: 'obj_park_golden_rain_tree', originY: 0.88, solid: true, protectedProp: true, shadowScale: [1.28, 0.82] },
  { tx: 87, ty: 125, tex: 'obj_tree_blossom_1', originY: 0.88, solid: true, protectedProp: true, shadowScale: [1.35, 0.85] },
  { tx: 81, ty: 138, tex: 'obj_tree_oak_1', originY: 0.88, solid: true, protectedProp: true, shadowScale: [1.42, 0.88] },
  { tx: 67, ty: 139, tex: 'obj_park_golden_rain_tree', originY: 0.88, solid: true, protectedProp: true, shadowScale: [1.28, 0.82] },
  { tx: 73, ty: 139, tex: 'obj_tree_birch_1', originY: 0.88, solid: true, protectedProp: true, shadowScale: [1.35, 0.85] },

  // 3. Central Fountain Landmark & Shaded Forest Gazebo
  { tx: 69, ty: 128, tex: 'obj_park_fountain', originY: 0.82, solid: true, protectedProp: true, shadowScale: [1.55, 0.96] },
  { tx: 77, ty: 120, tex: 'obj_waterfront_gazebo', originY: 0.85, solid: true, protectedProp: true, shadowScale: [1.55, 0.95], hasLanternGlow: true, glowOffsetY: -28, glowScale: 1.35 },

  // 4. Warm Garden & Bridge-Approach Lanterns
  { tx: 57, ty: 118, tex: 'obj_lakeside_post_lantern', originY: 0.9, solid: true, protectedProp: true, shadowScale: [0.75, 0.5], hasLanternGlow: true, glowOffsetY: -28, glowScale: 1.05 },
  { tx: 69, ty: 118, tex: 'obj_lakeside_post_lantern', originY: 0.9, solid: true, protectedProp: true, shadowScale: [0.75, 0.5], hasLanternGlow: true, glowOffsetY: -28, glowScale: 1.1 },
  { tx: 72, ty: 118, tex: 'obj_lakeside_post_lantern', originY: 0.9, solid: true, protectedProp: true, shadowScale: [0.75, 0.5], hasLanternGlow: true, glowOffsetY: -28, glowScale: 1.1 },
  { tx: 83, ty: 118, tex: 'obj_lakeside_post_lantern', originY: 0.9, solid: true, protectedProp: true, shadowScale: [0.75, 0.5], hasLanternGlow: true, glowOffsetY: -28, glowScale: 1.05 },
  { tx: 65, ty: 130, tex: 'obj_lakeside_post_lantern', originY: 0.9, solid: true, protectedProp: true, shadowScale: [0.75, 0.5], hasLanternGlow: true, glowOffsetY: -28, glowScale: 1.04 },
  { tx: 74, ty: 129, tex: 'obj_lakeside_post_lantern', originY: 0.9, solid: true, protectedProp: true, shadowScale: [0.75, 0.5], hasLanternGlow: true, glowOffsetY: -28, glowScale: 1.04 },
  { tx: 77, ty: 131, tex: 'obj_lakeside_post_lantern', originY: 0.9, solid: true, protectedProp: true, shadowScale: [0.75, 0.5], hasLanternGlow: true, glowOffsetY: -28, glowScale: 1.08 },
  { tx: 85, ty: 134, tex: 'obj_lakeside_post_lantern', originY: 0.9, solid: true, protectedProp: true, shadowScale: [0.75, 0.5], hasLanternGlow: true, glowOffsetY: -28, glowScale: 1.08 },
  { tx: 69, ty: 140, tex: 'obj_lakeside_post_lantern', originY: 0.9, solid: true, protectedProp: true, shadowScale: [0.75, 0.5], hasLanternGlow: true, glowOffsetY: -28, glowScale: 1.05 },
  { tx: 72, ty: 140, tex: 'obj_lakeside_post_lantern', originY: 0.9, solid: true, protectedProp: true, shadowScale: [0.75, 0.5], hasLanternGlow: true, glowOffsetY: -28, glowScale: 1.05 },

  // 5. Central Fountain Surrounding Flower Beds & Flowering Bushes (curated, asymmetrical, non-blocking borders)
  { tx: 67, ty: 126, tex: 'obj_park_flowerbed_pastel', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.024 },
  { tx: 71, ty: 126, tex: 'obj_park_flowerbed_vivid', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.024 },
  { tx: 67, ty: 130, tex: 'obj_park_flowerbed_vivid', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.024 },
  { tx: 71, ty: 130, tex: 'obj_park_flowerbed_pastel', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.024 },
  { tx: 66, ty: 128, tex: 'obj_park_flowering_bush_pink', originY: 0.82, solid: true, protectedProp: true, shadowScale: [1.05, 0.64], sway: 'flora', swayAmp: 0.024 },
  { tx: 72, ty: 128, tex: 'obj_park_flowering_bush_lilac', originY: 0.82, solid: true, protectedProp: true, shadowScale: [1.05, 0.64], sway: 'flora', swayAmp: 0.024 },

  // 6. North-West & North-East Flower Garden Clusters (white, pink, yellow, purple, sky-blue, red & wildflowers)
  { tx: 59, ty: 121, tex: 'obj_park_flowerbed_pastel', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.028 },
  { tx: 61, ty: 121, tex: 'obj_park_flowering_bush_pink', originY: 0.82, solid: true, protectedProp: true, shadowScale: [1.05, 0.64], sway: 'flora', swayAmp: 0.025 },
  { tx: 59, ty: 124, tex: 'obj_park_flowerbed_vivid', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.028 },
  { tx: 62, ty: 124, tex: 'obj_park_flowerbed_meadow', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.05, 0.62], sway: 'flora', swayAmp: 0.03 },
  { tx: 63, ty: 125, tex: 'obj_park_flowering_bush_sun', originY: 0.82, solid: true, protectedProp: true, shadowScale: [1.05, 0.64], sway: 'flora', swayAmp: 0.025 },
  { tx: 74, ty: 122, tex: 'obj_park_flowerbed_pastel', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.028 },
  { tx: 76, ty: 122, tex: 'obj_park_flowering_bush_lilac', originY: 0.82, solid: true, protectedProp: true, shadowScale: [1.05, 0.64], sway: 'flora', swayAmp: 0.025 },
  { tx: 79, ty: 121, tex: 'obj_park_flowerbed_meadow', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.05, 0.62], sway: 'flora', swayAmp: 0.03 },

  // 7. Circular Pond & Resting Area Floral Framing + Woodland Understory
  { tx: 78, ty: 127, tex: 'obj_park_flowerbed_vivid', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.028 },
  { tx: 82, ty: 126, tex: 'obj_park_flowering_bush_pink', originY: 0.82, solid: true, protectedProp: true, shadowScale: [1.05, 0.64], sway: 'flora', swayAmp: 0.024 },
  { tx: 86, ty: 128, tex: 'obj_park_flowerbed_pastel', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.028 },
  { tx: 86, ty: 132, tex: 'obj_park_flowering_bush_sun', originY: 0.82, solid: true, protectedProp: true, shadowScale: [1.05, 0.64], sway: 'flora', swayAmp: 0.024 },
  { tx: 82, ty: 135, tex: 'obj_park_flowerbed_meadow', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.05, 0.62], sway: 'flora', swayAmp: 0.03 },
  { tx: 78, ty: 134, tex: 'obj_park_flowerbed_pastel', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.028 },
  { tx: 77, ty: 132, tex: 'obj_fern_tuft', originY: 0.78, solid: false, protectedProp: true, shadowScale: [0.85, 0.5], sway: 'flora', swayAmp: 0.04 },
  { tx: 84, ty: 133, tex: 'obj_mossy_bank_stone', originY: 0.74, solid: true, protectedProp: true, shadowScale: [0.95, 0.58] },

  // 8. South Flower Promenade & Woodland Details
  { tx: 65, ty: 136, tex: 'obj_park_flowerbed_vivid', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.028 },
  { tx: 68, ty: 138, tex: 'obj_park_flowerbed_pastel', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.028 },
  { tx: 74, ty: 138, tex: 'obj_park_flowerbed_vivid', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.1, 0.65], sway: 'flora', swayAmp: 0.028 },
  { tx: 77, ty: 138, tex: 'obj_park_flowering_bush_lilac', originY: 0.82, solid: true, protectedProp: true, shadowScale: [1.05, 0.64], sway: 'flora', swayAmp: 0.024 },
  { tx: 60, ty: 138, tex: 'obj_park_flowerbed_meadow', originY: 0.68, solid: false, protectedProp: true, shadowScale: [1.05, 0.62], sway: 'flora', swayAmp: 0.03 },
  { tx: 54, ty: 136, tex: 'obj_mossy_log', originY: 0.78, solid: true, protectedProp: true, shadowScale: [1.15, 0.68] },
  { tx: 53, ty: 126, tex: 'obj_shore_bush', originY: 0.80, solid: true, protectedProp: true, shadowScale: [1.0, 0.6], sway: 'flora', swayAmp: 0.03 },
  { tx: 54, ty: 121, tex: 'obj_fern_tuft', originY: 0.78, solid: false, protectedProp: true, shadowScale: [0.85, 0.5], sway: 'flora', swayAmp: 0.04 },
  { tx: 86, ty: 135, tex: 'obj_meadow_stones', originY: 0.76, solid: true, protectedProp: true, shadowScale: [0.95, 0.58] },
] as const;

