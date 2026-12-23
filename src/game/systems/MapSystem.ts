/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BUILDABLE_ZONE_BOUNDS,
  BridgeStyle,
  FARM_PLOTS,
  LOWER_FOREST_POND_CONFIG,
  MAP_CONFIG,
  SCENIC_FISHING_PIERS,
  SOUTH_MEADOW_POND_CONFIG,
  SW_GLADE_POND_CONFIG,
  TOWN_PROTECTED_BOUNDS,
  WEST_LAGOON_CONFIG,
  ZONES,
} from '../constants';
import { HOMESTEAD_PARCELS } from '../data/HomesteadParcels';
import { isTileInNaturePark, NATURE_PARK_BOUNDS, NATURE_PARK_POND_SPEC } from '../data/NatureParkConfig';
import {
  getRanchCentralPassRoadCenterX,
  getRanchEastPassRoadCenterX,
  getRanchMainRoadCenterY,
  getRanchWestPassRoadCenterX,
  isTileInAnyRanchArea,
  isTileInRanchReservedArea,
  OUTER_MOUNTAIN_BOUNDS,
  RANCH_EXPANSION_AREAS,
} from '../data/NorthernRanchConfig';
import { TileType, ZoneDefinition } from '../types';

export type RiverZoneKind = 'pool' | 'run' | 'riffle' | 'cascade';

export interface RiverFlowCell {
  dx: number;
  dy: number;
  curvature: number;
  prog: number;
  zoneKind: RiverZoneKind;
  speedMul: number;
}

export class MapSystem {
  public readonly minX: number;
  public readonly maxX: number;
  public readonly minY: number;
  public readonly maxY: number;
  public readonly width: number;
  public readonly height: number;
  private tiles: TileType[][];
  private collisionMap: boolean[][];
  private roadTier: ('none' | 'main' | 'trail')[][];
  public protectedPropTiles: Set<string>;
  public pierTileKeys: Set<string>;
  private waterDepth: number[][];
  private riverFlowVec: Array<Array<RiverFlowCell | null>>;

  constructor(
    width = MAP_CONFIG.WIDTH,
    height = MAP_CONFIG.HEIGHT,
    minX = MAP_CONFIG.MIN_X,
    minY = MAP_CONFIG.MIN_Y
  ) {
    this.minX = minX;
    this.minY = minY;
    this.width = width;
    this.height = height;
    this.maxX = minX + width - 1;
    this.maxY = minY + height - 1;
    this.tiles = [];
    this.collisionMap = [];
    this.roadTier = [];
    this.protectedPropTiles = new Set();
    this.pierTileKeys = new Set();
    this.waterDepth = [];
    this.riverFlowVec = [];
    this.generateWorld();
  }

  public getTile(tx: number, ty: number): TileType {
    if (!this.isTileInBounds(tx, ty)) return 'grass';
    return this.tiles[ty - this.minY][tx - this.minX];
  }

  private setTile(tx: number, ty: number, tile: TileType): void {
    if (!this.isTileInBounds(tx, ty)) return;
    this.tiles[ty - this.minY][tx - this.minX] = tile;
  }

  public hasCollision(tx: number, ty: number): boolean {
    if (!this.isTileInBounds(tx, ty)) return true;
    return this.collisionMap[ty - this.minY][tx - this.minX];
  }

  public isSilverbrookRiverTile(tx: number, ty: number): boolean {
    if (!this.isTileInBounds(tx, ty)) return false;
    return this.riverFlowVec[ty - this.minY]?.[tx - this.minX] !== null;
  }

  public getWaterDepth(tx: number, ty: number): number {
    if (!this.isTileInBounds(tx, ty)) return 0;
    return this.waterDepth[ty - this.minY]?.[tx - this.minX] ?? 0;
  }

  private setWaterDepth(tx: number, ty: number, depth: number): void {
    if (!this.isTileInBounds(tx, ty)) return;
    this.waterDepth[ty - this.minY][tx - this.minX] = depth;
  }

  public getRiverFlowCell(tx: number, ty: number): RiverFlowCell | null {
    if (!this.isTileInBounds(tx, ty)) return null;
    return this.riverFlowVec[ty - this.minY]?.[tx - this.minX] ?? null;
  }

  private setRiverFlowCell(tx: number, ty: number, cell: RiverFlowCell | null): void {
    if (!this.isTileInBounds(tx, ty)) return;
    this.riverFlowVec[ty - this.minY][tx - this.minX] = cell;
  }

  public getRiverFlowScreenVector(
    tx: number,
    ty: number
  ): { sx: number; sy: number; curvature: number; zoneKind: RiverZoneKind; speedMul: number; prog: number } | null {
    if (!this.isTileInBounds(tx, ty)) return null;
    const f = this.getRiverFlowCell(tx, ty);
    if (!f) return null;
    const dsx = (f.dx - f.dy) * (MAP_CONFIG.TILE_WIDTH / 2);
    const dsy = (f.dx + f.dy) * (MAP_CONFIG.TILE_HEIGHT / 2);
    const len = Math.hypot(dsx, dsy) || 1;
    return {
      sx: dsx / len,
      sy: dsy / len,
      curvature: f.curvature,
      zoneKind: f.zoneKind,
      speedMul: f.speedMul,
      prog: f.prog,
    };
  }

  public getBridgeStyle(tx: number, ty: number): BridgeStyle {
    if (this.pierTileKeys.has(`${tx}_${ty}`)) return 'pier';
    if (this.getRoadTier(tx, ty) === 'main') return 'main';
    return 'rustic';
  }

  public getRoadTier(tx: number, ty: number): 'none' | 'main' | 'trail' {
    if (!this.isTileInBounds(tx, ty)) return 'none';
    return this.roadTier[ty - this.minY]?.[tx - this.minX] || 'none';
  }

  private setRoadTier(tx: number, ty: number, tier: 'none' | 'main' | 'trail'): void {
    if (!this.isTileInBounds(tx, ty)) return;
    this.roadTier[ty - this.minY][tx - this.minX] = tier;
  }

  private carveRoadTile(tx: number, ty: number, tier: 'main' | 'trail'): void {
    if (!this.isTileInBounds(tx, ty)) return;
    if (this.getTile(tx, ty) === 'water') return;
    this.setTile(tx, ty, 'dirt');
    this.setCollision(tx, ty, false);
    // Main roads take precedence over trails
    if (this.getRoadTier(tx, ty) !== 'main') {
      this.setRoadTier(tx, ty, tier);
    }
  }

  /**
   * Convert grid tile (tx, ty) to isometric screen world coordinates
   */
  public static tileToWorld(tx: number, ty: number): { x: number; y: number } {
    const hw = MAP_CONFIG.TILE_WIDTH / 2;
    const hh = MAP_CONFIG.TILE_HEIGHT / 2;
    const x = (tx - ty) * hw + MAP_CONFIG.ORIGIN_X;
    const y = (tx + ty) * hh + MAP_CONFIG.ORIGIN_Y;
    return { x, y };
  }

  /**
   * Convert isometric world coordinates to grid tile (tx, ty)
   */
  public static worldToTile(wx: number, wy: number): { tx: number; ty: number } {
    const hw = MAP_CONFIG.TILE_WIDTH / 2;
    const hh = MAP_CONFIG.TILE_HEIGHT / 2;
    const dx = wx - MAP_CONFIG.ORIGIN_X;
    const dy = wy - MAP_CONFIG.ORIGIN_Y;

    const tx = Math.floor((dx / hw + dy / hh) / 2);
    const ty = Math.floor((dy / hh - dx / hw) / 2);
    return { tx, ty };
  }

  /**
   * Generates the asymmetrically expanded 184x185 world map (tx: -64..119, ty: 0..184)
   * preserving every existing coordinate, landmark, farm plot, river, and Homestead lot unshifted.
   */
  private generateWorld(): void {
    this.tiles = [];
    this.collisionMap = [];
    this.roadTier = [];
    this.pierTileKeys.clear();
    this.waterDepth = [];
    this.riverFlowVec = [];

    // Initialize all as grass
    for (let iy = 0; iy < this.height; iy++) {
      const row: TileType[] = [];
      const colRow: boolean[] = [];
      const tierRow: ('none' | 'main' | 'trail')[] = [];
      const depthRow: number[] = [];
      const flowRow: Array<RiverFlowCell | null> = [];
      for (let ix = 0; ix < this.width; ix++) {
        row.push('grass');
        colRow.push(false);
        tierRow.push('none');
        depthRow.push(0);
        flowRow.push(null);
      }
      this.tiles.push(row);
      this.collisionMap.push(colRow);
      this.roadTier.push(tierRow);
      this.waterDepth.push(depthRow);
      this.riverFlowVec.push(flowRow);
    }

    // 1. Natural Mirror Lake (Original East Basin: tx 8..34, ty 48..78 — unshifted!)
    const lake1CenterX = 20;
    const lake1CenterY = 62;
    const lake1RadiusX = 14;
    const lake1RadiusY = 11;
    for (let y = 46; y <= 79; y++) {
      for (let x = 3; x <= 37; x++) {
        if (!this.isTileInBounds(x, y)) continue;
        const angle = Math.atan2(y - lake1CenterY, x - lake1CenterX);
        const wobble = Math.sin(angle * 3) * 1.8 + Math.cos(angle * 5) * 1.2;
        const normDist = Math.hypot(
          (x - lake1CenterX) / (lake1RadiusX + wobble),
          (y - lake1CenterY) / (lake1RadiusY + wobble * 0.7)
        );

        if (normDist <= 0.88) {
          this.setTile(x, y, 'water');
          this.setCollision(x, y, true);
          this.setWaterDepth(x, y, Math.max(0.1, Math.min(1, 1 - normDist / 0.88)));
        } else if (normDist <= 1.05) {
          this.setTile(x, y, 'sand');
        }
      }
    }

    // 1B. Mirror Lake Western Expansion Bay & Cozy Sunset Cove (tx -17..14, ty 52..76)
    // Carefully shaped so pier_mirror_lake_north (10..12, 50..55) & west pier approach (-18..-16, 63) remain dry!
    const lakeWestCenterX = -1.5;
    const lakeWestCenterY = 64;
    const lakeWestRadiusX = 14.5;
    const lakeWestRadiusY = 10.2;
    const lakeCoveCenterX = -8;
    const lakeCoveCenterY = 69;
    const lakeCoveRadiusX = 7.5;
    const lakeCoveRadiusY = 5.0;

    for (let y = 51; y <= 78; y++) {
      for (let x = -21; x <= 14; x++) {
        if (!this.isTileInBounds(x, y)) continue;
        // Preserve Mirror Lake North Pier approach trail (10..12, 50..56) and West Pier approach (-18..-16, 62..64)
        if (x >= 9 && y <= 55) continue;
        if (x <= -16 && y >= 62 && y <= 64) continue;

        const angleW = Math.atan2(y - lakeWestCenterY, x - lakeWestCenterX);
        const wobbleW = Math.sin(angleW * 3 + 0.4) * 1.3 + Math.cos(angleW * 5) * 0.8;
        const distWest = Math.hypot(
          (x - lakeWestCenterX) / (lakeWestRadiusX + wobbleW),
          (y - lakeWestCenterY) / (lakeWestRadiusY + wobbleW * 0.65)
        );

        const angleC = Math.atan2(y - lakeCoveCenterY, x - lakeCoveCenterX);
        const wobbleC = Math.sin(angleC * 3) * 0.8;
        const distCove = Math.hypot(
          (x - lakeCoveCenterX) / (lakeCoveRadiusX + wobbleC),
          (y - lakeCoveCenterY) / (lakeCoveRadiusY + wobbleC * 0.6)
        );

        const normDist = Math.min(distWest, distCove);
        if (normDist <= 0.88) {
          this.setTile(x, y, 'water');
          this.setCollision(x, y, true);
          const d = Math.max(0.12, Math.min(1, 1 - normDist / 0.88));
          if (d > this.getWaterDepth(x, y)) {
            this.setWaterDepth(x, y, d);
          }
        } else if (normDist <= 1.06 && this.getTile(x, y) !== 'water') {
          this.setTile(x, y, 'sand');
        }
      }
    }

    // 2. Lake 2: "Lilypad Pond" / "Emerald Glade Lake" (East Forest: tx 76..96, ty 15..28)
    const lake2CenterX = 86;
    const lake2CenterY = 22;
    const lake2RadiusX = 9;
    const lake2RadiusY = 6;
    for (let y = 14; y <= 30; y++) {
      for (let x = 74; x <= 98; x++) {
        if (!this.isTileInBounds(x, y)) continue;
        const angle = Math.atan2(y - lake2CenterY, x - lake2CenterX);
        const wobble = Math.sin(angle * 4) * 1.2 + Math.cos(angle * 2) * 1.0;
        const normDist = Math.hypot(
          (x - lake2CenterX) / (lake2RadiusX + wobble),
          (y - lake2CenterY) / (lake2RadiusY + wobble * 0.6)
        );

        if (normDist <= 0.86) {
          this.setTile(x, y, 'water');
          this.setCollision(x, y, true);
          this.setWaterDepth(x, y, Math.max(0.1, Math.min(1, 1 - normDist / 0.86)));
        } else if (normDist <= 1.06 && this.getTile(x, y) !== 'water') {
          this.setTile(x, y, 'sand');
        }
      }
    }

    // 3. Lake 3: "Highland Mountain Spring Lake" (North-West Foothills: tx 10..26, ty 9..20)
    const lake3CenterX = 18;
    const lake3CenterY = 14;
    const lake3RadiusX = 8;
    const lake3RadiusY = 5.5;
    for (let y = 7; y <= 22; y++) {
      for (let x = 8; x <= 28; x++) {
        if (!this.isTileInBounds(x, y)) continue;
        const angle = Math.atan2(y - lake3CenterY, x - lake3CenterX);
        const wobble = Math.sin(angle * 3) * 1.1 + Math.cos(angle * 6) * 0.8;
        const normDist = Math.hypot(
          (x - lake3CenterX) / (lake3RadiusX + wobble),
          (y - lake3CenterY) / (lake3RadiusY + wobble * 0.6)
        );

        if (normDist <= 0.86) {
          this.setTile(x, y, 'water');
          this.setCollision(x, y, true);
          this.setWaterDepth(x, y, Math.max(0.1, Math.min(1, 1 - normDist / 0.86)));
        } else if (normDist <= 1.06 && this.getTile(x, y) !== 'water') {
          this.setTile(x, y, 'sand');
        }
      }
    }

    // 3B. Lake 4: Scenic Lower Forest Pond (South Woodland: centered around tx 11, ty 98)
    const pondCenterX = LOWER_FOREST_POND_CONFIG.centerX;
    const pondCenterY = LOWER_FOREST_POND_CONFIG.centerY;
    const pondRadiusX = LOWER_FOREST_POND_CONFIG.radiusX;
    const pondRadiusY = LOWER_FOREST_POND_CONFIG.radiusY;
    for (let y = 92; y <= 105; y++) {
      for (let x = 3; x <= 19; x++) {
        if (!this.isTileInBounds(x, y)) continue;
        const angle = Math.atan2(y - pondCenterY, x - pondCenterX);
        const wobble = Math.sin(angle * 3 + 0.5) * 0.85 + Math.cos(angle * 4 - 0.3) * 0.55;
        const normDist = Math.hypot(
          (x - pondCenterX) / (pondRadiusX + wobble),
          (y - pondCenterY) / (pondRadiusY + wobble * 0.6)
        );
        if (normDist <= 0.86) {
          this.setTile(x, y, 'water');
          this.setCollision(x, y, true);
          this.setWaterDepth(x, y, Math.max(0.12, Math.min(1, 1 - normDist / 0.86)));
        } else if (normDist <= 1.08 && this.getTile(x, y) !== 'water') {
          this.setTile(x, y, 'sand');
        }
      }
    }

    // 3C. Expansion Lakes & Scenic Ponds (West Sunset Lagoon, SW Glade Pond, South Meadow Pond, Park Pond)
    const carveOrganicPond = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      phase: number,
      withSand = true
    ) => {
      const minX = Math.floor(cx - rx - 3);
      const maxX = Math.ceil(cx + rx + 3);
      const minY = Math.floor(cy - ry - 3);
      const maxY = Math.ceil(cy + ry + 3);
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (!this.isTileInBounds(x, y)) continue;
          const angle = Math.atan2(y - cy, x - cx);
          const wobble =
            Math.sin(angle * 3 + phase) * 0.75 + Math.cos(angle * 4 - phase * 0.6) * 0.45;
          const normDist = Math.hypot(
            (x - cx) / Math.max(1.5, rx + wobble),
            (y - cy) / Math.max(1.5, ry + wobble * 0.65)
          );
          if (normDist <= 0.86) {
            this.setTile(x, y, 'water');
            this.setCollision(x, y, true);
            this.setWaterDepth(x, y, Math.max(0.14, Math.min(1, 1 - normDist / 0.86)));
          } else if (withSand && normDist <= 1.07 && this.getTile(x, y) !== 'water') {
            this.setTile(x, y, 'sand');
          }
        }
      }
    };

    carveOrganicPond(
      WEST_LAGOON_CONFIG.centerX,
      WEST_LAGOON_CONFIG.centerY,
      WEST_LAGOON_CONFIG.radiusX,
      WEST_LAGOON_CONFIG.radiusY,
      0.8
    );
    carveOrganicPond(
      SW_GLADE_POND_CONFIG.centerX,
      SW_GLADE_POND_CONFIG.centerY,
      SW_GLADE_POND_CONFIG.radiusX,
      SW_GLADE_POND_CONFIG.radiusY,
      1.7
    );
    carveOrganicPond(
      SOUTH_MEADOW_POND_CONFIG.centerX,
      SOUTH_MEADOW_POND_CONFIG.centerY,
      SOUTH_MEADOW_POND_CONFIG.radiusX,
      SOUTH_MEADOW_POND_CONFIG.radiusY,
      2.4
    );
    // Circular Garden Pond inside South Nature Park East Glade (center: 81, 130; grass/timber border, no boxy sand patch)
    {
      const { centerX: pcx, centerY: pcy, radius: pRad } = NATURE_PARK_POND_SPEC;
      const minX = Math.floor(pcx - pRad - 1);
      const maxX = Math.ceil(pcx + pRad + 1);
      const minY = Math.floor(pcy - pRad - 1);
      const maxY = Math.ceil(pcy + pRad + 1);
      for (let py = minY; py <= maxY; py++) {
        for (let px = minX; px <= maxX; px++) {
          if (!this.isTileInBounds(px, py)) continue;
          const dist = Math.hypot(px - pcx, py - pcy);
          if (dist <= pRad) {
            this.setTile(px, py, 'water');
            this.setCollision(px, py, true);
            this.setWaterDepth(px, py, Math.max(0.22, Math.min(1, 1 - dist / (pRad + 0.35))));
          }
        }
      }
    }

    // 4. Step 85.1: Towering Outer Mountains & Rocky Highlands at FAR NORTH, NW & NE Map Borders
    // The old interior ty=0..6 cliff wall & ty=3..12 quarry bluffs were moved north to OUTER_MOUNTAIN_BOUNDS (-68..-47)
    // so Town Center / Build Zone flow naturally through Whispering Forest directly into the wide Ranch Grassland (ty: -32..4).

    // 4A. Massive Northern Outer Mountain Rim (ty: minY..-47) with organic undulating alpine ridges
    for (let y = this.minY; y <= OUTER_MOUNTAIN_BOUNDS.maxY; y++) {
      for (let x = this.minX; x <= this.maxX; x++) {
        // Solid outer border rim (-68..-60) with dramatic multi-wave mountain peaks projecting down to ~ -48..-54
        const peakWave =
          Math.sin(x * 0.14) * 3.8 +
          Math.cos(x * 0.065 + 0.8) * 3.2 +
          Math.sin(x * 0.29 + y * 0.11) * 1.8;
        const solidCutoff = this.minY + Math.max(6, Math.min(18, Math.round(11 + peakWave)));

        if (y <= solidCutoff && this.getTile(x, y) === 'grass') {
          this.setTile(x, y, 'cliff');
          this.setCollision(x, y, true);
          continue;
        }

        // Organic outer mountain bluff islands & craggy spurs along the foothills (-55..-47)
        if (y <= OUTER_MOUNTAIN_BOUNDS.maxY) {
          const spurWave =
            Math.sin(x * 0.17 + y * 0.23) * Math.cos(x * 0.12 - y * 0.19) +
            Math.sin((x - y) * 0.25) * 0.24;
          const northBias = (OUTER_MOUNTAIN_BOUNDS.maxY - y) * 0.045;
          if (spurWave + northBias > 0.62 && this.getTile(x, y) === 'grass') {
            this.setTile(x, y, 'cliff');
            this.setCollision(x, y, true);
          }
        }
      }
    }

    // 4B. Dramatic Northwest Outer Rocky Highland Bluffs (tx: -64..-32, ty: -62..-4)
    for (let y = this.minY + 6; y <= -4; y++) {
      for (let x = this.minX + 3; x <= -32; x++) {
        const westBias = Math.max(0, (-34 - x) * 0.022);
        const ridge =
          Math.sin(x * 0.19 + y * 0.15) * Math.cos(x * 0.11 - y * 0.18) +
          Math.sin((x - y) * 0.22) * 0.28 +
          westBias;
        if (ridge > 0.72 && this.getTile(x, y) === 'grass') {
          this.setTile(x, y, 'cliff');
          this.setCollision(x, y, true);
        }
      }
    }

    // 4C. Far Eastern Outer Mountain Flank Rim (tx: maxX-4..maxX, ty: minY..4 — leaves Silverbrook springhead at ty>=13 untouched)
    for (let y = this.minY; y <= 4; y++) {
      const span = Math.max(2, Math.floor(3 + Math.sin(y * 0.27) * 1.4 + Math.cos(y * 0.13) * 1.0));
      for (let x = this.maxX - span + 1; x <= this.maxX; x++) {
        if (this.isTileInBounds(x, y) && this.getTile(x, y) === 'grass') {
          this.setTile(x, y, 'cliff');
          this.setCollision(x, y, true);
        }
      }
    }

    // Subtle far-west edge shoulder linking NW highlands down toward Wild Meadows western margin (keeps tx >= -18 fully open)
    for (let y = -3; y <= 5; y++) {
      for (let x = this.minX; x <= -28; x++) {
        const shoulder = Math.sin(x * 0.28 + y * 0.35);
        if (shoulder > 0.65 && this.getTile(x, y) === 'grass') {
          this.setTile(x, y, 'cliff');
          this.setCollision(x, y, true);
        }
      }
    }

    // Western Highland Cliff Rim along true west border (tx -64..-61, ty minY..maxY)
    for (let y = this.minY; y <= this.maxY; y++) {
      const cliffSpan = Math.max(1, Math.floor(2 + Math.sin(y * 0.28) * 1.1 + Math.cos(y * 0.13) * 0.7));
      for (let x = this.minX; x < this.minX + cliffSpan; x++) {
        if (this.getTile(x, y) === 'grass') {
          this.setTile(x, y, 'cliff');
          this.setCollision(x, y, true);
        }
      }
    }

    // Southern Valley Rim framing the expanded southern frontier (ty maxY-3..maxY)
    for (let y = this.maxY - 3; y <= this.maxY; y++) {
      for (let x = this.minX; x <= this.maxX; x++) {
        const isSouthPass = (x >= 29 && x <= 32) || (x >= 69 && x <= 72);
        if (!isSouthPass) {
          const ridgeDepth = Math.floor(1 + Math.abs(Math.sin(x * 0.27)) * 2.1);
          if (this.maxY - y <= ridgeDepth && this.getTile(x, y) === 'grass') {
            this.setTile(x, y, 'cliff');
            this.setCollision(x, y, true);
          }
        }
      }
    }

    // Gentle NE corner bluff only at extreme far edge (tx: 113..119, ty: 3..10 — leaves Build Zone -> Forest -> Ranch completely open!)
    for (let y = 3; y <= 10; y++) {
      for (let x = 113; x <= this.maxX; x++) {
        const ridgeWobble = Math.sin(x * 0.35 + y * 0.5);
        if (ridgeWobble > 0.35 && this.getTile(x, y) === 'grass') {
          this.setTile(x, y, 'cliff');
          this.setCollision(x, y, true);
        }
      }
    }

    // 5. Silverbrook Creek flowing continuously downhill from NE Mountain Foothill Springhead (116.2, 13.5)
    // across Homestead District (114, 54 -> 38, 118.065) into South Meadow Pond (20.5, 153.5).
    // Preserves the exact Homestead corridor, Overlook Pier (88..91, 69), fishing spot (89, 68),
    // all 5 Farm Plots, all 23 Homestead Parcels, Town Center, and South Nature Park.
    const riverSamples: Array<{
      x: number;
      y: number;
      prog: number;
      legacyProg: number;
      widthFactor: number;
      tx: number;
      ty: number;
      curvature: number;
    }> = [];

    const UPPER_SAMPLES = 150;
    const MID_SAMPLES = 360;
    const LOWER_SAMPLES = 140;

    // Segment A: Highland Springhead (116.2, 13.5) -> Homestead NE Entry (114, 54)
    for (let i = 0; i < UPPER_SAMPLES; i++) {
      const t = i / UPPER_SAMPLES;
      const x = 116.2 - 2.2 * t + Math.sin(t * Math.PI * 2.0) * 0.85;
      const y = 13.5 + 40.5 * t;
      riverSamples.push({
        x,
        y,
        prog: 0,
        legacyProg: t * 0.35,
        widthFactor: 0.78 + 0.22 * t,
        tx: -0.05,
        ty: 0.99,
        curvature: 0,
      });
    }

    // Segment B: Legacy Homestead Corridor (114, 54) -> (38, 118.065)
    for (let i = 0; i <= MID_SAMPLES; i++) {
      const legacyProg = i / MID_SAMPLES;
      const x = 114 - legacyProg * 76 + Math.sin(legacyProg * Math.PI * 5.0) * 0.95;
      const y = 54 + legacyProg * 60 + Math.sin(legacyProg * 14) * 3.5 + Math.sin(legacyProg * 27 + 0.65) * 0.9;
      riverSamples.push({
        x,
        y,
        prog: 0,
        legacyProg,
        widthFactor: 1.0,
        tx: -0.78,
        ty: 0.62,
        curvature: 0,
      });
    }

    // Segment C: Farming South Outflow (38, 118.065) -> South Meadow Pond (20.5, 153.5)
    const midEnd = riverSamples[riverSamples.length - 1];
    for (let i = 1; i <= LOWER_SAMPLES; i++) {
      const u = i / LOWER_SAMPLES;
      const x = midEnd.x + (20.5 - midEnd.x) * u + Math.sin(u * Math.PI * 2.0) * 1.8;
      const y = midEnd.y + (153.5 - midEnd.y) * u - Math.sin(u * Math.PI) * 1.6;
      riverSamples.push({
        x,
        y,
        prog: 0,
        legacyProg: 1.0 + u * 0.4,
        widthFactor: 0.96 + 0.14 * u,
        tx: -0.45,
        ty: 0.89,
        curvature: 0,
      });
    }

    const totalSamples = Math.max(1, riverSamples.length - 1);
    for (let i = 0; i < riverSamples.length; i++) {
      riverSamples[i].prog = i / totalSamples;
      const upstream = riverSamples[Math.max(0, i - 2)];
      const downstream = riverSamples[Math.min(riverSamples.length - 1, i + 2)];
      const dx = downstream.x - upstream.x;
      const dy = downstream.y - upstream.y;
      const len = Math.hypot(dx, dy) || 1;
      riverSamples[i].tx = dx / len;
      riverSamples[i].ty = dy / len;
    }
    for (let i = 0; i < riverSamples.length; i++) {
      const upstream = riverSamples[Math.max(0, i - 6)];
      const downstream = riverSamples[Math.min(riverSamples.length - 1, i + 6)];
      riverSamples[i].curvature = upstream.tx * downstream.ty - upstream.ty * downstream.tx;
    }

    const cascadeCenters = [0.06, 0.19, 0.38, 0.56, 0.74, 0.90];

    const isInsideProtectedFarmPlot = (wx: number, wy: number): boolean =>
      FARM_PLOTS.some(
        (p) => wx >= p.bounds.minX - 1 && wx <= p.bounds.maxX + 1 && wy >= p.bounds.minY - 1 && wy <= p.bounds.maxY + 1
      );
    const isInsideProtectedHomesteadParcel = (wx: number, wy: number): boolean =>
      HOMESTEAD_PARCELS.some(
        (p) => wx >= p.bounds.minX && wx <= p.bounds.maxX && wy >= p.bounds.minY && wy <= p.bounds.maxY
      );
    const isProtectedTownOrPark = (wx: number, wy: number): boolean =>
      (wx >= TOWN_PROTECTED_BOUNDS.minX &&
        wx <= TOWN_PROTECTED_BOUNDS.maxX &&
        wy >= TOWN_PROTECTED_BOUNDS.minY &&
        wy <= TOWN_PROTECTED_BOUNDS.maxY) ||
      isTileInNaturePark(wx, wy) ||
      (wx === 28 && wy === 145);

    for (let wy = 12; wy <= Math.min(this.maxY, 159); wy++) {
      for (let wx = 14; wx <= this.maxX; wx++) {
        if (isInsideProtectedFarmPlot(wx, wy)) continue;
        if (isInsideProtectedHomesteadParcel(wx, wy)) continue;
        if (isProtectedTownOrPark(wx, wy)) continue;
        if (this.getTile(wx, wy) === 'cliff') continue;

        let minDistSq = Infinity;
        let closestIdx = 0;
        for (let i = 0; i < riverSamples.length; i++) {
          const s = riverSamples[i];
          const dx = wx - s.x;
          const dy = wy - s.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < minDistSq) {
            minDistSq = dSq;
            closestIdx = i;
          }
        }

        const minDist = Math.sqrt(minDistSq);
        if (minDist > 5.4) continue;

        const s = riverSamples[closestIdx];
        const widthWave =
          Math.sin(s.legacyProg * Math.PI * 6.0 - 0.5) * 0.56 +
          Math.cos(s.legacyProg * Math.PI * 3.0 + 0.4) * 0.36;
        const shoreWiggle =
          Math.sin(wx * 0.39 - wy * 0.33) * 0.22 +
          Math.cos(wx * 0.24 + wy * 0.41) * 0.16;
        const riverHalfWidth = Math.max(
          1.45,
          Math.min(3.25, (2.34 + widthWave + shoreWiggle) * s.widthFactor)
        );

        const sideOffset = (wx - s.x) * -s.ty + (wy - s.y) * s.tx;
        const isInnerBend = sideOffset * s.curvature > 0;
        const bankNoise =
          Math.sin(wx * 0.31 + wy * 0.43) * 0.28 +
          Math.cos(wx * 0.19 - wy * 0.27) * 0.16;
        const bankWidth = isInnerBend
          ? Math.max(0.85, 1.24 + bankNoise)
          : Math.max(0.28, 0.54 + bankNoise * 0.65);

        const isCascadeZone = cascadeCenters.some((c) => Math.abs(s.prog - c) < 0.022);
        const isPinnedLookoutFishSpot = wx === 89 && wy === 68;
        if (minDist <= riverHalfWidth || isPinnedLookoutFishSpot) {
          this.setTile(wx, wy, 'water');
          this.setCollision(wx, wy, true);
          const rawDepth = isPinnedLookoutFishSpot
            ? Math.max(0.28, 1 - minDist / Math.max(0.5, riverHalfWidth))
            : 1 - minDist / Math.max(0.5, riverHalfWidth);
          const depth = Math.max(0.08, Math.min(1, rawDepth));
          this.setWaterDepth(wx, wy, depth);

          let zoneKind: RiverZoneKind = 'run';
          let speedMul = 1.0;
          if (isCascadeZone && riverHalfWidth < 2.65) {
            zoneKind = 'cascade';
            speedMul = 1.65;
          } else if (widthWave > 0.24 && depth >= 0.45) {
            zoneKind = 'pool';
            speedMul = 0.72;
          } else if (widthWave < -0.18 || depth < 0.36) {
            zoneKind = 'riffle';
            speedMul = 1.34;
          } else {
            zoneKind = 'run';
            speedMul = 1.02 + Math.abs(s.curvature) * 0.45;
          }

          this.setRiverFlowCell(wx, wy, {
            dx: s.tx,
            dy: s.ty,
            curvature: s.curvature,
            prog: s.prog,
            zoneKind,
            speedMul,
          });
        } else if (minDist <= riverHalfWidth + bankWidth && this.getTile(wx, wy) === 'grass') {
          this.setTile(wx, wy, 'sand');
        }
      }
    }

    // 6. Expanded Village Town Center (tx 10..39, ty 20..40 — strictly maxX <= 39, preserving Homestead 40..114)
    for (let y = 20; y <= 40; y++) {
      for (let x = 10; x <= 39; x++) {
        const isMainNS = x >= 29 && x <= 31;
        const isGrandEW = y >= 29 && y <= 31;
        const isCentralPlaza = x >= 28 && x <= 32 && y >= 28 && y <= 32;
        const isWestCrossStreet = (x === 16 || x === 17) && y >= 21 && y <= 39;
        const isWestCivicPlaza = x >= 14 && x <= 18 && y >= 28 && y <= 32;

        const isSEPocketPark = x >= 33 && x <= 38 && y >= 36 && y <= 39;
        const isSWPocketPark =
          (x >= 18 && x <= 20 && y >= 34 && y <= 39) ||
          (x >= 11 && x <= 15 && y >= 36 && y <= 39);
        const isFlowerGarden = x >= 26 && x <= 29 && y >= 35 && y <= 39;
        const isOuterFringeGrass =
          ((x === 10 || x === 11) && y >= 20 && y <= 24) ||
          ((x === 38 || x === 39) && y >= 20 && y <= 24) ||
          (y === 20 && !isMainNS) ||
          (y === 40 && !isMainNS) ||
          (x === 10 && !isGrandEW) ||
          (x === 39 && !isGrandEW);

        if (isCentralPlaza || isMainNS || isGrandEW || isWestCivicPlaza || isWestCrossStreet) {
          this.setTile(x, y, 'cobble');
          this.setRoadTier(x, y, 'none');
        } else if (isSEPocketPark || isSWPocketPark || isFlowerGarden || isOuterFringeGrass) {
          this.setTile(x, y, 'grass');
          this.setRoadTier(x, y, 'none');
        } else {
          this.setTile(x, y, 'dirt');
          this.setRoadTier(x, y, 'trail');
        }
        this.setCollision(x, y, false);
      }
    }
    this.setTile(34, 36, 'dirt');
    this.setTile(35, 36, 'dirt');
    this.setTile(28, 35, 'dirt');
    this.setTile(28, 36, 'dirt');
    // Keep West Market apron & SW Park threshold cleanly paved
    this.setTile(14, 36, 'dirt');
    this.setTile(15, 36, 'dirt');

    // 7. Main City Roads connecting Town Center cleanly to ALL surrounding Zones
    // A. North Main Road through Wild Meadows to Mountain Pass (x = 30..31, y = 0..19)
    for (let y = 0; y <= 19; y++) {
      this.carveRoadTile(30, y, 'main');
      this.carveRoadTile(31, y, 'main');
    }

    // B. West Main Road out to Western Commons & Mirror Lake Sunset Pier loop (y = 30..31, x = -18..9)
    for (let x = -18; x <= 9; x++) {
      this.carveRoadTile(x, 30, 'main');
      this.carveRoadTile(x, 31, 'main');
    }

    // C. East Main Road through Whispering Forest (y = 30..31, x = 40..98)
    for (let x = 40; x <= 98; x++) {
      this.carveRoadTile(x, 30, 'main');
      this.carveRoadTile(x, 31, 'main');
    }

    // D. South Main Road: leads out of Town South Gate (30..31, 41..47), curves around Mirror Lake east shore
    for (let y = 41; y <= 47; y++) {
      this.carveRoadTile(30, y, 'main');
      this.carveRoadTile(31, y, 'main');
    }
    for (let x = 30; x <= 37; x++) {
      this.carveRoadTile(x, 47, 'main');
      this.carveRoadTile(x, 48, 'main');
    }
    for (let y = 48; y <= 75; y++) {
      this.carveRoadTile(36, y, 'main');
      this.carveRoadTile(37, y, 'main');
    }
    for (let x = 30; x <= 37; x++) {
      this.carveRoadTile(x, 74, 'main');
      this.carveRoadTile(x, 75, 'main');
    }
    for (let y = 75; y <= 108; y++) {
      this.carveRoadTile(30, y, 'main');
      this.carveRoadTile(31, y, 'main');
    }

    // Main Road connectors from South Avenue into Homestead grid avenues (y = 42, 56, 70, 84, 98)
    for (const [startX, gy] of [[31, 42], [37, 56], [37, 70], [31, 84], [31, 98]]) {
      for (let x = startX; x <= 42; x++) {
        this.carveRoadTile(x, gy, 'main');
      }
    }

    // 8. Secondary Organic Nature Trails & Western Loop Roads
    // A. West Town Cross Street -> Mirror Lake North Fishing Shore Trail (11..12, 39..49 & 16..17, 41..45)
    for (let y = 41; y <= 46; y++) {
      this.carveRoadTile(16, y, 'trail');
    }
    for (let x = 12; x <= 16; x++) {
      this.carveRoadTile(x, 46, 'trail');
    }
    for (let y = 39; y <= 49; y++) {
      const tx = Math.round(12 + Math.sin(y * 0.25) * 1.1);
      this.carveRoadTile(tx, y, 'trail');
    }
    // Scenic southern Mirror Lake footpath connecting west bay road (-18..30, 77..78 & 84)
    for (let x = 18; x <= 30; x++) {
      const ty = Math.round(77 + Math.sin(x * 0.3) * 1.0);
      this.carveRoadTile(x, ty, 'trail');
    }

    // A2. Western Commons Scenic Avenue: West Road (-18, 30) -> Mirror Lake Sunset Pier -> South Main (30, 84)
    for (let y = 16; y <= 30; y++) {
      this.carveRoadTile(-18, y, 'trail');
    }
    for (let x = -18; x <= 9; x++) {
      this.carveRoadTile(x, 16, 'trail');
    }
    for (let y = 32; y <= 55; y++) {
      this.carveRoadTile(-18, y, 'main');
      this.carveRoadTile(-17, y, 'main');
    }
    for (let x = -22; x <= -17; x++) {
      this.carveRoadTile(x, 55, 'main');
      this.carveRoadTile(x, 56, 'main');
    }
    for (let y = 56; y <= 69; y++) {
      this.carveRoadTile(-22, y, 'main');
      this.carveRoadTile(-21, y, 'main');
    }
    for (let x = -21; x <= -18; x++) {
      this.carveRoadTile(x, 63, 'trail');
    }
    for (let x = -22; x <= -17; x++) {
      this.carveRoadTile(x, 69, 'trail');
    }
    for (let y = 69; y <= 84; y++) {
      this.carveRoadTile(-18, y, 'trail');
    }
    for (let x = -18; x <= 30; x++) {
      this.carveRoadTile(x, 84, 'trail');
    }
    // Scenic woodland footpath from South Main Road (30, 98) west to Lower Forest Pond shoreline (19, 98)
    for (let x = 19; x <= 29; x++) {
      this.carveRoadTile(x, 98, 'trail');
    }

    // B. Wild Meadows -> Highland Spring Lake Trail (25..30, y=14)
    for (let x = 25; x <= 30; x++) {
      this.carveRoadTile(x, 14, 'trail');
      if (x <= 26) this.carveRoadTile(x, 15, 'trail');
    }

    // C. Whispering Forest scenic trail toward Emerald Glade Lake & alpine pass
    for (let d = 38; d <= 77; d++) {
      const tx = d;
      const ty = Math.floor(25 + Math.sin(d * 0.14) * 2.5);
      this.carveRoadTile(tx, ty, 'trail');
      if (d === 44 || d === 54 || d === 70) {
        const yMin = Math.min(ty, 30);
        const yMax = Math.max(ty, 30);
        for (let sy = yMin; sy <= yMax; sy++) {
          this.carveRoadTile(tx, sy, 'trail');
        }
      }
    }
    for (let d = 78; d <= 104; d++) {
      const ty = Math.floor(33 + Math.sin(d * 0.18) * 3);
      this.carveRoadTile(d, ty, 'trail');
    }

    // D. Quarry Mountain Pass Trail (x ~ 61, y: 0..25)
    for (let py = 0; py <= 26; py++) {
      const px = Math.floor(61 + Math.sin(py * 0.22) * 1.4);
      if (this.isTileInBounds(px, py) && this.getTile(px, py) !== 'water') {
        this.carveRoadTile(px, py, 'trail');
      }
    }

    // E. Farming Service / Utility Zone (x: 33..39, y: 85..93) connecting Homestead avenue (42, 84/90)
    // to Stone Well (35, 87) and Farmer Thomas (39, 90)
    for (let y = 84; y <= 87; y++) {
      this.carveRoadTile(35, y, 'trail');
    }
    for (let y = 84; y <= 90; y++) {
      this.carveRoadTile(39, y, 'trail');
    }
    for (let x = 35; x <= 39; x++) {
      this.carveRoadTile(x, 88, 'trail');
    }
    for (let x = 39; x <= 42; x++) {
      this.carveRoadTile(x, 90, 'trail');
    }
    for (let wy = 86; wy <= 88; wy++) {
      for (let wx = 34; wx <= 36; wx++) {
        if (this.getTile(wx, wy) === 'grass') {
          this.carveRoadTile(wx, wy, 'trail');
        }
      }
    }
    for (let fy = 89; fy <= 91; fy++) {
      for (let fx = 38; fx <= 39; fx++) {
        if (this.getTile(fx, fy) === 'grass') {
          this.carveRoadTile(fx, fy, 'trail');
        }
      }
    }
    // Farm District north entrance spur connecting Homestead avenue (42, 70) -> Farm District Signpost (43, 71)
    this.carveRoadTile(42, 71, 'trail');
    this.carveRoadTile(43, 71, 'trail');
    this.carveRoadTile(44, 71, 'trail');
    for (let y = 71; y <= 75; y++) {
      this.carveRoadTile(44, y, 'trail');
    }

    // 9. Homestead District clearing roads (Southeast: x: 42..112, y: 42..112)
    for (let y = 42; y <= 112; y += 14) {
      const tier: 'main' | 'trail' = y === 42 || y === 70 ? 'main' : 'trail';
      const minX = y === 112 ? 36 : 40;
      for (let x = minX; x <= 110; x++) {
        const t = this.getTile(x, y);
        if (t === 'grass' || t === 'sand') {
          this.carveRoadTile(x, y, tier);
        }
      }
    }
    for (let x = 42; x <= 112; x += 14) {
      const tier: 'main' | 'trail' = x === 42 || x === 70 ? 'main' : 'trail';
      const maxY = x === 42 ? 112 : 110;
      for (let y = 40; y <= maxY; y++) {
        const t = this.getTile(x, y);
        if (t === 'grass' || t === 'sand') {
          this.carveRoadTile(x, y, tier);
        }
      }
    }

    // 10. Natural Narrow Isometric Wooden Bridges across Silverbrook River
    for (let y = 42; y <= 112; y += 14) {
      const minX = y === 112 ? 36 : 40;
      const maxX = y === 42 ? 118 : 110;
      const bridgeTier: 'main' | 'trail' = y === 70 ? 'main' : 'trail';
      if (y === 42) {
        for (let ex = 111; ex <= 118; ex++) {
          const t = this.getTile(ex, 42);
          if (t === 'grass' || t === 'sand') {
            this.carveRoadTile(ex, 42, 'trail');
          }
        }
      }
      for (let x = minX; x <= maxX; x++) {
        if (this.getTile(x, y) === 'water') {
          this.setTile(x, y, 'bridge');
          this.setCollision(x, y, false);
          this.setRoadTier(x, y, bridgeTier);
        }
      }
    }
    for (let x = 42; x <= 112; x += 14) {
      const maxY = x === 42 ? 112 : 110;
      const bridgeTier: 'main' | 'trail' = x === 70 ? 'main' : 'trail';
      for (let y = 40; y <= maxY; y++) {
        if (this.getTile(x, y) === 'water') {
          this.setTile(x, y, 'bridge');
          this.setCollision(x, y, false);
          if (this.getRoadTier(x, y) !== 'main') {
            this.setRoadTier(x, y, bridgeTier);
          }
        }
      }
    }

    // 10B. Scenic Wooden Fishing Piers & Lake/River Overlook Platforms
    for (const pier of SCENIC_FISHING_PIERS) {
      for (const [tx, ty] of pier.approachTrailTiles) {
        this.carveRoadTile(tx, ty, 'trail');
      }
      for (const [dx, dy] of pier.deckTiles) {
        if (!this.isTileInBounds(dx, dy)) continue;
        this.setTile(dx, dy, 'bridge');
        this.setCollision(dx, dy, false);
        this.setRoadTier(dx, dy, 'trail');
        this.pierTileKeys.add(`${dx}_${dy}`);
      }
    }

    // 11. Structured Agricultural Farmland Plots in Farm District (separated by walkable dirt paths)
    // Connect South Plot (farm_plot_2) north gate walkway (48,86) cleanly to y=84 Homestead Avenue
    this.carveRoadTile(48, 85, 'trail');
    for (const plot of FARM_PLOTS) {
      const { minX, minY, maxX, maxY } = plot.bounds;
      for (let py = minY - 1; py <= maxY + 1; py++) {
        for (let px = minX - 1; px <= maxX + 1; px++) {
          if (!this.isTileInBounds(px, py)) continue;
          const isBorder = px === minX - 1 || px === maxX + 1 || py === minY - 1 || py === maxY + 1;
          if (isBorder && this.getTile(px, py) === 'grass') {
            this.carveRoadTile(px, py, 'trail');
          }
        }
      }
      for (let fy = minY; fy <= maxY; fy++) {
        for (let fx = minX; fx <= maxX; fx++) {
          const t = this.getTile(fx, fy);
          if (this.isTileInBounds(fx, fy) && t !== 'water' && t !== 'bridge') {
            this.setTile(fx, fy, 'farmland');
            this.setCollision(fx, fy, false);
            this.setRoadTier(fx, fy, 'none');
          }
        }
      }
    }

    // 12. West & South Expansion Roads, Scenic Lagoon Loops & South Nature Park (Step 77)
    // A. West Main Road Continuation (-54..-19, y=30..31) & Sunset Lagoon West Avenue
    for (let x = -54; x <= -19; x++) {
      this.carveRoadTile(x, 30, 'main');
      this.carveRoadTile(x, 31, 'main');
    }
    for (let y = 32; y <= 76; y++) {
      this.carveRoadTile(-54, y, 'trail');
      this.carveRoadTile(-53, y, 'trail');
    }
    // Lagoon shore overlook spur
    for (let x = -53; x <= -50; x++) {
      this.carveRoadTile(x, 64, 'trail');
    }
    // Reconnect West Lagoon southern road (-53..-22, y=75..76) into Sunset Pier & South Main
    for (let x = -53; x <= -22; x++) {
      this.carveRoadTile(x, 75, 'trail');
    }
    // Southwest Glade Road & Pond spur
    for (let y = 76; y <= 142; y++) {
      this.carveRoadTile(-48, y, 'trail');
    }
    for (let x = -48; x <= -44; x++) {
      this.carveRoadTile(x, 132, 'trail');
    }
    for (let x = -48; x <= 48; x++) {
      this.carveRoadTile(x, 142, 'trail');
    }
    for (let x = 14; x <= 36; x++) {
      if (this.getTile(x, 142) === 'water') {
        this.setTile(x, 142, 'bridge');
        this.setCollision(x, 142, false);
        this.setRoadTier(x, 142, 'trail');
      }
    }

    // B. South Main Road Extension (x=30..31, y=109..176) + South Meadow Pond spur + South Frontier Avenue
    for (let y = 109; y <= 176; y++) {
      this.carveRoadTile(30, y, 'main');
      this.carveRoadTile(31, y, 'main');
    }
    for (let y = 112; y <= 162; y++) {
      for (const rx of [30, 31]) {
        if (this.getTile(rx, y) === 'water') {
          this.setTile(rx, y, 'bridge');
          this.setCollision(rx, y, false);
          this.setRoadTier(rx, y, 'main');
        }
      }
    }
    for (let x = 27; x <= 29; x++) {
      this.carveRoadTile(x, 156, 'trail');
    }
    for (let x = -36; x <= 104; x++) {
      this.carveRoadTile(x, 166, 'trail');
    }

    // C. Step 79 Master Landscape Design: Curved Garden Trails & Walkable Wooden Pond Bridge (tx: 50..90, ty: 116..142)
    // 1. West Playground Woodland Trail curving smoothly from Homestead x=56 into Playground Glade & South Promenade
    for (let y = 112; y <= 120; y++) {
      this.carveRoadTile(56, y, 'trail');
    }
    for (let y = 121; y <= 130; y++) {
      this.carveRoadTile(55, y, 'trail');
    }
    for (let y = 131; y <= 136; y++) {
      this.carveRoadTile(56, y, 'trail');
    }
    for (let x = 57; x <= 62; x++) {
      this.carveRoadTile(x, 131, 'trail');
    }
    for (let x = 57; x <= 69; x++) {
      this.carveRoadTile(x, 137, 'trail');
    }

    // 2. Central Garden Promenade from Homestead (x=70..71) curving organically around Main Lawn & Central Fountain (69, 128)
    for (let y = 112; y <= 120; y++) {
      this.carveRoadTile(70, y, 'main');
      this.carveRoadTile(71, y, 'main');
    }
    // West Fountain Promenade Arc
    for (let x = 67; x <= 69; x++) {
      this.carveRoadTile(x, 121, 'trail');
    }
    this.carveRoadTile(66, 122, 'trail');
    for (let y = 123; y <= 126; y++) {
      this.carveRoadTile(65, y, 'trail');
    }
    for (let y = 127; y <= 131; y++) {
      this.carveRoadTile(64, y, 'trail');
    }
    for (let y = 132; y <= 134; y++) {
      this.carveRoadTile(65, y, 'trail');
    }
    this.carveRoadTile(66, 135, 'trail');
    this.carveRoadTile(67, 135, 'trail');
    this.carveRoadTile(68, 136, 'trail');
    this.carveRoadTile(69, 136, 'trail');

    // East Fountain Promenade Arc linking directly to West Pond Bridge Approach (77, 130)
    this.carveRoadTile(72, 121, 'trail');
    this.carveRoadTile(74, 121, 'trail');
    this.carveRoadTile(75, 121, 'trail');
    this.carveRoadTile(75, 122, 'trail');
    this.carveRoadTile(75, 123, 'trail');
    for (let y = 124; y <= 128; y++) {
      this.carveRoadTile(76, y, 'trail');
    }
    this.carveRoadTile(76, 129, 'trail');
    this.carveRoadTile(77, 129, 'trail');
    this.carveRoadTile(76, 130, 'trail');
    this.carveRoadTile(77, 130, 'trail');
    for (let y = 131; y <= 134; y++) {
      this.carveRoadTile(75, y, 'trail');
    }
    this.carveRoadTile(74, 135, 'trail');
    this.carveRoadTile(72, 136, 'trail');
    this.carveRoadTile(73, 136, 'trail');

    // South Woodland Exit down to South Frontier Avenue (y=166)
    for (let y = 137; y <= 166; y++) {
      this.carveRoadTile(70, y, 'main');
      this.carveRoadTile(71, y, 'main');
    }

    // 3. East Gazebo & Circular Pond Garden Path (from Homestead x=84) + Walkable Wooden Pond Bridge
    for (let y = 112; y <= 121; y++) {
      this.carveRoadTile(84, y, 'trail');
    }
    for (let x = 80; x <= 83; x++) {
      this.carveRoadTile(x, 122, 'trail');
    }
    for (let y = 123; y <= 125; y++) {
      this.carveRoadTile(79, y, 'trail');
    }
    this.carveRoadTile(78, 125, 'trail');
    for (let y = 126; y <= 128; y++) {
      this.carveRoadTile(77, y, 'trail');
    }
    // East bank loop curving cleanly around Circular Pond & meeting Bridge East Approach (85, 130)
    for (let y = 122; y <= 124; y++) {
      this.carveRoadTile(84, y, 'trail');
    }
    for (let y = 125; y <= 133; y++) {
      this.carveRoadTile(85, y, 'trail');
    }
    this.carveRoadTile(84, 134, 'trail');
    for (let x = 81; x <= 83; x++) {
      this.carveRoadTile(x, 136, 'trail');
    }
    for (let x = 72; x <= 80; x++) {
      this.carveRoadTile(x, 137, 'trail');
    }

    // Walkable Wooden Bridge across the center of the Circular Pond (tx: 78..84, ty: 130)
    for (let bx = NATURE_PARK_POND_SPEC.bridgeMinX; bx <= NATURE_PARK_POND_SPEC.bridgeMaxX; bx++) {
      const by = NATURE_PARK_POND_SPEC.bridgeRowY;
      if (this.isTileInBounds(bx, by)) {
        this.setTile(bx, by, 'bridge');
        this.setCollision(bx, by, false);
        this.setRoadTier(bx, by, 'trail');
      }
    }

    // 4. Gentle West Commons <-> Park footpath connector just south of playground glade
    this.carveRoadTile(49, 142, 'trail');
    this.carveRoadTile(50, 142, 'trail');
    this.carveRoadTile(50, 141, 'trail');
    this.carveRoadTile(51, 141, 'trail');
    this.carveRoadTile(52, 141, 'trail');
    for (let x = 53; x <= 55; x++) {
      this.carveRoadTile(x, 138, 'trail');
    }
    this.carveRoadTile(52, 138, 'trail');
    this.carveRoadTile(52, 139, 'trail');
    this.carveRoadTile(52, 140, 'trail');

    // 13. Step 85.1: Northern Ranch Zone Grand Road Network & Forest Entrance Routes (ZERO water at ty < 0)
    // Connects Town Center (10..39, 20..40) & Build Zone (40..114, 40..114) through Whispering Forest
    // directly into the sunlit Northern Ranch Grassland (16..108, -32..4).
    const carveRanchRoad = (tx: number, ty: number, tier: 'main' | 'trail') => {
      if (!this.isTileInBounds(tx, ty)) return;
      if (this.getTile(tx, ty) === 'water') return;
      if (this.getTile(tx, ty) === 'cliff') return;
      this.carveRoadTile(tx, ty, tier);
    };

    // A. Grand Ranch Main Road (3 tiles wide, wider than standard 2-tile town roads) sweeping across Ranch Grassland
    for (let x = 20; x <= 104; x++) {
      const cy = getRanchMainRoadCenterY(x);
      carveRanchRoad(x, cy - 1, 'main');
      carveRanchRoad(x, cy, 'main');
      carveRanchRoad(x, cy + 1, 'main');
    }

    // B. Town Center Forest Route (3 tiles wide 'main') curving NE from North Main Road (30..31, 19)
    // through Wild Meadows & Woodland into the Ranch West Entrance gap (x=35..38, y=-10..4)
    for (let y = -11; y <= 16; y++) {
      const cx = getRanchWestPassRoadCenterX(y);
      carveRanchRoad(cx - 1, y, 'main');
      carveRanchRoad(cx, y, 'main');
      carveRanchRoad(cx + 1, y, 'main');
    }

    // C. Build Zone Central Forest Route (2–3 tiles wide 'main') straight up from Homestead/East Main Road (x=60..63, y=30)
    // through Whispering Forest directly into the Ranch Central Entrance gap (x=60..63, y=-10..4)
    for (let y = -11; y <= 30; y++) {
      const cx = getRanchCentralPassRoadCenterX(y);
      carveRanchRoad(cx - 1, y, 'main');
      carveRanchRoad(cx, y, 'main');
      carveRanchRoad(cx + 1, y, 'main');
    }
    // Direct wide connector from Build Zone North Avenue (y=40, x=56..70) into the Central Forest Route (y=30)
    for (let y = 30; y <= 40; y++) {
      const cx = Math.round(61.5 + Math.sin(((40 - y) / 10) * Math.PI) * 0.8);
      carveRanchRoad(cx, y, 'main');
      carveRanchRoad(cx + 1, y, 'main');
    }

    // D. Build Zone East Forest Route (2 tiles wide 'trail') winding from East Main Road (x=98..99, y=30)
    // cleanly east around Emerald Glade Lake through Whispering Forest into Ranch East Entrance gap (x=86..89, y=-10..4)
    for (let y = 30; y <= 40; y++) {
      carveRanchRoad(98, y, 'trail');
      carveRanchRoad(99, y, 'trail');
    }
    for (let y = 13; y <= 30; y++) {
      carveRanchRoad(99, y, 'trail');
      carveRanchRoad(100, y, 'trail');
    }
    for (let y = -11; y <= 13; y++) {
      const cx = getRanchEastPassRoadCenterX(y);
      carveRanchRoad(cx, y, 'trail');
      carveRanchRoad(cx + 1, y, 'trail');
    }

    // E. Curving Cow Pasture Perimeter Scenic Loop (2 tiles wide 'trail') bordering the Outer Forest Transition
    // West flank curve (tx ~ 39, ty: -33..-10)
    for (let y = -33; y <= -10; y++) {
      const cx = Math.round(39 + Math.sin((y + 22) * 0.16) * 0.9);
      if (!isTileInRanchReservedArea(cx, y)) carveRanchRoad(cx, y, 'trail');
      if (!isTileInRanchReservedArea(cx + 1, y)) carveRanchRoad(cx + 1, y, 'trail');
    }
    // North scenic edge along Outer Forest Transition (ty ~ -34, tx: 39..78)
    for (let x = 39; x <= 78; x++) {
      const cy = Math.round(-34 + Math.sin((x - 39) * 0.14) * 1.1);
      carveRanchRoad(x, cy, 'trail');
      carveRanchRoad(x, cy + 1, 'trail');
    }
    // East flank curve (tx ~ 78, ty: -33..-10)
    for (let y = -33; y <= -10; y++) {
      const cx = Math.round(78 - Math.sin((y + 22) * 0.16) * 0.9);
      if (!isTileInRanchReservedArea(cx, y)) carveRanchRoad(cx, y, 'trail');
      if (!isTileInRanchReservedArea(cx + 1, y)) carveRanchRoad(cx + 1, y, 'trail');
    }

    // F. Organic 2-tile-wide Spurs connecting ALL 7 reserved ranch sites cleanly to the Grand Ranch Main Road
    // 1. Cow Pasture south approach (x=58..59, y=-14..mainRoad)
    for (let y = -14; y <= getRanchMainRoadCenterY(59); y++) {
      carveRanchRoad(58, y, 'trail');
      carveRanchRoad(59, y, 'trail');
    }
    // 2. Pig Ranch south entrance spur (x=28..29, y=-14..mainRoad)
    for (let y = -14; y <= getRanchMainRoadCenterY(29); y++) {
      carveRanchRoad(28, y, 'trail');
      carveRanchRoad(29, y, 'trail');
    }
    // 3. Chicken Ranch south entrance spur (x=89..90, y=-14..mainRoad)
    for (let y = -14; y <= getRanchMainRoadCenterY(90); y++) {
      carveRanchRoad(89, y, 'trail');
      carveRanchRoad(90, y, 'trail');
    }
    // 4. Ranch House north entrance spur (x=25..26, y=mainRoad..-6)
    for (let y = getRanchMainRoadCenterY(26); y <= -6; y++) {
      carveRanchRoad(25, y, 'trail');
      carveRanchRoad(26, y, 'trail');
    }
    // 5. Central Expansion Lot north entrance spur (x=48..49, y=mainRoad..-6)
    for (let y = getRanchMainRoadCenterY(49); y <= -6; y++) {
      carveRanchRoad(48, y, 'trail');
      carveRanchRoad(49, y, 'trail');
    }
    // 6. Workshop & Storage Yard north entrance spur (x=74..75, y=mainRoad..-6)
    for (let y = getRanchMainRoadCenterY(75); y <= -6; y++) {
      carveRanchRoad(74, y, 'trail');
      carveRanchRoad(75, y, 'trail');
    }
    // 7. East Expansion Lot north entrance spur (x=97..98, y=mainRoad..-6)
    for (let y = getRanchMainRoadCenterY(98); y <= -6; y++) {
      carveRanchRoad(97, y, 'trail');
      carveRanchRoad(98, y, 'trail');
    }

    // G. Outer Forest Transition & Foothill Scenic Trail (curving along ty ~ -40..-36 between Ranch & Mountains)
    for (let x = -22; x <= 102; x++) {
      const cy = Math.round(-39 + Math.sin((x + 8) * 0.09) * 2.4);
      carveRanchRoad(x, cy, 'trail');
      carveRanchRoad(x, cy + 1, 'trail');
    }
    // Connect west end of Outer Forest Trail smoothly down past Pig Ranch west edge into Grand Ranch Main Road
    for (let y = -39; y <= -10; y++) {
      const cx = Math.round(16 + Math.sin((y + 24) * 0.14) * 1.4);
      if (!isTileInRanchReservedArea(cx, y)) carveRanchRoad(cx, y, 'trail');
      if (!isTileInRanchReservedArea(cx + 1, y)) carveRanchRoad(cx + 1, y, 'trail');
    }
    for (let x = 16; x <= 21; x++) {
      const cy = getRanchMainRoadCenterY(x);
      carveRanchRoad(x, cy, 'trail');
      carveRanchRoad(x, cy + 1, 'trail');
    }
    // Connect east end of Outer Forest Trail smoothly down past Chicken Ranch east edge into Grand Ranch Main Road
    for (let y = -39; y <= -10; y++) {
      const cx = Math.round(104 - Math.sin((y + 24) * 0.14) * 1.4);
      if (!isTileInRanchReservedArea(cx, y)) carveRanchRoad(cx, y, 'trail');
      if (!isTileInRanchReservedArea(cx + 1, y)) carveRanchRoad(cx + 1, y, 'trail');
    }

    // H. Step 93: Multi-Player West Ranch Expansion Valley Road Network & Plot Entry Spurs
    // Connects all 15 new organic plots cleanly to Grand Ranch Main Road (y=-11..-9),
    // Outer Forest Trail (y~-39), and the existing Town West Trail (y=16).
    // 1. Grand Ranch Main Road West Extension (tx: -28..20, ty: -11..-9, 3 tiles wide 'main')
    for (let x = -28; x <= 20; x++) {
      const cy = x >= 16 ? getRanchMainRoadCenterY(x) : -10;
      if (!isTileInAnyRanchArea(x, cy - 1)) carveRanchRoad(x, cy - 1, 'main');
      if (!isTileInAnyRanchArea(x, cy)) carveRanchRoad(x, cy, 'main');
      if (!isTileInAnyRanchArea(x, cy + 1)) carveRanchRoad(x, cy + 1, 'main');
    }
    // 2. Upper West Meadow Lane (between Row 1 & Row 2: ty -23..-22, tx: -28..16)
    for (let x = -28; x <= 16; x++) {
      if (!isTileInAnyRanchArea(x, -23)) carveRanchRoad(x, -23, 'trail');
      if (!isTileInAnyRanchArea(x, -22)) carveRanchRoad(x, -22, 'trail');
    }
    // 3. South West Meadow Lane (between Row 3 & Row 4: ty 2..3, tx: -28..14)
    for (let x = -28; x <= 14; x++) {
      if (!isTileInAnyRanchArea(x, 2)) carveRanchRoad(x, 2, 'trail');
      if (!isTileInAnyRanchArea(x, 3)) carveRanchRoad(x, 3, 'trail');
    }
    // 4. Town West Poultry Village Connector (tx: -28..9, ty: 15..16)
    for (let x = -28; x <= 9; x++) {
      if (!isTileInAnyRanchArea(x, 15)) carveRanchRoad(x, 15, 'trail');
      if (!isTileInAnyRanchArea(x, 16)) carveRanchRoad(x, 16, 'trail');
    }
    // 5. North-South Scenic Lanes strictly inside inter-plot corridors (zero plot cuts)
    for (let y = -38; y <= -8; y++) {
      if (!isTileInAnyRanchArea(-13, y)) carveRanchRoad(-13, y, 'trail');
      if (!isTileInAnyRanchArea(-12, y)) carveRanchRoad(-12, y, 'trail');
      if (!isTileInAnyRanchArea(3, y)) carveRanchRoad(3, y, 'trail');
      if (!isTileInAnyRanchArea(4, y)) carveRanchRoad(4, y, 'trail');
    }
    for (let y = -8; y <= 3; y++) {
      if (!isTileInAnyRanchArea(-13, y)) carveRanchRoad(-13, y, 'trail');
      if (!isTileInAnyRanchArea(-12, y)) carveRanchRoad(-12, y, 'trail');
      if (!isTileInAnyRanchArea(1, y)) carveRanchRoad(1, y, 'trail');
      if (!isTileInAnyRanchArea(2, y)) carveRanchRoad(2, y, 'trail');
    }
    for (let y = 2; y <= 16; y++) {
      if (!isTileInAnyRanchArea(-16, y)) carveRanchRoad(-16, y, 'trail');
      if (!isTileInAnyRanchArea(-15, y)) carveRanchRoad(-15, y, 'trail');
      if (!isTileInAnyRanchArea(-2, y)) carveRanchRoad(-2, y, 'trail');
      if (!isTileInAnyRanchArea(-1, y)) carveRanchRoad(-1, y, 'trail');
    }
    for (let y = 16; y <= 26; y++) {
      if (!isTileInAnyRanchArea(-19, y)) carveRanchRoad(-19, y, 'trail');
      if (!isTileInAnyRanchArea(-18, y)) carveRanchRoad(-18, y, 'trail');
      if (!isTileInAnyRanchArea(-5, y)) carveRanchRoad(-5, y, 'trail');
      if (!isTileInAnyRanchArea(-4, y)) carveRanchRoad(-4, y, 'trail');
    }
    // 6. Clean entry spurs from every new expansion plot entryTile to the nearest lane/road
    for (const area of RANCH_EXPANSION_AREAS) {
      const [ex, ey] = area.entryTile;
      const targetY =
        ey <= -24 ? -22 : ey <= -13 ? -10 : ey <= -7 ? -10 : ey <= 4 ? 3 : 16;
      const step = targetY >= ey ? 1 : -1;
      for (let y = ey; step > 0 ? y <= targetY : y >= targetY; y += step) {
        if (!isTileInAnyRanchArea(ex, y) || y === ey) carveRanchRoad(ex, y, 'trail');
        if (!isTileInAnyRanchArea(ex + 1, y)) carveRanchRoad(ex + 1, y, 'trail');
      }
    }
  }

  /**
   * Determine current zone given tile coordinates
   */
  public getZoneAt(tx: number, ty: number): ZoneDefinition {
    for (const zone of ZONES) {
      if (tx >= zone.minX && tx <= zone.maxX && ty >= zone.minY && ty <= zone.maxY) {
        return zone;
      }
    }
    return ZONES[ZONES.length - 1];
  }

  /**
   * Check if tile is in bounds (tx: minX..maxX, ty: minY..maxY)
   */
  public isTileInBounds(tx: number, ty: number): boolean {
    return tx >= this.minX && tx <= this.maxX && ty >= this.minY && ty <= this.maxY;
  }

  /**
   * Check if a tile can be walked onto
   */
  public isWalkable(tx: number, ty: number): boolean {
    if (!this.isTileInBounds(tx, ty)) return false;
    return !this.hasCollision(tx, ty);
  }

  /**
   * Clamp coordinates to map bounds and find the nearest safe walkable dry/bridge tile
   */
  public findNearestWalkableTile(
    rawX: number,
    rawY: number,
    maxRadius = 24
  ): { tileX: number; tileY: number; snapped: boolean } {
    const safeX = Number.isFinite(rawX)
      ? Math.max(this.minX, Math.min(this.maxX, Math.round(rawX)))
      : 30;
    const safeY = Number.isFinite(rawY)
      ? Math.max(this.minY, Math.min(this.maxY, Math.round(rawY)))
      : 30;

    if (this.isWalkable(safeX, safeY)) {
      return { tileX: safeX, tileY: safeY, snapped: false };
    }

    for (let radius = 1; radius <= maxRadius; radius++) {
      let bestTile: { tileX: number; tileY: number; dist: number } | null = null;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
          const cx = safeX + dx;
          const cy = safeY + dy;
          if (!this.isWalkable(cx, cy)) continue;
          const dist = Math.hypot(cx - rawX, cy - rawY);
          if (!bestTile || dist < bestTile.dist) {
            bestTile = { tileX: cx, tileY: cy, dist };
          }
        }
      }
      if (bestTile) {
        return { tileX: bestTile.tileX, tileY: bestTile.tileY, snapped: true };
      }
    }

    return { tileX: 30, tileY: 30, snapped: true };
  }

  /**
   * Mark collision for solid objects or buildings
   */
  public setCollision(tx: number, ty: number, solid: boolean): void {
    if (this.isTileInBounds(tx, ty)) {
      this.collisionMap[ty - this.minY][tx - this.minX] = solid;
    }
  }

  /**
   * Mark a tile as a protected world prop (e.g., scarecrow, hay bale, town prop)
   */
  public setProtectedProp(tx: number, ty: number, isProtected = true): void {
    const key = `${tx}_${ty}`;
    if (isProtected) {
      this.protectedPropTiles.add(key);
    } else {
      this.protectedPropTiles.delete(key);
    }
  }

  /**
   * Validate whether a single tile belongs to the designated Buildable Zone (Homestead District)
   * and is not a protected road, water, cliff, farmland, town center, or world prop.
   */
  public isTileInBuildableZone(tx: number, ty: number): { allowed: boolean; reason?: string } {
    if (!this.isTileInBounds(tx, ty)) {
      return { allowed: false, reason: 'မြေပုံနယ်နိမိတ်ပြင်ပ ဖြစ်နေပါသည် (Out of bounds)' };
    }

    if (
      tx >= TOWN_PROTECTED_BOUNDS.minX &&
      tx <= TOWN_PROTECTED_BOUNDS.maxX &&
      ty >= TOWN_PROTECTED_BOUNDS.minY &&
      ty <= TOWN_PROTECTED_BOUNDS.maxY
    ) {
      return { allowed: false, reason: 'မြို့လယ်ရွာနှင့် အများပြည်သူနေရာတွင် ဆောက်လုပ်ခွင့်မရှိပါ' };
    }

    if (isTileInNaturePark(tx, ty)) {
      return {
        allowed: false,
        reason: 'တောင်ဘက် သဘာဝဥယျာဉ် (South Nature Park) အများပြည်သူနေရာတွင် ဆောက်လုပ်ခွင့်မရှိပါ',
      };
    }

    if (
      tx < BUILDABLE_ZONE_BOUNDS.minX ||
      tx > BUILDABLE_ZONE_BOUNDS.maxX ||
      ty < BUILDABLE_ZONE_BOUNDS.minY ||
      ty > BUILDABLE_ZONE_BOUNDS.maxY
    ) {
      return {
        allowed: false,
        reason: 'အခြေချရပ်ကွက် (Homestead District: X 40-114, Y 40-114) အတွင်း၌သာ ဆောက်လုပ်နိုင်ပါသည်',
      };
    }

    const tile = this.getTile(tx, ty);
    if (tile === 'water' || tile === 'bridge' || tile === 'cliff') {
      return { allowed: false, reason: 'ရေပြင်၊ တံတား (သို့) ကျောက်ဆောင်ပေါ်တွင် ဆောက်လုပ်၍မရပါ' };
    }
    if (tile === 'dirt') {
      return { allowed: false, reason: 'လမ်းမပေါ်တွင် ဆောက်လုပ်၍မရပါ (မြေကွက်လွတ်ပေါ်တွင် ဆောက်ပါ)' };
    }
    if (tile === 'farmland') {
      return { allowed: false, reason: 'စိုက်ပျိုးမြေကွက်ပေါ်တွင် ဆောက်လုပ်၍မရပါ' };
    }
    if (this.protectedPropTiles.has(`${tx}_${ty}`)) {
      return { allowed: false, reason: 'ရွာပိုင်ပစ္စည်းများ ရှိနေသောနေရာတွင် ဆောက်လုပ်၍မရပါ' };
    }

    return { allowed: true };
  }
}
