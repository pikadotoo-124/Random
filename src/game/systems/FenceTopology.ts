/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BuildingType, FenceGateBuildingType, FenceRotation, LampBuildingType, PlacedBuilding } from '../types';
import { InventorySystem } from './InventorySystem';
import { MapSystem } from './MapSystem';

/**
 * Isometric 4-neighbor fence connectivity bitmask:
 * NW = 1 (tx - 1, ty)
 * NE = 2 (tx, ty - 1)
 * SE = 4 (tx + 1, ty)
 * SW = 8 (tx, ty + 1)
 */
export const FENCE_BIT_NW = 1;
export const FENCE_BIT_NE = 2;
export const FENCE_BIT_SE = 4;
export const FENCE_BIT_SW = 8;

export const FENCE_RAW_WOOD_COST = 2;
export const FENCE_RAW_FIBER_COST = 1;

export type ModularFenceType =
  | 'fence_wood'
  | FenceGateBuildingType
  | 'fence_gate_post'
  | 'fence_corner_post';

export const FENCE_GATE_TYPES: readonly FenceGateBuildingType[] = [
  'fence_gate',
  'fence_gate_tall',
  'fence_gate_double',
  'fence_gate_decorative',
  'fence_gate_heavy',
];

export const VALID_LAMP_TYPES: readonly LampBuildingType[] = [
  'lantern',
  'lamp_tall_wood',
  'lamp_rustic_farm',
  'lamp_garden',
  'lamp_stone_wood',
  'lamp_fence_small',
];

const FENCE_GATE_SET = new Set<string>(FENCE_GATE_TYPES);
const LAMP_TYPE_SET = new Set<string>(VALID_LAMP_TYPES);

export interface FenceVisualMaskInfo {
  mask: number;
  rawMask: number;
  braced: boolean;
  textureKey: string;
}

export interface ContinuousFenceCostPlan {
  canAfford: boolean;
  source: 'bag' | 'raw' | 'insufficient';
  inBag: number;
  woodHave: number;
  stoneHave: number;
  fiberHave: number;
  missingWood: number;
  missingStone: number;
  missingFiber: number;
}

export function normalizeFenceRotation(rot?: number): FenceRotation {
  if (typeof rot !== 'number' || Number.isNaN(rot)) return 0;
  return (((Math.round(rot) % 4) + 4) % 4) as FenceRotation;
}

export function isFenceGateType(type: BuildingType | string | undefined | null): type is FenceGateBuildingType {
  return typeof type === 'string' && FENCE_GATE_SET.has(type);
}

export function isLampBuildingType(type: BuildingType | string | undefined | null): type is LampBuildingType {
  return typeof type === 'string' && LAMP_TYPE_SET.has(type);
}

export function isFenceBuildingType(type: BuildingType | string): type is ModularFenceType {
  return (
    type === 'fence_wood' ||
    isFenceGateType(type) ||
    type === 'fence_gate_post' ||
    type === 'fence_corner_post'
  );
}

export function isFencePostType(type: BuildingType | string): boolean {
  return type === 'fence_gate_post' || type === 'fence_corner_post';
}

export function getCornerPostLampOverlayTextureKey(lampType: LampBuildingType): string {
  return `fx_corner_lamp_${lampType}`;
}

export function buildFenceCoordSet(
  buildings: ReadonlyArray<Pick<PlacedBuilding, 'type' | 'tileX' | 'tileY'>>
): Set<string> {
  const set = new Set<string>();
  for (const b of buildings) {
    if (isFenceBuildingType(b.type)) {
      set.add(`${b.tileX}_${b.tileY}`);
    }
  }
  return set;
}

/**
 * Computes isometric connection bitmask and visual texture key for modular fence components
 * (`fence_wood`, all fence gates, `fence_gate_post`, `fence_corner_post`) at `(tileX, tileY)`.
 */
export function computeFenceConnectionMask(
  buildingsOrSet: ReadonlyArray<Pick<PlacedBuilding, 'type' | 'tileX' | 'tileY'>> | ReadonlySet<string>,
  tileX: number,
  tileY: number,
  rotation?: number,
  type: BuildingType = 'fence_wood',
  isOpen = false
): FenceVisualMaskInfo {
  const fenceCoords =
    buildingsOrSet instanceof Set
      ? buildingsOrSet
      : buildFenceCoordSet(buildingsOrSet as ReadonlyArray<Pick<PlacedBuilding, 'type' | 'tileX' | 'tileY'>>);

  let rawMask = 0;
  if (fenceCoords.has(`${tileX - 1}_${tileY}`)) rawMask |= FENCE_BIT_NW;
  if (fenceCoords.has(`${tileX}_${tileY - 1}`)) rawMask |= FENCE_BIT_NE;
  if (fenceCoords.has(`${tileX + 1}_${tileY}`)) rawMask |= FENCE_BIT_SE;
  if (fenceCoords.has(`${tileX}_${tileY + 1}`)) rawMask |= FENCE_BIT_SW;

  const normRot = normalizeFenceRotation(rotation);
  const braced = normRot >= 2;
  const fallbackMask = normRot % 2 === 0 ? FENCE_BIT_NW | FENCE_BIT_SE : FENCE_BIT_NE | FENCE_BIT_SW;

  if (isFenceGateType(type)) {
    const axis = normRot % 2 === 0 ? 'nw_se' : 'ne_sw';
    const mask = rawMask === 0 ? fallbackMask : rawMask;
    const textureKey = `obj_${type}_${isOpen ? 'open' : 'closed'}_${axis}`;
    return {
      mask,
      rawMask,
      braced: false,
      textureKey,
    };
  }

  if (type === 'fence_gate_post') {
    return {
      mask: rawMask,
      rawMask,
      braced: false,
      textureKey: `obj_fence_gate_post_m${rawMask}`,
    };
  }

  if (type === 'fence_corner_post') {
    const mask = rawMask;
    return {
      mask,
      rawMask,
      braced: false,
      textureKey: `obj_fence_corner_post_m${mask}`,
    };
  }

  const mask = rawMask === 0 ? fallbackMask : rawMask;
  const textureKey = `obj_fence_wood_${braced ? 'b_' : ''}m${mask}`;

  return {
    mask,
    rawMask,
    braced,
    textureKey,
  };
}

export function getFenceRawMaterialRequirement(fenceType: ModularFenceType = 'fence_wood'): {
  wood: number;
  stone: number;
  fiber: number;
} {
  switch (fenceType) {
    case 'fence_gate':
      return { wood: 3, stone: 1, fiber: 1 };
    case 'fence_gate_tall':
      return { wood: 4, stone: 2, fiber: 1 };
    case 'fence_gate_double':
      return { wood: 5, stone: 2, fiber: 2 };
    case 'fence_gate_decorative':
      return { wood: 4, stone: 2, fiber: 2 };
    case 'fence_gate_heavy':
      return { wood: 6, stone: 3, fiber: 2 };
    case 'fence_gate_post':
      return { wood: 2, stone: 1, fiber: 0 };
    case 'fence_corner_post':
      return { wood: 2, stone: 2, fiber: 0 };
    case 'fence_wood':
    default:
      return { wood: FENCE_RAW_WOOD_COST, stone: 0, fiber: FENCE_RAW_FIBER_COST };
  }
}

/**
 * Resolves exact placement resource plan for continuous fence/gate/post building:
 * Consumes strictly 1 unit per placement (either 1 crafted piece from bag, or converts exact raw materials).
 */
export function getContinuousFenceCostPlan(
  inventory: InventorySystem,
  fenceType: ModularFenceType = 'fence_wood'
): ContinuousFenceCostPlan {
  const inBag = inventory.getItemCount(fenceType);
  const woodHave = inventory.getItemCount('wood');
  const stoneHave = inventory.getItemCount('stone');
  const fiberHave = inventory.getItemCount('fiber');
  const req = getFenceRawMaterialRequirement(fenceType);

  if (inBag >= 1) {
    return {
      canAfford: true,
      source: 'bag',
      inBag,
      woodHave,
      stoneHave,
      fiberHave,
      missingWood: 0,
      missingStone: 0,
      missingFiber: 0,
    };
  }

  if (woodHave >= req.wood && stoneHave >= req.stone && fiberHave >= req.fiber) {
    return {
      canAfford: true,
      source: 'raw',
      inBag,
      woodHave,
      stoneHave,
      fiberHave,
      missingWood: 0,
      missingStone: 0,
      missingFiber: 0,
    };
  }

  return {
    canAfford: false,
    source: 'insufficient',
    inBag,
    woodHave,
    stoneHave,
    fiberHave,
    missingWood: Math.max(0, req.wood - woodHave),
    missingStone: Math.max(0, req.stone - stoneHave),
    missingFiber: Math.max(0, req.fiber - fiberHave),
  };
}

/**
 * Formats concise Burmese insufficient-materials guidance message when continuous fence placement stops.
 */
export function formatFenceInsufficientMessage(
  plan: ContinuousFenceCostPlan,
  fenceType: ModularFenceType = 'fence_wood'
): string {
  const req = getFenceRawMaterialRequirement(fenceType);
  const parts: string[] = [];
  if (plan.missingWood > 0) {
    parts.push(`သစ်သား ${plan.missingWood} ခု ထပ်လိုသည်`);
  }
  if (plan.missingStone > 0) {
    parts.push(`ကျောက်တုံး ${plan.missingStone} ခု ထပ်လိုသည်`);
  }
  if (plan.missingFiber > 0) {
    parts.push(`အမျှင် ${plan.missingFiber} ခု ထပ်လိုသည်`);
  }
  if (parts.length === 0) {
    const reqParts: string[] = [];
    if (req.wood > 0) reqParts.push(`သစ်သား ${req.wood}`);
    if (req.stone > 0) reqParts.push(`ကျောက်တုံး ${req.stone}`);
    if (req.fiber > 0) reqParts.push(`အမျှင် ${req.fiber}`);
    return `ဆောက်လုပ်ရန် ${reqParts.join(' + ')} လိုအပ်ပါသည်`;
  }
  return `ပစ္စည်း မလုံလောက်၍ ဆောက်လုပ်ခြင်း ရပ်နားလိုက်ပါသည် — ${parts.join('၊ ')}`;
}

/**
 * Computes next open tile for continuous fence placement along the chosen axis.
 * Respects map bounds and custom validator (walkable/buildable/ownership).
 */
export function getNextContinuousFenceTile(
  mapSystem: MapSystem,
  curX: number,
  curY: number,
  rotation: number,
  canPlaceTileFn: (tx: number, ty: number) => boolean
): { tileX: number; tileY: number } | null {
  const normRot = normalizeFenceRotation(rotation);
  const [dx, dy] = normRot % 2 === 0 ? [1, 0] : [0, 1];

  const candidates: Array<[number, number]> = [
    [curX + dx, curY + dy],
    [curX - dx, curY - dy],
    [curX + dx * 2, curY + dy * 2],
    [curX - dx * 2, curY - dy * 2],
  ];

  for (const [nx, ny] of candidates) {
    if (!mapSystem.isTileInBounds(nx, ny)) continue;
    if (canPlaceTileFn(nx, ny)) {
      return { tileX: nx, tileY: ny };
    }
  }

  return null;
}
