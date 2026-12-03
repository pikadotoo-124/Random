/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BUILDABLE_ZONE_BOUNDS,
  FARM_PLOTS,
  ITEMS,
  LOWER_FOREST_POND_CONFIG,
  MUSHROOM_CATALOG,
  SCENIC_FISHING_PIERS,
  TOWN_PROTECTED_BOUNDS,
  ZONE_SIGNPOSTS,
} from '../../src/game/constants';
import {
  InventorySlot,
  ItemId,
  NightMushroomNodeSnapshot,
  PlacedBuilding,
  ResourceNode,
  WildlifeAreaId,
  WildlifeKind,
  WildlifeStateSnapshot,
  WorldClockSnapshot,
} from '../../src/game/types';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { hasItemInSlots } from '../economy/inventoryAuthority';

export const MIRROR_LAKE_CROC_CAP = 15;
export const LOWER_FOREST_POND_CROC_CAP = 6;
export const BOAR_POPULATION_CAP = 7;
export const LEOPARD_POPULATION_CAP = 4;

export const CROCODILE_RESPAWN_MS = 13_000;
export const BOAR_RESPAWN_MS = 18_000;
export const LEOPARD_RESPAWN_MS = 22_000;

export const WILDLIFE_ATTACK_RANGE = 2.85;
export const MUSHROOM_HARVEST_RANGE = 2.4;
export const ATTACK_COOLDOWN_MS = 420;

interface InternalWildlifeEntity extends WildlifeStateSnapshot {
  nextMoveAt: number;
  lastDamagedAt: number;
  lastAttackAt: number;
  fleeUntil: number;
  speedTilesPerSec: number;
}

interface InternalMushroomNode extends NightMushroomNodeSnapshot {
  respawnSeconds: number;
}

export interface WildlifeAttackResult {
  ok: boolean;
  wildlifeId: string;
  kind?: WildlifeKind;
  damage: number;
  hp: number;
  maxHp: number;
  killed: boolean;
  dropItem?: ItemId;
  dropQty?: number;
  respawnAt?: number;
  resisted?: boolean;
  warning?: string;
  code?: string;
  reason?: string;
  updated?: WildlifeStateSnapshot;
}

export interface MushroomHarvestResult {
  ok: boolean;
  nodeId: string;
  itemId?: ItemId;
  quantity?: number;
  respawnAt?: number;
  code?: string;
  reason?: string;
  node?: NightMushroomNodeSnapshot;
}

function deterministicHash(x: number, y: number, salt: number): number {
  let h = (x * 374761393 + y * 668265263 + salt * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return (h ^ (h >> 16)) >>> 0;
}

export class WildlifeAuthority {
  private mapSystem: MapSystem;
  private resourceNodes: ResourceNode[];
  private wildlife: InternalWildlifeEntity[] = [];
  private nightMushrooms: InternalMushroomNode[] = [];
  private playerAttackTimestamps = new Map<string, number>();

  private pierAndApproachTiles = new Set<string>();
  private fishSpotTiles = new Set<string>();
  private resourceOccupiedTiles = new Set<string>();
  private lastClockNight: boolean | null = null;
  private lastTickAt = 0;

  constructor(mapSystem: MapSystem, resourceNodes: ResourceNode[]) {
    this.mapSystem = mapSystem;
    this.resourceNodes = resourceNodes;

    for (const pier of SCENIC_FISHING_PIERS) {
      for (const [px, py] of [...pier.approachTrailTiles, ...pier.deckTiles]) {
        this.pierAndApproachTiles.add(`${px}_${py}`);
      }
      for (const [fx, fy] of pier.fishSpots) {
        this.fishSpotTiles.add(`${fx}_${fy}`);
      }
    }
    for (const n of resourceNodes) {
      this.resourceOccupiedTiles.add(`${n.tileX}_${n.tileY}`);
      if (n.type === 'lake_fish') {
        this.fishSpotTiles.add(`${n.tileX}_${n.tileY}`);
      }
    }

    this.generateInitialWildlife();
    this.generateNightMushrooms();
  }

  private isProtectedCivilianTile(tx: number, ty: number): boolean {
    if (!this.mapSystem.isTileInBounds(tx, ty)) return true;

    // Town Center (10..39, 20..40)
    if (
      tx >= TOWN_PROTECTED_BOUNDS.minX - 1 &&
      tx <= TOWN_PROTECTED_BOUNDS.maxX + 1 &&
      ty >= TOWN_PROTECTED_BOUNDS.minY - 1 &&
      ty <= TOWN_PROTECTED_BOUNDS.maxY + 1
    ) {
      return true;
    }

    // Homestead District (40..114, 40..114)
    if (
      tx >= BUILDABLE_ZONE_BOUNDS.minX &&
      tx <= BUILDABLE_ZONE_BOUNDS.maxX &&
      ty >= BUILDABLE_ZONE_BOUNDS.minY &&
      ty <= BUILDABLE_ZONE_BOUNDS.maxY
    ) {
      return true;
    }

    // Farm Plots + 1-tile walkway rim
    for (const p of FARM_PLOTS) {
      if (
        tx >= p.bounds.minX - 1 &&
        tx <= p.bounds.maxX + 1 &&
        ty >= p.bounds.minY - 1 &&
        ty <= p.bounds.maxY + 1
      ) {
        return true;
      }
    }

    // Roads, bridges, cobble, piers, fishing spots, signposts
    const tile = this.mapSystem.getTile(tx, ty);
    if (tile === 'dirt' || tile === 'cobble' || tile === 'bridge' || tile === 'farmland' || tile === 'cliff') {
      return true;
    }
    if (this.mapSystem.getRoadTier(tx, ty) !== 'none') return true;
    if (this.pierAndApproachTiles.has(`${tx}_${ty}`)) return true;
    if (this.fishSpotTiles.has(`${tx}_${ty}`)) return true;
    if (this.mapSystem.protectedPropTiles.has(`${tx}_${ty}`)) return true;
    if (ZONE_SIGNPOSTS.some((s) => Math.hypot(s.tileX - tx, s.tileY - ty) <= 1.8)) return true;

    return false;
  }

  private isNearFishingPierOrFishSpot(tx: number, ty: number, minBuffer = 2.0): boolean {
    for (const pier of SCENIC_FISHING_PIERS) {
      for (const [dx, dy] of pier.deckTiles) {
        if (Math.hypot(tx - dx, ty - dy) <= minBuffer) return true;
      }
      for (const [ax, ay] of pier.approachTrailTiles) {
        if (Math.hypot(tx - ax, ty - ay) <= 1.5) return true;
      }
      for (const [fx, fy] of pier.fishSpots) {
        if (Math.hypot(tx - fx, ty - fy) <= 1.8) return true;
      }
    }
    for (const n of this.resourceNodes) {
      if (n.type === 'lake_fish' && Math.hypot(tx - n.tileX, ty - n.tileY) <= 1.8) {
        return true;
      }
    }
    return false;
  }

  private isInLowerForestPondRegion(tx: number, ty: number): boolean {
    return (
      tx >= LOWER_FOREST_POND_CONFIG.centerX - 9 &&
      tx <= LOWER_FOREST_POND_CONFIG.centerX + 9 &&
      ty >= LOWER_FOREST_POND_CONFIG.centerY - 7 &&
      ty <= LOWER_FOREST_POND_CONFIG.centerY + 7
    );
  }

  private isInMirrorLakeRegion(tx: number, ty: number): boolean {
    return tx >= -18 && tx <= 35 && ty >= 48 && ty <= 77;
  }

  private isValidCrocodileTile(
    tx: number,
    ty: number,
    areaId: 'mirror_lake' | 'lower_forest_pond',
    allowSandRim = true
  ): boolean {
    if (this.isProtectedCivilianTile(tx, ty)) return false;
    if (this.isNearFishingPierOrFishSpot(tx, ty, 2.2)) return false;
    if (this.mapSystem.isSilverbrookRiverTile(tx, ty)) return false;

    if (areaId === 'mirror_lake' && !this.isInMirrorLakeRegion(tx, ty)) return false;
    if (areaId === 'lower_forest_pond' && !this.isInLowerForestPondRegion(tx, ty)) return false;

    // Never touch the footpath leading to Lower Forest Pond (x >= 18, y === 98)
    if (areaId === 'lower_forest_pond' && tx >= 18 && Math.abs(ty - 98) <= 1) {
      return false;
    }

    const tile = this.mapSystem.getTile(tx, ty);
    if (tile === 'water') {
      // Prefer shallow/mid water near shore or open basin so crocodiles look natural and huntable from shore
      return this.mapSystem.getWaterDepth(tx, ty) <= 0.96;
    }
    if (allowSandRim && tile === 'sand') {
      // Only sand rim directly bordering water, keeping shore trails unblocked
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (this.mapSystem.getTile(tx + dx, ty + dy) === 'water') {
            return true;
          }
        }
      }
    }
    return false;
  }

  private isValidLandWildlifeTile(tx: number, ty: number): boolean {
    if (this.isProtectedCivilianTile(tx, ty)) return false;
    if (this.mapSystem.hasCollision(tx, ty)) return false;
    if (this.mapSystem.getTile(tx, ty) !== 'grass') return false;
    if (this.resourceOccupiedTiles.has(`${tx}_${ty}`)) return false;

    // Keep 1-tile buffer away from water/cliff/roads so wildlife doesn't jam corridors
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (!this.mapSystem.isTileInBounds(nx, ny)) return false;
        const nt = this.mapSystem.getTile(nx, ny);
        if (nt === 'water' || nt === 'cliff' || nt === 'bridge') return false;
      }
    }
    return true;
  }

  private generateInitialWildlife(): void {
    this.wildlife = [];

    // 1. Mirror Lake Crocodiles (up to 15)
    const mirrorCandidates: Array<{ x: number; y: number; score: number }> = [];
    for (let ty = 49; ty <= 76; ty++) {
      for (let tx = -17; tx <= 34; tx++) {
        if (!this.isValidCrocodileTile(tx, ty, 'mirror_lake', true)) continue;
        const isWater = this.mapSystem.getTile(tx, ty) === 'water';
        const depth = this.mapSystem.getWaterDepth(tx, ty);
        // Prefer shallow water edges (depth 0.12..0.55) so spear hunters on shore can engage fairly
        const score = (isWater ? (depth <= 0.55 ? 100 : 60) : 75) + (deterministicHash(tx, ty, 911) % 37);
        mirrorCandidates.push({ x: tx, y: ty, score });
      }
    }
    mirrorCandidates.sort((a, b) => b.score - a.score);

    let mirrorCount = 0;
    for (const c of mirrorCandidates) {
      if (mirrorCount >= MIRROR_LAKE_CROC_CAP) break;
      const tooClose = this.wildlife.some(
        (w) => w.areaId === 'mirror_lake' && Math.hypot(w.tileX - c.x, w.tileY - c.y) < 3.4
      );
      if (tooClose) continue;

      const tile = this.mapSystem.getTile(c.x, c.y);
      const inWater = tile === 'water';
      mirrorCount++;
      this.wildlife.push({
        id: `wild_croc_mirror_${mirrorCount}`,
        kind: 'crocodile',
        areaId: 'mirror_lake',
        tileX: c.x,
        tileY: c.y,
        homeTileX: c.x,
        homeTileY: c.y,
        facing: c.x % 2 === 0 ? 'left' : 'right',
        mode: inWater ? 'swim' : 'rest',
        hp: 100,
        maxHp: 100,
        alive: true,
        inWater,
        nextMoveAt: 0,
        lastDamagedAt: 0,
        lastAttackAt: 0,
        fleeUntil: 0,
        speedTilesPerSec: 1.55,
      });
    }

    // 2. Lower Forest Pond Crocodiles (~6)
    const pondCandidates: Array<{ x: number; y: number; score: number }> = [];
    for (let ty = 92; ty <= 105; ty++) {
      for (let tx = 3; tx <= 18; tx++) {
        if (!this.isValidCrocodileTile(tx, ty, 'lower_forest_pond', true)) continue;
        const isWater = this.mapSystem.getTile(tx, ty) === 'water';
        const score = (isWater ? 90 : 70) + (deterministicHash(tx, ty, 977) % 31);
        pondCandidates.push({ x: tx, y: ty, score });
      }
    }
    pondCandidates.sort((a, b) => b.score - a.score);

    let pondCount = 0;
    for (const c of pondCandidates) {
      if (pondCount >= LOWER_FOREST_POND_CROC_CAP) break;
      const tooClose = this.wildlife.some(
        (w) => w.areaId === 'lower_forest_pond' && Math.hypot(w.tileX - c.x, w.tileY - c.y) < 2.2
      );
      if (tooClose) continue;

      const inWater = this.mapSystem.getTile(c.x, c.y) === 'water';
      pondCount++;
      this.wildlife.push({
        id: `wild_croc_pond_${pondCount}`,
        kind: 'crocodile',
        areaId: 'lower_forest_pond',
        tileX: c.x,
        tileY: c.y,
        homeTileX: c.x,
        homeTileY: c.y,
        facing: c.x >= LOWER_FOREST_POND_CONFIG.centerX ? 'left' : 'right',
        mode: inWater ? 'swim' : 'rest',
        hp: 100,
        maxHp: 100,
        alive: true,
        inWater,
        nextMoveAt: 0,
        lastDamagedAt: 0,
        lastAttackAt: 0,
        fleeUntil: 0,
        speedTilesPerSec: 1.55,
      });
    }

    // 3. Wild Boars (~7) across Whispering Forest & Lower Woodland
    const boarPreferred: Array<[number, number]> = [
      [46, 20],
      [56, 28],
      [68, 20],
      [74, 34],
      [96, 24],
      [22, 88],
      [-10, 44],
    ];
    let boarCount = 0;
    for (const [bx, by] of boarPreferred) {
      if (boarCount >= BOAR_POPULATION_CAP) break;
      const spot = this.findNearestValidLandTile(bx, by, 7);
      if (!spot) continue;
      if (this.wildlife.some((w) => Math.hypot(w.tileX - spot.x, w.tileY - spot.y) < 4)) continue;
      boarCount++;
      this.wildlife.push({
        id: `wild_boar_${boarCount}`,
        kind: 'boar',
        areaId: 'whispering_forest',
        tileX: spot.x,
        tileY: spot.y,
        homeTileX: spot.x,
        homeTileY: spot.y,
        facing: boarCount % 2 === 0 ? 'right' : 'left',
        mode: 'patrol',
        hp: 60,
        maxHp: 60,
        alive: true,
        inWater: false,
        nextMoveAt: 0,
        lastDamagedAt: 0,
        lastAttackAt: 0,
        fleeUntil: 0,
        speedTilesPerSec: 2.0,
      });
    }

    // 4. Leopards (~4) in Deep Forest & Northern Mountain Foothills
    const leopardPreferred: Array<[number, number]> = [
      [52, 10],
      [82, 11],
      [104, 15],
      [-18, 20],
    ];
    let leopardCount = 0;
    for (const [lx, ly] of leopardPreferred) {
      if (leopardCount >= LEOPARD_POPULATION_CAP) break;
      const spot = this.findNearestValidLandTile(lx, ly, 8);
      if (!spot) continue;
      if (this.wildlife.some((w) => Math.hypot(w.tileX - spot.x, w.tileY - spot.y) < 5)) continue;
      leopardCount++;
      this.wildlife.push({
        id: `wild_leopard_${leopardCount}`,
        kind: 'leopard',
        areaId: 'deep_forest_mountain',
        tileX: spot.x,
        tileY: spot.y,
        homeTileX: spot.x,
        homeTileY: spot.y,
        facing: leopardCount % 2 === 0 ? 'left' : 'right',
        mode: 'patrol',
        hp: 80,
        maxHp: 80,
        alive: true,
        inWater: false,
        nextMoveAt: 0,
        lastDamagedAt: 0,
        lastAttackAt: 0,
        fleeUntil: 0,
        speedTilesPerSec: 2.35,
      });
    }
  }

  private findNearestValidLandTile(cx: number, cy: number, maxR = 6): { x: number; y: number } | null {
    if (this.isValidLandWildlifeTile(cx, cy)) return { x: cx, y: cy };
    for (let r = 1; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const tx = cx + dx;
          const ty = cy + dy;
          if (this.isValidLandWildlifeTile(tx, ty)) return { x: tx, y: ty };
        }
      }
    }
    return null;
  }

  private generateNightMushrooms(): void {
    this.nightMushrooms = [];
    const entry = MUSHROOM_CATALOG[0];
    if (!entry) return;

    const forestTrees = this.resourceNodes.filter(
      (n) =>
        n.type === 'tree' &&
        ((n.tileX >= 40 && n.tileX <= 112 && n.tileY >= 8 && n.tileY <= 44) ||
          (n.tileX >= -26 && n.tileX <= 34 && n.tileY >= 80 && n.tileY <= 106))
    );

    const candidates: Array<{ x: number; y: number; score: number }> = [];
    const offsets: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
    ];
    const seen = new Set<string>();

    for (const tree of forestTrees) {
      for (const [ox, oy] of offsets) {
        const tx = tree.tileX + ox;
        const ty = tree.tileY + oy;
        const key = `${tx}_${ty}`;
        if (seen.has(key)) continue;
        seen.add(key);

        if (this.isProtectedCivilianTile(tx, ty)) continue;
        if (this.mapSystem.hasCollision(tx, ty)) continue;
        if (this.mapSystem.getTile(tx, ty) !== 'grass') continue;
        if (this.resourceOccupiedTiles.has(key)) continue;

        const score = deterministicHash(tx, ty, 1301) % 1000;
        candidates.push({ x: tx, y: ty, score });
      }
    }

    candidates.sort((a, b) => b.score - a.score);

    let count = 0;
    for (const c of candidates) {
      if (count >= entry.maxActiveNodes) break;
      if (this.nightMushrooms.some((m) => Math.hypot(m.tileX - c.x, m.tileY - c.y) < 5.5)) {
        continue;
      }
      count++;
      this.nightMushrooms.push({
        id: `mush_${entry.id}_${count}`,
        itemId: entry.id,
        tileX: c.x,
        tileY: c.y,
        active: false,
        respawnSeconds: entry.respawnSeconds,
      });
    }
  }

  public getWildlifeSnapshot(): WildlifeStateSnapshot[] {
    return this.wildlife.map((w) => ({
      id: w.id,
      kind: w.kind,
      areaId: w.areaId,
      tileX: Math.round(w.tileX * 100) / 100,
      tileY: Math.round(w.tileY * 100) / 100,
      homeTileX: w.homeTileX,
      homeTileY: w.homeTileY,
      facing: w.facing,
      mode: w.mode,
      hp: w.hp,
      maxHp: w.maxHp,
      alive: w.alive,
      inWater: w.inWater,
      ...(w.respawnAt ? { respawnAt: w.respawnAt } : {}),
      ...(w.aggroTargetUid ? { aggroTargetUid: w.aggroTargetUid } : {}),
    }));
  }

  public getNightMushroomsSnapshot(): NightMushroomNodeSnapshot[] {
    return this.nightMushrooms.map((m) => ({
      id: m.id,
      itemId: m.itemId,
      tileX: m.tileX,
      tileY: m.tileY,
      active: m.active,
      ...(m.respawnAt ? { respawnAt: m.respawnAt } : {}),
    }));
  }

  public getActiveCountsByArea(): Record<WildlifeAreaId, number> {
    const counts: Record<WildlifeAreaId, number> = {
      mirror_lake: 0,
      lower_forest_pond: 0,
      whispering_forest: 0,
      deep_forest_mountain: 0,
    };
    for (const w of this.wildlife) {
      if (w.alive) counts[w.areaId] = (counts[w.areaId] || 0) + 1;
    }
    return counts;
  }

  /**
   * Advances wildlife AI, respawns (including 13,000 ms crocodile respawn),
   * and night-only mushroom activation/dawn-despawn.
   */
  public tick(
    nowMs: number,
    clock: WorldClockSnapshot,
    players: Array<{ uid: string; x: number; y: number }>,
    _placedBuildings: PlacedBuilding[] = []
  ): {
    wildlifeUpdated: boolean;
    mushroomsUpdated: boolean;
  } {
    const dtSec = this.lastTickAt > 0 ? Math.min(2.0, Math.max(0.05, (nowMs - this.lastTickAt) / 1000)) : 1.0;
    this.lastTickAt = nowMs;

    let wildlifeUpdated = false;
    let mushroomsUpdated = false;

    // 1. Night-only mushroom spawn/despawn cycle
    const isNight = Boolean(clock.isNight);
    if (this.lastClockNight !== isNight) {
      this.lastClockNight = isNight;
      for (const m of this.nightMushrooms) {
        if (!isNight) {
          if (m.active) {
            m.active = false;
            mushroomsUpdated = true;
          }
        } else if (!m.respawnAt || m.respawnAt <= nowMs) {
          if (!m.active) {
            m.active = true;
            m.respawnAt = undefined;
            mushroomsUpdated = true;
          }
        }
      }
    } else if (isNight) {
      for (const m of this.nightMushrooms) {
        if (!m.active && (!m.respawnAt || m.respawnAt <= nowMs)) {
          m.active = true;
          m.respawnAt = undefined;
          mushroomsUpdated = true;
        }
      }
    }

    // 2. Wildlife respawns & lightweight AI
    for (const w of this.wildlife) {
      if (!w.alive) {
        if (w.respawnAt && w.respawnAt <= nowMs) {
          // Enforce strict per-area caps
          if (w.areaId === 'mirror_lake') {
            const activeMirror = this.wildlife.filter((x) => x.areaId === 'mirror_lake' && x.alive).length;
            if (activeMirror >= MIRROR_LAKE_CROC_CAP) continue;
          } else if (w.areaId === 'lower_forest_pond') {
            const activePond = this.wildlife.filter((x) => x.areaId === 'lower_forest_pond' && x.alive).length;
            if (activePond >= LOWER_FOREST_POND_CROC_CAP) continue;
          }

          // Never pop directly onto a standing player
          const playerOnHome = players.some((p) => Math.hypot(p.x - w.homeTileX, p.y - w.homeTileY) < 1.5);
          if (playerOnHome) {
            w.respawnAt = nowMs + 1500;
            continue;
          }

          w.tileX = w.homeTileX;
          w.tileY = w.homeTileY;
          w.hp = w.maxHp;
          w.alive = true;
          w.respawnAt = undefined;
          w.aggroTargetUid = undefined;
          w.fleeUntil = 0;
          w.inWater = this.mapSystem.getTile(Math.round(w.tileX), Math.round(w.tileY)) === 'water';
          w.mode = w.kind === 'crocodile' ? (w.inWater ? 'swim' : 'rest') : 'patrol';
          wildlifeUpdated = true;
        }
        continue;
      }

      // Gentle out-of-combat HP recovery after 15s unengaged
      if (w.hp < w.maxHp && w.lastDamagedAt > 0 && nowMs - w.lastDamagedAt > 15_000) {
        w.hp = w.maxHp;
        wildlifeUpdated = true;
      }

      // Skip movement simulation when no players are online
      if (players.length === 0) continue;

      // Check nearby players for short-range aggro/flee
      let nearestPlayer: { uid: string; x: number; y: number; dist: number } | null = null;
      for (const p of players) {
        const d = Math.hypot(p.x - w.tileX, p.y - w.tileY);
        if (!nearestPlayer || d < nearestPlayer.dist) {
          nearestPlayer = { uid: p.uid, x: p.x, y: p.y, dist: d };
        }
      }

      const aggroRadius = w.kind === 'leopard' ? 3.1 : w.kind === 'crocodile' ? 2.6 : 0;
      const leashRadius = w.kind === 'leopard' ? 6.5 : 5.2;
      const distFromHome = Math.hypot(w.tileX - w.homeTileX, w.tileY - w.homeTileY);

      if (w.kind === 'boar' && w.fleeUntil > nowMs && nearestPlayer && nearestPlayer.dist < 5.5) {
        w.mode = 'flee';
        w.aggroTargetUid = undefined;
        const dx = w.tileX - nearestPlayer.x;
        const dy = w.tileY - nearestPlayer.y;
        const len = Math.hypot(dx, dy) || 1;
        this.tryStepWildlife(w, w.tileX + (dx / len) * w.speedTilesPerSec * dtSec, w.tileY + (dy / len) * w.speedTilesPerSec * dtSec);
        wildlifeUpdated = true;
        continue;
      }

      if (
        aggroRadius > 0 &&
        nearestPlayer &&
        nearestPlayer.dist <= aggroRadius &&
        distFromHome <= leashRadius
      ) {
        w.mode = 'aggro';
        w.aggroTargetUid = nearestPlayer.uid;
        if (nearestPlayer.dist > 1.15) {
          const dx = nearestPlayer.x - w.tileX;
          const dy = nearestPlayer.y - w.tileY;
          const len = Math.hypot(dx, dy) || 1;
          this.tryStepWildlife(
            w,
            w.tileX + (dx / len) * w.speedTilesPerSec * 0.9 * dtSec,
            w.tileY + (dy / len) * w.speedTilesPerSec * 0.9 * dtSec
          );
        } else {
          w.facing = nearestPlayer.x >= w.tileX ? 'right' : 'left';
        }
        wildlifeUpdated = true;
        continue;
      }

      if (w.aggroTargetUid) {
        w.aggroTargetUid = undefined;
        wildlifeUpdated = true;
      }

      if (nowMs >= w.nextMoveAt) {
        w.nextMoveAt = nowMs + 1800 + (deterministicHash(Math.round(w.tileX * 10), Math.round(w.tileY * 10), Math.floor(nowMs / 1000)) % 2200);
        if (distFromHome > 3.2) {
          // Wander smoothly back toward home anchor
          const dx = w.homeTileX - w.tileX;
          const dy = w.homeTileY - w.tileY;
          const len = Math.hypot(dx, dy) || 1;
          this.tryStepWildlife(w, w.tileX + (dx / len) * 0.95, w.tileY + (dy / len) * 0.95);
        } else {
          const seed = deterministicHash(w.homeTileX, w.homeTileY, Math.floor(nowMs / 1500));
          if (w.kind === 'crocodile' && seed % 4 === 0) {
            w.mode = w.inWater ? 'swim' : 'rest';
          } else {
            const angle = ((seed % 360) * Math.PI) / 180;
            this.tryStepWildlife(w, w.tileX + Math.cos(angle) * 0.95, w.tileY + Math.sin(angle) * 0.95);
          }
        }
        wildlifeUpdated = true;
      }
    }

    return { wildlifeUpdated, mushroomsUpdated };
  }

  private tryStepWildlife(w: InternalWildlifeEntity, targetX: number, targetY: number): boolean {
    const rtx = Math.round(targetX);
    const rty = Math.round(targetY);

    let valid = false;
    if (w.kind === 'crocodile') {
      const area = w.areaId === 'lower_forest_pond' ? 'lower_forest_pond' : 'mirror_lake';
      valid = this.isValidCrocodileTile(rtx, rty, area, true);
    } else {
      valid = this.isValidLandWildlifeTile(rtx, rty);
    }

    if (!valid) return false;
    if (Math.hypot(targetX - w.homeTileX, targetY - w.homeTileY) > (w.kind === 'leopard' ? 6.5 : 5.5)) {
      return false;
    }

    if (Math.abs(targetX - w.tileX) > 0.03) {
      w.facing = targetX >= w.tileX ? 'right' : 'left';
    }
    w.tileX = Math.round(targetX * 100) / 100;
    w.tileY = Math.round(targetY * 100) / 100;
    w.inWater = this.mapSystem.getTile(rtx, rty) === 'water';
    if (w.kind === 'crocodile') {
      w.mode = w.inWater ? 'swim' : 'rest';
    } else if (w.mode !== 'flee' && w.mode !== 'aggro') {
      w.mode = 'patrol';
    }
    return true;
  }

  /**
   * Authoritatively processes a player hunting attack against a wildlife entity.
   * Crocodiles resist starter tools (`axe_basic`, `pickaxe_basic`, `scythe_basic`) cleanly
   * and require `hunting_spear`.
   */
  public processAttack(params: {
    uid: string;
    wildlifeId: string;
    weaponItemId?: string;
    playerX: number;
    playerY: number;
    inventorySlots: InventorySlot[];
    nowMs?: number;
  }): WildlifeAttackResult {
    const nowMs = params.nowMs ?? Date.now();
    const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
    const wildlifeId = typeof params.wildlifeId === 'string' ? params.wildlifeId.trim() : '';

    const target = this.wildlife.find((w) => w.id === wildlifeId);
    if (!target) {
      return {
        ok: false,
        wildlifeId,
        damage: 0,
        hp: 0,
        maxHp: 0,
        killed: false,
        code: 'WILDLIFE_NOT_FOUND',
        reason: 'တောရိုင်းတိရစ္ဆာန် ရှာမတွေ့ပါ',
      };
    }

    if (!target.alive) {
      return {
        ok: false,
        wildlifeId,
        kind: target.kind,
        damage: 0,
        hp: 0,
        maxHp: target.maxHp,
        killed: false,
        code: 'ALREADY_DEFEATED',
        reason: 'ပြန်လည်ပေါ်ထွက်လာရန် ခဏစောင့်ပါ',
      };
    }

    const lastHit = this.playerAttackTimestamps.get(uid) ?? 0;
    if (nowMs - lastHit < ATTACK_COOLDOWN_MS) {
      return {
        ok: false,
        wildlifeId,
        kind: target.kind,
        damage: 0,
        hp: target.hp,
        maxHp: target.maxHp,
        killed: false,
        code: 'ATTACK_COOLDOWN',
        reason: 'တိုက်ခိုက်မှု မြန်ဆန်လွန်းနေပါသည်',
      };
    }

    const dist = Math.hypot(params.playerX - target.tileX, params.playerY - target.tileY);
    if (dist > WILDLIFE_ATTACK_RANGE) {
      return {
        ok: false,
        wildlifeId,
        kind: target.kind,
        damage: 0,
        hp: target.hp,
        maxHp: target.maxHp,
        killed: false,
        code: 'OUT_OF_RANGE',
        reason: 'ပိုမိုနီးကပ်စွာ သွားပြီးမှ တိုက်ခိုက်ပါ',
      };
    }

    this.playerAttackTimestamps.set(uid, nowMs);

    const hasSpearInBag = hasItemInSlots(params.inventorySlots, 'hunting_spear', 1);
    const requestedWeapon = typeof params.weaponItemId === 'string' ? params.weaponItemId.trim() : '';
    const usingSpear =
      hasSpearInBag && (!requestedWeapon || requestedWeapon === 'hunting_spear');

    let damage = 0;
    let resisted = false;
    let warning: string | undefined;

    if (target.kind === 'crocodile') {
      if (usingSpear) {
        damage = 34; // 3 hits vs 100 HP
      } else {
        // Starter tools cannot effectively kill crocodiles (5 resisted damage + cap floor at 15 HP)
        damage = 5;
        resisted = true;
        warning = '🐊 မိချောင်းကို အမဲလိုက်ရန် မိချောင်းထိုးလှံ (Hunting Spear) လိုအပ်သည်!';
      }
    } else if (target.kind === 'boar' || target.kind === 'leopard') {
      damage = usingSpear ? 40 : 25;
    }

    target.lastDamagedAt = nowMs;
    if (resisted) {
      target.hp = Math.max(15, target.hp - damage);
    } else {
      target.hp = Math.max(0, target.hp - damage);
    }

    if (target.kind === 'boar' && target.hp > 0) {
      target.fleeUntil = nowMs + 4000;
      target.mode = 'flee';
    } else if ((target.kind === 'crocodile' || target.kind === 'leopard') && target.hp > 0) {
      target.aggroTargetUid = uid;
      target.mode = 'aggro';
    }

    if (target.hp <= 0) {
      target.alive = false;
      target.mode = 'dead';
      target.aggroTargetUid = undefined;
      const respawnDelayMs =
        target.kind === 'crocodile'
          ? CROCODILE_RESPAWN_MS
          : target.kind === 'leopard'
          ? LEOPARD_RESPAWN_MS
          : BOAR_RESPAWN_MS;
      target.respawnAt = nowMs + respawnDelayMs;

      const dropItem: ItemId =
        target.kind === 'crocodile'
          ? 'crocodile_hide'
          : target.kind === 'leopard'
          ? 'leopard_meat'
          : 'boar_meat';

      return {
        ok: true,
        wildlifeId: target.id,
        kind: target.kind,
        damage,
        hp: 0,
        maxHp: target.maxHp,
        killed: true,
        dropItem,
        dropQty: 1,
        respawnAt: target.respawnAt,
        updated: this.toSnapshot(target),
      };
    }

    return {
      ok: true,
      wildlifeId: target.id,
      kind: target.kind,
      damage,
      hp: target.hp,
      maxHp: target.maxHp,
      killed: false,
      resisted,
      ...(warning ? { warning } : {}),
      updated: this.toSnapshot(target),
    };
  }

  /**
   * Authoritatively validates & harvests a Night-Only Mushroom node.
   */
  public processMushroomHarvest(params: {
    uid: string;
    nodeId: string;
    clock: WorldClockSnapshot;
    playerX: number;
    playerY: number;
    nowMs?: number;
    commitDepletion?: boolean;
  }): MushroomHarvestResult {
    const nowMs = params.nowMs ?? Date.now();
    const nodeId = typeof params.nodeId === 'string' ? params.nodeId.trim() : '';

    if (!params.clock.isNight) {
      return {
        ok: false,
        nodeId,
        code: 'NIGHT_ONLY',
        reason: '🌙 ညမှိုထူး (Night Mushroom) ကို ညအချိန်တွင်သာ ခူးဆွတ်နိုင်ပါသည်',
      };
    }

    const node = this.nightMushrooms.find((m) => m.id === nodeId);
    if (!node) {
      return {
        ok: false,
        nodeId,
        code: 'MUSHROOM_NOT_FOUND',
        reason: 'ညမှို ရှာမတွေ့ပါ',
      };
    }

    if (!node.active || (node.respawnAt && node.respawnAt > nowMs)) {
      return {
        ok: false,
        nodeId,
        code: 'ALREADY_HARVESTED',
        reason: 'ဤညမှိုကို ခူးဆွတ်ပြီးဖြစ်ပါသည်',
      };
    }

    const dist = Math.hypot(params.playerX - node.tileX, params.playerY - node.tileY);
    if (dist > MUSHROOM_HARVEST_RANGE) {
      return {
        ok: false,
        nodeId,
        code: 'OUT_OF_RANGE',
        reason: 'ညမှိုအနီးသို့ သွားပြီးမှ ခူးဆွတ်ပါ',
      };
    }

    const respawnAt = nowMs + node.respawnSeconds * 1000;
    if (params.commitDepletion !== false) {
      node.active = false;
      node.respawnAt = respawnAt;
    }

    return {
      ok: true,
      nodeId: node.id,
      itemId: node.itemId,
      quantity: 1,
      respawnAt,
      node: {
        id: node.id,
        itemId: node.itemId,
        tileX: node.tileX,
        tileY: node.tileY,
        active: node.active,
        ...(node.respawnAt ? { respawnAt: node.respawnAt } : {}),
      },
    };
  }

  public rollbackMushroomHarvest(nodeId: string): void {
    const node = this.nightMushrooms.find((m) => m.id === nodeId);
    if (node) {
      node.active = true;
      node.respawnAt = undefined;
    }
  }

  public rollbackKill(wildlifeId: string, restoreHp = 1): void {
    const target = this.wildlife.find((w) => w.id === wildlifeId);
    if (target) {
      target.alive = true;
      target.hp = Math.max(1, Math.min(target.maxHp, restoreHp));
      target.respawnAt = undefined;
      target.mode = target.kind === 'crocodile' ? (target.inWater ? 'swim' : 'rest') : 'patrol';
    }
  }

  private toSnapshot(w: InternalWildlifeEntity): WildlifeStateSnapshot {
    return {
      id: w.id,
      kind: w.kind,
      areaId: w.areaId,
      tileX: Math.round(w.tileX * 100) / 100,
      tileY: Math.round(w.tileY * 100) / 100,
      homeTileX: w.homeTileX,
      homeTileY: w.homeTileY,
      facing: w.facing,
      mode: w.mode,
      hp: w.hp,
      maxHp: w.maxHp,
      alive: w.alive,
      inWater: w.inWater,
      ...(w.respawnAt ? { respawnAt: w.respawnAt } : {}),
      ...(w.aggroTargetUid ? { aggroTargetUid: w.aggroTargetUid } : {}),
    };
  }
}
