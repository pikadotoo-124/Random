/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { BuildingType, PlacedBuilding } from '../types';
import {
  NATURE_PARK_BENCHES,
  NATURE_PARK_REST_PLATFORMS,
  PLAYGROUND_SEAT_DEFS,
  type PlaygroundAttractionKind,
  type SeatOffsetSpec,
} from './NatureParkConfig';

export interface LakesideDoubleBenchDef {
  id: string;
  name: string;
  tileX: number;
  tileY: number;
  orientation: 'nw_se' | 'ne_sw';
  facing: 'down' | 'left' | 'right' | 'up';
  textureKey: 'obj_double_bench_nw_se' | 'obj_double_bench_ne_sw';
  originY: number;
  /** World pixel offsets relative to the bench tile anchor (world.x, world.y + 16) */
  seatOffsets: readonly [{ dx: number; dy: number }, { dx: number; dy: number }];
}

export interface TwoSeaterBenchDef {
  id: string;
  name: string;
  tileX: number;
  tileY: number;
  facing: 'down' | 'left' | 'right' | 'up';
  seatOffsets: ReadonlyArray<SeatOffsetSpec>;
  kind: 'lakeside' | 'world' | 'placed';
  originY?: number;
  maxOccupants?: number;
  playgroundKind?: PlaygroundAttractionKind;
  isPlatform?: boolean;
  textureKey?: string;
}

/**
 * Curated Lakeside & Scenic Overlook 2-Seater Benches placed cleanly on wooden piers
 * and lakeside overlooks without obstructing walkways or fishing casting tiles.
 * Shared single source of truth across Client (WorldScene) & Server (DO / Express).
 */
export const LAKESIDE_DOUBLE_BENCHES: readonly LakesideDoubleBenchDef[] = [
  {
    id: 'bench_mirror_east_pier',
    name: 'မှန်ကြည်ကန် အရှေ့တံတား ၂ ဦးထိုင်ခုံ',
    tileX: 30,
    tileY: 62,
    orientation: 'ne_sw',
    facing: 'left',
    textureKey: 'obj_double_bench_ne_sw',
    originY: 0.78,
    seatOffsets: [
      { dx: 8, dy: -6 },
      { dx: -9, dy: 2 },
    ],
  },
  {
    id: 'bench_mirror_north_pier',
    name: 'မှန်ကြည်ကန် မြောက်တံတား ၂ ဦးထိုင်ခုံ',
    tileX: 14,
    tileY: 55,
    orientation: 'nw_se',
    facing: 'down',
    textureKey: 'obj_double_bench_nw_se',
    originY: 0.78,
    seatOffsets: [
      { dx: -9, dy: -6 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_emerald_glade_pier',
    name: 'တောအုပ်ကန် ၂ ဦးထိုင်ခုံ',
    tileX: 83,
    tileY: 24,
    orientation: 'ne_sw',
    facing: 'left',
    textureKey: 'obj_double_bench_ne_sw',
    originY: 0.78,
    seatOffsets: [
      { dx: 8, dy: -6 },
      { dx: -9, dy: 2 },
    ],
  },
  {
    id: 'bench_highland_spring_pier',
    name: 'တောင်ပေါ်စမ်းကန် ၂ ဦးထိုင်ခုံ',
    tileX: 16,
    tileY: 16,
    orientation: 'ne_sw',
    facing: 'left',
    textureKey: 'obj_double_bench_ne_sw',
    originY: 0.78,
    seatOffsets: [
      { dx: 8, dy: -6 },
      { dx: -9, dy: 2 },
    ],
  },
  {
    id: 'bench_silverbrook_overlook',
    name: 'ငွေချောင်းရှုခင်းသာ ၂ ဦးထိုင်ခုံ',
    tileX: 90,
    tileY: 69,
    orientation: 'nw_se',
    facing: 'down',
    textureKey: 'obj_double_bench_nw_se',
    originY: 0.78,
    seatOffsets: [
      { dx: -9, dy: -6 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_mirror_west_pier',
    name: 'မှန်ကြည်ကန် အနောက်တံတား ၂ ဦးထိုင်ခုံ',
    tileX: -12,
    tileY: 64,
    orientation: 'nw_se',
    facing: 'down',
    textureKey: 'obj_double_bench_nw_se',
    originY: 0.78,
    seatOffsets: [
      { dx: -9, dy: -6 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_mirror_east_pavilion',
    name: 'မှန်ကြည်ကန် နားနေဆောင် ၂ ဦးထိုင်ခုံ',
    tileX: 29,
    tileY: 59,
    orientation: 'nw_se',
    facing: 'down',
    textureKey: 'obj_double_bench_nw_se',
    originY: 0.78,
    seatOffsets: [
      { dx: -9, dy: -6 },
      { dx: 8, dy: 2 },
    ],
  },
];

/**
 * Fixed world town/park/countryside benches (in addition to LAKESIDE_DOUBLE_BENCHES).
 * Every chair/bench across the world supports 2 simultaneous non-overlapping seats.
 */
export const WORLD_PUBLIC_BENCHES: readonly TwoSeaterBenchDef[] = [
  {
    id: 'bench_town_plaza_west',
    name: 'မြို့လယ်ရင်ပြင် ထိုင်ခုံ',
    tileX: 28,
    tileY: 29,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_town_plaza_east',
    name: 'မြို့လယ်ရေပန်း ထိုင်ခုံ',
    tileX: 32,
    tileY: 29,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_town_west_res',
    name: 'အနောက်ရပ်ကွက် ထိုင်ခုံ',
    tileX: 20,
    tileY: 27,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_town_sw_park_east',
    name: 'အနောက်တောင်ပန်းခြံ ထိုင်ခုံ',
    tileX: 18,
    tileY: 35,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_town_sw_park_west',
    name: 'အနောက်တောင်ပန်းခြံ နားနေခုံ',
    tileX: 14,
    tileY: 37,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_town_se_park_west',
    name: 'ပန်းခြံငယ် ထိုင်ခုံ (အနောက်)',
    tileX: 33,
    tileY: 37,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_town_se_park_east',
    name: 'ပန်းခြံငယ် ထိုင်ခုံ (အရှေ့)',
    tileX: 36,
    tileY: 37,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_homestead_gate',
    name: 'အိမ်ရာဝင်းအဝင် ထိုင်ခုံ',
    tileX: 37,
    tileY: 41,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_mirror_north_overlook',
    name: 'မှန်ကြည်ကန် ရှုခင်းသာ ထိုင်ခုံ',
    tileX: 10,
    tileY: 50,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_countryside_west',
    name: 'ကျေးလက်နားနေ ထိုင်ခုံ',
    tileX: 26,
    tileY: 95,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_countryside_pavilion_west',
    name: 'နားနေဆောင် ထိုင်ခုံ (အနောက်)',
    tileX: 34,
    tileY: 93,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
  {
    id: 'bench_countryside_pavilion_east',
    name: 'နားနေဆောင် ထိုင်ခုံ (အရှေ့)',
    tileX: 36,
    tileY: 93,
    facing: 'down',
    kind: 'world',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
  },
];

export const ALL_FIXED_BENCHES: readonly TwoSeaterBenchDef[] = [
  ...LAKESIDE_DOUBLE_BENCHES.map((b) => ({
    id: b.id,
    name: b.name,
    tileX: b.tileX,
    tileY: b.tileY,
    facing: b.facing,
    seatOffsets: b.seatOffsets,
    kind: 'lakeside' as const,
    originY: b.originY,
  })),
  ...WORLD_PUBLIC_BENCHES,
];

export const LAKESIDE_DOUBLE_BENCH_BY_ID = new Map<string, LakesideDoubleBenchDef>(
  LAKESIDE_DOUBLE_BENCHES.map((b) => [b.id, b])
);

export const FIXED_BENCH_BY_ID = new Map<string, TwoSeaterBenchDef>(
  ALL_FIXED_BENCHES.map((b) => [b.id, b])
);

export const ALL_PARK_BENCHES_AND_RIDES: readonly TwoSeaterBenchDef[] = [
  ...NATURE_PARK_BENCHES,
  ...PLAYGROUND_SEAT_DEFS,
  ...NATURE_PARK_REST_PLATFORMS,
];

export const PARK_BENCH_OR_RIDE_BY_ID = new Map<string, TwoSeaterBenchDef>(
  ALL_PARK_BENCHES_AND_RIDES.map((b) => [b.id, b])
);

export function isSeatableBuildingType(type: BuildingType): boolean {
  return type === 'decor_bench' || type === 'decor_stone_bench' || type === 'decor_picnic_set';
}

export function getPlacedBenchConfig(
  b: Pick<PlacedBuilding, 'id' | 'type' | 'tileX' | 'tileY'>
): TwoSeaterBenchDef | undefined {
  if (!isSeatableBuildingType(b.type)) return undefined;
  if (b.type === 'decor_picnic_set') {
    return {
      id: b.id,
      name: 'အပန်းဖြေစားပွဲတွဲ (၂ ဦးထိုင်)',
      tileX: b.tileX,
      tileY: b.tileY,
      facing: 'down',
      seatOffsets: [
        { dx: -11, dy: -4 },
        { dx: 10, dy: 4 },
      ],
      kind: 'placed',
    };
  }
  if (b.type === 'decor_stone_bench') {
    return {
      id: b.id,
      name: 'ကျောက်ထိုင်ခုံ (၂ ဦးထိုင်)',
      tileX: b.tileX,
      tileY: b.tileY,
      facing: 'down',
      seatOffsets: [
        { dx: -8, dy: -4 },
        { dx: 8, dy: 2 },
      ],
      kind: 'placed',
    };
  }
  return {
    id: b.id,
    name: 'သစ်သားထိုင်ခုံ (၂ ဦးထိုင်)',
    tileX: b.tileX,
    tileY: b.tileY,
    facing: 'down',
    seatOffsets: [
      { dx: -8, dy: -4 },
      { dx: 8, dy: 2 },
    ],
    kind: 'placed',
  };
}

export function getLakesideBenchById(id: string): LakesideDoubleBenchDef | undefined {
  return LAKESIDE_DOUBLE_BENCH_BY_ID.get(id);
}

export function resolveBenchDef(
  id: string,
  placedBuildings?: ReadonlyArray<PlacedBuilding>
): TwoSeaterBenchDef | undefined {
  const fixed = FIXED_BENCH_BY_ID.get(id);
  if (fixed) return fixed;
  const parkSeat = PARK_BENCH_OR_RIDE_BY_ID.get(id);
  if (parkSeat) return parkSeat;
  if (!placedBuildings || placedBuildings.length === 0) return undefined;
  const placed = placedBuildings.find((b) => b.id === id);
  return placed ? getPlacedBenchConfig(placed) : undefined;
}

export function getNearestLakesideBench(
  tileX: number,
  tileY: number,
  maxDistTiles = 2.05
): { bench: LakesideDoubleBenchDef; distance: number } | null {
  let best: { bench: LakesideDoubleBenchDef; distance: number } | null = null;
  for (const bench of LAKESIDE_DOUBLE_BENCHES) {
    const dist = Math.hypot(bench.tileX - tileX, bench.tileY - tileY);
    if (dist <= maxDistTiles && (!best || dist < best.distance)) {
      best = { bench, distance: dist };
    }
  }
  return best;
}

export function findNearestBench(
  tileX: number,
  tileY: number,
  placedBuildings?: ReadonlyArray<PlacedBuilding>,
  maxDistTiles = 1.9
): { bench: TwoSeaterBenchDef; distance: number } | null {
  let best: { bench: TwoSeaterBenchDef; distance: number } | null = null;
  for (const bench of ALL_FIXED_BENCHES) {
    const dist = Math.hypot(bench.tileX - tileX, bench.tileY - tileY);
    if (dist <= maxDistTiles && (!best || dist < best.distance)) {
      best = { bench, distance: dist };
    }
  }
  for (const parkSeat of ALL_PARK_BENCHES_AND_RIDES) {
    const dist = Math.hypot(parkSeat.tileX - tileX, parkSeat.tileY - tileY);
    if (dist <= maxDistTiles && (!best || dist < best.distance)) {
      best = { bench: parkSeat, distance: dist };
    }
  }
  if (placedBuildings && placedBuildings.length > 0) {
    for (const b of placedBuildings) {
      const bench = getPlacedBenchConfig(b);
      if (!bench) continue;
      const dist = Math.hypot(bench.tileX - tileX, bench.tileY - tileY);
      if (dist <= maxDistTiles && (!best || dist < best.distance)) {
        best = { bench, distance: dist };
      }
    }
  }
  return best;
}
