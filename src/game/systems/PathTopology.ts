/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BuildingType, DecorativePathBuildingType, FenceRotation, PlacedBuilding } from '../types';
import { FENCE_BIT_NE, FENCE_BIT_NW, FENCE_BIT_SE, FENCE_BIT_SW, normalizeFenceRotation } from './FenceTopology';
import { MapSystem } from './MapSystem';

export const DECORATIVE_PATH_TYPES: readonly DecorativePathBuildingType[] = [
  'path_dirt_natural',
  'path_stone_rustic',
  'path_wood_walkway',
];

const DECORATIVE_PATH_SET = new Set<string>(DECORATIVE_PATH_TYPES);

export interface PathVisualMaskInfo {
  mask: number;
  rawMask: number;
  orient: 0 | 1;
  textureKey: string;
}

export function isDecorativePathType(
  type: BuildingType | string | undefined | null
): type is DecorativePathBuildingType {
  return typeof type === 'string' && DECORATIVE_PATH_SET.has(type);
}

/**
 * Builds coordinate set of placed decorative paths matching `pathType` (or any decorative path if omitted)
 * so neighboring tiles of the same style merge organically without seams or white gaps.
 */
export function buildPathCoordSet(
  buildings: ReadonlyArray<Pick<PlacedBuilding, 'type' | 'tileX' | 'tileY'>>,
  pathType?: DecorativePathBuildingType
): Set<string> {
  const set = new Set<string>();
  for (const b of buildings) {
    if (!isDecorativePathType(b.type)) continue;
    if (pathType && b.type !== pathType) continue;
    set.add(`${b.tileX}_${b.tileY}`);
  }
  return set;
}

/**
 * Computes 4-neighbor isometric connection bitmask & orientation-aware texture key
 * for natural decorative paths (`path_dirt_natural`, `path_stone_rustic`, `path_wood_walkway`).
 */
export function computePathConnectionMask(
  buildingsOrSet: ReadonlyArray<Pick<PlacedBuilding, 'type' | 'tileX' | 'tileY'>> | ReadonlySet<string>,
  tileX: number,
  tileY: number,
  pathType: DecorativePathBuildingType,
  rotation?: number
): PathVisualMaskInfo {
  const pathCoords =
    buildingsOrSet instanceof Set
      ? buildingsOrSet
      : buildPathCoordSet(
          buildingsOrSet as ReadonlyArray<Pick<PlacedBuilding, 'type' | 'tileX' | 'tileY'>>,
          pathType
        );

  let rawMask = 0;
  if (pathCoords.has(`${tileX - 1}_${tileY}`)) rawMask |= FENCE_BIT_NW;
  if (pathCoords.has(`${tileX}_${tileY - 1}`)) rawMask |= FENCE_BIT_NE;
  if (pathCoords.has(`${tileX + 1}_${tileY}`)) rawMask |= FENCE_BIT_SE;
  if (pathCoords.has(`${tileX}_${tileY + 1}`)) rawMask |= FENCE_BIT_SW;

  const normRot: FenceRotation = normalizeFenceRotation(rotation);
  const orient: 0 | 1 = normRot % 2 === 0 ? 0 : 1;

  // Deterministic edge connection mask: connected neighbors determine exact bridge arms;
  // isolated single tile uses m0 (organic oval/planks) with `orient` controlling [R] direction.
  const mask = rawMask;
  const textureKey = `obj_${pathType}_m${mask}_r${orient}`;

  return {
    mask,
    rawMask,
    orient,
    textureKey,
  };
}

/**
 * Computes next adjacent open tile for smooth continuous decorative path placement along chosen axis.
 */
export function getNextContinuousPathTile(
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
    [curX + dy, curY + dx],
    [curX - dy, curY - dx],
  ];

  for (const [nx, ny] of candidates) {
    if (!mapSystem.isTileInBounds(nx, ny)) continue;
    if (canPlaceTileFn(nx, ny)) {
      return { tileX: nx, tileY: ny };
    }
  }

  return null;
}
