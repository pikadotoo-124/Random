/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'crypto';
import {
  doRanchBuildingsOverlap,
  getRanchBuildingSpec,
  isBuildingFootprintInPlot,
  isRanchBuildingType,
} from '../../src/game/data/RanchBuildings';
import { getRanchPlotById, RANCH_PLOT_BY_ID } from '../../src/game/data/RanchPlots';
import { ensureBuildingsInsideUpdatedPlots } from '../../src/game/data/RanchPlotMigration';
import { sanitizeOwnerName } from '../../src/game/systems/FarmPlotOwnershipSystem';
import type {
  PlacedBuilding,
  RanchBuildingRecord,
  RanchBuildingsMap,
} from '../../src/game/types';
import type { MapSystem } from '../../src/game/systems/MapSystem';
import type { RanchLandService } from './ranchLandService';

export interface RanchBuildingActionResult {
  ok: boolean;
  action: 'place' | 'move' | 'remove';
  txId?: string;
  buildingId?: string;
  code?:
    | 'INVALID_PLAYER'
    | 'INVALID_BUILDING_TYPE'
    | 'PLOT_NOT_FOUND'
    | 'NOT_PLOT_OWNER'
    | 'PLOT_TYPE_MISMATCH'
    | 'BUILDING_NOT_FOUND'
    | 'NOT_BUILDING_OWNER'
    | 'BUILDING_LIMIT_REACHED'
    | 'INVALID_PLACEMENT'
    | 'OVERLAPS_BUILDING'
    | 'PERSIST_FAILED'
    | string;
  message: string;
  building?: RanchBuildingRecord;
  ranchBuildings?: RanchBuildingsMap;
  unassignedAnimalIds?: string[];
}

function generateBuildingId(type: string): string {
  const rand = crypto.randomBytes(5).toString('hex');
  return `rb_${type}_${Date.now().toString(36)}_${rand}`;
}

/**
 * Step 88: Server-authoritative Ranch Buildings Service
 *
 * Security & Data Safety:
 * - Isolated storage key (`ranchBuildings`) — never mutates `ranchPlotOwners`,
 *   `ranchAnimals`, `landParcelOwners`, `farmPlotOwners`, or Save V2 blobs.
 * - Authenticated `actorUid` strictly comes from verified server session socket.
 * - Only the owning player of the matching Ranch Plot may place, move, or remove buildings.
 * - Enforces organic plot bounds, doorway/signTile clearance, obstacle avoidance,
 *   and zero overlap with other ranch buildings or placed player buildings.
 * - Full rollback on storage write error.
 */
export class RanchBuildingService {
  private buildings = new Map<string, RanchBuildingRecord>();

  public hydrateFromStorage(raw: unknown): void {
    this.buildings.clear();
    if (!raw || typeof raw !== 'object') return;
    for (const [id, rec] of Object.entries(raw as Record<string, any>)) {
      if (!rec || typeof rec !== 'object') continue;
      if (!isRanchBuildingType(rec.type)) continue;
      if (typeof rec.ownerId !== 'string' || !rec.ownerId.trim()) continue;
      if (typeof rec.ranchPlotId !== 'string' || !RANCH_PLOT_BY_ID.has(rec.ranchPlotId)) continue;
      const spec = getRanchBuildingSpec(rec.type);
      const tileX = Math.floor(Number(rec.tileX));
      const tileY = Math.floor(Number(rec.tileY));
      if (!Number.isFinite(tileX) || !Number.isFinite(tileY)) continue;
      const cleanId =
        typeof rec.buildingId === 'string' && rec.buildingId.trim() ? rec.buildingId.trim() : id;
      const placedAt =
        typeof rec.placedAt === 'number' && Number.isFinite(rec.placedAt) && rec.placedAt > 0
          ? rec.placedAt
          : 0;
      const updatedAt =
        typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt) && rec.updatedAt > 0
          ? rec.updatedAt
          : placedAt;

      this.buildings.set(cleanId, {
        buildingId: cleanId,
        type: rec.type,
        ownerId: rec.ownerId.trim(),
        ownerName: sanitizeOwnerName(rec.ownerName, 'Settler'),
        ranchPlotId: rec.ranchPlotId,
        tileX,
        tileY,
        width: spec.width,
        height: spec.height,
        doorTileX: tileX + spec.doorOffsetX,
        doorTileY: tileY + spec.doorOffsetY,
        capacity: spec.capacity,
        placedAt,
        updatedAt,
      });
    }
    // Step 94: Idempotently reposition any existing owner's building if a plot was resized/split/relocated
    const migrated = ensureBuildingsInsideUpdatedPlots(Array.from(this.buildings.values()));
    if (migrated.relocatedCount > 0) {
      this.buildings.clear();
      for (const rec of migrated.records) {
        this.buildings.set(rec.buildingId, rec);
      }
    }
  }

  public serializeBuildings(): RanchBuildingsMap {
    const out: RanchBuildingsMap = {};
    for (const [id, rec] of this.buildings.entries()) {
      out[id] = { ...rec };
    }
    return out;
  }

  public getBuilding(buildingId: string): RanchBuildingRecord | undefined {
    const rec = this.buildings.get(buildingId);
    return rec ? { ...rec } : undefined;
  }

  public getBuildingsByPlot(plotId: string): RanchBuildingRecord[] {
    const out: RanchBuildingRecord[] = [];
    for (const rec of this.buildings.values()) {
      if (rec.ranchPlotId === plotId) out.push({ ...rec });
    }
    return out;
  }

  public getBuildingsByOwner(ownerId: string): RanchBuildingRecord[] {
    const out: RanchBuildingRecord[] = [];
    for (const rec of this.buildings.values()) {
      if (rec.ownerId === ownerId) out.push({ ...rec });
    }
    return out;
  }

  public updateOwnerDisplayName(uid: string, nextName: string): boolean {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    const cleanName = sanitizeOwnerName(nextName, 'Settler');
    if (!cleanUid) return false;
    let changed = false;
    for (const [id, rec] of this.buildings.entries()) {
      if (rec.ownerId === cleanUid && rec.ownerName !== cleanName) {
        this.buildings.set(id, { ...rec, ownerName: cleanName });
        changed = true;
      }
    }
    return changed;
  }

  private validateFootprint(params: {
    plotId: string;
    type: string;
    tileX: number;
    tileY: number;
    ignoreBuildingId?: string;
    serverMap?: MapSystem;
    placedBuildings?: PlacedBuilding[];
  }): { ok: true } | { ok: false; code: RanchBuildingActionResult['code']; message: string } {
    if (!isRanchBuildingType(params.type)) {
      return {
        ok: false,
        code: 'INVALID_BUILDING_TYPE',
        message: 'မမှန်ကန်သော မွေးမြူရေးအဆောက်အအုံ အမျိုးအစားဖြစ်ပါသည်',
      };
    }
    const spec = getRanchBuildingSpec(params.type);
    const plot = getRanchPlotById(params.plotId);
    if (!plot) {
      return { ok: false, code: 'PLOT_NOT_FOUND', message: 'Ranch မြေကွက်ကို ရှာမတွေ့ပါ' };
    }
    if (!Number.isInteger(params.tileX) || !Number.isInteger(params.tileY)) {
      return { ok: false, code: 'INVALID_PLACEMENT', message: 'နေရာချထားမှု မမှန်ကန်ပါ' };
    }
    if (!isBuildingFootprintInPlot(plot, params.tileX, params.tileY, spec.width, spec.height)) {
      return {
        ok: false,
        code: 'INVALID_PLACEMENT',
        message: `အဆောက်အအုံကို ${plot.shortLabel} မြေကွက်အတွင်း၌သာ တည်ဆောက်နိုင်ပါသည်`,
      };
    }

    if (params.serverMap) {
      for (let dy = 0; dy < spec.height; dy++) {
        for (let dx = 0; dx < spec.width; dx++) {
          const tx = params.tileX + dx;
          const ty = params.tileY + dy;
          const tile = params.serverMap.getTile(tx, ty);
          const road = params.serverMap.getRoadTier(tx, ty);
          if (tile === 'water' || tile === 'cliff' || road !== 'none') {
            return {
              ok: false,
              code: 'INVALID_PLACEMENT',
              message: 'လမ်း၊ ရေ သို့မဟုတ် ကျောက်တောင်ပေါ်တွင် တည်ဆောက်၍မရပါ',
            };
          }
        }
      }
    }

    const box = {
      tileX: params.tileX,
      tileY: params.tileY,
      width: spec.width,
      height: spec.height,
    };
    for (const existing of this.buildings.values()) {
      if (params.ignoreBuildingId && existing.buildingId === params.ignoreBuildingId) continue;
      if (doRanchBuildingsOverlap(box, existing, 1)) {
        return {
          ok: false,
          code: 'OVERLAPS_BUILDING',
          message: 'အခြားမွေးမြူရေးအဆောက်အအုံနှင့် နီးကပ်လွန်း/ထပ်နေပါသည်',
        };
      }
    }

    if (params.placedBuildings && params.placedBuildings.length > 0) {
      for (const b of params.placedBuildings) {
        const bw = b.width ?? 1;
        const bh = b.height ?? 1;
        if (doRanchBuildingsOverlap(box, { tileX: b.tileX, tileY: b.tileY, width: bw, height: bh }, 0)) {
          return {
            ok: false,
            code: 'OVERLAPS_BUILDING',
            message: 'ရှိပြီးသား အဆောက်အအုံတစ်ခုနှင့် ထပ်နေပါသည်',
          };
        }
      }
    }

    return { ok: true };
  }

  public async placeBuildingAtomic(params: {
    txId?: unknown;
    type: unknown;
    ranchPlotId: unknown;
    tileX: unknown;
    tileY: unknown;
    actorUid: string;
    actorName: unknown;
    ranchLandService: RanchLandService;
    serverMap?: MapSystem;
    placedBuildings?: PlacedBuilding[];
    persist?: (ranchBuildings: RanchBuildingsMap) => Promise<void>;
  }): Promise<RanchBuildingActionResult> {
    const txId = typeof params.txId === 'string' ? params.txId.trim().slice(0, 80) : undefined;
    const actorUid = typeof params.actorUid === 'string' ? params.actorUid.trim() : '';
    const ranchPlotId = typeof params.ranchPlotId === 'string' ? params.ranchPlotId.trim() : '';
    const rawType = typeof params.type === 'string' ? params.type.trim() : '';
    const tileX = Math.floor(Number(params.tileX));
    const tileY = Math.floor(Number(params.tileY));

    if (!actorUid) {
      return { ok: false, action: 'place', txId, code: 'INVALID_PLAYER', message: 'အတည်ပြုချက် မမှန်ကန်ပါ' };
    }
    if (!isRanchBuildingType(rawType)) {
      return {
        ok: false,
        action: 'place',
        txId,
        code: 'INVALID_BUILDING_TYPE',
        message: 'မမှန်ကန်သော မွေးမြူရေးအဆောက်အအုံ ဖြစ်ပါသည်',
      };
    }
    const spec = getRanchBuildingSpec(rawType);
    const plot = getRanchPlotById(ranchPlotId);
    if (!plot) {
      return { ok: false, action: 'place', txId, code: 'PLOT_NOT_FOUND', message: 'Ranch မြေကွက် မတွေ့ပါ' };
    }
    const plotOwner = params.ranchLandService.getOwner(plot.id);
    if (!plotOwner || plotOwner.ownerId !== actorUid) {
      return {
        ok: false,
        action: 'place',
        txId,
        code: 'NOT_PLOT_OWNER',
        message: `${plot.shortLabel} ကို ပိုင်ဆိုင်သော ကစားသမားသာ တည်ဆောက်နိုင်ပါသည်`,
      };
    }
    if (plot.plotType !== spec.requiredPlotType) {
      return {
        ok: false,
        action: 'place',
        txId,
        code: 'PLOT_TYPE_MISMATCH',
        message: `${spec.labelMy} ကို ${plot.shortLabel} တွင် တည်ဆောက်၍မရပါ`,
      };
    }
    const existingCount = this.getBuildingsByPlot(plot.id).filter((b) => b.type === rawType).length;
    if (existingCount >= spec.maxPerPlot) {
      return {
        ok: false,
        action: 'place',
        txId,
        code: 'BUILDING_LIMIT_REACHED',
        message: `${plot.shortLabel} တွင် ${spec.labelMy} အများဆုံး (${spec.maxPerPlot} လုံး) ပြည့်နေပါပြီ`,
      };
    }
    const check = this.validateFootprint({
      plotId: plot.id,
      type: rawType,
      tileX,
      tileY,
      serverMap: params.serverMap,
      placedBuildings: params.placedBuildings,
    });
    if (!check.ok) {
      return { ok: false, action: 'place', txId, code: check.code, message: check.message };
    }

    const now = Date.now();
    const record: RanchBuildingRecord = {
      buildingId: generateBuildingId(rawType),
      type: rawType,
      ownerId: actorUid,
      ownerName: sanitizeOwnerName(params.actorName, 'Settler'),
      ranchPlotId: plot.id,
      tileX,
      tileY,
      width: spec.width,
      height: spec.height,
      doorTileX: tileX + spec.doorOffsetX,
      doorTileY: tileY + spec.doorOffsetY,
      capacity: spec.capacity,
      placedAt: now,
      updatedAt: now,
    };

    this.buildings.set(record.buildingId, record);
    try {
      if (params.persist) await params.persist(this.serializeBuildings());
    } catch {
      this.buildings.delete(record.buildingId);
      return {
        ok: false,
        action: 'place',
        txId,
        code: 'PERSIST_FAILED',
        message: 'အဆောက်အအုံ သိမ်းဆည်းမှု မအောင်မြင်ပါ — ထပ်မံကြိုးစားပါ',
      };
    }

    return {
      ok: true,
      action: 'place',
      txId,
      buildingId: record.buildingId,
      message: `${spec.labelMy} (${spec.name}) ကို အောင်မြင်စွာ တည်ဆောက်ပြီးပါပြီ!`,
      building: { ...record },
      ranchBuildings: this.serializeBuildings(),
    };
  }

  public async moveBuildingAtomic(params: {
    txId?: unknown;
    buildingId: unknown;
    tileX: unknown;
    tileY: unknown;
    actorUid: string;
    serverMap?: MapSystem;
    placedBuildings?: PlacedBuilding[];
    persist?: (ranchBuildings: RanchBuildingsMap) => Promise<void>;
  }): Promise<RanchBuildingActionResult> {
    const txId = typeof params.txId === 'string' ? params.txId.trim().slice(0, 80) : undefined;
    const actorUid = typeof params.actorUid === 'string' ? params.actorUid.trim() : '';
    const buildingId = typeof params.buildingId === 'string' ? params.buildingId.trim() : '';
    const tileX = Math.floor(Number(params.tileX));
    const tileY = Math.floor(Number(params.tileY));

    const existing = this.buildings.get(buildingId);
    if (!existing) {
      return { ok: false, action: 'move', txId, buildingId, code: 'BUILDING_NOT_FOUND', message: 'အဆောက်အအုံကို ရှာမတွေ့ပါ' };
    }
    if (!actorUid || existing.ownerId !== actorUid) {
      return {
        ok: false,
        action: 'move',
        txId,
        buildingId,
        code: 'NOT_BUILDING_OWNER',
        message: 'ပိုင်ရှင်ကသာ ဤအဆောက်အအုံကို ရွှေ့ပြောင်းနိုင်ပါသည်',
      };
    }
    const check = this.validateFootprint({
      plotId: existing.ranchPlotId,
      type: existing.type,
      tileX,
      tileY,
      ignoreBuildingId: buildingId,
      serverMap: params.serverMap,
      placedBuildings: params.placedBuildings,
    });
    if (!check.ok) {
      return { ok: false, action: 'move', txId, buildingId, code: check.code, message: check.message };
    }

    const spec = getRanchBuildingSpec(existing.type);
    const updated: RanchBuildingRecord = {
      ...existing,
      tileX,
      tileY,
      doorTileX: tileX + spec.doorOffsetX,
      doorTileY: tileY + spec.doorOffsetY,
      updatedAt: Date.now(),
    };
    this.buildings.set(buildingId, updated);
    try {
      if (params.persist) await params.persist(this.serializeBuildings());
    } catch {
      this.buildings.set(buildingId, existing);
      return { ok: false, action: 'move', txId, buildingId, code: 'PERSIST_FAILED', message: 'ရွှေ့ပြောင်းသိမ်းဆည်းမှု မအောင်မြင်ပါ' };
    }
    return {
      ok: true,
      action: 'move',
      txId,
      buildingId,
      message: `${spec.labelMy} ကို နေရာသစ်သို့ ရွှေ့ပြောင်းပြီးပါပြီ!`,
      building: { ...updated },
      ranchBuildings: this.serializeBuildings(),
    };
  }

  public async removeBuildingAtomic(params: {
    txId?: unknown;
    buildingId: unknown;
    actorUid: string;
    unassignAnimals?: (buildingId: string) => string[];
    rollbackUnassign?: (animalIds: string[], buildingId: string) => void;
    persist?: (ranchBuildings: RanchBuildingsMap) => Promise<void>;
  }): Promise<RanchBuildingActionResult> {
    const txId = typeof params.txId === 'string' ? params.txId.trim().slice(0, 80) : undefined;
    const actorUid = typeof params.actorUid === 'string' ? params.actorUid.trim() : '';
    const buildingId = typeof params.buildingId === 'string' ? params.buildingId.trim() : '';

    const existing = this.buildings.get(buildingId);
    if (!existing) {
      return { ok: false, action: 'remove', txId, buildingId, code: 'BUILDING_NOT_FOUND', message: 'အဆောက်အအုံကို ရှာမတွေ့ပါ' };
    }
    if (!actorUid || existing.ownerId !== actorUid) {
      return {
        ok: false,
        action: 'remove',
        txId,
        buildingId,
        code: 'NOT_BUILDING_OWNER',
        message: 'ပိုင်ရှင်ကသာ ဤအဆောက်အအုံကို ဖယ်ရှားနိုင်ပါသည်',
      };
    }

    const unassignedAnimalIds = params.unassignAnimals ? params.unassignAnimals(buildingId) : [];
    this.buildings.delete(buildingId);
    try {
      if (params.persist) await params.persist(this.serializeBuildings());
    } catch {
      this.buildings.set(buildingId, existing);
      if (params.rollbackUnassign && unassignedAnimalIds.length > 0) {
        params.rollbackUnassign(unassignedAnimalIds, buildingId);
      }
      return { ok: false, action: 'remove', txId, buildingId, code: 'PERSIST_FAILED', message: 'ဖယ်ရှားသိမ်းဆည်းမှု မအောင်မြင်ပါ' };
    }

    const spec = getRanchBuildingSpec(existing.type);
    return {
      ok: true,
      action: 'remove',
      txId,
      buildingId,
      message: `${spec.labelMy} ကို ဖယ်ရှားပြီးပါပြီ (တိရစ္ဆာန်များကို မပျက်စီးဘဲ မြေကွက်ထဲသို့ ပြန်ရွှေ့ထားပါသည်)`,
      ranchBuildings: this.serializeBuildings(),
      unassignedAnimalIds,
    };
  }
}
