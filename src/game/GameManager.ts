/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as Phaser from 'phaser';
import { MAP_CONFIG, isStarterTool } from './constants';
import type { CropSeedItemId } from './farming/cropCatalog';
import type { PlayerScreenAnchor } from './farming/waterPromptPosition';
import { WorldScene } from './scenes/WorldScene';
import {
  HouseInteriorScene,
  InteriorBuildHudStatus,
  InteriorSelectedFurnitureInfo,
} from './scenes/HouseInteriorScene';
import {
  getDefaultAppearanceForGender,
  normalizeFaceShape,
  normalizeHairColor,
  normalizeHairStyle,
  normalizeSkinTone,
} from './data/AppearanceCatalog';
import {
  createDefaultHouseInterior,
  hasNonStarterFurniture,
  isHouseType,
  normalizeFurnitureRotation,
  resolveHouseOutdoorExitTile,
  validateInteriorFurniturePlacement,
} from './data/HouseInteriorCatalog';
import { BuildingSystem } from './systems/BuildingSystem';
import {
  ClothingEquipResult,
  ClothingPurchaseResult,
  ClothingSystem,
} from './systems/ClothingSystem';
import { CraftingSystem } from './systems/CraftingSystem';
import { InventorySystem } from './systems/InventorySystem';
import { validateDismantleAction } from './systems/LandOwnershipSystem';
import type { FarmPlotHudInfo, NearbyPlotWaterPrompt } from './systems/FarmPlotOwnershipSystem';
import { MapSystem } from './systems/MapSystem';
import { NetworkSystem } from './systems/NetworkSystem';
import { ResourceSystem } from './systems/ResourceSystem';
import { CURRENT_SAVE_VERSION, SaveSystem, SavedGameState } from './systems/SaveSystem';
import { WorldAtmosphereSystem } from './systems/WorldAtmosphereSystem';
import {
  AdaptiveGraphicsController,
  GraphicsQualityLevel,
  GraphicsQualityPreference,
  PerformanceDiagnosticsSnapshot,
  QualityProfile,
  isDevDiagnosticsEnabled,
} from './performance/AdaptiveGraphicsSystem';
import {
  BuildingType,
  ClothingEquipmentSlot,
  FacingDirection,
  FarmPlotOwnerRecord,
  FarmPlotWaterStateRecord,
  FenceRotation,
  HouseInteriorPrivacy,
  HouseInteriorRecord,
  InteriorFurnitureType,
  InventorySlot,
  ItemId,
  LandParcelOwnerRecord,
  LandParcelsMap,
  MailboxParcel,
  PlacedBuilding,
  PlayerProfile,
  PlayerStats,
  PlayerWorldChanges,
  RanchPlotOwnerRecord,
  RanchPlotsMap,
  LivestockGender,
  LivestockKind,
  LivestockFeedItemId,
  RanchAnimalRecord,
  RanchAnimalsMap,
  RanchBreedingJobRecord,
  RanchBreedingJobsMap,
  RanchCareStateRecord,
  RanchEconomyPlayerLedger,
  RanchProductItemId,
  RanchProductStorageMap,
  RanchBuildingRecord,
  RanchBuildingsMap,
  RanchBuildingType,
  VoicePrivacySettings,
  normalizeVoicePrivacySettings,
} from './types';
import { DailyRewardClaimResult, DailyRewardClientState } from './rewards/dailyLoginReward';
import { DailyTaskClaimResult, DailyTasksClientState } from './progression/dailyTasks';
import { PlayerProgressionSnapshot } from './progression/levelProgression';

export interface SelectiveWateringHudState {
  active: boolean;
  maxCapacity: number;
  currentWater: number;
  plantedCount: number;
  selectedCount: number;
  selectedTiles: Array<{ tx: number; ty: number }>;
  remainingAfter: number;
}

export class GameManager {
  public game: Phaser.Game | null = null;
  public worldScene: WorldScene | null = null;
  public houseInteriorScene: HouseInteriorScene | null = null;
  public activeHouseInterior: HouseInteriorRecord | null = null;
  public housePrivacyById: Record<string, HouseInteriorPrivacy> = {};
  private lastOutdoorPosition: { tileX: number; tileY: number; facingDirection: FacingDirection } | null = null;
  private offlineHouseInteriors = new Map<string, HouseInteriorRecord>();

  public userId?: string;
  public mapSystem: MapSystem;
  public inventorySystem: InventorySystem;
  public buildingSystem: BuildingSystem;
  public craftingSystem: CraftingSystem;
  public resourceSystem: ResourceSystem;
  public networkSystem: NetworkSystem;
  public atmosphereSystem: WorldAtmosphereSystem;
  public playerProfile: PlayerProfile;
  public initialPosition: { tileX: number; tileY: number; facingDirection: FacingDirection };
  public playerStats: PlayerStats;
  public playerWorldChanges: PlayerWorldChanges;
  public hasHydrated = false;
  public isSceneReady = false;
  public onSceneReady?: () => void;
  public onClothingChanged?: () => void;
  public onPlantingSeedChange?: (seedItemId: CropSeedItemId | null) => void;
  public onWaterStateChanged?: (water: { units: number; maxUnits: number }) => void;
  public onSelectiveWateringStateChanged?: (state: SelectiveWateringHudState) => void;
  public onNearbyWaterPromptChanged?: (prompt: NearbyPlotWaterPrompt | null) => void;
  public onNearbyFarmPlotHudChanged?: (info: FarmPlotHudInfo | null) => void;
  public onPlayerWaterPromptAnchorChanged?: (anchor: PlayerScreenAnchor | null) => void;
  public onPlayerScreenAnchorChanged?: (anchor: PlayerScreenAnchor | null) => void;
  public onBuildTargetScreenAnchorChanged?: (anchor: PlayerScreenAnchor | null) => void;
  public onVoicePrivacyChanged?: (privacy: VoicePrivacySettings) => void;
  public onMailboxCountChanged?: (count: number) => void;
  public onMailboxNotification?: (payload: { unclaimedCount: number; latestParcel?: MailboxParcel }) => void;
  public onOpenMailbox?: (building: PlacedBuilding) => void;
  public onDailyRewardChanged?: (state: DailyRewardClientState | null) => void;
  public onProgressionChanged?: (progression: PlayerProgressionSnapshot) => void;
  public onDailyTasksChanged?: (state: DailyTasksClientState | null) => void;
  public onLevelUp?: (evt: { previousLevel: number; newLevel: number }) => void;
  public onLandParcelsChanged?: (landParcels: LandParcelsMap) => void;
  public onRanchPlotsChanged?: (ranchPlots: RanchPlotsMap) => void;
  public onRanchAnimalsChanged?: (ranchAnimals: RanchAnimalsMap) => void;
  public onRanchBuildingsChanged?: (ranchBuildings: RanchBuildingsMap) => void;
  public onRanchBreedingJobsChanged?: (ranchBreedingJobs: RanchBreedingJobsMap) => void;
  public onRanchCareStateChanged?: (ranchCareState: RanchCareStateRecord | null) => void;
  public onRanchProductStorageChanged?: (storage: RanchProductStorageMap) => void;
  public onRanchEconomyLedgerChanged?: (ledger: RanchEconomyPlayerLedger | null) => void;
  public onGraphicsProfileChanged?: (profile: QualityProfile, pref: GraphicsQualityPreference) => void;
  public onHouseInteriorStateChanged?: (interior: HouseInteriorRecord | null, isOwner: boolean) => void;
  public onInteriorBuildStatusChanged?: (status: InteriorBuildHudStatus | null) => void;
  public onInteriorSelectedFurnitureChanged?: (info: InteriorSelectedFurnitureInfo | null) => void;
  public onHousePrivacyCacheChanged?: (privacyByHouseId: Record<string, HouseInteriorPrivacy>) => void;
  public onUiNotice?: (notice: {
    message: string;
    tone: 'success' | 'info' | 'warning' | 'error';
    durationMs?: number;
  }) => void;
  public graphicsController: AdaptiveGraphicsController;

  public emitUiNotice(
    message: string,
    tone: 'success' | 'info' | 'warning' | 'error' = 'info',
    durationMs?: number
  ): void {
    if (!message) return;
    if (this.onUiNotice) {
      this.onUiNotice({ message, tone, durationMs });
      return;
    }
    this.worldScene?.onPlacementNotice?.(message, tone === 'success' ? 'info' : tone);
  }

  private pendingJoystickVector = { x: 0, y: 0 };
  private pendingUiOverlayOpen = false;
  private lastMovementCheckpointAt = 0;
  private pendingDismantleIds = new Set<string>();
  private unsubEconomyReconcile: (() => void) | null = null;
  private unsubGraphicsProfile: (() => void) | null = null;

  constructor(profile?: PlayerProfile, userId?: string, initialState?: SavedGameState) {
    this.userId = userId;
    this.graphicsController = new AdaptiveGraphicsController();
    this.mapSystem = new MapSystem();
    this.inventorySystem = new InventorySystem();
    this.buildingSystem = new BuildingSystem();
    this.craftingSystem = new CraftingSystem();
    this.resourceSystem = new ResourceSystem();
    this.networkSystem = new NetworkSystem();
    this.networkSystem.setMoveThrottleMs(this.graphicsController.getProfile().networkMoveIntervalMs);
    this.atmosphereSystem = new WorldAtmosphereSystem();

    // Populate natural resource nodes before validating initial spawn walkability
    this.resourceSystem.generateResources(this.mapSystem);

    const saved = initialState
      ? SaveSystem.migrateGameState(initialState, profile?.name, profile?.gender)
      : !userId
      ? SaveSystem.loadGame(undefined)
      : null;

    if (saved) {
      const resolvedGender = (profile?.gender || saved.player.gender) === 'female' ? 'female' : 'male';
      const ownedClothing = ClothingSystem.normalizeOwnedClothing(
        saved.player.ownedClothing ?? profile?.ownedClothing
      );
      const equippedClothing = ClothingSystem.normalizeEquippedClothing(
        saved.player.equippedClothing ?? profile?.equippedClothing,
        ownedClothing,
        resolvedGender
      );
      const facingDirection = SaveSystem.normalizeDirection(
        saved.position?.facingDirection ?? saved.player?.facingDirection ?? profile?.facingDirection
      );

      const defaultApp = getDefaultAppearanceForGender(resolvedGender);
      this.playerProfile = {
        ...(profile || saved.player),
        gender: resolvedGender,
        skinTone: normalizeSkinTone(saved.player.skinTone ?? profile?.skinTone, resolvedGender),
        faceShape: normalizeFaceShape(saved.player.faceShape ?? profile?.faceShape, resolvedGender),
        hairStyle: normalizeHairStyle(saved.player.hairStyle ?? profile?.hairStyle, resolvedGender),
        hairColor: normalizeHairColor(saved.player.hairColor ?? profile?.hairColor, resolvedGender),
        clothesColor:
          (saved.player.clothesColor ?? profile?.clothesColor) || defaultApp.clothesColor,
        coins: saved.inventory.coins,
        currentTool: saved.player.currentTool ?? profile?.currentTool ?? 'axe_basic',
        facingDirection,
        ownedClothing,
        equippedClothing,
        voicePrivacy: normalizeVoicePrivacySettings(saved.player.voicePrivacy ?? profile?.voicePrivacy),
      };
      this.inventorySystem.deserialize(saved.inventory);
      this.buildingSystem.deserialize(saved.buildings, this.mapSystem, userId);
      this.playerStats = {
        ...SaveSystem.getDefaultStats(),
        ...(saved.playerStats || {}),
      };
      this.playerWorldChanges = {
        ...SaveSystem.getDefaultWorldChanges(),
        ...(saved.playerWorldChanges || {}),
      };

      const rawX = saved.position?.tileX ?? 30;
      const rawY = saved.position?.tileY ?? 30;
      const safePos = this.mapSystem.findNearestWalkableTile(rawX, rawY);
      this.initialPosition = {
        tileX: safePos.snapped ? safePos.tileX : Math.max(MAP_CONFIG.MIN_X, Math.min(MAP_CONFIG.MAX_X, rawX)),
        tileY: safePos.snapped ? safePos.tileY : Math.max(MAP_CONFIG.MIN_Y, Math.min(MAP_CONFIG.MAX_Y, rawY)),
        facingDirection,
      };
      this.hasHydrated = true;
    } else {
      const fallbackGender = profile?.gender === 'female' ? 'female' : 'male';
      const defaultApp = getDefaultAppearanceForGender(fallbackGender);
      const baseProf = profile || {
        name: 'Settler',
        gender: fallbackGender,
        skinTone: defaultApp.skinTone,
        faceShape: defaultApp.faceShape,
        hairStyle: defaultApp.hairStyle,
        hairColor: defaultApp.hairColor,
        clothesColor: defaultApp.clothesColor,
        coins: 25,
        currentTool: 'axe_basic' as const,
      };
      const ownedClothing = ClothingSystem.normalizeOwnedClothing(baseProf.ownedClothing);
      const equippedClothing = ClothingSystem.normalizeEquippedClothing(
        baseProf.equippedClothing,
        ownedClothing,
        baseProf.gender
      );
      const facingDirection = SaveSystem.normalizeDirection(baseProf.facingDirection);
      this.playerProfile = {
        ...baseProf,
        skinTone: normalizeSkinTone(baseProf.skinTone, baseProf.gender),
        faceShape: normalizeFaceShape(baseProf.faceShape, baseProf.gender),
        hairStyle: normalizeHairStyle(baseProf.hairStyle, baseProf.gender),
        hairColor: normalizeHairColor(baseProf.hairColor, baseProf.gender),
        clothesColor: baseProf.clothesColor || defaultApp.clothesColor,
        facingDirection,
        ownedClothing,
        equippedClothing,
        voicePrivacy: normalizeVoicePrivacySettings(baseProf.voicePrivacy),
      };
      this.inventorySystem.initStarterItems();
      this.playerStats = SaveSystem.getDefaultStats();
      this.playerWorldChanges = SaveSystem.getDefaultWorldChanges();
      this.initialPosition = { tileX: 30, tileY: 30, facingDirection };
      this.hasHydrated = !userId;
    }

    this.setupAuthoritativeGoldSync();
    if (this.userId) {
      this.unsubEconomyReconcile = SaveSystem.subscribeEconomyReconciled((targetUid, economy) => {
        if (targetUid === this.userId) {
          this.applyAuthoritativeSnapshot({
            gold: economy.gold,
            inventorySlots: economy.inventorySlots as InventorySlot[],
            ownedClothing: economy.ownedClothing,
          });
        }
      });
    }
  }

  private applyAuthoritativeSnapshot(payload: {
    gold?: number;
    inventorySlots?: InventorySlot[];
    ownedClothing?: string[];
  }): void {
    let profileChanged = false;

    if (typeof payload.gold === 'number' && Number.isFinite(payload.gold)) {
      const targetGold = Math.max(0, Math.round(payload.gold));
      if (this.inventorySystem.coins !== targetGold || this.playerProfile.coins !== targetGold) {
        this.inventorySystem.coins = targetGold;
        this.playerProfile.coins = targetGold;
        profileChanged = true;
      }
    }

    if (Array.isArray(payload.inventorySlots)) {
      this.inventorySystem.replaceSlotsFromServer(payload.inventorySlots);
      profileChanged = true;
    }

    if (Array.isArray(payload.ownedClothing)) {
      const cleanOwned = ClothingSystem.normalizeOwnedClothing(payload.ownedClothing);
      this.playerProfile.ownedClothing = cleanOwned;
      this.playerProfile.equippedClothing = ClothingSystem.normalizeEquippedClothing(
        this.playerProfile.equippedClothing,
        cleanOwned,
        this.playerProfile.gender
      );
      this.worldScene?.applyEquippedClothing(this.playerProfile.equippedClothing);
      this.houseInteriorScene?.applyEquippedClothing(this.playerProfile.equippedClothing);
      profileChanged = true;
    }

    if (profileChanged) {
      this.onClothingChanged?.();
    }
  }

  private setupAuthoritativeGoldSync(): void {
    this.networkSystem.on('room_state', (evt) => {
      const syncState = evt.payload;
      if (!syncState) return;
      if (syncState.worldClock) {
        this.atmosphereSystem.syncServerClock(syncState.worldClock);
      }
      this.applyAuthoritativeSnapshot({
        gold:
          syncState.goldLedgerVerified &&
          typeof syncState.goldBalance === 'number' &&
          Number.isFinite(syncState.goldBalance)
            ? syncState.goldBalance
            : undefined,
        inventorySlots:
          syncState.inventoryVerified && Array.isArray(syncState.inventorySlots)
            ? syncState.inventorySlots
            : undefined,
        ownedClothing: Array.isArray(syncState.ownedClothing) ? syncState.ownedClothing : undefined,
      });
      if (syncState.localEquippedClothing !== undefined || syncState.step84TransitionUnequipped) {
        const authEquipped = ClothingSystem.normalizeEquippedClothing(
          syncState.step84TransitionUnequipped ? {} : syncState.localEquippedClothing,
          this.playerProfile.ownedClothing,
          this.playerProfile.gender
        );
        const curSig = ClothingSystem.getOutfitSignature(this.playerProfile.equippedClothing);
        const authSig = ClothingSystem.getOutfitSignature(authEquipped);
        if (curSig !== authSig || syncState.step84TransitionUnequipped) {
          this.playerProfile.equippedClothing = authEquipped;
          this.worldScene?.applyEquippedClothing(authEquipped);
          this.houseInteriorScene?.applyEquippedClothing(authEquipped);
          const snap = this.buildSnapshot();
          if (snap) {
            SaveSystem.saveGame(snap.state, this.userId);
          }
          this.onClothingChanged?.();
        }
        if (syncState.step84TransitionUnequipped) {
          this.emitUiNotice(
            '✨ ဇာတ်ကောင်ပုံစံအသစ်အတွက် ဝတ်စုံများကို အိတ်ထဲသို့ ပြန်သိမ်းပေးထားပါသည် (ပိုင်ဆိုင်မှုအားလုံး မပျောက်ပျက်ပါ)',
            'info',
            4500
          );
        }
      }
      this.onWaterStateChanged?.({
        units: this.networkSystem.playerWaterUnits,
        maxUnits: this.networkSystem.playerMaxWaterUnits,
      });
      if (syncState.voicePrivacy) {
        const cleanPrivacy = normalizeVoicePrivacySettings(syncState.voicePrivacy);
        this.playerProfile.voicePrivacy = cleanPrivacy;
        this.onVoicePrivacyChanged?.(cleanPrivacy);
      }
      if (syncState.landParcels) {
        this.buildingSystem.setLandParcels(syncState.landParcels);
        this.onLandParcelsChanged?.({ ...syncState.landParcels });
      }
      if (syncState.ranchPlots) {
        this.onRanchPlotsChanged?.({ ...syncState.ranchPlots });
      }
      if (syncState.ranchAnimals) {
        this.onRanchAnimalsChanged?.({ ...syncState.ranchAnimals });
      }
      if (syncState.ranchBuildings) {
        this.onRanchBuildingsChanged?.({ ...syncState.ranchBuildings });
      }
      if (syncState.ranchBreedingJobs) {
        this.onRanchBreedingJobsChanged?.({ ...syncState.ranchBreedingJobs });
      }
      if (syncState.ranchCareState !== undefined) {
        this.onRanchCareStateChanged?.(syncState.ranchCareState ? { ...syncState.ranchCareState } : null);
      }
      if (syncState.ranchProductStorage) {
        this.onRanchProductStorageChanged?.({ ...syncState.ranchProductStorage });
      }
      if (syncState.ranchEconomyLedger !== undefined) {
        this.onRanchEconomyLedgerChanged?.(syncState.ranchEconomyLedger ?? null);
      }
      this.onMailboxCountChanged?.(this.networkSystem.unclaimedMailboxCount);
      this.onDailyRewardChanged?.(syncState.dailyReward ?? this.networkSystem.dailyRewardState);
      const nextProg = syncState.progression ?? this.networkSystem.localProgression;
      if (nextProg) {
        this.playerProfile.level = nextProg.level;
        this.playerProfile.exp = nextProg.exp;
        this.onProgressionChanged?.(nextProg);
        this.worldScene?.refreshLocalPlayerNameplate();
        this.houseInteriorScene?.refreshLocalPlayerNameplate();
      }
      this.onDailyTasksChanged?.(syncState.dailyTasks ?? this.networkSystem.dailyTasksState);
      this.worldScene?.refreshMailboxBadges();
    });

    this.networkSystem.on('world_clock', (evt) => {
      if (evt.payload) {
        this.atmosphereSystem.syncServerClock(evt.payload);
      }
    });

    this.networkSystem.on('shop_trade_result', (evt) => {
      const res = evt.payload as {
        ok: boolean;
        balance?: number;
        inventorySlots?: InventorySlot[];
        ownedClothing?: string[];
      };
      if (!res) return;
      this.applyAuthoritativeSnapshot({
        gold: typeof res.balance === 'number' && Number.isFinite(res.balance) ? res.balance : undefined,
        inventorySlots: Array.isArray(res.inventorySlots) ? res.inventorySlots : undefined,
        ownedClothing: Array.isArray(res.ownedClothing) ? res.ownedClothing : undefined,
      });
      if (res.ok) {
        void this.saveCurrentState(false);
      }
    });

    this.networkSystem.on('inventory_sync', (evt) => {
      const payload = evt.payload as { inventorySlots?: InventorySlot[] };
      if (Array.isArray(payload?.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: payload.inventorySlots });
        void this.saveCurrentState(false);
      }
    });

    this.networkSystem.on('craft_result', (evt) => {
      const payload = evt.payload as { ok?: boolean; inventorySlots?: InventorySlot[] };
      if (Array.isArray(payload?.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: payload.inventorySlots });
        if (payload.ok) {
          void this.saveCurrentState(false);
        }
      }
    });

    this.networkSystem.on('storage_transfer_result', (evt) => {
      const payload = evt.payload as {
        ok?: boolean;
        buildingId?: string;
        inventorySlots?: InventorySlot[];
        storage?: InventorySlot[];
      };
      if (!payload) return;
      if (payload.buildingId && Array.isArray(payload.storage)) {
        const box = this.buildingSystem.buildings.find((b) => b.id === payload.buildingId);
        if (box) {
          box.storage = payload.storage.map((s) => ({ item: s.item, quantity: s.quantity }));
        }
      }
      if (Array.isArray(payload.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: payload.inventorySlots });
      }
      if (payload.ok) {
        void this.saveCurrentState(false);
      }
    });

    this.networkSystem.on('discard_result', (evt) => {
      const payload = evt.payload as { ok?: boolean; inventorySlots?: InventorySlot[] };
      if (Array.isArray(payload?.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: payload.inventorySlots });
        if (payload.ok) {
          void this.saveCurrentState(false);
        }
      }
    });

    this.networkSystem.on('wildlife_attack_result', (evt) => {
      const payload = evt.payload as { ok?: boolean; killed?: boolean; inventorySlots?: InventorySlot[] };
      if (Array.isArray(payload?.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: payload.inventorySlots });
      }
      if (payload?.killed) {
        this.recordStat('totalGathered', 1);
        void this.saveCurrentState(false);
      }
    });

    this.networkSystem.on('mushroom_gather_result', (evt) => {
      const payload = evt.payload as { ok?: boolean; inventorySlots?: InventorySlot[] };
      if (Array.isArray(payload?.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: payload.inventorySlots });
      }
      if (payload?.ok) {
        this.recordStat('totalGathered', 1);
        void this.saveCurrentState(false);
      }
    });

    this.networkSystem.on('crop_action_result', (evt) => {
      const payload = evt.payload as {
        ok?: boolean;
        action?: 'plant' | 'water' | 'harvest';
        quantity?: number;
        inventorySlots?: InventorySlot[];
        waterUnits?: number;
        maxWaterUnits?: number;
      };
      if (Array.isArray(payload?.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: payload.inventorySlots });
      }
      if (typeof payload?.waterUnits === 'number' || typeof payload?.maxWaterUnits === 'number') {
        this.onWaterStateChanged?.({
          units: this.networkSystem.playerWaterUnits,
          maxUnits: this.networkSystem.playerMaxWaterUnits,
        });
      }
      if (payload?.ok) {
        if (payload.action === 'harvest' && typeof payload.quantity === 'number' && payload.quantity > 0) {
          this.recordStat('totalGathered', payload.quantity);
        }
        void this.saveCurrentState(false);
      }
    });

    this.networkSystem.on('well_fetch_result', () => {
      this.onWaterStateChanged?.({
        units: this.networkSystem.playerWaterUnits,
        maxUnits: this.networkSystem.playerMaxWaterUnits,
      });
    });

    this.networkSystem.on('water_batch_result', (evt) => {
      this.onWaterStateChanged?.({
        units: this.networkSystem.playerWaterUnits,
        maxUnits: this.networkSystem.playerMaxWaterUnits,
      });
      if (evt.payload?.ok) {
        void this.saveCurrentState(false);
      }
    });

    this.networkSystem.on('farm_plot_purchase_result', (evt) => {
      if (evt.payload?.playerWater) {
        this.onWaterStateChanged?.({
          units: this.networkSystem.playerWaterUnits,
          maxUnits: this.networkSystem.playerMaxWaterUnits,
        });
      }
    });

    this.networkSystem.on('land_parcels_updated', () => {
      this.buildingSystem.setLandParcels(this.networkSystem.landParcels);
      this.onLandParcelsChanged?.({ ...this.networkSystem.landParcels });
    });

    this.networkSystem.on('land_parcel_purchase_result', (evt) => {
      if (evt.payload?.ok) {
        this.buildingSystem.setLandParcels(this.networkSystem.landParcels);
        this.onLandParcelsChanged?.({ ...this.networkSystem.landParcels });
      }
    });

    this.networkSystem.on('ranch_plots_updated', () => {
      this.onRanchPlotsChanged?.({ ...this.networkSystem.ranchPlots });
    });

    this.networkSystem.on('ranch_plot_purchase_result', (evt) => {
      if (evt.payload?.ok) {
        this.onRanchPlotsChanged?.({ ...this.networkSystem.ranchPlots });
      }
    });

    this.networkSystem.on('ranch_animals_updated', () => {
      this.onRanchAnimalsChanged?.({ ...this.networkSystem.ranchAnimals });
    });

    this.networkSystem.on('ranch_animal_purchase_result', (evt) => {
      if (evt.payload?.ok) {
        this.onRanchAnimalsChanged?.({ ...this.networkSystem.ranchAnimals });
      }
    });

    this.networkSystem.on('ranch_buildings_updated', () => {
      this.onRanchBuildingsChanged?.({ ...this.networkSystem.ranchBuildings });
    });

    this.networkSystem.on('ranch_building_result', (evt) => {
      if (evt.payload?.ok) {
        this.onRanchBuildingsChanged?.({ ...this.networkSystem.ranchBuildings });
      }
    });

    this.networkSystem.on('ranch_animal_assign_result', (evt) => {
      if (evt.payload?.ok) {
        this.onRanchAnimalsChanged?.({ ...this.networkSystem.ranchAnimals });
      }
    });

    this.networkSystem.on('ranch_feed_purchase_result', (evt) => {
      const p = evt.payload as { ok?: boolean; remainingGold?: number; inventorySlots?: InventorySlot[] };
      if (p?.ok) {
        this.applyAuthoritativeSnapshot({
          gold: typeof p.remainingGold === 'number' ? p.remainingGold : undefined,
          inventorySlots: Array.isArray(p.inventorySlots) ? p.inventorySlots : undefined,
        });
      }
    });

    this.networkSystem.on('ranch_feed_result', (evt) => {
      const p = evt.payload as { ok?: boolean; inventorySlots?: InventorySlot[] };
      if (p?.ok) {
        if (Array.isArray(p.inventorySlots)) {
          this.applyAuthoritativeSnapshot({ inventorySlots: p.inventorySlots });
        }
        this.onRanchAnimalsChanged?.({ ...this.networkSystem.ranchAnimals });
      }
    });

    this.networkSystem.on('ranch_breeding_result', (evt) => {
      const p = evt.payload as { ok?: boolean; remainingGold?: number };
      if (p?.ok) {
        if (typeof p.remainingGold === 'number') {
          this.applyAuthoritativeSnapshot({ gold: p.remainingGold });
        }
        this.onRanchAnimalsChanged?.({ ...this.networkSystem.ranchAnimals });
        this.onRanchBreedingJobsChanged?.({ ...this.networkSystem.ranchBreedingJobs });
      }
    });

    this.networkSystem.on('ranch_care_updated', () => {
      this.onRanchBreedingJobsChanged?.({ ...this.networkSystem.ranchBreedingJobs });
      this.onRanchCareStateChanged?.(
        this.networkSystem.ranchCareState ? { ...this.networkSystem.ranchCareState } : null
      );
    });

    this.networkSystem.on('ranch_collect_result', (evt) => {
      const p = evt.payload as {
        ok?: boolean;
        inventorySlots?: InventorySlot[];
        ranchProductStorage?: RanchProductStorageMap;
        ranchEconomyLedger?: RanchEconomyPlayerLedger;
      };
      if (p?.ok && Array.isArray(p.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: p.inventorySlots });
      }
      if (p?.ranchProductStorage) {
        this.onRanchProductStorageChanged?.({ ...p.ranchProductStorage });
      }
      if (p?.ranchEconomyLedger) {
        this.onRanchEconomyLedgerChanged?.(p.ranchEconomyLedger);
      }
    });

    this.networkSystem.on('ranch_product_sale_result', (evt) => {
      const p = evt.payload as {
        ok?: boolean;
        remainingGold?: number;
        inventorySlots?: InventorySlot[];
        ranchProductStorage?: RanchProductStorageMap;
        ranchEconomyLedger?: RanchEconomyPlayerLedger;
      };
      if (p?.ok) {
        const snap: { gold?: number; inventorySlots?: InventorySlot[] } = {};
        if (typeof p.remainingGold === 'number') snap.gold = p.remainingGold;
        if (Array.isArray(p.inventorySlots)) snap.inventorySlots = p.inventorySlots;
        if (Object.keys(snap).length > 0) this.applyAuthoritativeSnapshot(snap);
      }
      if (p?.ranchProductStorage) {
        this.onRanchProductStorageChanged?.({ ...p.ranchProductStorage });
      }
      if (p?.ranchEconomyLedger) {
        this.onRanchEconomyLedgerChanged?.(p.ranchEconomyLedger);
      }
    });

    this.networkSystem.on('ranch_animal_sale_result', (evt) => {
      const p = evt.payload as {
        ok?: boolean;
        remainingGold?: number;
        ranchAnimals?: RanchAnimalsMap;
        ranchEconomyLedger?: RanchEconomyPlayerLedger;
      };
      if (p?.ok) {
        if (typeof p.remainingGold === 'number') {
          this.applyAuthoritativeSnapshot({ gold: p.remainingGold });
        }
        this.onRanchAnimalsChanged?.({ ...this.networkSystem.ranchAnimals });
      }
      if (p?.ranchEconomyLedger) {
        this.onRanchEconomyLedgerChanged?.(p.ranchEconomyLedger);
      }
    });

    this.networkSystem.on('ranch_economy_updated', (evt) => {
      const p = evt.payload as {
        ranchProductStorage?: RanchProductStorageMap;
        ranchEconomyLedger?: RanchEconomyPlayerLedger;
      };
      if (p?.ranchProductStorage) {
        this.onRanchProductStorageChanged?.({ ...p.ranchProductStorage });
      }
      if (p?.ranchEconomyLedger) {
        this.onRanchEconomyLedgerChanged?.(p.ranchEconomyLedger);
      }
    });

    this.networkSystem.on('player_renamed', (evt) => {
      const { playerId, playerName } = evt.payload || {};
      if (!playerId || !playerName) return;
      let changed = false;
      for (const b of this.buildingSystem.buildings) {
        if (b.ownerId === playerId && b.placedBy !== playerName) {
          b.placedBy = playerName;
          changed = true;
        }
      }
      if (playerId === this.userId) {
        this.playerProfile.name = playerName;
        this.worldScene?.refreshLocalPlayerNameplate();
        this.houseInteriorScene?.refreshLocalPlayerNameplate();
      }
      if (changed) {
        this.worldScene?.refreshHouseSignLabels();
      }
    });

    this.networkSystem.on('voice_privacy_updated', (evt) => {
      const clean = normalizeVoicePrivacySettings(evt.payload?.voicePrivacy);
      this.playerProfile.voicePrivacy = clean;
      this.onVoicePrivacyChanged?.(clean);
      void this.saveCurrentState(false);
    });

    this.networkSystem.on('daily_reward_state', (evt) => {
      this.onDailyRewardChanged?.((evt.payload as DailyRewardClientState | null) ?? null);
    });

    this.networkSystem.on('daily_reward_claim_result', (evt) => {
      const res = evt.payload as DailyRewardClaimResult | undefined;
      if (!res) return;
      if (typeof res.goldBalance === 'number' && Number.isFinite(res.goldBalance)) {
        this.applyAuthoritativeSnapshot({ gold: res.goldBalance });
      }
      if (res.state) {
        this.onDailyRewardChanged?.(res.state);
      }
      if (res.ok) {
        void this.saveCurrentState(false);
      }
    });

    this.networkSystem.on('daily_tasks_state', (evt) => {
      this.onDailyTasksChanged?.((evt.payload as DailyTasksClientState | null) ?? null);
    });

    this.networkSystem.on('daily_task_claim_result', (evt) => {
      const res = evt.payload as
        | (DailyTaskClaimResult & { progression?: PlayerProgressionSnapshot })
        | undefined;
      if (!res) return;
      if (typeof res.goldBalance === 'number' && Number.isFinite(res.goldBalance)) {
        this.applyAuthoritativeSnapshot({ gold: res.goldBalance });
      }
      if (res.progression) {
        this.playerProfile.level = res.progression.level;
        this.playerProfile.exp = res.progression.exp;
        this.onProgressionChanged?.(res.progression);
        this.worldScene?.refreshLocalPlayerNameplate();
        this.houseInteriorScene?.refreshLocalPlayerNameplate();
      }
      if (res.tasksState) {
        this.onDailyTasksChanged?.(res.tasksState);
      }
      if (res.ok && res.leveledUp && typeof res.newLevel === 'number') {
        const prevLv = typeof res.previousLevel === 'number' ? res.previousLevel : Math.max(1, res.newLevel - 1);
        this.onLevelUp?.({ previousLevel: prevLv, newLevel: res.newLevel });
      }
      if (res.ok) {
        void this.saveCurrentState(false);
      }
    });

    this.networkSystem.on('progression_sync', (evt) => {
      const payload = evt.payload as
        | {
            progression?: PlayerProgressionSnapshot;
            dailyTasks?: DailyTasksClientState;
            leveledUp?: boolean;
            previousLevel?: number;
          }
        | undefined;
      if (!payload) return;
      if (payload.progression) {
        this.playerProfile.level = payload.progression.level;
        this.playerProfile.exp = payload.progression.exp;
        this.onProgressionChanged?.(payload.progression);
        this.worldScene?.refreshLocalPlayerNameplate();
        this.houseInteriorScene?.refreshLocalPlayerNameplate();
      }
      if (payload.dailyTasks) {
        this.onDailyTasksChanged?.(payload.dailyTasks);
      }
      if (payload.leveledUp && payload.progression) {
        const prevLv =
          typeof payload.previousLevel === 'number'
            ? payload.previousLevel
            : Math.max(1, payload.progression.level - 1);
        this.onLevelUp?.({ previousLevel: prevLv, newLevel: payload.progression.level });
      }
    });

    this.networkSystem.on('mailbox_inbox', () => {
      this.onMailboxCountChanged?.(this.networkSystem.unclaimedMailboxCount);
      this.worldScene?.refreshMailboxBadges();
    });

    this.networkSystem.on('mailbox_send_result', (evt) => {
      const payload = evt.payload as { ok?: boolean; inventorySlots?: InventorySlot[] };
      if (Array.isArray(payload?.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: payload.inventorySlots });
        if (payload.ok) {
          void this.saveCurrentState(false);
        }
      }
    });

    this.networkSystem.on('mailbox_claim_result', (evt) => {
      const payload = evt.payload as { ok?: boolean; inventorySlots?: InventorySlot[] };
      this.onMailboxCountChanged?.(this.networkSystem.unclaimedMailboxCount);
      this.worldScene?.refreshMailboxBadges();
      if (Array.isArray(payload?.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: payload.inventorySlots });
        if (payload.ok) {
          this.recordStat('totalGathered', 1);
          void this.saveCurrentState(false);
        }
      }
    });

    this.networkSystem.on('mailbox_notification', (evt) => {
      this.onMailboxCountChanged?.(this.networkSystem.unclaimedMailboxCount);
      this.worldScene?.refreshMailboxBadges();
      if (evt.payload) {
        this.onMailboxNotification?.(evt.payload);
      }
    });

    this.networkSystem.on('house_enter_result', (evt) => {
      const payload = evt.payload as {
        ok?: boolean;
        reason?: string;
        interior?: HouseInteriorRecord;
      } | undefined;
      if (!payload) return;
      if (payload.ok && payload.interior) {
        this.cacheHousePrivacy(payload.interior.houseId, payload.interior.visitorPrivacy);
        this.enterHouseInternal(payload.interior);
      } else if (payload.reason) {
        this.emitUiNotice(payload.reason, 'error', 4500);
      }
    });

    this.networkSystem.on('house_exit_result', (evt) => {
      const payload = evt.payload as {
        ok?: boolean;
        exitTileX?: number;
        exitTileY?: number;
      } | undefined;
      if (payload?.ok && typeof payload.exitTileX === 'number' && typeof payload.exitTileY === 'number') {
        this.exitHouseInternal(payload.exitTileX, payload.exitTileY);
      }
    });

    this.networkSystem.on('house_evicted', (evt) => {
      const payload = evt.payload as {
        houseId?: string;
        exitTileX?: number;
        exitTileY?: number;
        reason?: string;
      } | undefined;
      const exitX = typeof payload?.exitTileX === 'number' ? payload.exitTileX : this.lastOutdoorPosition?.tileX ?? 30;
      const exitY = typeof payload?.exitTileY === 'number' ? payload.exitTileY : this.lastOutdoorPosition?.tileY ?? 30;
      this.exitHouseInternal(
        exitX,
        exitY,
        payload?.reason || '🔒 ပိုင်ရှင်က အိမ်ဝင်ခွင့်ကို ပိတ်လိုက်သဖြင့် အပြင်သို့ ပြန်ထွက်ပေးရပါသည်',
        'warning'
      );
    });

    this.networkSystem.on('house_interior_sync', (evt) => {
      const payload = evt.payload as {
        interior?: HouseInteriorRecord;
        inventorySlots?: InventorySlot[];
        lastAction?: 'place' | 'move' | 'remove' | 'privacy' | 'sync';
      } | undefined;
      if (Array.isArray(payload?.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: payload.inventorySlots });
      }
      if (payload?.interior) {
        this.cacheHousePrivacy(payload.interior.houseId, payload.interior.visitorPrivacy);
        this.offlineHouseInteriors.set(payload.interior.houseId, payload.interior);
        if (this.activeHouseInterior?.houseId === payload.interior.houseId) {
          this.activeHouseInterior = payload.interior;
          this.houseInteriorScene?.syncInterior(payload.interior);
          const isOwner = this.isLocalOwnerOfInterior(payload.interior);
          this.onHouseInteriorStateChanged?.(payload.interior, isOwner);
          if (isOwner && payload.lastAction) {
            if (payload.lastAction === 'place') {
              this.emitUiNotice('✅ ပရိဘောဂ နေရာချပြီး', 'success', 2000);
            } else if (payload.lastAction === 'move') {
              this.emitUiNotice('✅ ပရိဘောဂ ပြောင်းရွှေ့ပြီး', 'success', 2000);
            } else if (payload.lastAction === 'remove') {
              this.emitUiNotice('🎒 ပရိဘောဂ ပြန်သိမ်းပြီး', 'success', 2000);
            }
          }
        }
        void this.saveCurrentState(false);
      }
    });

    this.networkSystem.on('house_privacy_updated', (evt) => {
      const payload = evt.payload as {
        ok?: boolean;
        houseId?: string;
        visitorPrivacy?: HouseInteriorPrivacy;
        reason?: string;
      } | undefined;
      if (!payload) return;
      if (payload.ok && payload.houseId && payload.visitorPrivacy) {
        this.cacheHousePrivacy(payload.houseId, payload.visitorPrivacy);
        if (this.activeHouseInterior?.houseId === payload.houseId) {
          this.activeHouseInterior = {
            ...this.activeHouseInterior,
            visitorPrivacy: payload.visitorPrivacy,
          };
          this.onHouseInteriorStateChanged?.(
            this.activeHouseInterior,
            this.isLocalOwnerOfInterior(this.activeHouseInterior)
          );
        }
        this.emitUiNotice(
          payload.visitorPrivacy === 'owner_only'
            ? '🔒 ပိုင်ရှင်သာ ဝင်ခွင့်ပြောင်းပြီး'
            : '🌐 အားလုံး ဝင်ခွင့်ဖွင့်ပြီး',
          'success',
          2400
        );
      } else if (!payload.ok && payload.reason) {
        this.emitUiNotice(payload.reason, 'error', 4500);
      }
    });

    this.networkSystem.on('house_furniture_rejected', (evt) => {
      const payload = evt.payload as {
        reason?: string;
        inventorySlots?: InventorySlot[];
        interior?: HouseInteriorRecord;
      } | undefined;
      if (Array.isArray(payload?.inventorySlots)) {
        this.applyAuthoritativeSnapshot({ inventorySlots: payload.inventorySlots });
      }
      if (payload?.interior && this.activeHouseInterior?.houseId === payload.interior.houseId) {
        this.activeHouseInterior = payload.interior;
        this.houseInteriorScene?.syncInterior(payload.interior);
        this.onHouseInteriorStateChanged?.(
          payload.interior,
          this.isLocalOwnerOfInterior(payload.interior)
        );
      }
      if (payload?.reason) {
        this.emitUiNotice(payload.reason, 'error', 4500);
      }
    });
  }

  public isOnlineEconomyVerified(): boolean {
    return (
      this.networkSystem.status === 'connected' &&
      Boolean(this.networkSystem.lastRoomState?.goldLedgerVerified) &&
      Boolean(this.networkSystem.lastRoomState?.inventoryVerified)
    );
  }

  public initGame(parentContainerId: string): void {
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
    }

    this.isSceneReady = false;
    const initPos = this.initialPosition || { tileX: 30, tileY: 30 };

    this.worldScene = new WorldScene();
    this.worldScene.joystickVector = { ...this.pendingJoystickVector };
    this.worldScene.isUiOverlayOpen = this.pendingUiOverlayOpen;
    this.worldScene.onToggleGate = (buildingId: string) => {
      this.toggleGate(buildingId);
    };
    this.worldScene.onPlantingSeedChange = (seedItemId: CropSeedItemId | null) => {
      this.onPlantingSeedChange?.(seedItemId);
    };
    this.worldScene.onSelectiveWateringStateChange = (state: SelectiveWateringHudState) => {
      this.onSelectiveWateringStateChanged?.(state);
    };
    this.worldScene.onNearbyWaterPromptChange = (prompt: NearbyPlotWaterPrompt | null) => {
      this.onNearbyWaterPromptChanged?.(prompt);
    };
    this.worldScene.onNearbyFarmPlotHudChange = (info: FarmPlotHudInfo | null) => {
      this.onNearbyFarmPlotHudChanged?.(info);
    };
    this.worldScene.onPlayerWaterPromptAnchorChange = (anchor: PlayerScreenAnchor | null) => {
      this.onPlayerWaterPromptAnchorChanged?.(anchor);
    };
    this.worldScene.onPlayerScreenAnchorChange = (anchor: PlayerScreenAnchor | null) => {
      this.onPlayerScreenAnchorChanged?.(anchor);
    };
    this.worldScene.onBuildTargetScreenAnchorChange = (anchor: PlayerScreenAnchor | null) => {
      this.onBuildTargetScreenAnchorChanged?.(anchor);
    };
    this.worldScene.onOpenMailbox = (building: PlacedBuilding) => {
      this.onOpenMailbox?.(building);
    };
    this.worldScene.onRequestEnterHouse = (building: PlacedBuilding) => {
      this.enterHouse(building);
    };
    this.worldScene.onSceneReady = () => {
      this.isSceneReady = true;
      if (this.worldScene) {
        this.worldScene.joystickVector = { ...this.pendingJoystickVector };
        this.worldScene.isUiOverlayOpen = this.pendingUiOverlayOpen;
      }
      this.onSceneReady?.();
    };
    this.worldScene.setupData({
      mapSystem: this.mapSystem,
      inventorySystem: this.inventorySystem,
      buildingSystem: this.buildingSystem,
      craftingSystem: this.craftingSystem,
      resourceSystem: this.resourceSystem,
      networkSystem: this.networkSystem,
      atmosphereSystem: this.atmosphereSystem,
      graphicsController: this.graphicsController,
      playerProfile: this.playerProfile,
      initialPosition: initPos,
    });

    this.houseInteriorScene = new HouseInteriorScene();
    this.houseInteriorScene.joystickVector = { x: 0, y: 0 };
    this.houseInteriorScene.isUiOverlayOpen = this.pendingUiOverlayOpen;
    this.houseInteriorScene.setupData({
      mapSystem: this.mapSystem,
      inventorySystem: this.inventorySystem,
      networkSystem: this.networkSystem,
      graphicsController: this.graphicsController,
      playerProfile: this.playerProfile,
    });
    this.houseInteriorScene.onInteractionChange = (prompt) => {
      if (this.activeHouseInterior) {
        this.worldScene?.onInteractionChange?.(prompt);
      }
    };
    this.houseInteriorScene.onPlayerScreenAnchorChange = (anchor) => {
      if (this.activeHouseInterior) {
        this.onPlayerScreenAnchorChanged?.(anchor);
      }
    };
    this.houseInteriorScene.onBuildTargetScreenAnchorChange = (anchor) => {
      if (this.activeHouseInterior) {
        this.onBuildTargetScreenAnchorChanged?.(anchor);
      }
    };
    this.houseInteriorScene.onPlacementStatusChange = (status) => {
      this.onInteriorBuildStatusChanged?.(status.active ? status : null);
    };
    this.houseInteriorScene.onSelectedFurnitureChange = (info) => {
      this.onInteriorSelectedFurnitureChanged?.(info);
    };
    this.houseInteriorScene.onNotice = (message, tone = 'warning') => {
      this.emitUiNotice(message, tone, tone === 'error' || tone === 'warning' ? 4500 : 2200);
    };
    this.houseInteriorScene.onSelectRemotePlayer = (peer) => {
      this.worldScene?.onSelectRemotePlayer?.(peer);
    };
    this.houseInteriorScene.onSelectPet = (petId) => {
      this.worldScene?.onSelectPet?.(petId);
    };
    this.houseInteriorScene.onRequestExitHouse = () => {
      this.exitHouse();
    };
    this.houseInteriorScene.onCommitPlaceFurniture = (params) => {
      this.commitInteriorFurniturePlaceOrMove(params);
    };
    this.houseInteriorScene.onCommitRemoveFurniture = (houseId, furnitureId) => {
      this.commitInteriorFurnitureRemove(houseId, furnitureId);
    };

    const parentEl =
      typeof document !== 'undefined' ? document.getElementById(parentContainerId) : null;
    const initWidth = parentEl && parentEl.clientWidth > 0 ? parentEl.clientWidth : window.innerWidth;
    const initHeight = parentEl && parentEl.clientHeight > 0 ? parentEl.clientHeight : window.innerHeight;
    const initialProfile = this.graphicsController.getProfile();

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: parentContainerId,
      width: initWidth,
      height: initHeight,
      pixelArt: true,
      render: {
        pixelArt: true,
        antialias: false,
        roundPixels: true,
      },
      fps: {
        target: initialProfile.targetFps,
        limit: initialProfile.fpsLimit,
        smoothStep: true,
        panicMax: 60,
      },
      backgroundColor: '#1c1917',
      physics: {
        default: 'arcade',
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [this.worldScene],
    };

    this.game = new Phaser.Game(config);
    this.game.scene.add('HouseInteriorScene', this.houseInteriorScene, false);

    this.unsubGraphicsProfile?.();
    this.unsubGraphicsProfile = this.graphicsController.subscribe((nextProfile, nextPref) => {
      this.applyQualityProfileToEngine(nextProfile);
      this.onGraphicsProfileChanged?.(nextProfile, nextPref);
    });

    if (isDevDiagnosticsEnabled() && typeof window !== 'undefined') {
      (window as any).__RANDOM_CITY_PERF__ = {
        getSnapshot: () => this.getDiagnosticsSnapshot(),
        setQuality: (pref: GraphicsQualityPreference) => this.setGraphicsQualityPreference(pref),
      };
    }
  }

  public setJoystickVector(vx: number, vy: number): void {
    this.pendingJoystickVector = { x: vx, y: vy };
    if (this.activeHouseInterior && this.houseInteriorScene) {
      if (this.worldScene) this.worldScene.joystickVector = { x: 0, y: 0 };
      this.houseInteriorScene.joystickVector = { x: vx, y: vy };
      return;
    }
    if (this.worldScene) {
      this.worldScene.joystickVector = { x: vx, y: vy };
    }
  }

  public triggerAction(): void {
    if (this.activeHouseInterior && this.houseInteriorScene) {
      this.houseInteriorScene.triggerInteraction();
      return;
    }
    if (this.worldScene) {
      this.worldScene.triggerInteraction();
    }
  }

  public openManageForBuilding(buildingId: string): boolean {
    if (this.activeHouseInterior) return false;
    return this.worldScene ? this.worldScene.openManageForBuilding(buildingId) : false;
  }

  public openNearbyFarmPlotModal(): boolean {
    if (this.activeHouseInterior) return false;
    return this.worldScene ? this.worldScene.openNearbyFarmPlotModal() : false;
  }

  public triggerJump(): boolean {
    if (this.activeHouseInterior && this.houseInteriorScene) {
      return this.houseInteriorScene.triggerJump();
    }
    return this.worldScene ? this.worldScene.triggerJump() : false;
  }

  public triggerFishingCatch(): void {
    if (this.worldScene) {
      this.worldScene.triggerFishingCatch();
    }
  }

  public cancelFishing(): void {
    if (this.worldScene) {
      this.worldScene.cancelFishing(false);
    }
  }

  public setBuildMode(type: BuildingType | null, movingBuildingId?: string): void {
    if (this.worldScene) {
      this.worldScene.setBuildMode(type, movingBuildingId);
    }
  }

  public setPlantingSeed(seedItemId: CropSeedItemId | null): void {
    if (this.worldScene) {
      this.worldScene.setPlantingSeed(seedItemId);
    } else {
      this.onPlantingSeedChange?.(seedItemId);
    }
  }

  public getWaterState(): { units: number; maxUnits: number } {
    return {
      units: this.networkSystem.playerWaterUnits,
      maxUnits: this.networkSystem.playerMaxWaterUnits,
    };
  }

  public setSelectiveWateringMode(enabled: boolean, preselectPlotId?: string): void {
    if (this.worldScene) {
      this.worldScene.setSelectiveWateringMode(enabled, preselectPlotId);
    } else if (!enabled) {
      this.onSelectiveWateringStateChanged?.({
        active: false,
        maxCapacity: this.networkSystem.playerMaxWaterUnits,
        currentWater: this.networkSystem.playerWaterUnits,
        plantedCount: 0,
        selectedCount: 0,
        selectedTiles: [],
        remainingAfter: this.networkSystem.playerWaterUnits,
      });
    }
  }

  public guideToWaterWell(): void {
    this.worldScene?.guideToWaterWell();
  }

  public clearSelectiveWateringTiles(): void {
    this.worldScene?.clearSelectiveWateringTiles();
  }

  public async submitSelectiveWateringBatch(tiles?: Array<{ tx: number; ty: number }>) {
    if (this.worldScene) {
      return this.worldScene.submitSelectiveWateringBatch(tiles);
    }
    const targetTiles = tiles || [];
    return this.networkSystem.waterCropsBatch(targetTiles);
  }

  public async fetchWaterFromWell() {
    return this.networkSystem.fetchWaterFromWell();
  }

  public rotateBuildPreview(): void {
    if (this.worldScene) {
      this.worldScene.rotateBuildPreview();
    }
  }

  public confirmBuildPlacement(tx?: number, ty?: number): void {
    if (this.worldScene) {
      this.worldScene.confirmPlacementFromUI(tx, ty);
    }
  }

  public unpinBuildPlacement(): void {
    this.worldScene?.unpinBuildPlacement();
  }

  public dismantleBuilding(buildingId: string): boolean {
    if (this.pendingDismantleIds.has(buildingId) || this.worldScene?.hasPendingDismantle(buildingId)) {
      return false;
    }
    if (this.userId && this.networkSystem.status !== 'connected') {
      this.worldScene?.onPlacementNotice?.(
        'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ အဆောက်အအုံ ဖျက်သိမ်းနိုင်ပါသည်',
        'error'
      );
      return false;
    }
    const target = this.buildingSystem.buildings.find((b) => b.id === buildingId);
    if (!target || !this.buildingSystem.isPersonalBuilding(target, this.userId, this.playerProfile.name)) {
      return false;
    }
    if (isHouseType(target.type)) {
      const localRecord = this.offlineHouseInteriors.get(buildingId);
      if (localRecord && hasNonStarterFurniture(localRecord)) {
        this.worldScene?.onPlacementNotice?.(
          '🛋️ အိမ်အတွင်းတွင် ကိုယ်တိုင်ထည့်ထားသော ပရိဘောဂများ ရှိနေသေးသဖြင့် အိမ်ကို မဖျက်သိမ်းနိုင်ပါ (ပရိဘောဂများကို အရင်ပြန်သိမ်းပါ)',
          'error'
        );
        return false;
      }
    }
    const effectiveUid = this.userId || this.playerProfile.name;
    const check = validateDismantleAction(
      this.buildingSystem.buildings,
      buildingId,
      effectiveUid,
      this.buildingSystem.farmPlotOwners
    );
    if (!check.allowed) {
      this.worldScene?.onPlacementNotice?.(
        check.reason || 'ဤအဆောက်အအုံကို ဖျက်သိမ်းခွင့်မရှိပါ',
        'error'
      );
      return false;
    }
    const refundChecks: Array<{ item: typeof target.type; quantity: number }> = [{ item: target.type, quantity: 1 }];
    if (target.type === 'fence_corner_post' && target.attachedLampType) {
      refundChecks.push({ item: target.attachedLampType, quantity: 1 });
    }
    if (!this.inventorySystem.canFitItems(refundChecks)) {
      this.worldScene?.onPlacementNotice?.(
        '🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိသဖြင့် ဖျက်သိမ်း၍မရပါ',
        'error'
      );
      return false;
    }
    this.pendingDismantleIds.add(buildingId);
    const targetSnapshot = { ...target };
    const success = this.buildingSystem.dismantleBuilding(buildingId, this.mapSystem, this.inventorySystem);
    if (success) {
      this.offlineHouseInteriors.delete(buildingId);
      this.saveOfflineHouseInteriorsToStorage();
      this.worldScene?.recordPendingDismantle(targetSnapshot);
      this.worldScene?.renderPlacedBuildings();
      this.networkSystem.broadcastDismantle(buildingId);
      this.saveCurrentState(false);
    }
    setTimeout(() => {
      this.pendingDismantleIds.delete(buildingId);
    }, 600);
    return success;
  }

  public toggleGate(buildingId: string): boolean {
    if (this.userId && this.networkSystem.status !== 'connected') {
      this.worldScene?.onPlacementNotice?.(
        'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ တံခါးဖွင့်/ပိတ်နိုင်ပါသည်',
        'error'
      );
      return false;
    }
    const toggled = this.buildingSystem.toggleGate(buildingId, this.mapSystem);
    if (!toggled) return false;

    this.worldScene?.renderPlacedBuildings();
    this.networkSystem.toggleGate(buildingId);
    this.worldScene?.onPlacementNotice?.(
      toggled.isOpen ? '🚪 ခြံစည်းရိုးတံခါး ဖွင့်လိုက်ပါပြီ' : '🚪 ခြံစည်းရိုးတံခါး ပိတ်လိုက်ပါပြီ',
      'info'
    );
    this.saveCurrentState(false);
    return true;
  }

  public zoomIn(): void {
    if (this.activeHouseInterior && this.houseInteriorScene) {
      this.houseInteriorScene.adjustZoom(WorldScene.ZOOM_STEP);
      return;
    }
    if (this.worldScene) {
      this.worldScene.adjustZoom(WorldScene.ZOOM_STEP);
    }
  }

  public zoomOut(): void {
    if (this.activeHouseInterior && this.houseInteriorScene) {
      this.houseInteriorScene.adjustZoom(-WorldScene.ZOOM_STEP);
      return;
    }
    if (this.worldScene) {
      this.worldScene.adjustZoom(-WorldScene.ZOOM_STEP);
    }
  }

  public resetZoom(): void {
    if (this.worldScene) {
      this.worldScene.resetZoom();
    }
  }

  public setUiOverlayOpen(open: boolean): void {
    this.pendingUiOverlayOpen = open;
    if (this.worldScene) {
      this.worldScene.setUiOverlayOpen(open);
    }
    if (this.houseInteriorScene) {
      this.houseInteriorScene.setUiOverlayOpen(open);
    }
  }

  public syncViewportSize(): void {
    if (!this.game || typeof document === 'undefined') return;
    const parentEl = document.getElementById('phaser-canvas-container');
    const targetW = parentEl && parentEl.clientWidth > 0 ? parentEl.clientWidth : window.innerWidth;
    const targetH = parentEl && parentEl.clientHeight > 0 ? parentEl.clientHeight : window.innerHeight;
    if (targetW > 0 && targetH > 0) {
      if (this.game.scale.width !== targetW || this.game.scale.height !== targetH) {
        this.game.scale.resize(targetW, targetH);
      } else {
        this.game.scale.refresh();
      }
    }
  }

  public setWeatherEffectsEnabled(enabled: boolean): void {
    this.atmosphereSystem.setWeatherEffectsEnabled(enabled);
    this.worldScene?.refreshAtmosphereImmediately();
  }

  public isWeatherEffectsEnabled(): boolean {
    return this.atmosphereSystem.isWeatherEffectsEnabled();
  }

  private contextualHudVisible = true;

  public setContextualHudVisible(visible: boolean): void {
    this.contextualHudVisible = Boolean(visible);
    this.worldScene?.setContextualHudVisible(this.contextualHudVisible);
    this.houseInteriorScene?.setContextualHudVisible(this.contextualHudVisible);
  }

  public isContextualHudVisible(): boolean {
    return this.contextualHudVisible;
  }

  private applyQualityProfileToEngine(profile: QualityProfile): void {
    if (this.game?.loop) {
      this.game.loop.targetFps = profile.targetFps;
      this.game.loop.setFPSLimit(profile.fpsLimit);
    }
    this.worldScene?.applyQualityProfile(profile);
    this.houseInteriorScene?.applyQualityProfile(profile);
    this.networkSystem.setMoveThrottleMs(profile.networkMoveIntervalMs);
  }

  public getGraphicsQualityPreference(): GraphicsQualityPreference {
    return this.graphicsController.getPreference();
  }

  public getActiveGraphicsLevel(): GraphicsQualityLevel {
    return this.graphicsController.getActiveLevel();
  }

  public setGraphicsQualityPreference(pref: GraphicsQualityPreference): QualityProfile {
    return this.graphicsController.setPreference(pref);
  }

  public handleAppVisibilityChange(hidden: boolean): void {
    this.graphicsController.setBackgroundPaused(hidden);
    this.networkSystem.setBackgroundMode(hidden);

    if (hidden) {
      this.worldScene?.handleAppHidden();
      this.game?.loop?.sleep();
      return;
    }

    if (this.game?.loop) {
      this.game.loop.wake(true);
      this.game.loop.resetDelta();
    }
    this.worldScene?.handleAppVisible();
    this.networkSystem.ensureOnlineSyncOnForeground(
      this.activeHouseInterior && this.houseInteriorScene
        ? this.houseInteriorScene.playerTileX
        : this.worldScene?.playerTileX ?? this.initialPosition.tileX,
      this.activeHouseInterior && this.houseInteriorScene
        ? this.houseInteriorScene.playerTileY
        : this.worldScene?.playerTileY ?? this.initialPosition.tileY,
      this.activeHouseInterior && this.houseInteriorScene
        ? this.houseInteriorScene.playerDirection
        : this.worldScene?.playerDirection ?? this.initialPosition.facingDirection
    );
  }

  public getDiagnosticsSnapshot(): PerformanceDiagnosticsSnapshot {
    return this.graphicsController.getDiagnosticsSnapshot();
  }

  public getVoicePrivacy(): VoicePrivacySettings {
    return normalizeVoicePrivacySettings(this.playerProfile.voicePrivacy);
  }

  public updateVoicePrivacy(next: VoicePrivacySettings): VoicePrivacySettings {
    const clean = normalizeVoicePrivacySettings(next);
    this.playerProfile.voicePrivacy = clean;
    this.onVoicePrivacyChanged?.(clean);
    this.networkSystem.updateVoicePrivacy(clean);
    void this.saveCurrentState(true);
    return clean;
  }

  public requestMailboxInbox() {
    return this.networkSystem.requestMailboxInbox();
  }

  public sendMailboxGift(params: {
    recipientUid: string;
    recipientName?: string;
    items: Array<{ itemId: ItemId | string; quantity: number }>;
    note?: string;
  }) {
    return this.networkSystem.sendMailboxGift(params);
  }

  public claimMailboxParcel(parcelId: string) {
    return this.networkSystem.claimMailboxParcel(parcelId);
  }

  public async buyClothing(itemId: string): Promise<ClothingPurchaseResult> {
    if (!this.isOnlineEconomyVerified()) {
      return {
        ok: false,
        messageMy: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ဝတ်စုံဝယ်ယူနိုင်ပါသည်',
      };
    }

    const res = await this.networkSystem.executeShopTrade('buy_clothing', itemId, 1);
    if (res.ok) {
      return {
        ok: true,
        messageMy: 'ဝတ်စုံအသစ်ကို အောင်မြင်စွာ ဝယ်ယူပြီးပါပြီ! ဗီရိုထဲတွင် ချက်ချင်းဝတ်ဆင်နိုင်ပါသည်။',
      };
    }
    return {
      ok: false,
      messageMy: res.reason || 'ဝတ်စုံဝယ်ယူမှု မအောင်မြင်ပါ',
    };
  }

  public async executeShopItemTrade(
    action: 'buy_item' | 'sell_item',
    itemId: string,
    quantity = 1,
    shopSource?: 'farmer_npc' | 'town_center'
  ): Promise<{
    ok: boolean;
    balance: number;
    goldDelta: number;
    reason?: string;
    code?: string;
  }> {
    if (!this.isOnlineEconomyVerified()) {
      return {
        ok: false,
        balance: this.inventorySystem.coins,
        goldDelta: 0,
        code: 'OFFLINE',
        reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ဈေးဝယ်/ရောင်းချနိုင်ပါသည်',
      };
    }

    const prevGold = this.inventorySystem.coins;
    const cleanQty = Math.max(1, Math.min(99, Math.floor(Number.isFinite(quantity) ? quantity : 1)));
    const res = await this.networkSystem.executeShopTrade(action, itemId, cleanQty, shopSource);
    const nextBalance =
      typeof res.balance === 'number' && Number.isFinite(res.balance)
        ? Math.max(0, Math.round(res.balance))
        : this.inventorySystem.coins;

    if (res.ok) {
      const goldDelta = Math.max(0, nextBalance - prevGold);
      if (action === 'sell_item' && goldDelta > 0) {
        this.recordStat('totalSoldGold', goldDelta);
      }
      await this.saveCurrentState(false);
      return {
        ok: true,
        balance: nextBalance,
        goldDelta,
      };
    }

    return {
      ok: false,
      balance: nextBalance,
      goldDelta: 0,
      code: res.code,
      reason: res.reason || 'အရောင်းအဝယ် အတည်ပြုမှု မအောင်မြင်ပါ',
    };
  }

  public async craftRecipe(recipeId: string): Promise<{ ok: boolean; reason?: string }> {
    const recipe = this.craftingSystem.recipes.find((r) => r.id === recipeId);
    if (!recipe) {
      return { ok: false, reason: 'ဖန်တီးမှုပုံစံငယ် ရှာမတွေ့ပါ' };
    }
    const nearWb = this.worldScene?.isNearCraftStation ?? true;
    const nearCf = this.worldScene?.isNearCampfire ?? false;
    const canLocal = this.craftingSystem.canCraft(recipe, this.inventorySystem, nearWb, nearCf);
    if (!canLocal.can) {
      return { ok: false, reason: canLocal.reason || 'လိုအပ်သော ပစ္စည်းများ မပြည့်စုံသေးပါ' };
    }

    if (this.userId) {
      if (!this.isOnlineEconomyVerified()) {
        return {
          ok: false,
          reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ပစ္စည်းဖန်တီးနိုင်ပါသည်',
        };
      }
      const res = await this.networkSystem.requestCraft(recipeId);
      if (res.ok) {
        this.recordStat('totalCrafted', 1);
        await this.saveCurrentState(false);
      }
      return {
        ok: res.ok,
        reason: res.reason,
      };
    }

    if (!this.inventorySystem.canFitItem(recipe.resultItem, recipe.resultCount)) {
      return { ok: false, reason: '🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိပါ' };
    }

    const ok = this.craftingSystem.craft(recipe, this.inventorySystem, nearWb, nearCf);
    if (ok) {
      this.recordStat('totalCrafted', 1);
      await this.saveCurrentState(false);
      return { ok: true };
    }
    return { ok: false, reason: 'ဖန်တီးမှု မအောင်မြင်ပါ' };
  }

  public async transferStorageItem(
    building: PlacedBuilding,
    direction: 'deposit' | 'withdraw',
    itemId: ItemId,
    quantity = 1
  ): Promise<{ ok: boolean; storage?: InventorySlot[]; reason?: string }> {
    if (this.userId) {
      if (!this.isOnlineEconomyVerified()) {
        return {
          ok: false,
          reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ သေတ္တာအသုံးပြုနိုင်ပါသည်',
        };
      }
      const res = await this.networkSystem.requestStorageTransfer(building.id, direction, itemId, quantity);
      if (res.ok && Array.isArray(res.storage)) {
        building.storage = res.storage.map((s) => ({ item: s.item, quantity: s.quantity }));
      }
      return {
        ok: res.ok,
        storage: res.storage,
        reason: res.reason,
      };
    }

    if (!building.storage) {
      building.storage = [];
    }
    if (direction === 'deposit') {
      if (!this.inventorySystem.hasItem(itemId, 1)) {
        return { ok: false, reason: 'အိတ်ထဲတွင် ပစ္စည်းမရှိပါ' };
      }
      this.inventorySystem.removeItem(itemId, 1);
      const existing = building.storage.find((s) => s.item === itemId);
      if (existing) {
        existing.quantity += 1;
      } else {
        building.storage.push({ item: itemId, quantity: 1 });
      }
      await this.saveCurrentState(false);
      return { ok: true, storage: building.storage };
    } else {
      const existing = building.storage.find((s) => s.item === itemId);
      if (!existing || existing.quantity <= 0) {
        return { ok: false, reason: 'သေတ္တာထဲတွင် ပစ္စည်းမရှိပါ' };
      }
      if (!this.inventorySystem.canFitItem(itemId, 1)) {
        return { ok: false, reason: '🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိပါ' };
      }
      existing.quantity -= 1;
      if (existing.quantity <= 0) {
        building.storage = building.storage.filter((s) => s.item !== itemId);
      }
      this.inventorySystem.addItem(itemId, 1);
      await this.saveCurrentState(false);
      return { ok: true, storage: building.storage };
    }
  }

  public async discardItem(
    itemId: ItemId,
    quantity = 1
  ): Promise<{ ok: boolean; inventorySlots?: InventorySlot[]; reason?: string }> {
    if (isStarterTool(itemId)) {
      return { ok: false, reason: '🛡️ အခြေခံကိရိယာ ဖြစ်၍ စွန့်ပစ်၍မရပါ' };
    }

    const cleanQty = Math.max(1, Math.min(99, Math.floor(Number.isFinite(quantity) ? quantity : 1)));
    if (!this.inventorySystem.hasItem(itemId, cleanQty)) {
      return { ok: false, reason: 'အိတ်ထဲတွင် စွန့်ပစ်ရန် ပစ္စည်းမလုံလောက်ပါ' };
    }

    if (this.userId) {
      if (!this.isOnlineEconomyVerified()) {
        return {
          ok: false,
          reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်အတည်ပြုပြီးမှသာ ပစ္စည်းစွန့်ပစ်နိုင်ပါသည်',
        };
      }
      const res = await this.networkSystem.requestDiscardItem(itemId, cleanQty);
      return {
        ok: res.ok,
        inventorySlots: res.inventorySlots,
        reason: res.reason,
      };
    }

    this.inventorySystem.removeItem(itemId, cleanQty);
    await this.saveCurrentState(false);
    return { ok: true, inventorySlots: this.inventorySystem.serialize().slots };
  }

  public recordOwnedFarmPlot(plotId: string): void {
    if (!plotId) return;
    const existing = this.playerWorldChanges.ownedFarmPlots || [];
    if (!existing.includes(plotId)) {
      this.playerWorldChanges = {
        ...this.playerWorldChanges,
        ownedFarmPlots: [...existing, plotId],
      };
    }
  }

  public purchaseFarmPlot(plotId: string): Promise<{
    ok: boolean;
    plotId: string;
    code?: string;
    message: string;
    owner?: FarmPlotOwnerRecord;
    remainingGold?: number;
  }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        plotId,
        code: 'OFFLINE',
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ စိုက်ပျိုးမြေကွက် ဝယ်ယူနိုင်ပါသည်',
      });
    }

    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({
          ok: false,
          plotId,
          code: 'TIMEOUT',
          message: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ခဏအကြာ ထပ်မံကြိုးစားပါ',
        });
      }, 8000);

      unsub = this.networkSystem.on('farm_plot_purchase_result', (evt) => {
        const res = evt.payload as {
          ok: boolean;
          plotId: string;
          code?: string;
          message: string;
          owner?: FarmPlotOwnerRecord;
          remainingGold?: number;
        };
        if (!res || res.plotId !== plotId) return;
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();

        if (res.ok) {
          if (typeof res.remainingGold === 'number' && Number.isFinite(res.remainingGold)) {
            const delta = res.remainingGold - this.inventorySystem.coins;
            if (delta !== 0) {
              this.inventorySystem.addCoins(delta);
            }
            this.playerProfile.coins = res.remainingGold;
          }
          this.buildingSystem.setFarmPlotOwners(this.networkSystem.farmPlotOwners);
          this.recordOwnedFarmPlot(plotId);
          this.worldScene?.renderFarmPlotOwnershipOverlays();
          this.onClothingChanged?.();
          void this.saveCurrentState(true);
        }

        resolve(res);
      });

      const sent = this.networkSystem.buyFarmPlot(plotId);
      if (!sent && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({
          ok: false,
          plotId,
          code: 'OFFLINE',
          message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်',
        });
      }
    });
  }

  public buyLandParcel(parcelId: string): Promise<{
    ok: boolean;
    parcelId: string;
    code?: string;
    message: string;
    owner?: LandParcelOwnerRecord;
    remainingGold?: number;
  }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        parcelId,
        code: 'OFFLINE',
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ မြေကွက်ဝယ်ယူနိုင်ပါသည်',
      });
    }

    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({
          ok: false,
          parcelId,
          code: 'TIMEOUT',
          message: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ခဏအကြာ ထပ်မံကြိုးစားပါ',
        });
      }, 8000);

      unsub = this.networkSystem.on('land_parcel_purchase_result', (evt) => {
        const res = evt.payload as {
          ok: boolean;
          parcelId: string;
          code?: string;
          message: string;
          owner?: LandParcelOwnerRecord;
          remainingGold?: number;
        };
        if (!res || res.parcelId !== parcelId) return;
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();

        if (res.ok) {
          if (typeof res.remainingGold === 'number' && Number.isFinite(res.remainingGold)) {
            this.applyAuthoritativeSnapshot({ gold: res.remainingGold });
          }
          this.buildingSystem.setLandParcels(this.networkSystem.landParcels);
          this.worldScene?.renderLandParcelOwnershipOverlays();
          this.onLandParcelsChanged?.({ ...this.networkSystem.landParcels });
          void this.saveCurrentState(true);
        }

        resolve(res);
      });

      const sent = this.networkSystem.buyLandParcel(parcelId);
      if (!sent && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({
          ok: false,
          parcelId,
          code: 'OFFLINE',
          message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်',
        });
      }
    });
  }

  public buyRanchPlot(plotId: string, txId?: string): Promise<{
    ok: boolean;
    plotId: string;
    code?: string;
    message: string;
    owner?: RanchPlotOwnerRecord;
    remainingGold?: number;
  }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        plotId,
        code: 'OFFLINE',
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ မွေးမြူရေးမြေကွက် ဝယ်ယူနိုင်ပါသည်',
      });
    }

    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({
          ok: false,
          plotId,
          code: 'TIMEOUT',
          message: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ခဏအကြာ ထပ်မံကြိုးစားပါ',
        });
      }, 8000);

      unsub = this.networkSystem.on('ranch_plot_purchase_result', (evt) => {
        const res = evt.payload as {
          ok: boolean;
          plotId: string;
          code?: string;
          message: string;
          owner?: RanchPlotOwnerRecord;
          remainingGold?: number;
        };
        if (!res || res.plotId !== plotId) return;
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();

        if (res.ok) {
          if (typeof res.remainingGold === 'number' && Number.isFinite(res.remainingGold)) {
            this.applyAuthoritativeSnapshot({ gold: res.remainingGold });
          }
          this.worldScene?.renderRanchPlotOwnershipOverlays();
          this.onRanchPlotsChanged?.({ ...this.networkSystem.ranchPlots });
          void this.saveCurrentState(true);
        }

        resolve(res);
      });

      const sent = this.networkSystem.buyRanchPlot(plotId, txId);
      if (!sent && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({
          ok: false,
          plotId,
          code: 'OFFLINE',
          message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်',
        });
      }
    });
  }

  public buyRanchAnimal(
    animalType: LivestockKind,
    ranchPlotId: string,
    gender?: LivestockGender,
    txId?: string
  ): Promise<{
    ok: boolean;
    animalType: string;
    ranchPlotId: string;
    code?: string;
    message: string;
    animal?: RanchAnimalRecord;
    remainingGold?: number;
  }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        animalType,
        ranchPlotId,
        code: 'OFFLINE',
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ တိရစ္ဆာန်ဝယ်ယူနိုင်ပါသည်',
      });
    }

    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({
          ok: false,
          animalType,
          ranchPlotId,
          code: 'TIMEOUT',
          message: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ခဏအကြာ ထပ်မံကြိုးစားပါ',
        });
      }, 8000);

      unsub = this.networkSystem.on('ranch_animal_purchase_result', (evt) => {
        const res = evt.payload as {
          ok: boolean;
          animalType: string;
          ranchPlotId: string;
          code?: string;
          message: string;
          animal?: RanchAnimalRecord;
          remainingGold?: number;
        };
        if (!res || res.animalType !== animalType || res.ranchPlotId !== ranchPlotId) return;
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();

        if (res.ok) {
          if (typeof res.remainingGold === 'number' && Number.isFinite(res.remainingGold)) {
            this.applyAuthoritativeSnapshot({ gold: res.remainingGold });
          }
          this.onRanchAnimalsChanged?.({ ...this.networkSystem.ranchAnimals });
          void this.saveCurrentState(true);
        }

        resolve(res);
      });

      const sent = this.networkSystem.buyRanchAnimal(animalType, ranchPlotId, gender, txId);
      if (!sent && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({
          ok: false,
          animalType,
          ranchPlotId,
          code: 'OFFLINE',
          message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်',
        });
      }
    });
  }

  public placeRanchBuilding(
    type: RanchBuildingType,
    ranchPlotId: string,
    tileX: number,
    tileY: number
  ): Promise<{ ok: boolean; message: string; building?: RanchBuildingRecord }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({ ok: false, message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ တည်ဆောက်နိုင်ပါသည်' });
    }
    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({ ok: false, message: 'ဆာဗာတုံ့ပြန်မှု ကြာမြင့်နေပါသည်' });
      }, 8000);
      unsub = this.networkSystem.on('ranch_building_result', (evt) => {
        const res = evt.payload as { ok: boolean; action: string; message: string; building?: RanchBuildingRecord };
        if (!res || res.action !== 'place' || settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve(res);
      });
      if (!this.networkSystem.placeRanchBuilding(type, ranchPlotId, tileX, tileY) && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({ ok: false, message: 'ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်' });
      }
    });
  }

  public moveRanchBuilding(
    buildingId: string,
    tileX: number,
    tileY: number
  ): Promise<{ ok: boolean; message: string; building?: RanchBuildingRecord }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({ ok: false, message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ရွှေ့ပြောင်းနိုင်ပါသည်' });
    }
    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({ ok: false, message: 'ဆာဗာတုံ့ပြန်မှု ကြာမြင့်နေပါသည်' });
      }, 8000);
      unsub = this.networkSystem.on('ranch_building_result', (evt) => {
        const res = evt.payload as { ok: boolean; action: string; buildingId?: string; message: string; building?: RanchBuildingRecord };
        if (!res || res.action !== 'move' || res.buildingId !== buildingId || settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve(res);
      });
      if (!this.networkSystem.moveRanchBuilding(buildingId, tileX, tileY) && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({ ok: false, message: 'ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်' });
      }
    });
  }

  public removeRanchBuilding(buildingId: string): Promise<{ ok: boolean; message: string }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({ ok: false, message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ဖယ်ရှားနိုင်ပါသည်' });
    }
    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({ ok: false, message: 'ဆာဗာတုံ့ပြန်မှု ကြာမြင့်နေပါသည်' });
      }, 8000);
      unsub = this.networkSystem.on('ranch_building_result', (evt) => {
        const res = evt.payload as { ok: boolean; action: string; buildingId?: string; message: string };
        if (!res || res.action !== 'remove' || res.buildingId !== buildingId || settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve(res);
      });
      if (!this.networkSystem.removeRanchBuilding(buildingId) && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({ ok: false, message: 'ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်' });
      }
    });
  }

  public assignRanchAnimal(
    animalId: string,
    buildingId: string | null
  ): Promise<{ ok: boolean; message: string; animal?: RanchAnimalRecord }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({ ok: false, message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ လုပ်ဆောင်နိုင်ပါသည်' });
    }
    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({ ok: false, message: 'ဆာဗာတုံ့ပြန်မှု ကြာမြင့်နေပါသည်' });
      }, 8000);
      unsub = this.networkSystem.on('ranch_animal_assign_result', (evt) => {
        const res = evt.payload as { ok: boolean; animalId: string; message: string; animal?: RanchAnimalRecord };
        if (!res || res.animalId !== animalId || settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve(res);
      });
      if (!this.networkSystem.assignRanchAnimal(animalId, buildingId) && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({ ok: false, message: 'ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်' });
      }
    });
  }

  public buyRanchFeed(
    itemId: LivestockFeedItemId,
    quantity: number
  ): Promise<{
    ok: boolean;
    message: string;
    remainingGold?: number;
    inventorySlots?: InventorySlot[];
    code?: string;
  }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({ ok: false, message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ဝယ်ယူနိုင်ပါသည်' });
    }
    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      let txId: string | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({ ok: false, message: 'ဆာဗာတုံ့ပြန်မှု ကြာမြင့်နေပါသည်' });
      }, 8000);
      unsub = this.networkSystem.on('ranch_feed_purchase_result', (evt) => {
        const res = evt.payload as {
          ok: boolean;
          txId?: string;
          message: string;
          remainingGold?: number;
          inventorySlots?: InventorySlot[];
          code?: string;
        };
        if (!res || settled || (txId && res.txId && res.txId !== txId)) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve(res);
      });
      txId = this.networkSystem.buyRanchFeed(itemId, quantity);
      if (!txId && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({ ok: false, message: 'ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်' });
      }
    });
  }

  public feedRanchAnimals(params: {
    animalIds?: string[];
    ranchPlotId?: string;
    buildingId?: string;
  }): Promise<{
    ok: boolean;
    message: string;
    fedAnimalIds: string[];
    skippedAnimalIds: string[];
    code?: string;
  }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ အစာကျွေးနိုင်ပါသည်',
        fedAnimalIds: [],
        skippedAnimalIds: [],
      });
    }
    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      let txId: string | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({
          ok: false,
          message: 'ဆာဗာတုံ့ပြန်မှု ကြာမြင့်နေပါသည်',
          fedAnimalIds: [],
          skippedAnimalIds: [],
        });
      }, 8000);
      unsub = this.networkSystem.on('ranch_feed_result', (evt) => {
        const res = evt.payload as {
          ok: boolean;
          txId?: string;
          message: string;
          fedAnimalIds: string[];
          skippedAnimalIds: string[];
          code?: string;
        };
        if (!res || settled || (txId && res.txId && res.txId !== txId)) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve(res);
      });
      txId = this.networkSystem.feedRanchAnimals(params);
      if (!txId && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({
          ok: false,
          message: 'ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်',
          fedAnimalIds: [],
          skippedAnimalIds: [],
        });
      }
    });
  }

  public startRanchBreeding(
    maleAnimalId: string,
    femaleAnimalId: string
  ): Promise<{
    ok: boolean;
    message: string;
    job?: RanchBreedingJobRecord;
    remainingGold?: number;
    code?: string;
  }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({ ok: false, message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ မျိုးပွားနိုင်ပါသည်' });
    }
    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      let txId: string | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({ ok: false, message: 'ဆာဗာတုံ့ပြန်မှု ကြာမြင့်နေပါသည်' });
      }, 8000);
      unsub = this.networkSystem.on('ranch_breeding_result', (evt) => {
        const res = evt.payload as {
          ok: boolean;
          txId?: string;
          message: string;
          job?: RanchBreedingJobRecord;
          remainingGold?: number;
          code?: string;
        };
        if (!res || settled || (txId && res.txId && res.txId !== txId)) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve(res);
      });
      txId = this.networkSystem.startRanchBreeding(maleAnimalId, femaleAnimalId);
      if (!txId && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({ ok: false, message: 'ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်' });
      }
    });
  }

  public collectRanchProducts(buildingId: string): Promise<{
    ok: boolean;
    message: string;
    collectedQty: number;
    remainingPending: number;
    partial?: boolean;
    productId?: RanchProductItemId;
    code?: string;
  }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ထွက်ကုန်သိမ်းယူနိုင်ပါသည်',
        collectedQty: 0,
        remainingPending: 0,
      });
    }
    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      let txId: string | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({
          ok: false,
          message: 'ဆာဗာတုံ့ပြန်မှု ကြာမြင့်နေပါသည်',
          collectedQty: 0,
          remainingPending: 0,
        });
      }, 8000);
      unsub = this.networkSystem.on('ranch_collect_result', (evt) => {
        const res = evt.payload as any;
        if (!res || settled || (txId && res.txId && res.txId !== txId)) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve(res);
      });
      txId = this.networkSystem.collectRanchProducts(buildingId);
      if (!txId && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({
          ok: false,
          message: 'ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်',
          collectedQty: 0,
          remainingPending: 0,
        });
      }
    });
  }

  public sellRanchProducts(params: {
    productId: RanchProductItemId;
    source?: 'inventory' | 'storage';
    buildingId?: string;
    quantity?: number;
    sellAll?: boolean;
  }): Promise<{
    ok: boolean;
    message: string;
    soldQty: number;
    unitPrice: number;
    goldEarned: number;
    remainingGold?: number;
    code?: string;
  }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ရောင်းချနိုင်ပါသည်',
        soldQty: 0,
        unitPrice: 0,
        goldEarned: 0,
      });
    }
    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      let txId: string | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({
          ok: false,
          message: 'ဆာဗာတုံ့ပြန်မှု ကြာမြင့်နေပါသည်',
          soldQty: 0,
          unitPrice: 0,
          goldEarned: 0,
        });
      }, 8000);
      unsub = this.networkSystem.on('ranch_product_sale_result', (evt) => {
        const res = evt.payload as any;
        if (!res || settled || (txId && res.txId && res.txId !== txId)) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve(res);
      });
      txId = this.networkSystem.sellRanchProducts(params);
      if (!txId && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({
          ok: false,
          message: 'ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်',
          soldQty: 0,
          unitPrice: 0,
          goldEarned: 0,
        });
      }
    });
  }

  public sellLiveAnimal(animalId: string): Promise<{
    ok: boolean;
    message: string;
    goldEarned: number;
    remainingGold?: number;
    code?: string;
  }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ တိရစ္ဆာန် ရောင်းချနိုင်ပါသည်',
        goldEarned: 0,
      });
    }
    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      let txId: string | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({
          ok: false,
          message: 'ဆာဗာတုံ့ပြန်မှု ကြာမြင့်နေပါသည်',
          goldEarned: 0,
        });
      }, 8000);
      unsub = this.networkSystem.on('ranch_animal_sale_result', (evt) => {
        const res = evt.payload as any;
        if (!res || settled || (txId && res.txId && res.txId !== txId)) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve(res);
      });
      txId = this.networkSystem.sellLiveAnimal(animalId);
      if (!txId && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({
          ok: false,
          message: 'ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်',
          goldEarned: 0,
        });
      }
    });
  }

  public waterFarmPlot(plotId: string): Promise<{
    ok: boolean;
    plotId: string;
    code?: string;
    message: string;
    waterState?: FarmPlotWaterStateRecord;
  }> {
    if (this.networkSystem.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        plotId,
        code: 'OFFLINE',
        message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ရေလောင်းနိုင်ပါသည်',
      });
    }

    return new Promise((resolve) => {
      let settled = false;
      let unsub: (() => void) | null = null;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        unsub?.();
        resolve({
          ok: false,
          plotId,
          code: 'TIMEOUT',
          message: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ခဏအကြာ ထပ်မံကြိုးစားပါ',
        });
      }, 6000);

      unsub = this.networkSystem.on('farm_water_result', (evt) => {
        const res = evt.payload as {
          ok: boolean;
          plotId: string;
          code?: string;
          reason?: string;
          record?: FarmPlotWaterStateRecord;
        };
        if (!res || res.plotId !== plotId) return;
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        if (res.ok) {
          this.worldScene?.renderFarmPlotOwnershipOverlays();
        }
        resolve({
          ok: res.ok,
          plotId: res.plotId,
          code: res.code,
          message: res.ok
            ? '💧 စိုက်ပျိုးမြေကွက်ကို ရေလောင်းပြီးပါပြီ'
            : res.reason || 'စိုက်ပျိုးမြေကွက် ရေလောင်း၍မရပါ',
          waterState: res.record,
        });
      });

      const sent = this.networkSystem.waterFarmPlot(plotId);
      if (!sent && !settled) {
        settled = true;
        clearTimeout(timer);
        unsub?.();
        resolve({
          ok: false,
          plotId,
          code: 'OFFLINE',
          message: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်',
        });
      }
    });
  }

  public equipClothing(itemId: string): ClothingEquipResult {
    const result = ClothingSystem.equipClothing(itemId, this.playerProfile);
    if (result.ok && result.equippedClothing) {
      this.worldScene?.applyEquippedClothing(result.equippedClothing);
      this.houseInteriorScene?.applyEquippedClothing(result.equippedClothing);
      this.networkSystem.broadcastOutfit(result.equippedClothing);
      this.onClothingChanged?.();
      this.saveCurrentState(true);
    }
    return result;
  }

  public unequipClothing(slot: ClothingEquipmentSlot): ClothingEquipResult {
    const result = ClothingSystem.unequipSlot(slot, this.playerProfile);
    if (result.ok && result.equippedClothing) {
      this.worldScene?.applyEquippedClothing(result.equippedClothing);
      this.houseInteriorScene?.applyEquippedClothing(result.equippedClothing);
      this.networkSystem.broadcastOutfit(result.equippedClothing);
      this.onClothingChanged?.();
      this.saveCurrentState(true);
    }
    return result;
  }

  public unequipAllClothing(): ClothingEquipResult {
    const result = ClothingSystem.unequipAll(this.playerProfile);
    if (result.ok && result.equippedClothing) {
      this.worldScene?.applyEquippedClothing(result.equippedClothing);
      this.houseInteriorScene?.applyEquippedClothing(result.equippedClothing);
      this.networkSystem.broadcastOutfit(result.equippedClothing);
      this.onClothingChanged?.();
      this.saveCurrentState(true);
    }
    return result;
  }

  // ==================== HOUSE INTERIOR TRANSITION & FURNITURE CONTROLS ====================

  private getOfflineInteriorStorageKey(): string {
    return `rc_offline_house_interiors_v1_${this.userId || 'local'}`;
  }

  private ensureOfflineInteriorsLoaded(): void {
    if (this.offlineHouseInteriors.size > 0 || typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(this.getOfflineInteriorStorageKey());
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, HouseInteriorRecord>;
      if (parsed && typeof parsed === 'object') {
        for (const [id, rec] of Object.entries(parsed)) {
          if (rec && rec.houseId) {
            this.offlineHouseInteriors.set(id, rec);
          }
        }
      }
    } catch {
      // Ignore corrupt localStorage fallback
    }
  }

  private saveOfflineHouseInteriorsToStorage(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const out: Record<string, HouseInteriorRecord> = {};
      for (const [k, v] of this.offlineHouseInteriors.entries()) {
        out[k] = v;
      }
      localStorage.setItem(this.getOfflineInteriorStorageKey(), JSON.stringify(out));
    } catch {
      // Ignore quota exceeded
    }
  }

  private cacheHousePrivacy(houseId: string, privacy: HouseInteriorPrivacy): void {
    if (this.housePrivacyById[houseId] === privacy) return;
    this.housePrivacyById = {
      ...this.housePrivacyById,
      [houseId]: privacy,
    };
    this.onHousePrivacyCacheChanged?.(this.housePrivacyById);
  }

  private isLocalOwnerOfInterior(interior: HouseInteriorRecord): boolean {
    const uid = this.userId || '';
    if (uid && interior.ownerId) {
      return interior.ownerId === uid;
    }
    const b = this.buildingSystem.buildings.find((x) => x.id === interior.houseId);
    return b
      ? this.buildingSystem.isPersonalBuilding(b, this.userId, this.playerProfile.name)
      : interior.ownerName === this.playerProfile.name;
  }

  public enterHouse(building: PlacedBuilding): void {
    if (!building || !isHouseType(building.type)) return;
    if (this.activeHouseInterior) return;

    if (this.worldScene) {
      this.lastOutdoorPosition = this.worldScene.getSafeSavePosition();
    }

    if (this.userId && this.networkSystem.status === 'connected') {
      this.networkSystem.enterHouse(building.id);
      return;
    }

    if (this.userId) {
      this.worldScene?.onPlacementNotice?.(
        'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ အိမ်ထဲသို့ ဝင်ရောက်နိုင်ပါသည်',
        'error'
      );
      return;
    }

    // Offline single-player fallback
    this.ensureOfflineInteriorsLoaded();
    let interior = this.offlineHouseInteriors.get(building.id);
    if (!interior) {
      interior = createDefaultHouseInterior({
        id: building.id,
        type: building.type,
        ownerId: this.userId || 'local',
        placedBy: building.placedBy || this.playerProfile.name,
      });
      interior.visitorPrivacy = this.housePrivacyById[building.id] ?? 'owner_only';
      this.offlineHouseInteriors.set(building.id, interior);
      this.saveOfflineHouseInteriorsToStorage();
    }
    this.enterHouseInternal(interior);
  }

  private enterHouseInternal(interior: HouseInteriorRecord): void {
    if (!this.game || !this.houseInteriorScene) return;

    if (this.worldScene) {
      this.lastOutdoorPosition = this.worldScene.getSafeSavePosition();
      this.worldScene.setBuildMode(null);
      this.worldScene.setSelectiveWateringMode(false);
      this.worldScene.setPlantingSeed(null);
      this.worldScene.joystickVector = { x: 0, y: 0 };
      this.worldScene.onInteractionChange?.(null);
      this.worldScene.onNearbyFarmPlotHudChange?.(null);
      this.worldScene.onNearbyWaterPromptChange?.(null);
      this.worldScene.scene.sleep();
    }

    const isOwner = this.isLocalOwnerOfInterior(interior);
    this.activeHouseInterior = interior;
    this.houseInteriorScene.joystickVector = { ...this.pendingJoystickVector };
    this.houseInteriorScene.isUiOverlayOpen = this.pendingUiOverlayOpen;

    const sceneMgr = this.game.scene;
    if (sceneMgr.isSleeping('HouseInteriorScene')) {
      sceneMgr.wake('HouseInteriorScene');
      this.houseInteriorScene.loadInterior(interior, isOwner);
    } else if (sceneMgr.isActive('HouseInteriorScene')) {
      this.houseInteriorScene.loadInterior(interior, isOwner);
    } else {
      sceneMgr.start('HouseInteriorScene', { interior, isOwner });
    }

    this.onHouseInteriorStateChanged?.(interior, isOwner);
    this.emitUiNotice(
      isOwner
        ? '🏡 သင့်အိမ်တွင်းခန်းသို့ ဝင်ရောက်ပြီး'
        : `🏡 ${interior.ownerName} ၏ အိမ်တွင်းသို့ ဝင်ရောက်ပြီး`,
      'success',
      2200
    );
  }

  public exitHouse(): void {
    if (!this.activeHouseInterior) return;
    const houseId = this.activeHouseInterior.houseId;
    const b = this.buildingSystem.buildings.find((x) => x.id === houseId);

    if (this.userId && this.networkSystem.status === 'connected') {
      this.networkSystem.exitHouse(houseId);
      return;
    }

    const exitTile = b
      ? resolveHouseOutdoorExitTile(b, this.mapSystem)
      : {
          tileX: this.lastOutdoorPosition?.tileX ?? 30,
          tileY: this.lastOutdoorPosition?.tileY ?? 30,
        };
    this.exitHouseInternal(exitTile.tileX, exitTile.tileY);
  }

  private exitHouseInternal(
    exitTileX: number,
    exitTileY: number,
    notice?: string,
    tone: 'info' | 'warning' | 'error' = 'info'
  ): void {
    this.activeHouseInterior = null;
    this.onHouseInteriorStateChanged?.(null, false);
    this.onInteriorBuildStatusChanged?.(null);
    this.onInteriorSelectedFurnitureChanged?.(null);
    this.onPlayerScreenAnchorChanged?.(null);
    this.onBuildTargetScreenAnchorChanged?.(null);

    if (this.houseInteriorScene) {
      this.houseInteriorScene.setFurnitureBuildMode(null);
      this.houseInteriorScene.selectFurniture(null);
      this.houseInteriorScene.joystickVector = { x: 0, y: 0 };
      if (this.game?.scene.isActive('HouseInteriorScene')) {
        this.game.scene.sleep('HouseInteriorScene');
      }
    }

    if (this.worldScene) {
      if (this.game?.scene.isSleeping('WorldScene')) {
        this.game.scene.wake('WorldScene');
      }
      this.worldScene.joystickVector = { ...this.pendingJoystickVector };
      this.worldScene.teleportAfterHouseExit(exitTileX, exitTileY);
      this.networkSystem.broadcastActionState(
        this.worldScene.playerTileX,
        this.worldScene.playerTileY,
        this.worldScene.playerDirection,
        'idle',
        undefined,
        null
      );
      if (notice) {
        this.emitUiNotice(notice, tone, tone === 'error' || tone === 'warning' ? 4500 : 2400);
      }
    }
  }

  public setHousePrivacy(houseId: string, visitorPrivacy: HouseInteriorPrivacy): void {
    if (this.userId && this.networkSystem.status === 'connected') {
      this.networkSystem.setHousePrivacy(houseId, visitorPrivacy);
      return;
    }
    this.ensureOfflineInteriorsLoaded();
    const rec = this.offlineHouseInteriors.get(houseId);
    if (rec) {
      rec.visitorPrivacy = visitorPrivacy;
      rec.updatedAt = Date.now();
      this.offlineHouseInteriors.set(houseId, rec);
      this.saveOfflineHouseInteriorsToStorage();
    }
    this.cacheHousePrivacy(houseId, visitorPrivacy);
    if (this.activeHouseInterior?.houseId === houseId) {
      this.activeHouseInterior = { ...this.activeHouseInterior, visitorPrivacy };
      this.onHouseInteriorStateChanged?.(
        this.activeHouseInterior,
        this.isLocalOwnerOfInterior(this.activeHouseInterior)
      );
    }
    this.emitUiNotice(
      visitorPrivacy === 'owner_only'
        ? '🔒 ပိုင်ရှင်သာ ဝင်ခွင့်ပြောင်းပြီး'
        : '🌐 အားလုံး ဝင်ခွင့်ဖွင့်ပြီး',
      'success',
      2400
    );
  }

  public startInteriorFurnitureBuild(type: InteriorFurnitureType | null, movingFurnitureId?: string): void {
    this.houseInteriorScene?.setFurnitureBuildMode(type, movingFurnitureId);
  }

  public rotateInteriorFurniture(): void {
    this.houseInteriorScene?.rotateBuildPreview();
  }

  public confirmInteriorFurniture(tx?: number, ty?: number): void {
    this.houseInteriorScene?.confirmBuildPlacement(tx, ty);
  }

  public unpinInteriorFurniture(): void {
    this.houseInteriorScene?.unpinBuildPlacement();
  }

  public selectInteriorFurniture(furnitureId: string | null): void {
    this.houseInteriorScene?.selectFurniture(furnitureId);
  }

  public moveSelectedInteriorFurniture(): void {
    this.houseInteriorScene?.moveSelectedFurniture();
  }

  public rotateSelectedInteriorFurniture(): void {
    this.houseInteriorScene?.rotateSelectedFurnitureInPlace();
  }

  public removeSelectedInteriorFurniture(): void {
    this.houseInteriorScene?.removeSelectedFurniture();
  }

  private commitInteriorFurniturePlaceOrMove(params: {
    houseId: string;
    furnitureId?: string;
    type: InteriorFurnitureType;
    tileX: number;
    tileY: number;
    rotation: FenceRotation;
  }): void {
    if (this.userId && this.networkSystem.status === 'connected') {
      this.networkSystem.placeOrMoveInteriorFurniture(params);
      return;
    }
    if (this.userId) {
      this.emitUiNotice(
        'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ပရိဘောဂ ပြင်ဆင်နိုင်ပါသည်',
        'error',
        4500
      );
      return;
    }

    // Offline single-player mutation
    this.ensureOfflineInteriorsLoaded();
    const rec = this.offlineHouseInteriors.get(params.houseId);
    if (!rec) return;
    const rot = normalizeFurnitureRotation(params.rotation);
    const check = validateInteriorFurniturePlacement({
      houseType: rec.houseType,
      existingFurniture: rec.furniture,
      candidate: {
        id: params.furnitureId || 'preview',
        type: params.type,
        tileX: params.tileX,
        tileY: params.tileY,
        rotation: rot,
      },
      excludeFurnitureId: params.furnitureId,
    });
    if (!check.allowed) {
      this.emitUiNotice(check.reason || 'ပရိဘောဂ ချ၍မရပါ', 'error', 4500);
      return;
    }

    let nextFurniture = [...rec.furniture];
    const isMove = Boolean(params.furnitureId);
    if (params.furnitureId) {
      const idx = nextFurniture.findIndex((f) => f.id === params.furnitureId);
      if (idx === -1) return;
      nextFurniture[idx] = { ...nextFurniture[idx], tileX: params.tileX, tileY: params.tileY, rotation: rot };
    } else {
      if (!this.inventorySystem.removeItem(params.type, 1)) return;
      nextFurniture.push({
        id: `furn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        type: params.type,
        tileX: params.tileX,
        tileY: params.tileY,
        rotation: rot,
      });
    }
    const updated: HouseInteriorRecord = { ...rec, furniture: nextFurniture, updatedAt: Date.now() };
    this.offlineHouseInteriors.set(params.houseId, updated);
    this.saveOfflineHouseInteriorsToStorage();
    if (this.activeHouseInterior?.houseId === params.houseId) {
      this.activeHouseInterior = updated;
      this.houseInteriorScene?.syncInterior(updated);
      this.onHouseInteriorStateChanged?.(updated, true);
    }
    this.emitUiNotice(
      isMove ? '✅ ပရိဘောဂ ပြောင်းရွှေ့ပြီး' : '✅ ပရိဘောဂ နေရာချပြီး',
      'success',
      2000
    );
    void this.saveCurrentState(false);
  }

  private commitInteriorFurnitureRemove(houseId: string, furnitureId: string): void {
    if (this.userId && this.networkSystem.status === 'connected') {
      this.networkSystem.removeInteriorFurniture(houseId, furnitureId);
      return;
    }
    if (this.userId) {
      this.emitUiNotice(
        'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ပရိဘောဂ သိမ်းဆည်းနိုင်ပါသည်',
        'error',
        4500
      );
      return;
    }

    this.ensureOfflineInteriorsLoaded();
    const rec = this.offlineHouseInteriors.get(houseId);
    if (!rec) return;
    const idx = rec.furniture.findIndex((f) => f.id === furnitureId);
    if (idx === -1) return;
    const target = rec.furniture[idx];
    if (!target.isStarter) {
      if (!this.inventorySystem.canFitItems([{ item: target.type, quantity: 1 }])) {
        this.emitUiNotice('🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိပါ', 'error', 4500);
        return;
      }
      this.inventorySystem.addItem(target.type, 1);
    }
    const nextFurniture = rec.furniture.filter((f) => f.id !== furnitureId);
    const updated: HouseInteriorRecord = { ...rec, furniture: nextFurniture, updatedAt: Date.now() };
    this.offlineHouseInteriors.set(houseId, updated);
    this.saveOfflineHouseInteriorsToStorage();
    if (this.activeHouseInterior?.houseId === houseId) {
      this.activeHouseInterior = updated;
      this.houseInteriorScene?.syncInterior(updated);
      this.onHouseInteriorStateChanged?.(updated, true);
    }
    this.emitUiNotice('🎒 ပရိဘောဂ ပြန်သိမ်းပြီး', 'success', 2000);
    void this.saveCurrentState(false);
  }

  public recordStat(
    key: 'totalGathered' | 'totalCrafted' | 'totalBuilt' | 'totalSoldGold',
    delta = 1
  ): void {
    this.playerStats = {
      ...this.playerStats,
      [key]: (this.playerStats[key] || 0) + delta,
    };
  }

  public markTutorialCompleted(): void {
    if (this.playerWorldChanges.tutorialCompleted) return;
    this.playerWorldChanges = {
      ...this.playerWorldChanges,
      tutorialCompleted: true,
    };
    this.saveCurrentState(false);
  }

  public recordZoneDiscovered(zoneName: string): void {
    if (!zoneName) return;
    if (!this.playerWorldChanges.discoveredZones.includes(zoneName)) {
      this.playerWorldChanges = {
        ...this.playerWorldChanges,
        discoveredZones: [...this.playerWorldChanges.discoveredZones, zoneName],
      };
    }
  }

  private buildSnapshot(): { state: SavedGameState; currentZone: string } | null {
    if (!this.worldScene || !this.hasHydrated) return null;

    // Step 81 Save V2 Guarantee: ALWAYS persist outdoor world coordinates even when standing inside a house!
    const safePos =
      this.activeHouseInterior && this.lastOutdoorPosition
        ? this.lastOutdoorPosition
        : this.worldScene.getSafeSavePosition();
    const tileX = safePos.tileX;
    const tileY = safePos.tileY;
    const facingDirection = safePos.facingDirection;
    const currentZone = this.mapSystem.getZoneAt(Math.round(tileX), Math.round(tileY)).name;

    this.recordZoneDiscovered(currentZone);
    this.playerProfile.facingDirection = facingDirection;

    const state: SavedGameState = {
      version: CURRENT_SAVE_VERSION,
      lastSaved: Date.now(),
      currentZone,
      player: {
        ...this.playerProfile,
        coins: this.inventorySystem.coins,
        facingDirection,
      },
      position: {
        tileX,
        tileY,
        facingDirection,
      },
      inventory: this.inventorySystem.serialize(),
      buildings: this.buildingSystem.serialize(this.userId, this.playerProfile.name),
      playerStats: { ...this.playerStats },
      playerWorldChanges: {
        tutorialCompleted: this.playerWorldChanges.tutorialCompleted,
        discoveredZones: [...this.playerWorldChanges.discoveredZones],
        ...(this.playerWorldChanges.resetEpoch ? { resetEpoch: this.playerWorldChanges.resetEpoch } : {}),
        ...(this.playerWorldChanges.ownedFarmPlots?.length
          ? { ownedFarmPlots: [...this.playerWorldChanges.ownedFarmPlots] }
          : {}),
      },
    };

    return { state, currentZone };
  }

  /**
   * Throttled movement checkpoint (saves every 3.5s during sustained travel or immediately on stop/zone change)
   */
  public saveMovementCheckpoint(immediate = false): Promise<boolean> {
    if (!this.hasHydrated || !this.worldScene) return Promise.resolve(false);
    const now = Date.now();
    const minGapMs = immediate ? 1500 : 5000;
    if (now - this.lastMovementCheckpointAt < minGapMs) {
      return Promise.resolve(false);
    }
    this.lastMovementCheckpointAt = now;
    return this.saveCurrentState(false);
  }

  /**
   * Synchronously store pending state into UID-scoped localStorage on pagehide/beforeunload
   */
  public flushPendingLocalOnly(): void {
    const snap = this.buildSnapshot();
    if (!snap) return;
    SaveSystem.queuePendingLocalSave(this.userId, snap.state, snap.currentZone);
  }

  public saveCurrentState(immediate = false): Promise<boolean> {
    const snap = this.buildSnapshot();
    if (!snap) return Promise.resolve(false);
    if (immediate) {
      this.lastMovementCheckpointAt = Date.now();
    }

    return SaveSystem.saveGameWithCloud(this.userId, snap.state, snap.currentZone, immediate);
  }

  /**
   * Flush current live state and wait for the entire Cloud Save queue to drain before signing out
   */
  public async flushBeforeSignOut(): Promise<boolean> {
    const ok = await this.saveCurrentState(true);
    if (this.userId) {
      const queueOk = await SaveSystem.flushQueue(this.userId);
      return ok && queueOk;
    }
    return ok;
  }

  public destroy(): void {
    this.unsubGraphicsProfile?.();
    this.unsubGraphicsProfile = null;
    this.unsubEconomyReconcile?.();
    this.unsubEconomyReconcile = null;
    if (typeof window !== 'undefined' && (window as any).__RANDOM_CITY_PERF__) {
      delete (window as any).__RANDOM_CITY_PERF__;
    }
    this.networkSystem.disconnect();
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
      this.worldScene = null;
      this.houseInteriorScene = null;
      this.activeHouseInterior = null;
    }
  }
}
