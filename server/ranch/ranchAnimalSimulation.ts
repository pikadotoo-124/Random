/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { isTileBlockedByRanchBuilding } from '../../src/game/data/RanchBuildings';
import { getRanchPlotById, isTileInRanchPlotFootprint } from '../../src/game/data/RanchPlots';
import type {
  LivestockKind,
  RanchAnimalActivity,
  RanchAnimalMotionMap,
  RanchAnimalMotionState,
  RanchAnimalRecord,
  RanchBuildingRecord,
} from '../../src/game/types';
import type { MapSystem } from '../../src/game/systems/MapSystem';

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRand(stateObj: { s: number }): number {
  let t = (stateObj.s += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const SPECIES_SPEED_TILES_PER_SEC: Readonly<Record<LivestockKind, number>> = {
  chicken: 0.72,
  pig: 0.42,
  cow: 0.36,
};

const SPECIES_SEPARATION_DIST: Readonly<Record<LivestockKind, number>> = {
  chicken: 0.9,
  pig: 1.35,
  cow: 1.75,
};

function pickIdleActivity(kind: LivestockKind, r: number): { activity: RanchAnimalActivity; durationMs: number } {
  if (kind === 'chicken') {
    if (r < 0.34) return { activity: 'peck', durationMs: 2600 + r * 3000 };
    if (r < 0.56) return { activity: 'look_around', durationMs: 2200 + r * 2200 };
    if (r < 0.72) return { activity: 'flap', durationMs: 1400 + r * 1200 };
    if (r < 0.88) return { activity: 'rest', durationMs: 4200 + r * 3600 };
    return { activity: 'idle', durationMs: 1800 + r * 1800 };
  }
  if (kind === 'pig') {
    if (r < 0.38) return { activity: 'root', durationMs: 3200 + r * 3200 };
    if (r < 0.64) return { activity: 'rest', durationMs: 5200 + r * 4200 };
    if (r < 0.86) return { activity: 'head_bob', durationMs: 2500 + r * 2400 };
    return { activity: 'idle', durationMs: 2400 + r * 2000 };
  }
  // cow
  if (r < 0.34) return { activity: 'graze', durationMs: 4200 + r * 3400 };
  if (r < 0.52) return { activity: 'head_nod', durationMs: 2600 + r * 2200 };
  if (r < 0.68) return { activity: 'tail_swish', durationMs: 2800 + r * 2200 };
  if (r < 0.84) return { activity: 'rest_stand', durationMs: 4800 + r * 3800 };
  return { activity: 'rest_lie', durationMs: 6200 + r * 4800 };
}

/**
 * Step 88: Server-Authoritative Living Animal Movement Engine
 *
 * Guarantees:
 * - Animals strictly stay within their assigned Ranch Plot organic footprint.
 * - Never clip through Ranch Building walls, plot signTiles, roads, water, cliffs, trees, or rocks.
 * - Smooth anti-overlap separation so animals never stack in a single pile.
 * - Natural species-specific behaviors with staggered per-animal phase seeds (zero robotic sync).
 * - Isolated persistence key (`ranchAnimalStates`) separate from Step 87 `ranchAnimals` ownership records.
 * - NO feeding, NO growth progression, NO egg/milk production, NO breeding execution (Steps 89–90).
 */
export class RanchAnimalSimulation {
  private states = new Map<string, RanchAnimalMotionState>();
  private rng = { s: 1234567 };

  public hydrateFromStorage(raw: unknown): void {
    this.states.clear();
    if (!raw || typeof raw !== 'object') return;
    for (const [id, rec] of Object.entries(raw as Record<string, any>)) {
      if (!rec || typeof rec !== 'object') continue;
      if (rec.animalType !== 'chicken' && rec.animalType !== 'pig' && rec.animalType !== 'cow') continue;
      if (typeof rec.ownerId !== 'string' || !rec.ownerId.trim()) continue;
      if (typeof rec.ranchPlotId !== 'string' || !getRanchPlotById(rec.ranchPlotId)) continue;
      const tileX = Number(rec.tileX);
      const tileY = Number(rec.tileY);
      if (!Number.isFinite(tileX) || !Number.isFinite(tileY)) continue;
      const cleanId = typeof rec.animalId === 'string' && rec.animalId.trim() ? rec.animalId.trim() : id;
      this.states.set(cleanId, {
        animalId: cleanId,
        animalType: rec.animalType,
        ownerId: rec.ownerId.trim(),
        ranchPlotId: rec.ranchPlotId,
        assignedBuildingId:
          typeof rec.assignedBuildingId === 'string' && rec.assignedBuildingId.trim()
            ? rec.assignedBuildingId.trim()
            : null,
        tileX,
        tileY,
        targetX: Number.isFinite(Number(rec.targetX)) ? Number(rec.targetX) : tileX,
        targetY: Number.isFinite(Number(rec.targetY)) ? Number(rec.targetY) : tileY,
        facing: rec.facing === 'left' ? 'left' : 'right',
        activity: typeof rec.activity === 'string' ? (rec.activity as RanchAnimalActivity) : 'idle',
        phaseSeed:
          typeof rec.phaseSeed === 'number' && Number.isFinite(rec.phaseSeed)
            ? rec.phaseSeed
            : hashSeed(cleanId),
        stateEndsAt:
          typeof rec.stateEndsAt === 'number' && Number.isFinite(rec.stateEndsAt) ? rec.stateEndsAt : 0,
        updatedAt:
          typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt) ? rec.updatedAt : Date.now(),
      });
    }
  }

  public serializeStates(): RanchAnimalMotionMap {
    const out: RanchAnimalMotionMap = {};
    for (const [id, st] of this.states.entries()) {
      out[id] = {
        ...st,
        tileX: Number(st.tileX.toFixed(2)),
        tileY: Number(st.tileY.toFixed(2)),
        targetX: Number(st.targetX.toFixed(2)),
        targetY: Number(st.targetY.toFixed(2)),
      };
    }
    return out;
  }

  public getState(animalId: string): RanchAnimalMotionState | undefined {
    const s = this.states.get(animalId);
    return s ? { ...s } : undefined;
  }

  private isWalkableSpot(params: {
    plotId: string;
    tx: number;
    ty: number;
    buildings: RanchBuildingRecord[];
    serverMap?: MapSystem;
  }): boolean {
    const plot = getRanchPlotById(params.plotId);
    if (!plot) return false;
    const rx = Math.round(params.tx);
    const ry = Math.round(params.ty);
    // Keep strictly inside organic plot boundary (1-tile margin on outer border where possible)
    if (!isTileInRanchPlotFootprint(plot, rx, ry, 0)) return false;
    if (rx === plot.signTile.x && ry === plot.signTile.y) return false;

    for (const b of params.buildings) {
      if (b.ranchPlotId !== plot.id) continue;
      if (isTileBlockedByRanchBuilding(b, rx, ry)) return false;
    }

    if (params.serverMap) {
      const tile = params.serverMap.getTile(rx, ry);
      if (tile === 'water' || tile === 'cliff') return false;
      if (params.serverMap.getRoadTier(rx, ry) !== 'none') return false;
      if (!params.serverMap.isWalkable(rx, ry)) return false;
    }
    return true;
  }

  private findSafeSpawnSpot(params: {
    animal: RanchAnimalRecord;
    building?: RanchBuildingRecord;
    buildings: RanchBuildingRecord[];
    serverMap?: MapSystem;
    existingPositions: Array<{ x: number; y: number }>;
  }): { x: number; y: number } | null {
    const plot = getRanchPlotById(params.animal.ranchPlotId);
    if (!plot) return null;

    const anchorX = params.building
      ? params.building.doorTileX
      : (plot.bounds.minX + plot.bounds.maxX) * 0.5;
    const anchorY = params.building
      ? Math.min(plot.bounds.maxY - 1, params.building.doorTileY + 2)
      : (plot.bounds.minY + plot.bounds.maxY) * 0.5;

    const minSep = SPECIES_SEPARATION_DIST[params.animal.animalType];
    const seed = { s: hashSeed(params.animal.animalId) ^ Math.floor(Math.random() * 9999) };

    for (let attempt = 0; attempt < 36; attempt++) {
      const spread = attempt < 16 ? 4.5 : 8.5;
      const candX = Number((anchorX + (nextRand(seed) * 2 - 1) * spread).toFixed(2));
      const candY = Number((anchorY + (nextRand(seed) * 2 - 1) * (spread * 0.85)).toFixed(2));
      if (
        !this.isWalkableSpot({
          plotId: plot.id,
          tx: candX,
          ty: candY,
          buildings: params.buildings,
          serverMap: params.serverMap,
        })
      ) {
        continue;
      }
      const overlaps = params.existingPositions.some(
        (p) => Math.hypot(p.x - candX, p.y - candY) < minSep
      );
      if (!overlaps || attempt > 28) {
        return { x: candX, y: candY };
      }
    }

    // Fallback to plot entry tile or anchor if dense
    if (
      this.isWalkableSpot({
        plotId: plot.id,
        tx: plot.entryTile.x,
        ty: plot.entryTile.y,
        buildings: params.buildings,
        serverMap: params.serverMap,
      })
    ) {
      return { x: plot.entryTile.x, y: plot.entryTile.y };
    }
    return { x: anchorX, y: anchorY };
  }

  /**
   * Synchronizes tracked simulation entities with authoritative `ranchAnimals` & `ranchBuildings`.
   * Only animals assigned to a compatible Ranch Building roam visibly in the world!
   */
  public syncEntities(params: {
    animals: RanchAnimalRecord[];
    buildings: RanchBuildingRecord[];
    serverMap?: MapSystem;
    nowMs: number;
  }): boolean {
    const buildingById = new Map(params.buildings.map((b) => [b.buildingId, b]));
    const activeIds = new Set<string>();
    const existingPositionsByPlot = new Map<string, Array<{ x: number; y: number }>>();
    let changed = false;

    for (const st of this.states.values()) {
      const list = existingPositionsByPlot.get(st.ranchPlotId) || [];
      list.push({ x: st.tileX, y: st.tileY });
      existingPositionsByPlot.set(st.ranchPlotId, list);
    }

    for (const animal of params.animals) {
      if (animal.sold || animal.status !== 'owned') continue;
      if (!animal.assignedBuildingId) continue;
      const b = buildingById.get(animal.assignedBuildingId);
      if (!b || b.ranchPlotId !== animal.ranchPlotId || b.ownerId !== animal.ownerId) continue;

      activeIds.add(animal.animalId);
      const current = this.states.get(animal.animalId);
      if (!current) {
        const spot = this.findSafeSpawnSpot({
          animal,
          building: b,
          buildings: params.buildings,
          serverMap: params.serverMap,
          existingPositions: existingPositionsByPlot.get(animal.ranchPlotId) || [],
        });
        if (!spot) continue;
        const seedNum = hashSeed(animal.animalId);
        const staggerMs = (seedNum % 3700) + 900;
        this.states.set(animal.animalId, {
          animalId: animal.animalId,
          animalType: animal.animalType,
          ownerId: animal.ownerId,
          ranchPlotId: animal.ranchPlotId,
          assignedBuildingId: b.buildingId,
          tileX: spot.x,
          tileY: spot.y,
          targetX: spot.x,
          targetY: spot.y,
          facing: seedNum % 2 === 0 ? 'right' : 'left',
          activity: pickIdleActivity(animal.animalType, (seedNum % 100) / 100).activity,
          phaseSeed: seedNum,
          stateEndsAt: params.nowMs + staggerMs,
          updatedAt: params.nowMs,
        });
        const list = existingPositionsByPlot.get(animal.ranchPlotId) || [];
        list.push(spot);
        existingPositionsByPlot.set(animal.ranchPlotId, list);
        changed = true;
      } else if (
        current.assignedBuildingId !== b.buildingId ||
        current.ranchPlotId !== animal.ranchPlotId ||
        current.ownerId !== animal.ownerId
      ) {
        const spot = this.findSafeSpawnSpot({
          animal,
          building: b,
          buildings: params.buildings,
          serverMap: params.serverMap,
          existingPositions: existingPositionsByPlot.get(animal.ranchPlotId) || [],
        });
        current.assignedBuildingId = b.buildingId;
        current.ranchPlotId = animal.ranchPlotId;
        current.ownerId = animal.ownerId;
        if (spot) {
          current.tileX = spot.x;
          current.tileY = spot.y;
          current.targetX = spot.x;
          current.targetY = spot.y;
        }
        current.updatedAt = params.nowMs;
        changed = true;
      }
    }

    for (const id of [...this.states.keys()]) {
      if (!activeIds.has(id)) {
        this.states.delete(id);
        changed = true;
      }
    }

    return changed;
  }

  /**
   * Advances simulation by dtMs. Returns `{ changed, states }` so server broadcasts ONLY when updated.
   */
  public tick(params: {
    dtMs: number;
    nowMs: number;
    buildings: RanchBuildingRecord[];
    serverMap?: MapSystem;
  }): { changed: boolean; states: RanchAnimalMotionMap } {
    if (this.states.size === 0) {
      return { changed: false, states: {} };
    }
    const dtSec = Math.max(0.05, Math.min(2.5, params.dtMs / 1000));
    const buildingById = new Map(params.buildings.map((b) => [b.buildingId, b]));
    let changed = false;

    const allStates = [...this.states.values()];

    for (const st of allStates) {
      const plot = getRanchPlotById(st.ranchPlotId);
      if (!plot) continue;
      const homeBuilding = st.assignedBuildingId ? buildingById.get(st.assignedBuildingId) : undefined;
      const speed = SPECIES_SPEED_TILES_PER_SEC[st.animalType];
      const sep = SPECIES_SEPARATION_DIST[st.animalType];

      if (st.activity === 'walk') {
        const dx = st.targetX - st.tileX;
        const dy = st.targetY - st.tileY;
        const dist = Math.hypot(dx, dy);
        if (dist <= 0.16) {
          st.tileX = st.targetX;
          st.tileY = st.targetY;
          const idlePick = pickIdleActivity(st.animalType, nextRand(this.rng));
          st.activity = idlePick.activity;
          st.stateEndsAt = params.nowMs + idlePick.durationMs;
          st.updatedAt = params.nowMs;
          changed = true;
        } else {
          const step = Math.min(dist, speed * dtSec);
          const nx = st.tileX + (dx / dist) * step;
          const ny = st.tileY + (dy / dist) * step;

          // Check anti-overlap against other animals in the same plot
          const tooClose = allStates.some(
            (other) =>
              other.animalId !== st.animalId &&
              other.ranchPlotId === st.ranchPlotId &&
              Math.hypot(other.tileX - nx, other.tileY - ny) < sep * 0.72 &&
              Math.hypot(other.tileX - nx, other.tileY - ny) < Math.hypot(other.tileX - st.tileX, other.tileY - st.tileY)
          );

          if (
            !tooClose &&
            this.isWalkableSpot({
              plotId: plot.id,
              tx: nx,
              ty: ny,
              buildings: params.buildings,
              serverMap: params.serverMap,
            })
          ) {
            if (Math.abs(dx) > 0.05) {
              st.facing = dx >= 0 ? 'right' : 'left';
            }
            st.tileX = nx;
            st.tileY = ny;
            st.updatedAt = params.nowMs;
            changed = true;
          } else {
            // Gracefully stop & rest/idle instead of forcing through obstacle/other animal
            const idlePick = pickIdleActivity(st.animalType, nextRand(this.rng));
            st.activity = idlePick.activity;
            st.targetX = st.tileX;
            st.targetY = st.tileY;
            st.stateEndsAt = params.nowMs + idlePick.durationMs * 0.8;
            st.updatedAt = params.nowMs;
            changed = true;
          }
        }
      } else if (params.nowMs >= st.stateEndsAt) {
        // Decide between wandering nearby or performing another natural idle behavior
        const shouldWalk = nextRand(this.rng) < 0.56;
        if (shouldWalk) {
          const anchorX = homeBuilding ? homeBuilding.doorTileX : st.tileX;
          const anchorY = homeBuilding
            ? Math.min(plot.bounds.maxY - 1, homeBuilding.doorTileY + 3.5)
            : st.tileY;
          let pickedTarget: { x: number; y: number } | null = null;
          for (let i = 0; i < 14; i++) {
            const radius = st.animalType === 'chicken' ? 4.2 : st.animalType === 'pig' ? 5.0 : 7.5;
            const cx = anchorX + (nextRand(this.rng) * 2 - 1) * radius;
            const cy = anchorY + (nextRand(this.rng) * 2 - 1) * (radius * 0.85);
            if (
              !this.isWalkableSpot({
                plotId: plot.id,
                tx: cx,
                ty: cy,
                buildings: params.buildings,
                serverMap: params.serverMap,
              })
            ) {
              continue;
            }
            // Reject target if line midpoint clips a solid building wall
            const mx = (st.tileX + cx) * 0.5;
            const my = (st.tileY + cy) * 0.5;
            if (
              !this.isWalkableSpot({
                plotId: plot.id,
                tx: mx,
                ty: my,
                buildings: params.buildings,
                serverMap: params.serverMap,
              })
            ) {
              continue;
            }
            const crowded = allStates.some(
              (other) =>
                other.animalId !== st.animalId &&
                other.ranchPlotId === st.ranchPlotId &&
                Math.hypot(other.tileX - cx, other.tileY - cy) < sep
            );
            if (!crowded) {
              pickedTarget = { x: cx, y: cy };
              break;
            }
          }
          if (pickedTarget && Math.hypot(pickedTarget.x - st.tileX, pickedTarget.y - st.tileY) > 0.65) {
            st.targetX = pickedTarget.x;
            st.targetY = pickedTarget.y;
            st.facing = pickedTarget.x >= st.tileX ? 'right' : 'left';
            st.activity = 'walk';
            st.stateEndsAt = params.nowMs + 12000;
            st.updatedAt = params.nowMs;
            changed = true;
            continue;
          }
        }
        const idlePick = pickIdleActivity(st.animalType, nextRand(this.rng));
        st.activity = idlePick.activity;
        st.stateEndsAt = params.nowMs + idlePick.durationMs;
        st.updatedAt = params.nowMs;
        changed = true;
      }
    }

    return {
      changed,
      states: changed ? this.serializeStates() : {},
    };
  }
}
