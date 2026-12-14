/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getModularBuildingSpec } from '../data/BuildingCatalog';
import {
  BuildingType,
  FarmCropTilesMap,
  FarmPlotOwnersMap,
  FenceRotation,
  LandParcelsMap,
  PlacedBuilding,
} from '../types';
import { isTileInsideFarmPlot } from './FarmPlotOwnershipSystem';
import {
  isFenceBuildingType,
  isFenceGateType,
  isLampBuildingType,
} from './FenceTopology';
import { isDecorativePathType } from './PathTopology';
import { InventorySystem } from './InventorySystem';
import {
  canOwnerModifyBuilding,
  findAttachableCornerPost,
  validateServerOrClientBuild,
} from './LandOwnershipSystem';
import { MapSystem } from './MapSystem';

export class BuildingSystem {
  public buildings: PlacedBuilding[];
  public farmPlotOwners: FarmPlotOwnersMap = {};
  public landParcels: LandParcelsMap | null = null;
  public onUpdate?: () => void;

  constructor() {
    this.buildings = [];
  }

  public setFarmPlotOwners(owners: FarmPlotOwnersMap): void {
    this.farmPlotOwners = owners ? { ...owners } : {};
  }

  public setLandParcels(parcels: LandParcelsMap | null | undefined): void {
    this.landParcels = parcels ? { ...parcels } : null;
  }

  public static getFootprint(type: BuildingType): { width: number; height: number } {
    switch (type) {
      case 'house_small':
        return { width: 2, height: 2 };
      case 'house_medium':
        return { width: 3, height: 2 };
      case 'house_large':
        return { width: 3, height: 3 };
      default:
        return { width: 1, height: 1 };
    }
  }

  public static isNonSolidBuilding(type: BuildingType): boolean {
    return Boolean(getModularBuildingSpec(type).isNonSolid);
  }

  public static isBuildingSolid(b: Pick<PlacedBuilding, 'type' | 'isOpen'>): boolean {
    if (BuildingSystem.isNonSolidBuilding(b.type)) return false;
    if (isFenceGateType(b.type) && b.isOpen) return false;
    return true;
  }

  public static normalizeRotation(rot?: number): FenceRotation {
    if (typeof rot !== 'number' || Number.isNaN(rot)) return 0;
    const mod = ((Math.round(rot) % 4) + 4) % 4;
    return mod as FenceRotation;
  }

  public isPersonalBuilding(b: PlacedBuilding, uid?: string, _playerName?: string): boolean {
    if (!uid) return true;
    if (b.ownerId && b.ownerId.trim().length > 0) {
      return b.ownerId.trim() === uid.trim();
    }
    return false;
  }

  public getPersonalBuildings(uid?: string, playerName?: string): PlacedBuilding[] {
    return this.buildings.filter((b) => this.isPersonalBuilding(b, uid, playerName));
  }

  /**
   * Validate if a building can be placed at (tileX, tileY) across its entire footprint
   */
  public canPlaceBuilding(
    type: BuildingType,
    tileX: number,
    tileY: number,
    mapSystem: MapSystem,
    playerPos?: { x: number; y: number },
    remotePlayers?: Array<{ x: number; y: number }>,
    npcs?: Array<{ tileX: number; tileY: number }>,
    resourceNodes?: Array<{ tileX: number; tileY: number }>,
    excludeBuildingId?: string,
    options?: { ownerId?: string; checkLandOwnership?: boolean; crops?: FarmCropTilesMap }
  ): { valid: boolean; reason?: string } {
    const { width, height } = BuildingSystem.getFootprint(type);
    const attachableCorner = !excludeBuildingId
      ? findAttachableCornerPost(this.buildings, type, tileX, tileY, options?.ownerId)
      : null;

    for (let dy = 0; dy < height; dy++) {
      for (let dx = 0; dx < width; dx++) {
        const tx = tileX + dx;
        const ty = tileY + dy;

        // 1. Check map boundaries & designated Buildable Zone (or Farm Plot fence/corner-lamp exception)
        if (isTileInsideFarmPlot(tx, ty)) {
          if (!isFenceBuildingType(type) && !attachableCorner) {
            return {
              valid: false,
              reason: 'စိုက်ပျိုးမြေကွက်ပေါ်တွင် ခြံစည်းရိုး (Fence / Gate / Post) များကိုသာ ဆောက်လုပ်နိုင်ပါသည်',
            };
          }
          if (!mapSystem.isTileInBounds(tx, ty)) {
            return { valid: false, reason: 'မြေပုံနယ်နိမိတ်ပြင်ပ ဖြစ်နေပါသည် (Out of bounds)' };
          }
          const tile = mapSystem.getTile(tx, ty);
          if (tile === 'water' || tile === 'bridge' || tile === 'cliff') {
            return { valid: false, reason: 'ရေပြင်၊ တံတား (သို့) ကျောက်ဆောင်ပေါ်တွင် ဆောက်လုပ်၍မရပါ' };
          }
          if (mapSystem.protectedPropTiles.has(`${tx}_${ty}`)) {
            return { valid: false, reason: 'ရွာပိုင်ပစ္စည်းများ ရှိနေသောနေရာတွင် ဆောက်လုပ်၍မရပါ' };
          }
        } else {
          const zoneCheck = mapSystem.isTileInBuildableZone(tx, ty);
          if (!zoneCheck.allowed) {
            return { valid: false, reason: zoneCheck.reason };
          }
        }

        // 2. Check if Player is currently standing on the footprint (Prevent self-trapping bug for solid buildings)
        // Walkable non-solid structures (e.g. decorative paths) and attached corner lamps can never trap the player
        if (playerPos && !attachableCorner && !BuildingSystem.isNonSolidBuilding(type)) {
          const pIntX = Math.round(playerPos.x);
          const pIntY = Math.round(playerPos.y);
          if (pIntX === tx && pIntY === ty) {
            return { valid: false, reason: 'မိမိရပ်နေသောနေရာတွင် ဆောက်လုပ်၍မရပါ (ဘေးသို့အနည်းငယ်ရွှေ့ပါ)' };
          }
          if (Math.hypot(playerPos.x - tx, playerPos.y - ty) < 0.75) {
            return { valid: false, reason: 'မိမိရပ်နေသောနေရာနှင့် နီးကပ်လွန်းပါသည် (ဘေးသို့အနည်းငယ်ရွှေ့ပါ)' };
          }
        }

        // 3. Check if Remote Players are standing on the footprint
        if (remotePlayers && remotePlayers.length > 0 && !attachableCorner) {
          for (const rp of remotePlayers) {
            if (Math.round(rp.x) === tx && Math.round(rp.y) === ty) {
              return { valid: false, reason: 'အခြားကစားသမား ရပ်နေသောနေရာတွင် ဆောက်လုပ်၍မရပါ' };
            }
          }
        }

        // 4. Check if any NPC is on this tile
        if (npcs && npcs.length > 0) {
          for (const npc of npcs) {
            if (npc.tileX === tx && npc.tileY === ty) {
              return { valid: false, reason: 'ရွာသူရွာသား (NPC) ရှိနေသောနေရာတွင် ဆောက်လုပ်၍မရပါ' };
            }
          }
        }

        // 5. Check if any intact Resource Node (Tree, Rock, Fish spot) is on this tile
        if (resourceNodes && resourceNodes.length > 0 && !attachableCorner) {
          for (const node of resourceNodes) {
            if (node.tileX === tx && node.tileY === ty) {
              return { valid: false, reason: 'သစ်ပင် သို့မဟုတ် ကျောက်တုံးရှိနေသောနေရာတွင် ဆောက်လုပ်၍မရပါ' };
            }
          }
        }

        // 6. Check if overlaps an existing placed building (ignoring self if in move mode or target corner post when attaching lamp)
        for (const b of this.buildings) {
          if (excludeBuildingId && b.id === excludeBuildingId) continue;
          if (tx >= b.tileX && tx < b.tileX + b.width && ty >= b.tileY && ty < b.tileY + b.height) {
            if (attachableCorner && b.id === attachableCorner.id) continue;
            if (!excludeBuildingId && isLampBuildingType(type) && b.type === 'fence_corner_post') {
              if (b.attachedLampType) {
                return { valid: false, reason: 'ဤခြံထောင့်တိုင်တွင် မီးအိမ်တပ်ဆင်ထားပြီးဖြစ်ပါသည်' };
              }
              return { valid: false, reason: 'အခြားကစားသမားပိုင် ခြံထောင့်တိုင်ပေါ်တွင် မီးအိမ်တပ်ဆင်၍မရပါ' };
            }
            return {
              valid: false,
              reason:
                !excludeBuildingId && isLampBuildingType(type) && isFenceBuildingType(b.type)
                  ? 'ခြံထောင့်တိုင် (Corner Post) ပေါ်တွင်သာ မီးအိမ်ပေါင်းစပ်တပ်ဆင်နိုင်ပါသည်'
                  : 'အခြားအဆောက်အအုံနှင့် ထပ်နေပါသည်',
            };
          }
        }
      }
    }

    if (options?.checkLandOwnership !== false && options?.ownerId) {
      const ownershipCheck = validateServerOrClientBuild(
        this.buildings,
        { id: excludeBuildingId, type, tileX, tileY },
        options.ownerId,
        mapSystem,
        {
          excludeBuildingId,
          farmPlotOwners: this.farmPlotOwners,
          landParcels: this.landParcels ?? undefined,
          crops: options.crops,
        }
      );
      if (!ownershipCheck.allowed) {
        return { valid: false, reason: ownershipCheck.reason };
      }
    }

    return { valid: true };
  }

  /**
   * Place building structure
   */
  public placeBuilding(
    type: BuildingType,
    tileX: number,
    tileY: number,
    playerName: string,
    mapSystem: MapSystem,
    inventory: InventorySystem,
    playerPos?: { x: number; y: number },
    remotePlayers?: Array<{ x: number; y: number }>,
    npcs?: Array<{ tileX: number; tileY: number }>,
    resourceNodes?: Array<{ tileX: number; tileY: number }>,
    rotation: FenceRotation = 0,
    ownerId?: string,
    crops?: FarmCropTilesMap
  ): PlacedBuilding | null {
    const check = this.canPlaceBuilding(
      type,
      tileX,
      tileY,
      mapSystem,
      playerPos,
      remotePlayers,
      npcs,
      resourceNodes,
      undefined,
      { ownerId: ownerId || playerName, checkLandOwnership: true, crops }
    );
    if (!check.valid) return null;

    // Check if player has item in bag
    if (!inventory.hasItem(type, 1)) {
      return null;
    }

    const attachableCorner = findAttachableCornerPost(
      this.buildings,
      type,
      tileX,
      tileY,
      ownerId || playerName
    );
    if (attachableCorner && isLampBuildingType(type)) {
      inventory.removeItem(type, 1);
      attachableCorner.attachedLampType = type;
      if (this.onUpdate) {
        this.onUpdate();
      }
      return { ...attachableCorner };
    }

    inventory.removeItem(type, 1);

    const { width, height } = BuildingSystem.getFootprint(type);

    const building: PlacedBuilding = {
      id: `b_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      type,
      tileX,
      tileY,
      width,
      height,
      rotation:
        isFenceBuildingType(type) || isDecorativePathType(type)
          ? BuildingSystem.normalizeRotation(rotation)
          : 0,
      isOpen: isFenceGateType(type) ? false : undefined,
      ownerId,
      placedBy: playerName,
      createdAt: Date.now(),
      storage: type === 'storage_box' ? [] : undefined,
    };

    this.buildings.push(building);

    // Update map collision for solid buildings
    if (BuildingSystem.isBuildingSolid(building)) {
      for (let dy = 0; dy < height; dy++) {
        for (let dx = 0; dx < width; dx++) {
          mapSystem.setCollision(tileX + dx, tileY + dy, true);
        }
      }
    }

    if (this.onUpdate) {
      this.onUpdate();
    }

    return building;
  }

  /**
   * Move (and optionally rotate) an existing building to a new valid location
   */
  public moveBuilding(
    id: string,
    newTx: number,
    newTy: number,
    mapSystem: MapSystem,
    playerPos?: { x: number; y: number },
    remotePlayers?: Array<{ x: number; y: number }>,
    npcs?: Array<{ tileX: number; tileY: number }>,
    resourceNodes?: Array<{ tileX: number; tileY: number }>,
    newRotation?: FenceRotation,
    requesterUid?: string,
    crops?: FarmCropTilesMap
  ): PlacedBuilding | null {
    const building = this.buildings.find((b) => b.id === id);
    if (!building) return null;

    if (requesterUid && !canOwnerModifyBuilding(building, requesterUid)) {
      return null;
    }

    // Validate new location
    const check = this.canPlaceBuilding(
      building.type,
      newTx,
      newTy,
      mapSystem,
      playerPos,
      remotePlayers,
      npcs,
      resourceNodes,
      id,
      { ownerId: requesterUid || building.ownerId || building.placedBy, checkLandOwnership: true, crops }
    );
    if (!check.valid) return null;

    // Clear old collision
    for (let dy = 0; dy < building.height; dy++) {
      for (let dx = 0; dx < building.width; dx++) {
        mapSystem.setCollision(building.tileX + dx, building.tileY + dy, false);
      }
    }

    // Set new coordinates & rotation
    building.tileX = newTx;
    building.tileY = newTy;
    if ((isFenceBuildingType(building.type) || isDecorativePathType(building.type)) && newRotation !== undefined) {
      building.rotation = BuildingSystem.normalizeRotation(newRotation);
    }

    // Set new collision
    if (BuildingSystem.isBuildingSolid(building)) {
      for (let dy = 0; dy < building.height; dy++) {
        for (let dx = 0; dx < building.width; dx++) {
          mapSystem.setCollision(newTx + dx, newTy + dy, true);
        }
      }
    }

    if (this.onUpdate) {
      this.onUpdate();
    }

    return building;
  }

  /**
   * Toggle open/closed state of any wooden fence gate and update tile passability
   */
  public toggleGate(id: string, mapSystem: MapSystem, nextOpen?: boolean): PlacedBuilding | null {
    const building = this.buildings.find((b) => b.id === id);
    if (!building || !isFenceGateType(building.type)) return null;

    building.isOpen = typeof nextOpen === 'boolean' ? nextOpen : !Boolean(building.isOpen);
    const solid = BuildingSystem.isBuildingSolid(building);
    for (let dy = 0; dy < (building.height || 1); dy++) {
      for (let dx = 0; dx < (building.width || 1); dx++) {
        mapSystem.setCollision(building.tileX + dx, building.tileY + dy, solid);
      }
    }

    if (this.onUpdate) {
      this.onUpdate();
    }

    return building;
  }

  /**
   * Remove/demolish a building and refund material (plus attached corner lamp if equipped)
   */
  public dismantleBuilding(id: string, mapSystem: MapSystem, inventory: InventorySystem): boolean {
    const index = this.buildings.findIndex((b) => b.id === id);
    if (index === -1) return false;

    const b = this.buildings[index];
    // Free collision
    for (let dy = 0; dy < b.height; dy++) {
      for (let dx = 0; dx < b.width; dx++) {
        mapSystem.setCollision(b.tileX + dx, b.tileY + dy, false);
      }
    }

    // Refund building item (+ attached corner lamp if any)
    inventory.addItem(b.type, 1);
    if (b.type === 'fence_corner_post' && isLampBuildingType(b.attachedLampType)) {
      inventory.addItem(b.attachedLampType, 1);
    }
    this.buildings.splice(index, 1);

    if (this.onUpdate) {
      this.onUpdate();
    }

    return true;
  }

  /**
   * Serialize buildings for local/remote save
   */
  public serialize(uid?: string, playerName?: string): PlacedBuilding[] {
    return uid ? this.getPersonalBuildings(uid, playerName) : this.buildings;
  }

  /**
   * Deserialize saved buildings
   */
  public deserialize(buildings: PlacedBuilding[], mapSystem: MapSystem, defaultOwnerId?: string): void {
    this.buildings = (buildings || []).map((b) => {
      const fp = BuildingSystem.getFootprint(b.type);
      return {
        ...b,
        width: b.width || fp.width,
        height: b.height || fp.height,
        rotation:
          isFenceBuildingType(b.type) || isDecorativePathType(b.type)
            ? BuildingSystem.normalizeRotation(b.rotation)
            : 0,
        isOpen: isFenceGateType(b.type) ? Boolean(b.isOpen) : undefined,
        ...(b.type === 'fence_corner_post' && isLampBuildingType(b.attachedLampType)
          ? { attachedLampType: b.attachedLampType }
          : {}),
        ownerId: b.ownerId || defaultOwnerId,
      };
    });
    for (const b of this.buildings) {
      if (BuildingSystem.isBuildingSolid(b)) {
        for (let dy = 0; dy < b.height; dy++) {
          for (let dx = 0; dx < b.width; dx++) {
            mapSystem.setCollision(b.tileX + dx, b.tileY + dy, true);
          }
        }
      }
    }
    if (this.onUpdate) {
      this.onUpdate();
    }
  }
}
