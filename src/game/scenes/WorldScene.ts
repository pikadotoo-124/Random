/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as Phaser from 'phaser';
import {
  ANIMAL_SPECIES,
  AUNTY_GYI_LOCATION,
  BUILDABLE_ZONE_BOUNDS,
  CHARACTER_WORLD_SCALE,
  CLOTHING_RENDER_LAYER_ORDER,
  CRAFTING_RECIPES,
  CRAFTING_STATION_LOCATION,
  DEFAULT_MOVEMENT_MODE,
  FARM_PLOTS,
  FARM_PLOT_PURCHASES_LOCKED,
  getResourceSourceHintMy,
  ITEMS,
  MAP_CONFIG,
  MERCHANT_LOCATION,
  MOVEMENT_SPEEDS,
  TOWN_PROTECTED_BOUNDS,
  ZONE_SIGNPOSTS,
  ZoneSignpostDef,
} from '../constants';
import {
  LAKESIDE_DOUBLE_BENCHES,
  TwoSeaterBenchDef,
  findNearestBench,
  isSeatableBuildingType,
  resolveBenchDef,
} from '../data/LakesideBenches';
import {
  NATURE_PARK_BENCHES,
  NATURE_PARK_FOUNTAIN_CENTER,
  NATURE_PARK_KOI_SEEDS,
  NATURE_PARK_PLAYGROUND,
  NATURE_PARK_PROPS,
  NATURE_PARK_REST_PLATFORMS,
  NATURE_PARK_STEPPING_STONES,
  NATURE_PARK_WATER_LILIES,
  NATURE_PARK_WOOD_WALKWAYS,
  PLAYGROUND_GEOMETRY,
  computePlaygroundCoupledState,
  isTileInNaturePark,
  type PlaygroundAttractionKind,
} from '../data/NatureParkConfig';
import {
  HOMESTEAD_PARCELS,
  isLegacyProtectedRecord,
} from '../data/HomesteadParcels';
import {
  RANCH_PLOTS,
  getRanchPlotOrganicBoundaryPoints,
} from '../data/RanchPlots';
import { LIVESTOCK_MERCHANTS } from '../data/LivestockEconomy';
import {
  CENTRAL_LIVESTOCK_MARKET_BOUNDS,
  CENTRAL_MARKET_COURTYARD_TILES,
  CENTRAL_MARKET_DECOR_PROPS,
  CENTRAL_MARKET_STALLS,
  MARKET_DISPLAY_ANIMALS,
  evaluateMarketDisplayAnimalPose,
  isTileInMarketDisplayPen,
  type MarketDisplayAnimalDef,
} from '../data/CentralLivestockMarket';
import {
  RANCH_BUILDING_CATALOG,
  isTileBlockedByRanchBuilding,
} from '../data/RanchBuildings';
import {
  RANCH_BUILDING_SPRITE_METRICS,
  resolveAnimalFrameIndex,
} from '../textures/RanchArtRenderer';
import {
  getPetBreedDef,
  PET_HUNGRY_THRESHOLD,
  PET_SHOP_CONFIG,
} from '../data/PetCatalog';
import type {
  LivestockKind,
  LivestockMerchantDef,
  RanchAnimalActivity,
  RanchAnimalMotionState,
  RanchBuildingRecord,
  LivestockGrowthStage,
  PetCareState,
  PetMotionState,
  PlayerPetRecord,
} from '../types';
import { BuildingSystem } from '../systems/BuildingSystem';
import { ClothingSystem } from '../systems/ClothingSystem';
import { CraftingSystem } from '../systems/CraftingSystem';
import {
  computeFenceConnectionMask,
  formatFenceInsufficientMessage,
  getContinuousFenceCostPlan,
  getCornerPostLampOverlayTextureKey,
  getFenceRawMaterialRequirement,
  getNextContinuousFenceTile,
  isFenceBuildingType,
  isFenceGateType,
  isLampBuildingType,
} from '../systems/FenceTopology';
import {
  computePathConnectionMask,
  getNextContinuousPathTile,
  isDecorativePathType,
} from '../systems/PathTopology';
import {
  WaterBucketCarryState,
  createInitialWaterBucketState,
  resolveWaterBucketTick,
  transitionBucketOnCancelOrActionSwitch,
  transitionBucketOnWateringComplete,
  transitionBucketOnWateringMode,
  transitionBucketOnWellFetch,
} from '../farming/waterBucketState';
import type { PlayerScreenAnchor } from '../farming/waterPromptPosition';
import { getModularBuildingSpec } from '../data/BuildingCatalog';
import {
  BuildPlacementInputState,
  createInitialBuildPlacementInputState,
  handleBuildModePlacementConfirmed,
  handleBuildModePointerDown,
  handleBuildModePointerMove,
  handleBuildModePointerUp,
  handleBuildModeUnpin,
  isTouchPointerInput,
} from '../systems/buildPlacementController';
import {
  JUMP_COOLDOWN_MS,
  JUMP_DURATION_MS,
  canTriggerLocalJump,
  resolveJumpSpriteFramePose,
  sampleJumpVisualState,
} from '../player/jumpController';
import { findAttachableCornerPost } from '../systems/LandOwnershipSystem';
import {
  computeFarmPlotHudInfo,
  computeNearbyPlotWaterPrompt,
  FarmPlotHudInfo,
  getFarmPlotAtTile,
  getFarmPlotFencePerimeterTiles,
  getFarmPlotInnerPlantingBounds,
  getFarmPlotTileZoneRole,
  getNearestInteractiveFarmPlot,
  getShortFarmPlotName,
  getSuggestedFarmEdgeRotation,
  NearbyPlotWaterPrompt,
} from '../systems/FarmPlotOwnershipSystem';
import { InventorySystem } from '../systems/InventorySystem';
import { MapSystem } from '../systems/MapSystem';
import { NetworkSystem, RemotePlayer } from '../systems/NetworkSystem';
import { ResourceSystem } from '../systems/ResourceSystem';
import { resolveVerifiedTitleState } from '../systems/TitleSystem';
import {
  AmbientLifeSystem,
  WILDLIFE_POOL_CONFIG,
  WildlifeKind,
} from '../systems/AmbientLifeSystem';
import {
  AtmosphereSnapshot,
  getBuildingLightAnchors,
  WorldAtmosphereSystem,
} from '../systems/WorldAtmosphereSystem';
import {
  getCliffVariantKey,
  getCobbleVariantKey,
  getGrassVariantKey,
  getNatureDecorForTile,
  getRoadConnectionMask,
  getSandVariantKey,
  getTileTransitionOverlays,
  getWaterVariantKey,
  hash2D,
} from '../systems/TerrainAutotile';
import {
  STEP14_SCENIC_PROPS,
  STEP7_LANDMARK_PROPS,
  WorldComposition,
} from '../systems/WorldComposition';
import {
  CROP_GROWTH_STAGE_LABELS_MY,
  CropSeedItemId,
  getCropById,
  getCropBySeedItemId,
  getCropHarvestEffectProfile,
  getCropSpriteTextureKey,
  getCropSwayProfile,
} from '../farming/cropCatalog';
import {
  FARM_COUNTRYSIDE_MARKET_VENDOR,
  FARM_COUNTRYSIDE_PROPS,
  FARMING_SERVICE_ZONE,
} from '../farming/wateringConfig';
import { PixelArtGenerator } from '../textures/PixelArtGenerator';
import { isHouseType, isPlayerNearHouseDoor } from '../data/HouseInteriorCatalog';
import { isDomTextInputFocused } from '../utils/domInputGuard';
import {
  ActionToolKind,
  AnimalKind,
  BuildingType,
  ClothingEquipmentSlot,
  EquippedClothingState,
  FarmCropTilesMap,
  FarmPlotDefinition,
  FenceRotation,
  GuidanceRequirementItem,
  ItemId,
  LampBuildingType,
  LandParcelDefinition,
  RanchPlotDefinition,
  MerchantGuideInfo,
  MovementMode,
  NightMushroomNodeSnapshot,
  PlacedBuilding,
  PlantedCropTileState,
  PlayerProfile,
  ResourceNode,
  TileType,
  TitleDefinition,
  WildlifeStateSnapshot,
  WorldClockSnapshot,
  ZoneDefinition,
} from '../types';
import { SoundSynth } from '../utils/SoundSynth';
import { createCrispWorldText } from '../utils/WorldText';
import { PlayerNameplateVisual } from '../utils/PlayerNameplate';
import {
  AdaptiveGraphicsController,
  QualityProfile,
  buildQualityProfile,
  isPointInPaddedView,
} from '../performance/AdaptiveGraphicsSystem';

export interface FishingHudState {
  active: boolean;
  phase: 'waiting' | 'bite';
  cursorPos: number;
  sweetMin: number;
  sweetMax: number;
  timeLeftRatio: number;
}

const PARK_STEPPING_STONE_SET = new Set<string>(
  NATURE_PARK_STEPPING_STONES.map(([tx, ty]) => `${tx}_${ty}`)
);
const PARK_WOOD_WALKWAY_SET = new Set<string>(
  NATURE_PARK_WOOD_WALKWAYS.map(([tx, ty]) => `${tx}_${ty}`)
);
const PARK_WATER_LILY_MAP = new Map<string, 'obj_lilypad' | 'obj_lilypad_cluster'>(
  NATURE_PARK_WATER_LILIES.map((l) => [`${l.tx}_${l.ty}`, l.key])
);

export class WorldScene extends Phaser.Scene {
  // Systems
  public mapSystem!: MapSystem;
  public inventorySystem!: InventorySystem;
  public buildingSystem!: BuildingSystem;
  public craftingSystem!: CraftingSystem;
  public resourceSystem!: ResourceSystem;
  public networkSystem!: NetworkSystem;
  public atmosphereSystem!: WorldAtmosphereSystem;
  public graphicsController?: AdaptiveGraphicsController;
  public qualityProfile: QualityProfile = buildQualityProfile('high', false);

  // Player state
  public playerProfile!: PlayerProfile;
  public playerTileX = 30;
  public playerTileY = 30;
  public playerSprite!: Phaser.GameObjects.Sprite;
  public playerToolSprite!: Phaser.GameObjects.Sprite;
  private playerWaterBadgeSprite: Phaser.GameObjects.Sprite | null = null;
  private waterBucketState: WaterBucketCarryState = createInitialWaterBucketState();
  public playerNameText!: Phaser.GameObjects.Image | Phaser.GameObjects.Text;
  private playerNameplate?: PlayerNameplateVisual;
  public playerDirection: 'down' | 'left' | 'right' | 'up' = 'down';
  public isMoving = false;
  public isGathering = false;
  public currentGatheringNode: ResourceNode | null = null;
  public gatherActionTool: ActionToolKind | null = null;
  private gatherStrikeCount = 0;
  public gatherProgress = 0;
  public gatherTotalDuration = 0;
  public gatherProgressBarBg!: Phaser.GameObjects.Graphics;
  public gatherProgressBarFill!: Phaser.GameObjects.Graphics;

  // Input & Controls
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keyF!: Phaser.Input.Keyboard.Key;
  private keyI!: Phaser.Input.Keyboard.Key;
  private keyB!: Phaser.Input.Keyboard.Key;
  private keyC!: Phaser.Input.Keyboard.Key;
  private keyM!: Phaser.Input.Keyboard.Key;
  private keyR!: Phaser.Input.Keyboard.Key;
  private keyEnter!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private localJumpStartedAt = 0;
  private localJumpDurationMs = JUMP_DURATION_MS;
  private localJumpCooldownUntil = 0;

  // External joystick vector from mobile UI
  public joystickVector = { x: 0, y: 0 };

  // Building mode
  public buildModeType: BuildingType | null = null;
  public movingBuildingId: string | null = null;
  public buildRotation: FenceRotation = 0;
  private hasManualBuildRotation = false;
  public isPlacementPinned = false;
  public placementCooldown = 0;
  public selectedPlacementTile = { tx: 30, ty: 30 };
  private buildInputState: BuildPlacementInputState = createInitialBuildPlacementInputState({ tx: 30, ty: 30 });
  public lastPlacementCheck: { valid: boolean; reason?: string } = { valid: false };
  public buildGhostSprite: Phaser.GameObjects.Sprite | null = null;
  public buildGridHighlights: Phaser.GameObjects.Sprite[] = [];
  public buildableZoneGraphics: Phaser.GameObjects.Graphics | null = null;
  public hoverTile = { tx: 30, ty: 30 };
  private pendingPlacements = new Map<
    string,
    {
      building: PlacedBuilding;
      usedRawFence: boolean;
      isMove: boolean;
      prevBuilding?: PlacedBuilding;
      attachedToCornerId?: string;
    }
  >();
  private pendingDismantles = new Map<string, PlacedBuilding>();
  private farmPlotOverlayGfx: Phaser.GameObjects.Graphics | null = null;
  private farmPlotLabels: Map<string, Phaser.GameObjects.Text> = new Map();
  private farmPlotSignSprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  private landParcelOverlayGfx: Phaser.GameObjects.Graphics | null = null;
  private landParcelSignSprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  private landParcelSignShadows: Map<string, Phaser.GameObjects.Image> = new Map();
  private ranchPlotOverlayGfx: Phaser.GameObjects.Graphics | null = null;
  private ranchPlotSignSprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  private ranchPlotSignShadows: Map<string, Phaser.GameObjects.Image> = new Map();
  private ranchPlotSignLabels: Map<string, Phaser.GameObjects.Text> = new Map();
  public contextualHudVisible = true;
  // Step 88: Ranch Buildings & Living Animal Motion Visuals
  private ranchBuildingVisuals: Map<
    string,
    {
      record: RanchBuildingRecord;
      sprite: Phaser.GameObjects.Sprite;
      shadow: Phaser.GameObjects.Image;
      label: Phaser.GameObjects.Text;
      worldX: number;
      worldY: number;
    }
  > = new Map();
  private ranchAnimalVisuals: Map<
    string,
    {
      animalId: string;
      ranchPlotId: string;
      animalType: LivestockKind;
      growthStage: LivestockGrowthStage;
      phaseSeed: number;
      curX: number;
      curY: number;
      targetX: number;
      targetY: number;
      facing: 'left' | 'right';
      activity: RanchAnimalActivity;
      sprite: Phaser.GameObjects.Sprite;
      shadow: Phaser.GameObjects.Image;
      lastFrameIdx: number;
      lastAnimAt: number;
    }
  > = new Map();
  // Step 92: Strictly client-local decorative Market Display Animals (never owned, never synced)
  private marketDisplayAnimalVisuals: Map<
    string,
    {
      def: MarketDisplayAnimalDef;
      sprite: Phaser.GameObjects.Sprite;
      shadow: Phaser.GameObjects.Image;
      lastFrameIdx: number;
      lastAnimAt: number;
    }
  > = new Map();
  private playgroundAnimatedParts: Map<
    string,
    {
      kind: 'swing' | 'seesaw';
      tx: number;
      ty: number;
      sprite: Phaser.GameObjects.Sprite;
      phaseSeed: number;
    }
  > = new Map();
  private lastRenderedWaterDayKey = '';
  private localSeatedBenchId: string | null = null;
  private localSeatedSeatIndex: number | null = null;
  private localRideStartedAt = 0;
  private preSitTile: { x: number; y: number } | null = null;

  // Step 60: Server-authoritative Wildlife, Night Mushrooms, Spear combat swing & Rain audio cadence
  private serverWildlifeVisuals: Map<
    string,
    {
      state: WildlifeStateSnapshot;
      renderX: number;
      renderY: number;
      sprite: Phaser.GameObjects.Sprite;
      shadow: Phaser.GameObjects.Image;
      hpBg: Phaser.GameObjects.Graphics;
      hpFill: Phaser.GameObjects.Graphics;
      cueText?: Phaser.GameObjects.Text;
    }
  > = new Map();
  private nightMushroomVisuals: Map<
    string,
    {
      node: NightMushroomNodeSnapshot;
      sprite: Phaser.GameObjects.Sprite;
      shadow: Phaser.GameObjects.Image;
      glow: Phaser.GameObjects.Image;
    }
  > = new Map();
  private nearbyServerWildlife: WildlifeStateSnapshot | null = null;
  private nearbyNightMushroom: NightMushroomNodeSnapshot | null = null;
  private localCombatSwingUntil = 0;
  private localCombatSwingStartedAt = 0;
  private localCombatSwingActive = false;
  private localCombatTool: ActionToolKind = 'hunt';
  private lastWildlifeAttackSentAt = 0;
  private lastMushroomGatherSentAt = 0;
  private lastRainAudioBurstAt = 0;

  // Step 61: 20-Crop Farming Planting Mode, Visual Sync & Harvest/Water Interactions
  public activeSeedItemId: CropSeedItemId | null = null;
  public onPlantingSeedChange?: (seedItemId: CropSeedItemId | null) => void;
  private nearbyHarvestCrop: PlantedCropTileState | null = null;
  private nearbyDryCrop: PlantedCropTileState | null = null;
  private nearbyDryCropIsHelper = false;
  private seedPreviewHighlight: Phaser.GameObjects.Sprite | null = null;
  private seedPreviewSprite: Phaser.GameObjects.Sprite | null = null;
  private seedTargetTile: { tx: number; ty: number } = { tx: 30, ty: 30 };
  private lastCropActionSentAt = 0;
  private cropTileVisuals: Map<
    string,
    {
      state: PlantedCropTileState;
      wetOverlay: Phaser.GameObjects.Image;
      sprite: Phaser.GameObjects.Sprite;
      sparkle: Phaser.GameObjects.Image | null;
      phase: number;
    }
  > = new Map();

  // Step 64: Selective Crop Watering Mode & House Sign Owner Labels
  public selectiveWateringActive = false;
  private activeWateringPlotId: string | null = null;
  private selectedWaterTiles: Map<string, { tx: number; ty: number }> = new Map();
  private wateringOverlayGfx: Phaser.GameObjects.Graphics | null = null;
  private buildingSignLabels: Map<string, Phaser.GameObjects.Text> = new Map();
  private buildingLampOverlays: Map<string, Phaser.GameObjects.Image> = new Map();
  private buildingMailBadges: Map<string, Phaser.GameObjects.Image> = new Map();
  private lastNearbyWaterPromptKey = '';
  private lastNearbyFarmPlotHudKey = '';
  private lastWaterPromptAnchorKey = '';
  private lastPlayerScreenAnchorKey = '';
  private lastBuildTargetAnchorKey = '';
  public onNearbyWaterPromptChange?: (prompt: NearbyPlotWaterPrompt | null) => void;
  public onNearbyFarmPlotHudChange?: (info: FarmPlotHudInfo | null) => void;
  public onPlayerWaterPromptAnchorChange?: (anchor: PlayerScreenAnchor | null) => void;
  public onPlayerScreenAnchorChange?: (anchor: PlayerScreenAnchor | null) => void;
  public onBuildTargetScreenAnchorChange?: (anchor: PlayerScreenAnchor | null) => void;
  public onSelectiveWateringStateChange?: (state: {
    active: boolean;
    maxCapacity: number;
    currentWater: number;
    plantedCount: number;
    selectedCount: number;
    selectedTiles: Array<{ tx: number; ty: number }>;
    remainingAfter: number;
  }) => void;

  // Tracking last saved tile / interaction target
  private lastReportedTileX = -999;
  private lastReportedTileY = -999;
  private lastReportedZone = '';
  private lastEmittedTargetId: string | null = null;

  // Game Object Containers & Maps
  private tileSprites: Map<string, Phaser.GameObjects.Image> = new Map();
  private static readonly GROUND_CHUNK_SIZE = 10;
  private static readonly GROUND_CHUNK_W = 640;
  private static readonly GROUND_CHUNK_H = 320;
  private groundChunks: Array<{
    cx: number;
    cy: number;
    tx0: number;
    ty0: number;
    worldX: number;
    worldY: number;
    texKey: string;
    baked: boolean;
    image: Phaser.GameObjects.Image | null;
  }> = [];
  private bridgeApproachLookup: Map<string, string[]> = new Map();
  private resourceSprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  private resourceShadows: Map<string, Phaser.GameObjects.Image> = new Map();
  private buildingSprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  private townBuildingSprites: Phaser.GameObjects.Sprite[] = [];
  private tallLandmarkSprites: Phaser.GameObjects.Sprite[] = [];
  private remotePlayerSprites: Map<
    string,
    {
      sprite: Phaser.GameObjects.Sprite;
      toolSprite: Phaser.GameObjects.Sprite;
      clothingLayers: Partial<Record<ClothingEquipmentSlot, Phaser.GameObjects.Sprite>>;
      nameText: Phaser.GameObjects.Image | Phaser.GameObjects.Text;
      nameplate: PlayerNameplateVisual;
      animCycle: number;
      settleMs: number;
      lastStep: number;
      phaseOffset: number;
      gatherElapsedMs: number;
      lastGatherStrike: number;
      jumpStartedAt: number;
      jumpDurationMs: number;
      slideStartedAt: number;
      lastSeatedBenchId: string | null;
    }
  > = new Map();
  private townNpcs: Array<{
    sprite: Phaser.GameObjects.Sprite;
    shadow: Phaser.GameObjects.Image;
    nameText: Phaser.GameObjects.Text;
    baseX: number;
    baseY: number;
    tileX: number;
    tileY: number;
    defaultDir: 'down' | 'left' | 'right' | 'up';
    role: 'merchant' | 'blacksmith' | 'baker' | 'grocer' | 'florist' | 'elder' | 'settler' | 'farmer';
    phase: number;
    cyclePeriodMs: number;
    offsetMs: number;
    stationaryIdle?: boolean;
    labelOffsetY?: number;
  }> = [];

  public static readonly MOVE_SPEED_TILES_PER_SEC = MOVEMENT_SPEEDS[DEFAULT_MOVEMENT_MODE];
  private static readonly PLAYER_COLLISION_RADIUS = 0.2;
  private static readonly WALK_FRAME_SEQUENCE = [0, 1, 0, 2] as const;
  public static readonly MIN_ZOOM = 0.75;
  public static readonly MAX_ZOOM = 1.6;
  public static readonly ZOOM_STEP = 0.125;

  public movementMode: MovementMode = DEFAULT_MOVEMENT_MODE;
  private smoothMoveX = 0;
  private smoothMoveY = 0;

  public getEffectiveMoveSpeed(): number {
    return MOVEMENT_SPEEDS[this.movementMode] ?? WorldScene.MOVE_SPEED_TILES_PER_SEC;
  }

  public static computePlaygroundRiderTransform(
    kind: PlaygroundAttractionKind | undefined,
    seatIdx: number,
    nowMs: number,
    rideStartedAt: number,
    occupancyMask?: ReadonlyArray<string | null | undefined>,
    phaseSeed = 0
  ): { dx: number; dy: number; angle: number; slideFinished: boolean; partAngleRad: number } {
    if (!kind) {
      return { dx: 0, dy: 0, angle: 0, slideFinished: false, partAngleRad: 0 };
    }
    const effectiveMask =
      occupancyMask ??
      (kind === 'seesaw' ? ['rider_0', 'rider_1'] : [seatIdx === 0 ? 'rider_0' : null, seatIdx === 1 ? 'rider_1' : null]);
    const coupled = computePlaygroundCoupledState(kind, effectiveMask, nowMs, rideStartedAt, phaseSeed);
    const slot = coupled.seats[Math.max(0, Math.min(coupled.seats.length - 1, seatIdx))] || coupled.seats[0];
    return {
      dx: slot.dx,
      dy: slot.dy,
      angle: slot.riderAngleDeg,
      slideFinished: slot.slideFinished,
      partAngleRad: coupled.partAngleRad,
    };
  }

  public static clampZoom(zoom: number): number {
    if (!Number.isFinite(zoom)) return 1.125;
    return Math.min(WorldScene.MAX_ZOOM, Math.max(WorldScene.MIN_ZOOM, zoom));
  }

  public static computeRecommendedZoom(viewportW: number, viewportH: number): number {
    if (viewportW <= 0 || viewportH <= 0) return 1.125;
    // Compact mobile landscape (e.g. 896x414, 800x360): widen vertical view
    if (viewportW > viewportH && viewportH <= 540) return 0.875;
    // Narrow mobile portrait (e.g. 390x844, 414x896): widen horizontal view
    if (viewportW < 768 && viewportH >= viewportW) return 0.875;
    // Tablet / compact window
    if (viewportW < 1100 || viewportH < 700) return 1.0;
    // Large high-res desktop
    if (viewportW >= 1600 && viewportH >= 900) return 1.25;
    // Standard desktop
    return 1.125;
  }

  public static computeViewportVerticalBiasPx(viewportW: number, viewportH: number, isTouchViewport: boolean): number {
    if (!isTouchViewport || viewportW <= 0 || viewportH <= 0) return 0;
    if (viewportH > viewportW && viewportW < 768) return 22;
    if (viewportW > viewportH && viewportH <= 500) return 10;
    return 0;
  }

  public static computeExponentialLerpAlpha(ratePerSec: number, dtSec: number): number {
    if (dtSec <= 0 || ratePerSec <= 0) return 0;
    return 1 - Math.exp(-ratePerSec * Math.min(0.05, dtSec));
  }

  public static snapToPixelGrid(worldCoord: number, zoom: number): number {
    const z = zoom > 0 ? zoom : 1;
    return Math.round(worldCoord * z) / z;
  }

  public static isPointInPaddedView(
    wx: number,
    wy: number,
    viewLeft: number,
    viewTop: number,
    viewRight: number,
    viewBottom: number,
    padPx: number
  ): boolean {
    return isPointInPaddedView(wx, wy, viewLeft, viewTop, viewRight, viewBottom, padPx);
  }

  public static isDomTextInputFocused(): boolean {
    return isDomTextInputFocused();
  }

  public isUiOverlayOpen = false;
  private domFocusInListener?: () => void;
  private domFocusOutListener?: () => void;

  public setUiOverlayOpen(open: boolean): void {
    this.isUiOverlayOpen = open;
    if (open && !this.selectiveWateringActive) {
      this.stowWaterBucket();
    }
    this.syncKeyboardInputEnabled();
  }

  private stowWaterBucket(): void {
    this.waterBucketState = transitionBucketOnCancelOrActionSwitch();
    if (this.playerWaterBadgeSprite) {
      this.playerWaterBadgeSprite.setVisible(false);
    }
  }

  public syncKeyboardInputEnabled(): void {
    const blocked = this.isShortcutBlocked();
    const kb = this.input?.keyboard;
    if (!kb) return;
    const shouldEnable = !blocked;
    if (kb.enabled !== shouldEnable) {
      kb.enabled = shouldEnable;
    }
    if (!shouldEnable) {
      kb.resetKeys();
    }
  }

  private isShortcutBlocked(): boolean {
    return this.isUiOverlayOpen || WorldScene.isDomTextInputFocused();
  }

  /**
   * Normalizes both digital (WASD/Arrows) and analog (virtual joystick) movement inputs
   * with strict unit diagonal clamping and smooth deadzone rescaling [deadzone..1] -> [0..1].
   */
  public static normalizeMovementInput(
    rawX: number,
    rawY: number,
    isAnalog: boolean,
    deadzone = 0.14
  ): { x: number; y: number; magnitude: number } {
    const rawMag = Math.hypot(rawX, rawY);
    if (!Number.isFinite(rawMag) || rawMag <= 0) {
      return { x: 0, y: 0, magnitude: 0 };
    }

    const ux = rawX / rawMag;
    const uy = rawY / rawMag;

    if (!isAnalog) {
      return { x: ux, y: uy, magnitude: 1 };
    }

    if (rawMag <= deadzone) {
      return { x: 0, y: 0, magnitude: 0 };
    }

    const scaledMag = Math.min(1, (rawMag - deadzone) / Math.max(0.001, 1 - deadzone));
    return {
      x: ux * scaledMag,
      y: uy * scaledMag,
      magnitude: scaledMag,
    };
  }

  public static computeStepVector(
    moveX: number,
    moveY: number,
    deltaMs: number,
    speedTilesPerSec = WorldScene.MOVE_SPEED_TILES_PER_SEC,
    preserveSubUnitMagnitude = false
  ): { dx: number; dy: number; dt: number } {
    const dt = Math.min(0.05, Math.max(0, deltaMs) / 1000);
    const len = Math.hypot(moveX, moveY);
    if (len <= 0 || dt <= 0) {
      return { dx: 0, dy: 0, dt };
    }
    const nx = moveX / len;
    const ny = moveY / len;
    const mag = preserveSubUnitMagnitude ? Math.min(1, len) : 1;
    return {
      dx: nx * mag * speedTilesPerSec * dt,
      dy: ny * mag * speedTilesPerSec * dt,
      dt,
    };
  }

  public static getToolForResourceNode(nodeType: ResourceNode['type']): ActionToolKind | null {
    switch (nodeType) {
      case 'tree':
        return 'axe';
      case 'rock':
        return 'pickaxe';
      case 'bush':
        return 'scythe';
      case 'animal':
        return 'hunt';
      default:
        return null;
    }
  }

  public static computeToolSwingPose(
    direction: 'down' | 'left' | 'right' | 'up',
    tool: ActionToolKind,
    elapsedMs: number
  ): {
    textureKey: string;
    offsetX: number;
    offsetY: number;
    angleDeg: number;
    flipX: boolean;
    depthOffset: number;
    playerLeanAngleDeg: number;
    playerSquashX: number;
    playerSquashY: number;
    playerOffsetY: number;
    cyclePhase: number;
    hitBeatIndex: number;
  } {
    const period =
      tool === 'axe'
        ? 440
        : tool === 'pickaxe'
        ? 460
        : tool === 'scythe'
        ? 420
        : tool === 'spear'
        ? 360
        : 380;
    const safeElapsed = Math.max(0, elapsedMs);
    const phase = (safeElapsed % period) / period;
    const hitBeatIndex = Math.floor((safeElapsed + period * 0.44) / period);

    const textureKey =
      tool === 'axe'
        ? 'tool_axe'
        : tool === 'pickaxe'
        ? 'tool_pickaxe'
        : tool === 'scythe'
        ? 'tool_scythe'
        : tool === 'spear'
        ? 'tool_hunting_spear'
        : 'tool_hunt';

    const flipX = direction === 'left';
    const dirSign = flipX ? -1 : 1;
    const depthOffset = direction === 'up' ? -2 : direction === 'down' ? 3 : 2;

    const baseAnchor =
      direction === 'left'
        ? { x: -6, y: -17 }
        : direction === 'right'
        ? { x: 6, y: -17 }
        : direction === 'up'
        ? { x: 5, y: -21 }
        : { x: 7, y: -15 };

    let swingAngle = 0;
    let extraX = 0;
    let extraY = 0;
    let leanDeg = 0;
    let squashX = 1;
    let squashY = 1;
    let pOffY = 0;

    if (tool === 'axe') {
      if (phase < 0.40) {
        const t = phase / 0.40;
        const ease = t * t;
        swingAngle = -15 - 68 * ease;
        leanDeg = -3.2 * ease * dirSign;
        extraY = -3 * ease;
      } else if (phase < 0.65) {
        const t = (phase - 0.40) / 0.25;
        const slam = 1 - Math.pow(1 - t, 3);
        swingAngle = -83 + 138 * slam;
        leanDeg = (-3.2 + 7.8 * slam) * dirSign;
        extraX = (direction === 'left' ? -4 : direction === 'right' ? 4 : direction === 'down' ? 2 : 0) * slam;
        extraY = (direction === 'down' ? 4 : direction === 'up' ? -2 : 2) * slam;
        squashX = 1 + 0.05 * Math.sin(t * Math.PI);
        squashY = 1 - 0.05 * Math.sin(t * Math.PI);
        pOffY = 1.2 * Math.sin(t * Math.PI);
      } else {
        const t = (phase - 0.65) / 0.35;
        swingAngle = 55 - 70 * t;
        leanDeg = 4.6 * (1 - t) * dirSign;
        extraX = (direction === 'left' ? -4 : direction === 'right' ? 4 : 1) * (1 - t);
      }
    } else if (tool === 'pickaxe') {
      if (phase < 0.42) {
        const t = phase / 0.42;
        const ease = t * t;
        swingAngle = -20 - 74 * ease;
        leanDeg = -3.6 * ease * dirSign;
        extraY = -4 * ease;
      } else if (phase < 0.62) {
        const t = (phase - 0.42) / 0.20;
        const strike = 1 - Math.pow(1 - t, 3);
        swingAngle = -94 + 156 * strike;
        leanDeg = (-3.6 + 8.6 * strike) * dirSign;
        extraX = (direction === 'left' ? -4.5 : direction === 'right' ? 4.5 : 1.5) * strike;
        extraY = (direction === 'down' ? 5 : 2.5) * strike;
        squashX = 1 + 0.06 * Math.sin(t * Math.PI);
        squashY = 1 - 0.06 * Math.sin(t * Math.PI);
        pOffY = 1.6 * Math.sin(t * Math.PI);
      } else {
        const t = (phase - 0.62) / 0.38;
        swingAngle = 62 - 82 * t;
        leanDeg = 5 * (1 - t) * dirSign;
        extraY = 2.5 * (1 - t);
      }
    } else if (tool === 'scythe') {
      if (phase < 0.28) {
        const t = phase / 0.28;
        swingAngle = -18 - 54 * t;
        extraX = -4 * t * dirSign;
        leanDeg = -4 * t * dirSign;
      } else if (phase < 0.68) {
        const t = (phase - 0.28) / 0.40;
        const arc = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        swingAngle = -72 + 146 * arc;
        extraX = (-4 + 11 * arc) * dirSign;
        extraY = direction === 'down' ? 2.5 * Math.sin(arc * Math.PI) : -1.5 * Math.sin(arc * Math.PI);
        leanDeg = (-4 + 9 * arc) * dirSign;
        squashX = 1 + 0.04 * Math.sin(arc * Math.PI);
      } else {
        const t = (phase - 0.68) / 0.32;
        swingAngle = 74 - 92 * t;
        extraX = 7 * (1 - t) * dirSign;
        leanDeg = 5 * (1 - t) * dirSign;
      }
    } else if (tool === 'spear') {
      // Step 60 Hunting Spear: crisp windup + extended forward spear lunge
      const lungeX = direction === 'left' ? -11.5 : direction === 'right' ? 11.5 : 0;
      const lungeY = direction === 'down' ? 7.0 : direction === 'up' ? -7.0 : 1.5;
      if (phase < 0.28) {
        const t = phase / 0.28;
        swingAngle = -14 * t;
        extraX = -3.5 * t * dirSign;
        leanDeg = -3.0 * t * dirSign;
      } else if (phase < 0.62) {
        const t = (phase - 0.28) / 0.34;
        const thrust = 1 - Math.pow(1 - t, 3);
        swingAngle = -14 + 36 * thrust;
        extraX = lungeX * thrust;
        extraY = lungeY * thrust;
        leanDeg = 7.2 * thrust * dirSign;
        squashX = 1 + 0.06 * Math.sin(t * Math.PI);
        squashY = 1 - 0.05 * Math.sin(t * Math.PI);
      } else {
        const t = (phase - 0.62) / 0.38;
        swingAngle = 22 * (1 - t);
        extraX = lungeX * (1 - t);
        extraY = lungeY * (1 - t);
        leanDeg = 7.2 * (1 - t) * dirSign;
      }
    } else {
      // Hunt: rapid lunging spear-knife thrust/slash
      const lungeX = direction === 'left' ? -7.5 : direction === 'right' ? 7.5 : 0;
      const lungeY = direction === 'down' ? 4.5 : direction === 'up' ? -4.5 : 1;
      if (phase < 0.30) {
        const t = phase / 0.30;
        swingAngle = -16 * t;
        extraX = -2.5 * t * dirSign;
        leanDeg = -2.5 * t * dirSign;
      } else if (phase < 0.60) {
        const t = (phase - 0.30) / 0.30;
        const thrust = 1 - Math.pow(1 - t, 3);
        swingAngle = -16 + 58 * thrust;
        extraX = lungeX * thrust;
        extraY = lungeY * thrust;
        leanDeg = 6.2 * thrust * dirSign;
        squashX = 1 + 0.05 * Math.sin(t * Math.PI);
        squashY = 1 - 0.04 * Math.sin(t * Math.PI);
      } else {
        const t = (phase - 0.60) / 0.40;
        swingAngle = 42 * (1 - t);
        extraX = lungeX * (1 - t);
        extraY = lungeY * (1 - t);
        leanDeg = 6.2 * (1 - t) * dirSign;
      }
    }

    const angleDeg =
      direction === 'left'
        ? -swingAngle
        : direction === 'up'
        ? swingAngle * 0.72 - 12
        : direction === 'down'
        ? swingAngle * 0.85 + 22
        : swingAngle;

    const playerLeanAngleDeg =
      direction === 'down' || direction === 'up' ? leanDeg * 0.45 : leanDeg;

    return {
      textureKey,
      offsetX: baseAnchor.x + extraX,
      offsetY: baseAnchor.y + extraY,
      angleDeg,
      flipX,
      depthOffset,
      playerLeanAngleDeg,
      playerSquashX: squashX,
      playerSquashY: squashY,
      playerOffsetY: pOffY,
      cyclePhase: phase,
      hitBeatIndex,
    };
  }

  public static buildFishingGuidanceSpec(
    hasRod: boolean,
    woodHave: number,
    fiberHave: number,
    coins: number
  ): {
    kind: 'fishing';
    badgeIcon: string;
    title: string;
    subtitle: string;
    targetX: number;
    targetY: number;
    targetLabel: string;
    requirements: GuidanceRequirementItem[];
    autoCloseOnShop: boolean;
    autoCloseOnCraft: boolean;
    dismissWhenHasItem: ItemId;
  } | null {
    if (hasRod) return null;

    const rodRecipe = CRAFTING_RECIPES.find((r) => r.id === 'craft_rod');
    const woodNeed = rodRecipe?.ingredients.find((i) => i.item === 'wood')?.quantity ?? 4;
    const fiberNeed = rodRecipe?.ingredients.find((i) => i.item === 'fiber')?.quantity ?? 4;
    const buyPrice = ITEMS.rod_basic.buyPrice ?? 25;

    const requirements: GuidanceRequirementItem[] = [
      {
        itemId: 'wood',
        name: ITEMS.wood.name,
        icon: ITEMS.wood.icon,
        have: woodHave,
        need: woodNeed,
      },
      {
        itemId: 'fiber',
        name: ITEMS.fiber.name,
        icon: ITEMS.fiber.icon,
        have: fiberHave,
        need: fiberNeed,
      },
    ];

    if (woodHave >= woodNeed && fiberHave >= fiberNeed) {
      return {
        kind: 'fishing',
        badgeIcon: '🎣',
        title: 'ငါးမျှားတံ (Fishing Rod) ဖန်တီးနိုင်ပြီ!',
        subtitle: `Crafting Station [${CRAFTING_STATION_LOCATION.tileX},${CRAFTING_STATION_LOCATION.tileY}] တွင် ဖန်တီးပါ (သို့) [C] နှိပ်ပါ`,
        targetX: CRAFTING_STATION_LOCATION.tileX,
        targetY: CRAFTING_STATION_LOCATION.tileY,
        targetLabel: 'Crafting Station',
        requirements,
        autoCloseOnShop: false,
        autoCloseOnCraft: true,
        dismissWhenHasItem: 'rod_basic',
      };
    }

    if (coins >= buyPrice) {
      return {
        kind: 'fishing',
        badgeIcon: '🎣',
        title: 'ငါးမျှားတံ လိုအပ်သည် (Fishing Rod)',
        subtitle: `ဆိုင် [${MERCHANT_LOCATION.tileX},${MERCHANT_LOCATION.tileY}] တွင် ${buyPrice}🪙 ဖြင့်ဝယ်ပါ (သို့) Wood/Fiber စုပြီး Craft လုပ်ပါ`,
        targetX: MERCHANT_LOCATION.tileX,
        targetY: MERCHANT_LOCATION.tileY,
        targetLabel: 'Barnaby ဆိုင်',
        requirements,
        autoCloseOnShop: true,
        autoCloseOnCraft: false,
        dismissWhenHasItem: 'rod_basic',
      };
    }

    const missingWood = Math.max(0, woodNeed - woodHave);
    const missingFiber = Math.max(0, fiberNeed - fiberHave);
    const hints: string[] = [];
    if (missingWood > 0) hints.push(`သစ် ${missingWood} ခု (${getResourceSourceHintMy('wood')})`);
    if (missingFiber > 0) hints.push(`အမျှင် ${missingFiber} ခု (${getResourceSourceHintMy('fiber')})`);

    return {
      kind: 'fishing',
      badgeIcon: '🎣',
      title: 'ငါးမျှားတံ လိုအပ်သည် (Fishing Rod)',
      subtitle: `${hints.join(' • ')} — Crafting [${CRAFTING_STATION_LOCATION.tileX},${CRAFTING_STATION_LOCATION.tileY}] / Shop ${buyPrice}🪙`,
      targetX: CRAFTING_STATION_LOCATION.tileX,
      targetY: CRAFTING_STATION_LOCATION.tileY,
      targetLabel: 'Crafting Station',
      requirements,
      autoCloseOnShop: false,
      autoCloseOnCraft: false,
      dismissWhenHasItem: 'rod_basic',
    };
  }

  // Camera presentation & gesture state (zero per-frame allocations)
  private camTargetZoom = 1.125;
  private hasManualZoom = false;
  private camFollowX = 0;
  private camFollowY = 0;
  private isPinching = false;
  private pinchStartDist = 0;
  private pinchStartZoom = 1.0;
  private pinchCooldownUntil = 0;
  private pendingRemotePlayerTap: { id: string; downX: number; downY: number } | null = null;

  // Movement sync & ambient animation trackers
  private netPositionAccumMs = 0;
  private moveSaveAccumMs = 0;
  private lastValidWalkableX = 30;
  private lastValidWalkableY = 30;
  private wasMovingLastFrame = false;
  private playerAnimCycle = 0;
  private playerLastStep = 0;
  private playerSettleMs = 0;
  private animatedWaterProps: Array<{
    sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
    kind: 'shimmer' | 'reflection' | 'lily' | 'reed' | 'flow' | 'swirl' | 'rock_foam' | 'glint' | 'cascade' | 'riffle' | 'fountain_ripple';
    baseX: number;
    baseY: number;
    dirX?: number;
    dirY?: number;
    speedMul?: number;
    phase: number;
    speed: number;
  }> = [];

  // Floating notifications
  private floatingTexts: Phaser.GameObjects.Text[] = [];

  // Phase 2 & Step 35.5: Fishing timing state, swimming fish, jumping fish pool, and fishing graphics
  public fishingState: {
    sessionId: string;
    node: ResourceNode;
    phase: 'waiting' | 'bite';
    elapsedMs: number;
    waitDurationMs: number;
    biteDurationMs: number;
    cursorPos: number;
    cursorDir: 1 | -1;
    sweetMin: number;
    sweetMax: number;
    resolved: boolean;
    pendingServerClaim: boolean;
  } | null = null;
  private fishingSessionSeq = 0;
  private fishingGraphics!: Phaser.GameObjects.Graphics;
  private remoteFishingGraphics!: Phaser.GameObjects.Graphics;
  private fishingHudLastEmit = 0;
  private animatedFish: Array<{
    sprite: Phaser.GameObjects.Sprite;
    tileX: number;
    tileY: number;
    vx: number;
    vy: number;
    phase: number;
    texPrefix: 'obj_swim_fish' | 'obj_swim_koi';
  }> = [];
  private jumpingFishEligibleTiles: Array<{ tx: number; ty: number }> = [];
  private jumpingFishPool: Array<{
    sprite: Phaser.GameObjects.Image;
    splash: Phaser.GameObjects.Image;
    active: boolean;
    baseX: number;
    baseY: number;
    tileX: number;
    tileY: number;
    age: number;
    duration: number;
    peakH: number;
    dirX: number;
    splashedEntry: boolean;
  }> = [];
  private nextFishJumpAt = 0;

  // Interaction prompt callback to React UI
  public onInteractionChange?: (
    prompt: {
      type: string;
      title: string;
      subtitle: string;
      actionKey: string;
      targetId?: string;
      manageBuilding?: { id: string; title: string; isGate: boolean } | null;
    } | null
  ) => void;
  public onTileHover?: (tileX: number, tileY: number, zoneName: string) => void;
  public onPlayerMove?: (tileX: number, tileY: number, zoneName: string) => void;
  public onZoneEntered?: (zone: ZoneDefinition) => void;
  public onFishingStateChange?: (state: FishingHudState | null) => void;
  public onAtmosphereChange?: (snapshot: AtmosphereSnapshot) => void;
  public onMerchantGuideChange?: (guide: MerchantGuideInfo | null) => void;
  public onOpenUIModal?: (modal: 'inventory' | 'crafting' | 'food' | 'shop' | 'farmer_shop' | 'clothing_shop' | 'building' | 'map' | 'storage', data?: any) => void;
  public onStateChanged?: () => void;
  public onMovementCheckpoint?: (immediate: boolean) => void;
  public onResourceGathered?: () => void;
  public onBuildingBuilt?: (isMove: boolean) => void;
  public onPlacementStatusChange?: (status: {
    active: boolean;
    buildingType: BuildingType | null;
    isMoving: boolean;
    tileX: number;
    tileY: number;
    rotation: FenceRotation;
    valid: boolean;
    reason?: string;
    stockLabel?: string;
    comboHint?: string;
    ownedBuildingAtTile?: PlacedBuilding | null;
    isPinned?: boolean;
  }) => void;
  public onPlacementNotice?: (message: string, tone?: 'info' | 'warning' | 'error') => void;
  public onSelectPlacedBuilding?: (building: PlacedBuilding) => void;
  public onOpenMailbox?: (building: PlacedBuilding) => void;
  public onRequestEnterHouse?: (building: PlacedBuilding) => void;
  public onToggleGate?: (buildingId: string) => void;
  public onSelectFarmPlot?: (plot: FarmPlotDefinition) => void;
  public onSelectLandParcel?: (parcel: LandParcelDefinition) => void;
  public onSelectRanchPlot?: (plot: RanchPlotDefinition) => void;
  public onSelectRanchBuilding?: (building: RanchBuildingRecord) => void;
  public onSelectLivestockMerchant?: (merchant: LivestockMerchantDef) => void;
  public onOpenPetShop?: () => void;
  public onSelectPet?: (petId: string) => void;
  public onSelectRemotePlayer?: (player: RemotePlayer) => void;
  public isSceneReady = false;
  public onSceneReady?: () => void;

  /**
   * Future layered appearance slot registry (shoes -> pants -> tshirt -> suit -> hat -> accessory)
   * reserved for post-Step 17 clothing rendering above base player_male/player_female sprites.
   * Currently empty and inactive; existing player appearance remains unchanged.
   */
  protected playerClothingLayerSlots: Partial<Record<ClothingEquipmentSlot, Phaser.GameObjects.Sprite | null>> = {};

  private merchantGuideUntil = 0;
  private merchantGuideTitle = '';
  private merchantGuideSubtitle = '';
  private merchantGuideKind: 'merchant' | 'crafting' | 'fishing' | 'action' = 'merchant';
  private merchantGuideBadgeIcon = '🏪';
  private merchantGuideTargetX = MERCHANT_LOCATION.tileX;
  private merchantGuideTargetY = MERCHANT_LOCATION.tileY;
  private merchantGuideTargetLabel = MERCHANT_LOCATION.name;
  private merchantGuideRequirements: GuidanceRequirementItem[] | undefined = undefined;
  private merchantGuideAutoCloseOnShop = true;
  private merchantGuideAutoCloseOnCraft = false;
  private merchantGuideDismissItemId: ItemId | null = null;
  private guidanceCooldowns: Map<string, number> = new Map();
  private lastMerchantGuideKey = '';

  // Near town station flags
  public isNearShop = false;
  public isNearFarmerNpc = false;
  public isNearWaterWell = false;
  public isNearClothingShop = false;
  public isNearCraftStation = false;
  public isNearCampfire = false;
  public nearbyStorageChest: PlacedBuilding | null = null;
  public nearbyPlacedBuilding: PlacedBuilding | null = null;
  public nearbyEnterableHouse: PlacedBuilding | null = null;
  private nearbyEnterableHouseDist = Number.POSITIVE_INFINITY;
  private nearbyPlacedBuildingDist = Number.POSITIVE_INFINITY;
  public nearbyNonSolidDecor: PlacedBuilding | null = null;
  public nearbyGateBuilding: PlacedBuilding | null = null;
  public nearbyManageableBuilding: PlacedBuilding | null = null;
  public nearbyDoubleBench: TwoSeaterBenchDef | null = null;
  public nearbyVillageNpc: { role: string; title: string; subtitle: string; message: string } | null = null;
  public nearbySignpost: ZoneSignpostDef | null = null;
  public nearbyFarmPlot: FarmPlotDefinition | null = null;
  public nearbyLandParcel: LandParcelDefinition | null = null;
  public nearbyRanchPlot: RanchPlotDefinition | null = null;
  public nearbyRanchBuilding: RanchBuildingRecord | null = null;
  public nearbyLivestockMerchant: LivestockMerchantDef | null = null;
  public nearbyPetShopMerchant = false;
  public nearbyPetId: string | null = null;
  private petDisplaySprites: Array<{ sprite: Phaser.GameObjects.Sprite; baseY: number; phase: number }> = [];
  private worldPetVisuals = new Map<
    string,
    {
      sprite: Phaser.GameObjects.Sprite;
      nameText: Phaser.GameObjects.Text;
      hungerText: Phaser.GameObjects.Text;
      tileX: number;
      tileY: number;
      facing: 'down' | 'left' | 'right' | 'up';
      phase: number;
      lastBurstAt: number;
    }
  >();

  constructor() {
    super({ key: 'WorldScene' });
  }

  public setupData(data: {
    mapSystem?: MapSystem;
    inventorySystem?: InventorySystem;
    buildingSystem?: BuildingSystem;
    craftingSystem?: CraftingSystem;
    resourceSystem?: ResourceSystem;
    networkSystem?: NetworkSystem;
    atmosphereSystem?: WorldAtmosphereSystem;
    graphicsController?: AdaptiveGraphicsController;
    playerProfile?: PlayerProfile;
    initialPosition?: { tileX: number; tileY: number; facingDirection?: 'down' | 'left' | 'right' | 'up' };
  }): void {
    if (!data) return;
    if (data.mapSystem) this.mapSystem = data.mapSystem;
    if (data.inventorySystem) this.inventorySystem = data.inventorySystem;
    if (data.buildingSystem) this.buildingSystem = data.buildingSystem;
    if (data.craftingSystem) this.craftingSystem = data.craftingSystem;
    if (data.resourceSystem) this.resourceSystem = data.resourceSystem;
    if (data.networkSystem) this.networkSystem = data.networkSystem;
    if (data.atmosphereSystem) this.atmosphereSystem = data.atmosphereSystem;
    if (data.graphicsController) {
      this.graphicsController = data.graphicsController;
      this.qualityProfile = data.graphicsController.getProfile();
    }
    if (data.playerProfile) this.playerProfile = data.playerProfile;

    if (data.initialPosition) {
      this.playerTileX = data.initialPosition.tileX;
      this.playerTileY = data.initialPosition.tileY;
      this.lastValidWalkableX = data.initialPosition.tileX;
      this.lastValidWalkableY = data.initialPosition.tileY;
      if (data.initialPosition.facingDirection) {
        this.playerDirection = data.initialPosition.facingDirection;
      }
    }
  }

  public init(data?: {
    mapSystem?: MapSystem;
    inventorySystem?: InventorySystem;
    buildingSystem?: BuildingSystem;
    craftingSystem?: CraftingSystem;
    resourceSystem?: ResourceSystem;
    networkSystem?: NetworkSystem;
    atmosphereSystem?: WorldAtmosphereSystem;
    graphicsController?: AdaptiveGraphicsController;
    playerProfile?: PlayerProfile;
    initialPosition?: { tileX: number; tileY: number; facingDirection?: 'down' | 'left' | 'right' | 'up' };
  }): void {
    this.isSceneReady = false;
    this.moveSaveAccumMs = 0;
    this.tileSprites.clear();
    this.groundChunks = [];
    this.staticCulledEntries = [];
    this.transientParticlePool = [];
    this.isAppHidden = false;
    this.lastCullAt = -Infinity;
    this.lastCullViewX = NaN;
    this.lastCullViewY = NaN;
    this.lastCullViewW = NaN;
    this.lastCullViewH = NaN;
    this.forceCullNextFrame = true;
    this.lastOverlayTintColor = -1;
    this.lastOverlayTintAlphaStep = -1;
    this.lastLightUpdateAt = -Infinity;
    this.lastWaterUpdateAt = -Infinity;
    this.lastDynamicLightsInvalidated = true;
    this.hadLocalFishingDraw = false;
    this.hadRemoteFishingDraw = false;
    this.lastVisibleObjectCount = 0;
    this.lastActiveObjectCount = 0;
    this.bridgeApproachLookup.clear();
    this.resourceSprites.clear();
    this.resourceShadows.clear();
    this.buildingSprites.clear();
    this.townBuildingSprites = [];
    this.tallLandmarkSprites = [];
    this.remotePlayerSprites.clear();
    this.remotePlayerShadows.clear();
    this.townNpcs = [];
    this.townLights = [];
    this.placedBuildingLights.clear();
    this.animatedWaterProps = [];
    this.swayingFlora = [];
    this.interactiveTreesAndBushes = [];
    this.jumpingFishEligibleTiles = [];
    this.jumpingFishPool = [];
    this.nextFishJumpAt = 0;
    this.fishingState = null;
    this.lastReportedTileX = -999;
    this.lastReportedTileY = -999;
    this.lastReportedZone = '';
    this.lastEmittedTargetId = null;
    this.smoothMoveX = 0;
    this.smoothMoveY = 0;
    this.isGathering = false;
    this.currentGatheringNode = null;
    this.gatherActionTool = null;
    this.gatherStrikeCount = 0;
    this.isNearShop = false;
    this.isNearFarmerNpc = false;
    this.isNearWaterWell = false;
    this.isNearClothingShop = false;
    this.nearbyFarmPlot = null;
    this.nearbyLandParcel = null;
    this.nearbyRanchPlot = null;
    this.nearbyRanchBuilding = null;
    this.nearbyLivestockMerchant = null;
    this.nearbyEnterableHouse = null;
    this.nearbyEnterableHouseDist = Number.POSITIVE_INFINITY;
    this.nearbyPlacedBuildingDist = Number.POSITIVE_INFINITY;
    this.pendingDismantles.clear();
    this.farmPlotLabels.clear();
    this.farmPlotSignSprites.clear();
    this.landParcelSignSprites.clear();
    this.landParcelSignShadows.clear();
    this.ranchPlotSignSprites.clear();
    this.ranchPlotSignShadows.clear();
    this.ranchPlotSignLabels.clear();
    this.ranchBuildingVisuals.clear();
    this.ranchAnimalVisuals.clear();
    this.marketDisplayAnimalVisuals.clear();
    this.playgroundAnimatedParts.clear();
    this.buildingSignLabels.clear();
    this.buildingLampOverlays.clear();
    this.buildingMailBadges.clear();
    this.farmPlotOverlayGfx = null;
    this.landParcelOverlayGfx = null;
    this.ranchPlotOverlayGfx = null;
    this.wateringOverlayGfx = null;
    this.selectiveWateringActive = false;
    this.selectedWaterTiles.clear();
    this.lastNearbyWaterPromptKey = '';
    this.playerWaterBadgeSprite = null;
    this.waterBucketState = createInitialWaterBucketState();
    this.lastRenderedWaterDayKey = '';
    this.serverWildlifeVisuals.clear();
    this.nightMushroomVisuals.clear();
    this.nearbyServerWildlife = null;
    this.nearbyNightMushroom = null;
    this.localCombatSwingUntil = 0;
    this.localCombatSwingStartedAt = 0;
    this.localCombatSwingActive = false;
    this.localCombatTool = 'hunt';
    this.lastWildlifeAttackSentAt = 0;
    this.lastMushroomGatherSentAt = 0;
    this.lastRainAudioBurstAt = 0;
    this.activeSeedItemId = null;
    this.nearbyHarvestCrop = null;
    this.nearbyDryCrop = null;
    this.seedPreviewHighlight = null;
    this.seedPreviewSprite = null;
    this.seedTargetTile = { tx: 30, ty: 30 };
    this.lastCropActionSentAt = 0;
    this.cropTileVisuals.clear();
    this.playerClothingLayerSlots = {};
    this.guidanceCooldowns.clear();

    if (data) {
      this.setupData(data);
    }
  }

  public create(): void {
    if (!this.mapSystem) {
      console.warn('WorldScene.create deferred: mapSystem not ready');
      return;
    }

    // 1. Generate procedural pixel textures
    PixelArtGenerator.generateAll(this);

    // 2. Render 120x120 isometric ground tiles (baked into viewport-culled 10x10 chunks), narrow bridges, water shimmer & roadside nature
    this.createIsometricGround();

    // 2B. Dynamic animated fish swimming & Phase 5 pooled jumping fish inside lakes & rivers
    this.createAnimatedFish();
    this.createJumpingFishPool();

    // 3. Render town landmarks & zone entrance signposts
    this.createTownLandmarks();

    // 3B. Step 7: Clustered zone composition & shoreline biome accents (deterministic, zero collision change)
    this.renderStep7ZoneComposition();

    // 4. Render initial natural resource nodes
    this.renderResourceNodes();

    // 5. Render existing placed buildings
    this.renderPlacedBuildings();

    // 6. Spawn Player Entity
    this.createPlayer();

    // 7. Spawn Remote/Simulated Settler Avatars
    this.createRemoteSettlers();

    // 8. Setup Controls & Input
    this.setupControls();

    // 9. Setup Camera
    this.setupCamera();

    // 10. Building Preview helpers
    this.setupBuildPreviewSprites();

    // 10B. Step 5 World Atmosphere, Dynamic Lighting & Weather Pools
    this.createAtmosphereAndWeather();

    // 10C. Step 6 Environmental Details, Pass-by Interactions & Ambient Wildlife Pools
    this.createStep6EnvironmentAndWildlife();

    // Periodic check for resource respawns & ambient lifecycle
    this.time.addEvent({
      delay: 1500,
      loop: true,
      callback: () => {
        const blockedTiles = this.getBuildingBlockedTileSet();
        const playerPositions =
          this.networkSystem.status !== 'connected'
            ? [{ x: this.playerTileX, y: this.playerTileY }]
            : undefined;
        this.resourceSystem.updateRespawns(this.mapSystem, { blockedTiles, playerPositions });
        this.renderResourceNodes();
      },
    });

    // Listen for building system updates
    this.buildingSystem.onUpdate = () => {
      this.renderPlacedBuildings();
    };

    // 11. Realtime Multiplayer Sync Listeners (includes cached initial room_state if already received)
    this.setupNetworkListeners();

    // 12. Ensure initial visible chunks & spawn HUD state are emitted cleanly once
    this.updateVisibleGroundChunks(true);
    this.updateViewportCulling(this.time?.now ?? 0, true);
    const startIntX = Math.round(this.playerTileX);
    const startIntY = Math.round(this.playerTileY);
    const startZone = this.mapSystem.getZoneAt(startIntX, startIntY);
    this.lastReportedTileX = startIntX;
    this.lastReportedTileY = startIntY;
    this.lastReportedZone = startZone.name;
    this.onPlayerMove?.(startIntX, startIntY, startZone.name);

    this.isSceneReady = true;
    this.onSceneReady?.();
  }

  private playerShadow!: Phaser.GameObjects.Image;
  private remotePlayerShadows: Map<string, Phaser.GameObjects.Image> = new Map();

  // Step 73: Viewport culling registry, adaptive quality throttling & reusable transient particle pool
  private staticCulledEntries: Array<{
    obj: { x: number; y: number; visible: boolean; setVisible(v: boolean): any };
    wx: number;
    wy: number;
    category: 'shadow' | 'world';
    shouldShow?: () => boolean;
  }> = [];
  private transientParticlePool: Array<{
    sprite: Phaser.GameObjects.Image;
    active: boolean;
    age: number;
    life: number;
    vx: number;
    vy: number;
    gravityY: number;
    rotSpeed: number;
    startScale: number;
    endScale: number;
    startAlpha: number;
  }> = [];
  private isAppHidden = false;
  private lastCullAt = -Infinity;
  private lastCullViewX = NaN;
  private lastCullViewY = NaN;
  private lastCullViewW = NaN;
  private lastCullViewH = NaN;
  private forceCullNextFrame = true;
  private lastOverlayTintColor = -1;
  private lastOverlayTintAlphaStep = -1;
  private lastLightUpdateAt = -Infinity;
  private lastWaterUpdateAt = -Infinity;
  private lastDynamicLightsInvalidated = true;
  private hadLocalFishingDraw = false;
  private hadRemoteFishingDraw = false;
  private lastVisibleObjectCount = 0;
  private lastActiveObjectCount = 0;

  private registerStaticCulled(
    obj: { x: number; y: number; visible: boolean; setVisible(v: boolean): any },
    wx: number,
    wy: number,
    category: 'shadow' | 'world' = 'world',
    shouldShow?: () => boolean
  ): void {
    this.staticCulledEntries.push({ obj, wx, wy, category, shouldShow });
  }

  // Step 5: Atmosphere Overlay, Dynamic Lights & Rain Pools
  private atmosphereOverlay: Phaser.GameObjects.Rectangle | null = null;
  private currentAtmosphereSnapshot: AtmosphereSnapshot | null = null;
  private lastAtmosphereHudKey = '';
  private townLights: Array<{
    sprite: Phaser.GameObjects.Image;
    baseAlpha: number;
    baseScale: number;
    flicker: boolean;
    alwaysWarmMin: number;
    phase: number;
    parentBuilding?: Phaser.GameObjects.Sprite;
  }> = [];
  private placedBuildingLights: Map<
    string,
    Array<{
      sprite: Phaser.GameObjects.Image;
      baseAlpha: number;
      baseScale: number;
      flicker: boolean;
      alwaysWarmMin: number;
      phase: number;
      parentBuilding?: Phaser.GameObjects.Sprite;
    }>
  > = new Map();
  private rainDropPool: Array<{
    sprite: Phaser.GameObjects.Image;
    rx: number;
    ry: number;
    speedMul: number;
    baseAlpha: number;
  }> = [];
  private rainSplashPool: Array<{
    sprite: Phaser.GameObjects.Image;
    active: boolean;
    age: number;
    life: number;
    maxScale: number;
  }> = [];
  private rainSplashSpawnAccum = 0;

  // Step 6: Camera-Culled Flora Sway, Interactive Trees/Bushes & Pooled Wildlife
  private swayingFlora: Array<{
    sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
    wx: number;
    wy: number;
    tileX: number;
    tileY: number;
    phase: number;
    amp: number;
    pushEnergy: number;
    pushDir: number;
  }> = [];
  private interactiveTreesAndBushes: Array<{
    sprite: Phaser.GameObjects.Sprite;
    wx: number;
    wy: number;
    tileX: number;
    tileY: number;
    isTree: boolean;
    isBlossom: boolean;
    baseScale: number;
    phase: number;
    rustleEnergy: number;
    rustleCooldownUntil: number;
  }> = [];
  private wildlifePool: Array<{
    sprite: Phaser.GameObjects.Image;
    kind: WildlifeKind;
    active: boolean;
    wx: number;
    wy: number;
    vx: number;
    vy: number;
    phase: number;
    age: number;
    life: number;
  }> = [];
  private flutterLeafPool: Array<{
    sprite: Phaser.GameObjects.Image;
    active: boolean;
    vx: number;
    vy: number;
    age: number;
    life: number;
    phase: number;
  }> = [];
  private shoreRipplePool: Array<{
    sprite: Phaser.GameObjects.Image;
    active: boolean;
    age: number;
    life: number;
  }> = [];
  private lastFoliageSoundTime = 0;
  private nextShoreRippleTime = 0;
  private ambientAudioAccumMs = 0;
  private ambientAudioIntervalMs = 6500;

  private getTerrainVariantKey(tileType: TileType, tx: number, ty: number): string {
    if (tileType === 'grass') {
      return getGrassVariantKey(tx, ty);
    }
    if (tileType === 'dirt') {
      const roadTier = this.mapSystem.getRoadTier(tx, ty);
      if (roadTier === 'main' || roadTier === 'trail') {
        // Render seamless meadow turf underneath curved Bezier road overlays
        return getGrassVariantKey(tx, ty);
      }
      return hash2D(tx, ty, 13) % 3 === 0 ? 'tile_dirt_1' : 'tile_dirt_0';
    }
    if (tileType === 'water' || tileType === 'bridge') {
      return getWaterVariantKey(tx, ty, this.mapSystem);
    }
    if (tileType === 'sand') {
      return getSandVariantKey(tx, ty);
    }
    if (tileType === 'cobble') {
      return getCobbleVariantKey(tx, ty);
    }
    if (tileType === 'cliff') {
      return getCliffVariantKey(tx, ty);
    }
    if (tileType === 'farmland') {
      return 'tile_farmland';
    }
    return `tile_${tileType}`;
  }

  private bakeGroundChunk(chunk: {
    cx: number;
    cy: number;
    tx0: number;
    ty0: number;
    worldX: number;
    worldY: number;
    texKey: string;
    baked: boolean;
    image: Phaser.GameObjects.Image | null;
  }): void {
    if (chunk.baked) return;
    chunk.baked = true;

    const size = WorldScene.GROUND_CHUNK_SIZE;
    if (!this.textures.exists(chunk.texKey)) {
      const canvas = document.createElement('canvas');
      canvas.width = WorldScene.GROUND_CHUNK_W;
      canvas.height = WorldScene.GROUND_CHUNK_H;
      const ctx = canvas.getContext('2d');

      if (ctx) {
        const drawTileTex = (key: string, px: number, py: number) => {
          const tex = this.textures.get(key);
          const src = tex?.getSourceImage() as CanvasImageSource | undefined;
          if (src) {
            ctx.drawImage(src, px, py);
          }
        };

        for (let ly = 0; ly < size; ly++) {
          const ty = chunk.ty0 + ly;
          if (ty < this.mapSystem.minY || ty > this.mapSystem.maxY) continue;
          for (let lx = 0; lx < size; lx++) {
            const tx = chunk.tx0 + lx;
            if (tx < this.mapSystem.minX || tx > this.mapSystem.maxX) continue;
            const px = 288 + (lx - ly) * 32;
            const py = (lx + ly) * 16;

            const tileType = this.mapSystem.getTile(tx, ty);
            const textureKey = this.getTerrainVariantKey(tileType, tx, ty);
            drawTileTex(textureKey, px, py);

            if (tileType === 'dirt') {
              const roadTier = this.mapSystem.getRoadTier(tx, ty);
              if (roadTier === 'main' || roadTier === 'trail') {
                const mask = getRoadConnectionMask(this.mapSystem, tx, ty);
                drawTileTex(`tile_road_${roadTier}_m${mask}`, px, py);

                const speckHash = hash2D(tx, ty, 97);
                if ((speckHash & 3) === 0) {
                  drawTileTex(`fx_road_specks_${speckHash % 4}`, px, py);
                }

                if (
                  tx >= BUILDABLE_ZONE_BOUNDS.minX &&
                  tx <= BUILDABLE_ZONE_BOUNDS.maxX &&
                  ty >= BUILDABLE_ZONE_BOUNDS.minY &&
                  ty <= BUILDABLE_ZONE_BOUNDS.maxY &&
                  (tx === 42 || tx === 56 || tx === 70 || tx === 84 || tx === 98) &&
                  (ty === 42 || ty === 56 || ty === 70 || ty === 84 || ty === 98)
                ) {
                  drawTileTex('fx_homestead_corner', px, py);
                }
              }
            }

            if (
              tileType === 'grass' &&
              this.mapSystem.getRoadTier(tx, ty) === 'none' &&
              isTileInNaturePark(tx, ty)
            ) {
              const coordKey = `${tx}_${ty}`;
              const fountainDistX = Math.abs(tx - NATURE_PARK_FOUNTAIN_CENTER.tx);
              const fountainDistY = Math.abs(ty - NATURE_PARK_FOUNTAIN_CENTER.ty);
              if (fountainDistX <= 1 && fountainDistY <= 1) {
                drawTileTex('fx_park_fountain_apron', px, py);
              } else if (PARK_WOOD_WALKWAY_SET.has(coordKey)) {
                drawTileTex('fx_park_wood_walkway', px, py);
              } else if (PARK_STEPPING_STONE_SET.has(coordKey)) {
                drawTileTex(
                  (tx + ty) % 2 === 0 ? 'fx_park_stepping_stones' : 'fx_park_stepping_stones_alt',
                  px,
                  py
                );
              } else if (Math.hypot(tx - NATURE_PARK_FOUNTAIN_CENTER.tx, ty - NATURE_PARK_FOUNTAIN_CENTER.ty) > 1.8) {
                const hPark = hash2D(tx, ty, 313);
                if (hPark % 8 === 0) {
                  drawTileTex(`fx_park_leaf_carpet_${hPark & 1}`, px, py);
                } else if (hPark % 11 === 1) {
                  drawTileTex(`fx_park_moss_tuft_${(hPark >> 2) & 1}`, px, py);
                } else if (hPark % 13 === 3) {
                  drawTileTex(`fx_park_tuft_${(hPark >> 3) & 1}`, px, py);
                }
              }
            }

            const transitions = getTileTransitionOverlays(this.mapSystem, tx, ty);
            for (const tr of transitions) {
              drawTileTex(tr.key, px, py);
            }

            const approaches = this.bridgeApproachLookup.get(`${tx}_${ty}`);
            if (approaches) {
              for (const apKey of approaches) {
                drawTileTex(apKey, px, py);
              }
            }
          }
        }
      }

      this.textures.addCanvas(chunk.texKey, canvas);
    }

    const img = this.add.image(chunk.worldX, chunk.worldY, chunk.texKey);
    img.setOrigin(0, 0);
    img.setDepth(-20000);
    chunk.image = img;
  }

  private updateVisibleGroundChunks(allowUnlimitedBake = false): void {
    if (this.groundChunks.length === 0) return;

    const cam = this.cameras?.main;
    let viewMinX: number;
    let viewMaxX: number;
    let viewMinY: number;
    let viewMaxY: number;
    const pad = 260;

    if (cam && cam.worldView.width > 0 && cam.worldView.height > 0) {
      viewMinX = cam.worldView.x - pad;
      viewMaxX = cam.worldView.right + pad;
      viewMinY = cam.worldView.y - pad;
      viewMaxY = cam.worldView.bottom + pad;
    } else {
      const z = cam?.zoom && cam.zoom > 0 ? cam.zoom : this.camTargetZoom || 1;
      const halfW = (this.scale.width || 1280) / (2 * z) + pad;
      const halfH = (this.scale.height || 720) / (2 * z) + pad;
      const target = this.getDesiredCameraTarget(z);
      viewMinX = target.x - halfW;
      viewMaxX = target.x + halfW;
      viewMinY = target.y - halfH;
      viewMaxY = target.y + halfH;
    }

    let bakesRemaining = allowUnlimitedBake ? 999 : 2;
    for (const chunk of this.groundChunks) {
      const visible =
        chunk.worldX + WorldScene.GROUND_CHUNK_W >= viewMinX &&
        chunk.worldX <= viewMaxX &&
        chunk.worldY + WorldScene.GROUND_CHUNK_H >= viewMinY &&
        chunk.worldY <= viewMaxY;

      if (visible) {
        if (!chunk.baked && bakesRemaining > 0) {
          this.bakeGroundChunk(chunk);
          bakesRemaining--;
        }
        if (chunk.image && !chunk.image.visible) {
          chunk.image.setVisible(true);
        }
      } else if (chunk.image && chunk.image.visible) {
        chunk.image.setVisible(false);
      }
    }
  }

  private createIsometricGround(): void {
    this.animatedWaterProps = [];
    this.swayingFlora = [];
    this.groundChunks = [];
    this.bridgeApproachLookup.clear();

    // Pre-index timber bridge approach threshold ramps so they bake directly into ground chunks
    for (const ap of WorldComposition.getBridgeApproachOverlays(this.mapSystem)) {
      const k = `${ap.tx}_${ap.ty}`;
      const arr = this.bridgeApproachLookup.get(k);
      if (arr) arr.push(ap.key);
      else this.bridgeApproachLookup.set(k, [ap.key]);
    }

    // 0. Partition terrain/roads/transitions into 10x10 isometric chunks (supporting minX..maxX),
    // baking ONLY chunks near initial camera/player spawn synchronously so startup completes in milliseconds.
    const chunkSize = WorldScene.GROUND_CHUNK_SIZE;
    const minCx = Math.floor(this.mapSystem.minX / chunkSize);
    const maxCx = Math.floor(this.mapSystem.maxX / chunkSize);
    const minCy = Math.floor(this.mapSystem.minY / chunkSize);
    const maxCy = Math.floor(this.mapSystem.maxY / chunkSize);
    const clampedSpawnX = Math.max(this.mapSystem.minX, Math.min(this.mapSystem.maxX, this.playerTileX));
    const clampedSpawnY = Math.max(this.mapSystem.minY, Math.min(this.mapSystem.maxY, this.playerTileY));
    const spawnCx = Math.floor(clampedSpawnX / chunkSize);
    const spawnCy = Math.floor(clampedSpawnY / chunkSize);

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const tx0 = cx * chunkSize;
        const ty0 = cy * chunkSize;
        const anchor = MapSystem.tileToWorld(tx0, ty0);
        const chunk = {
          cx,
          cy,
          tx0,
          ty0,
          worldX: anchor.x - 320,
          worldY: anchor.y,
          texKey: `ground_chunk_${cx}_${cy}`,
          baked: false,
          image: null as Phaser.GameObjects.Image | null,
        };
        this.groundChunks.push(chunk);
        if (Math.abs(cx - spawnCx) <= 2 && Math.abs(cy - spawnCy) <= 2) {
          this.bakeGroundChunk(chunk);
        }
      }
    }

    const resourceCoordSet = new Set(this.resourceSystem.nodes.map((n) => `${n.tileX}_${n.tileY}`));

    for (let ty = this.mapSystem.minY; ty <= this.mapSystem.maxY; ty++) {
      for (let tx = this.mapSystem.minX; tx <= this.mapSystem.maxX; tx++) {
        const tileType = this.mapSystem.getTile(tx, ty);
        const { x, y } = MapSystem.tileToWorld(tx, ty);

        // 0C. Elevated Wooden Bridge & Scenic Pier Decks (sorted cleanly below player shadows & above water effects)
        if (tileType === 'bridge') {
          const style = this.mapSystem.getBridgeStyle(tx, ty);
          const { openMask, frontRailMask, isAbutmentEnd } = WorldComposition.getBridgeMaskInfo(
            this.mapSystem,
            tx,
            ty
          );
          const deck = this.add.sprite(x, y + 16, `obj_bridge_deck_${style}_m${openMask}`);
          deck.setOrigin(0.5, 32 / 52);
          deck.setDepth(-19980 + (tx + ty) * 0.001);
          this.registerStaticCulled(deck, x, y + 16, 'world');

          if (frontRailMask !== 0) {
            const railKey = `obj_bridge_rail_${style}_m${openMask}`;
            if (this.textures.exists(railKey)) {
              const rail = this.add.sprite(x, y + 16, railKey);
              rail.setOrigin(0.5, 32 / 52);
              rail.setDepth((tx + ty + 0.45) * 100 + 55);
              this.registerStaticCulled(rail, x, y + 16, 'world');
            }
          }

          // Flowing creek current streaks underneath bridges crossing Silverbrook Creek (sits cleanly beneath deck)
          const bridgeFlowVec =
            this.mapSystem.getRiverFlowScreenVector(tx, ty) ||
            this.mapSystem.getRiverFlowScreenVector(tx + 1, ty) ||
            this.mapSystem.getRiverFlowScreenVector(tx - 1, ty) ||
            this.mapSystem.getRiverFlowScreenVector(tx, ty + 1) ||
            this.mapSystem.getRiverFlowScreenVector(tx, ty - 1);
          if (bridgeFlowVec && (tx + ty) % 2 === 0) {
            const streakKey = (tx + ty) % 2 === 0 ? 'fx_river_flow_streak_0' : 'fx_river_flow_streak_1';
            const streak = this.add.image(x, y + 16, streakKey);
            streak.setOrigin(0.5, 0.5);
            streak.setDepth(-19996.5);
            streak.setAlpha(0.75);
            streak.setRotation(Math.atan2(bridgeFlowVec.sy, bridgeFlowVec.sx));
            this.animatedWaterProps.push({
              sprite: streak,
              kind: 'flow',
              baseX: x,
              baseY: y + 16,
              dirX: bridgeFlowVec.sx,
              dirY: bridgeFlowVec.sy,
              speedMul: bridgeFlowVec.speedMul,
              phase: ((tx * 17 + ty * 13) % 100) / 100,
              speed: 0.00036 * bridgeFlowVec.speedMul,
            });
          }

          // Warm abutment lantern glow & subtle water shimmer at main and rustic bridge entrances for dusk/night ambiance
          const shouldLightAbutment =
            isAbutmentEnd &&
            ((style === 'main' && (tx + ty) % 2 === 0) ||
              (style === 'rustic' && Math.abs(tx * 3 + ty * 5) % 3 === 0));
          if (shouldLightAbutment) {
            const glowScale = style === 'main' ? 0.84 : 0.68;
            const abutmentGlow = this.add
              .image(x, y - 5, 'fx_glow_warm')
              .setOrigin(0.5)
              .setDepth(24512)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setScale(glowScale)
              .setAlpha(0);
            this.townLights.push({
              sprite: abutmentGlow,
              baseAlpha: style === 'main' ? 0.54 : 0.42,
              baseScale: glowScale,
              flicker: true,
              alwaysWarmMin: 0,
              phase: tx * 0.61 + ty * 0.89,
            });

            if (style === 'main' && this.textures.exists('fx_water_warm_reflection')) {
              const bridgeRefl = this.add
                .image(x - 2, y + 32, 'fx_water_warm_reflection')
                .setOrigin(0.5)
                .setDepth(-19994.5)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setScale(0.72)
                .setAlpha(0);
              this.townLights.push({
                sprite: bridgeRefl,
                baseAlpha: 0.30,
                baseScale: 0.72,
                flicker: true,
                alwaysWarmMin: 0,
                phase: tx * 0.43 + ty * 0.77,
              });
            }
          }
        }

        // 1. Towering Mountain Silhouettes, Cliff Boulders & Foothill Shadows
        if (tileType === 'cliff') {
          if (
            (Math.abs(tx) % 4 === 0 && ty <= 4) ||
            (tx >= 85 && ty % 4 === 0 && ty <= 10) ||
            (tx <= this.mapSystem.minX + 2 && ty % 5 === 0 && ty <= this.mapSystem.maxY - 2) ||
            (ty >= this.mapSystem.maxY - 3 && Math.abs(tx) % 5 === 0)
          ) {
            const ridge = this.add.sprite(x, y + 10, 'obj_mountain_ridge');
            ridge.setOrigin(0.5, 0.85);
            ridge.setDepth((tx + ty) * 100 + 40);
            this.registerStaticCulled(ridge, x, y + 10, 'world');
          } else if (Math.abs(tx * 7 + ty * 11) % 5 === 0) {
            const boulder = this.add.sprite(x, y + 14, 'obj_cliff_rock');
            boulder.setOrigin(0.5, 0.8);
            boulder.setDepth((tx + ty) * 100 + 35);
            this.registerStaticCulled(boulder, x, y + 14, 'world');
          }

          if (
            this.mapSystem.isTileInBounds(tx, ty + 1) &&
            this.mapSystem.getTile(tx, ty + 1) !== 'cliff' &&
            this.mapSystem.getTile(tx, ty + 1) !== 'water'
          ) {
            const cliffShadow = this.add
              .image(x + 4, y + 26, 'shadow_round')
              .setOrigin(0.5, 0.5)
              .setDepth((tx + ty) * 100 + 22)
              .setAlpha(0.32)
              .setScale(1.32, 0.64);
            this.registerStaticCulled(cliffShadow, x + 4, y + 26, 'shadow');
          }
        }

        // 2. Water Flora & Lightweight Animated Shimmer Ripples (surface layer sits cleanly below bridges/piers)
        if (tileType === 'water') {
          const isRiver = this.mapSystem.isSilverbrookRiverTile(tx, ty);
          const flowVec = isRiver ? this.mapSystem.getRiverFlowScreenVector(tx, ty) : null;
          const flowCell = isRiver ? this.mapSystem.getRiverFlowCell(tx, ty) : null;

          const parkLilyKey = PARK_WATER_LILY_MAP.get(`${tx}_${ty}`);
          if (
            parkLilyKey ||
            (tx === 84 && ty === 21) ||
            (tx === 88 && ty === 24) ||
            (tx === 16 && ty === 64) ||
            (tx === 22 && ty === 66) ||
            (tx === 16 && ty === 14)
          ) {
            const lily = this.add.sprite(x, y + 14, parkLilyKey ?? 'obj_lilypad');
            lily.setOrigin(0.5, 0.6);
            lily.setDepth(-19995);
            this.animatedWaterProps.push({
              sprite: lily,
              kind: 'lily',
              baseX: x,
              baseY: y + 14,
              phase: (tx * 0.7 + ty * 1.1) % (Math.PI * 2),
              speed: 0.0024,
            });
          } else if (
            (tx === 80 && ty === 20) ||
            (tx === 92 && ty === 22) ||
            (tx === 12 && ty === 60) ||
            (tx === 24 && ty === 70) ||
            (tx === 86 && ty === 67) ||
            (tx === 66 && ty === 79) ||
            (tx === 114 && ty === 38) ||
            (tx === 33 && ty === 123)
          ) {
            const reed = this.add.sprite(x, y + 16, 'obj_water_reed');
            reed.setOrigin(0.5, 0.88);
            reed.setDepth((tx + ty) * 100 + 35);
            this.animatedWaterProps.push({
              sprite: reed,
              kind: 'reed',
              baseX: x,
              baseY: y + 16,
              phase: (tx * 0.9 + ty * 0.5) % (Math.PI * 2),
              speed: 0.0028,
            });
          } else if (
            (tx === 86 && ty === 20) ||
            (tx === 20 && ty === 58) ||
            (tx === 70 && ty === 76) ||
            (tx === 52 && ty === 92) ||
            (tx === 115 && ty === 22) ||
            (tx === 24 && ty === 146)
          ) {
            const foam = this.add.image(x, y + 16, 'fx_river_rock_foam');
            foam.setOrigin(0.5, 0.5);
            foam.setDepth(-19996.5);
            this.animatedWaterProps.push({
              sprite: foam,
              kind: 'rock_foam',
              baseX: x,
              baseY: y + 16,
              phase: (tx * 0.8 + ty * 0.5) % (Math.PI * 2),
              speed: 0.0022,
            });
            const stone = this.add.sprite(x, y + 16, 'obj_river_stone');
            stone.setOrigin(0.5, 0.7);
            stone.setDepth(-19996);
            this.registerStaticCulled(stone, x, y + 16, 'world');
          } else if (
            isRiver &&
            flowCell?.zoneKind === 'cascade' &&
            !resourceCoordSet.has(`${tx}_${ty}`) &&
            (tx * 7 + ty * 13) % 2 === 0
          ) {
            const cascade = this.add.image(x, y + 15, 'fx_river_cascade');
            cascade.setOrigin(0.5, 0.5);
            cascade.setDepth(-19996.2);
            cascade.setAlpha(0.86);
            this.animatedWaterProps.push({
              sprite: cascade,
              kind: 'cascade',
              baseX: x,
              baseY: y + 15,
              phase: (tx * 0.9 + ty * 0.4) % (Math.PI * 2),
              speed: 0.0055,
            });
          } else if (
            isRiver &&
            flowCell?.zoneKind === 'riffle' &&
            !resourceCoordSet.has(`${tx}_${ty}`) &&
            (tx * 11 + ty * 5) % 3 === 0
          ) {
            const riffle = this.add.image(x, y + 16, 'fx_river_riffle');
            riffle.setOrigin(0.5, 0.5);
            riffle.setDepth(-19996.8);
            riffle.setAlpha(0.68);
            if (flowVec) riffle.setRotation(Math.atan2(flowVec.sy, flowVec.sx) * 0.45);
            this.animatedWaterProps.push({
              sprite: riffle,
              kind: 'riffle',
              baseX: x,
              baseY: y + 16,
              phase: (tx * 0.7 + ty * 0.6) % (Math.PI * 2),
              speed: 0.0044,
            });
          } else if (isRiver && flowVec && (tx * 13 + ty * 7) % 4 === 0) {
            const speedMul = flowCell?.speedMul ?? 1;
            const streakKey = (tx + ty) % 2 === 0 ? 'fx_river_flow_streak_0' : 'fx_river_flow_streak_1';
            const streak = this.add.image(x, y + 16, streakKey);
            streak.setOrigin(0.5, 0.5);
            streak.setDepth(-19997.5);
            streak.setRotation(Math.atan2(flowVec.sy, flowVec.sx));
            this.animatedWaterProps.push({
              sprite: streak,
              kind: 'flow',
              baseX: x,
              baseY: y + 16,
              dirX: flowVec.sx,
              dirY: flowVec.sy,
              speedMul,
              phase: ((tx * 19 + ty * 11) % 100) / 100,
              speed: (0.00034 + ((tx + ty) % 3) * 0.00005) * speedMul,
            });
          } else if (
            isRiver &&
            flowVec &&
            Math.abs(flowVec.curvature) > 0.045 &&
            (tx * 11 + ty * 23) % 17 === 0
          ) {
            const swirl = this.add.image(x, y + 16, 'fx_river_swirl');
            swirl.setOrigin(0.5, 0.5);
            swirl.setDepth(-19997.2);
            swirl.setAlpha(0.32);
            this.animatedWaterProps.push({
              sprite: swirl,
              kind: 'swirl',
              baseX: x,
              baseY: y + 16,
              phase: (tx * 0.7 + ty * 1.3) % (Math.PI * 2),
              speed: 0.00055,
            });
          } else if (
            (tx * 31 + ty * 17) % 19 === 0 ||
            (isRiver && (tx * 17 + ty * 31) % 9 === 0)
          ) {
            const shimmer = this.add.image(x, y + 16, 'fx_water_shimmer');
            shimmer.setOrigin(0.5, 0.5);
            shimmer.setDepth(-19997);
            this.animatedWaterProps.push({
              sprite: shimmer,
              kind: 'shimmer',
              baseX: x,
              baseY: y + 16,
              phase: ((tx * 13 + ty * 7) % 12) * 0.52,
              speed: 0.0024 + ((tx + ty) % 4) * 0.00025,
            });
          } else if (
            (tx * 23 + ty * 41) % 29 === 0 ||
            (isRiver && (tx * 23 + ty * 13) % 13 === 0)
          ) {
            const useGlint = (tx + ty) % 2 === 0;
            const reflection = this.add.image(x, y + 16, useGlint ? 'fx_water_sun_glint' : 'fx_water_reflection');
            reflection.setOrigin(0.5, 0.5);
            reflection.setDepth(-19997.8);
            reflection.setAlpha(0.32);
            this.animatedWaterProps.push({
              sprite: reflection,
              kind: useGlint ? 'glint' : 'reflection',
              baseX: x,
              baseY: y + 16,
              phase: ((tx * 11 + ty * 19) % 14) * 0.45,
              speed: 0.0018 + ((tx + ty) % 3) * 0.0002,
            });
          }
        }

        // 2B. Biome-Aware Natural Ground Details (never placed inside Town Plaza, Homestead lots, or Harvestable Resource tiles)
        if (tileType === 'grass' && !this.mapSystem.hasCollision(tx, ty) && !resourceCoordSet.has(`${tx}_${ty}`)) {
          const inTown =
            tx >= TOWN_PROTECTED_BOUNDS.minX &&
            tx <= TOWN_PROTECTED_BOUNDS.maxX &&
            ty >= TOWN_PROTECTED_BOUNDS.minY &&
            ty <= TOWN_PROTECTED_BOUNDS.maxY;
          const inHomesteadLots =
            tx >= BUILDABLE_ZONE_BOUNDS.minX &&
            tx <= BUILDABLE_ZONE_BOUNDS.maxX &&
            ty >= BUILDABLE_ZONE_BOUNDS.minY &&
            ty <= BUILDABLE_ZONE_BOUNDS.maxY;

          if (!inTown && !inHomesteadLots && !isTileInNaturePark(tx, ty)) {
            const nearSign = ZONE_SIGNPOSTS.some((s) => Math.hypot(s.tileX - tx, s.tileY - ty) <= 1.8);
            if (!nearSign) {
              const decor = getNatureDecorForTile(this.mapSystem, tx, ty);
              if (decor) {
                const flora = this.add.image(x, y + 16, decor.key);
                flora.setOrigin(0.5, 0.78);
                flora.setDepth((tx + ty) * 100 + 24);
                flora.setFlipX(decor.flipX);
                flora.setAlpha(decor.alpha);
                this.registerStaticCulled(flora, x, y + 16, 'world');
                if (
                  decor.key === 'obj_wildflower_clump' ||
                  decor.key === 'obj_flower_meadow' ||
                  decor.key === 'obj_fern_tuft' ||
                  decor.key === 'obj_cliff_shrub'
                ) {
                  this.swayingFlora.push({
                    sprite: flora,
                    wx: x,
                    wy: y + 16,
                    tileX: tx,
                    tileY: ty,
                    phase: (tx * 0.65 + ty * 0.45) % (Math.PI * 2),
                    amp: decor.key === 'obj_fern_tuft' ? 0.048 : 0.036,
                    pushEnergy: 0,
                    pushDir: 1,
                  });
                }
              }
            }
          }
        }
      }
    }

    // 3. Dynamic Farm Plot Ownership Borders, Corner Stakes & Owner Badges
    this.farmPlotOverlayGfx = this.add.graphics();
    this.farmPlotOverlayGfx.setDepth(245);
    this.renderFarmPlotOwnershipOverlays();

    // 3B. Homestead Land Ownership Parcel Borders
    this.landParcelOverlayGfx = this.add.graphics();
    this.landParcelOverlayGfx.setDepth(244);
    this.renderLandParcelOwnershipOverlays();

    // 3C. Step 86: Northern Ranch Zone Organic Plot Borders
    this.ranchPlotOverlayGfx = this.add.graphics();
    this.ranchPlotOverlayGfx.setDepth(243);
    this.renderRanchPlotOwnershipOverlays();
  }

  public setContextualHudVisible(visible: boolean): void {
    const next = Boolean(visible);
    if (this.contextualHudVisible === next) return;
    this.contextualHudVisible = next;
    this.renderRanchPlotOwnershipOverlays();
    this.renderFarmPlotOwnershipOverlays();
    this.renderLandParcelOwnershipOverlays();
    this.updateRanchBuildingCulling();
    for (const badge of this.farmPlotLabels.values()) {
      badge.setVisible(next);
    }
    for (const signLabel of this.buildingSignLabels.values()) {
      signLabel.setVisible(next);
    }
    if (!next) {
      for (const w of this.serverWildlifeVisuals.values()) {
        w.cueText?.setVisible(false);
        w.hpBg?.setVisible(false);
        w.hpFill?.setVisible(false);
      }
    }
    this.forceCullNextFrame = true;
  }

  public renderRanchPlotOwnershipOverlays(): void {
    if (!this.ranchPlotOverlayGfx || !this.add) return;

    this.ranchPlotOverlayGfx.clear();
    const effectiveUid = this.networkSystem?.localPlayerId || '';
    const ranchMap = this.networkSystem?.ranchPlots || {};

    for (const plot of RANCH_PLOTS) {
      const owner = ranchMap[plot.id];
      const isOwned = Boolean(owner && owner.status === 'owned');
      const isMine = Boolean(isOwned && effectiveUid && owner?.ownerId === effectiveUid);

      if (!this.contextualHudVisible) {
        const signSprite = this.ranchPlotSignSprites.get(plot.id);
        if (signSprite) {
          const nextTex = isOwned ? 'obj_land_parcel_sign_owned' : 'obj_land_parcel_sign_sale';
          if (signSprite.texture?.key !== nextTex && this.textures.exists(nextTex)) {
            signSprite.setTexture(nextTex);
          }
          signSprite.clearTint();
          signSprite.setVisible(true);
        }
        const signShadow = this.ranchPlotSignShadows.get(plot.id);
        if (signShadow) signShadow.setVisible(true);
        const signLabel = this.ranchPlotSignLabels.get(plot.id);
        if (signLabel) signLabel.setVisible(false);
        this.mapSystem.setProtectedProp(plot.signTile.x, plot.signTile.y, true);
        continue;
      }

      // Cozy countryside tones — subtle warm meadow gold (available), gentle emerald (mine), calm sky (other owner)
      const borderCol = isMine ? 0x22c55e : isOwned ? 0x38bdf8 : 0xd9a05b;
      const borderAlpha = isMine ? 0.62 : isOwned ? 0.54 : 0.44;
      const fillAlpha = isMine ? 0.045 : isOwned ? 0.032 : 0.015;

      const pts = getRanchPlotOrganicBoundaryPoints(plot, 36).map((p) => {
        const w = MapSystem.tileToWorld(p.tx, p.ty);
        return { x: w.x, y: w.y + 16 };
      });

      if (pts.length >= 3) {
        this.ranchPlotOverlayGfx.fillStyle(borderCol, fillAlpha);
        this.ranchPlotOverlayGfx.beginPath();
        this.ranchPlotOverlayGfx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          this.ranchPlotOverlayGfx.lineTo(pts[i].x, pts[i].y);
        }
        this.ranchPlotOverlayGfx.closePath();
        this.ranchPlotOverlayGfx.fillPath();

        // Natural dashed-style segmented meadow edge (no thick red borders or blocky grid)
        this.ranchPlotOverlayGfx.lineStyle(isMine ? 1.8 : 1.35, borderCol, borderAlpha);
        for (let i = 0; i < pts.length; i++) {
          if (i % 2 === 1) continue;
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          this.ranchPlotOverlayGfx.beginPath();
          this.ranchPlotOverlayGfx.moveTo(a.x, a.y);
          this.ranchPlotOverlayGfx.lineTo(b.x, b.y);
          this.ranchPlotOverlayGfx.strokePath();
        }

        // Subtle wooden meadow corner pegs at cardinal/quarter points
        for (let i = 0; i < pts.length; i += 9) {
          const peg = pts[i];
          this.ranchPlotOverlayGfx.fillStyle(0x451a03, 0.85);
          this.ranchPlotOverlayGfx.fillRect(peg.x - 1.5, peg.y - 5, 3, 5.5);
          this.ranchPlotOverlayGfx.fillStyle(borderCol, 0.92);
          this.ranchPlotOverlayGfx.fillRect(peg.x - 1.2, peg.y - 6.2, 2.4, 2);
        }
      }

      // Swap wooden signboard texture between purchasable & owner deed sign
      const signSprite = this.ranchPlotSignSprites.get(plot.id);
      if (signSprite) {
        const nextTex = isOwned ? 'obj_land_parcel_sign_owned' : 'obj_land_parcel_sign_sale';
        if (signSprite.texture?.key !== nextTex && this.textures.exists(nextTex)) {
          signSprite.setTexture(nextTex);
        }
        signSprite.clearTint();
        signSprite.setVisible(true);
      }

      const signShadow = this.ranchPlotSignShadows.get(plot.id);
      if (signShadow) {
        signShadow.setVisible(true);
      }

      const signLabel = this.ranchPlotSignLabels.get(plot.id);
      if (signLabel) {
        if (isOwned && owner) {
          signLabel.setText(`${plot.shortLabel}\nပိုင်ရှင်: ${owner.ownerName}`);
          signLabel.setColor(isMine ? '#bbf7d0' : '#bae6fd');
          signLabel.setBackgroundColor(isMine ? 'rgba(15, 42, 26, 0.90)' : 'rgba(16, 36, 56, 0.90)');
        } else {
          signLabel.setText(`ရောင်းရန် • ${plot.shortLabel}\n🪙 ${plot.purchasePrice.toLocaleString()}`);
          signLabel.setColor('#fef3c7');
          signLabel.setBackgroundColor('rgba(69, 26, 3, 0.90)');
        }
        signLabel.setVisible(true);
      }
      this.mapSystem.setProtectedProp(plot.signTile.x, plot.signTile.y, true);
      this.forceCullNextFrame = true;
    }
  }

  public renderLandParcelOwnershipOverlays(): void {
    if (!this.landParcelOverlayGfx || !this.add) return;

    this.landParcelOverlayGfx.clear();
    if (!this.contextualHudVisible) {
      this.forceCullNextFrame = true;
      return;
    }
    const effectiveUid = this.networkSystem?.localPlayerId || '';
    const parcelsMap = this.buildingSystem?.landParcels || {};
    const isBuilding = Boolean(this.buildModeType);

    for (const parcel of HOMESTEAD_PARCELS) {
      const { minX, minY, maxX, maxY } = parcel.bounds;
      const nRaw = MapSystem.tileToWorld(minX - 0.5, minY - 0.5);
      const eRaw = MapSystem.tileToWorld(maxX + 0.5, minY - 0.5);
      const sRaw = MapSystem.tileToWorld(maxX + 0.5, maxY + 0.5);
      const wRaw = MapSystem.tileToWorld(minX - 0.5, maxY + 0.5);

      const n = { x: nRaw.x, y: nRaw.y + 16 };
      const e = { x: eRaw.x, y: eRaw.y + 16 };
      const s = { x: sRaw.x, y: sRaw.y + 16 };
      const w = { x: wRaw.x, y: wRaw.y + 16 };

      const owner = parcelsMap[parcel.id];
      const legacy = isLegacyProtectedRecord(owner);
      const isMine = Boolean(owner && !legacy && effectiveUid && owner.ownerId === effectiveUid);
      const isOwnedByOther = Boolean(owner && !legacy && !isMine);

      const borderCol = legacy
        ? 0xa855f7
        : isMine
        ? 0x22c55e
        : isOwnedByOther
        ? 0x38bdf8
        : 0xf59e0b;
      const borderAlpha = isBuilding
        ? isMine || legacy || isOwnedByOther
          ? 0.9
          : 0.58
        : isMine
        ? 0.68
        : legacy || isOwnedByOther
        ? 0.55
        : 0.34;
      const fillAlpha = isBuilding
        ? isMine
          ? 0.09
          : legacy || isOwnedByOther
          ? 0.06
          : 0.025
        : isMine
        ? 0.04
        : legacy || isOwnedByOther
        ? 0.03
        : 0.012;

      this.landParcelOverlayGfx.fillStyle(borderCol, fillAlpha);
      this.landParcelOverlayGfx.beginPath();
      this.landParcelOverlayGfx.moveTo(n.x, n.y);
      this.landParcelOverlayGfx.lineTo(e.x, e.y);
      this.landParcelOverlayGfx.lineTo(s.x, s.y);
      this.landParcelOverlayGfx.lineTo(w.x, w.y);
      this.landParcelOverlayGfx.closePath();
      this.landParcelOverlayGfx.fillPath();

      this.landParcelOverlayGfx.lineStyle(isBuilding || isMine ? 2 : 1.4, borderCol, borderAlpha);
      this.landParcelOverlayGfx.beginPath();
      this.landParcelOverlayGfx.moveTo(n.x, n.y);
      this.landParcelOverlayGfx.lineTo(e.x, e.y);
      this.landParcelOverlayGfx.lineTo(s.x, s.y);
      this.landParcelOverlayGfx.lineTo(w.x, w.y);
      this.landParcelOverlayGfx.closePath();
      this.landParcelOverlayGfx.strokePath();

      // Subtle corner boundary pegs
      for (const corner of [n, e, s, w]) {
        this.landParcelOverlayGfx.fillStyle(0x451a03, 0.85);
        this.landParcelOverlayGfx.fillRect(corner.x - 1.5, corner.y - 4.5, 3, 5);
        this.landParcelOverlayGfx.fillStyle(borderCol, 0.95);
        this.landParcelOverlayGfx.fillRect(corner.x - 1.2, corner.y - 5.5, 2.4, 2);
      }

      const isOwnedOrClaimed = Boolean(owner);
      const signSprite = this.landParcelSignSprites.get(parcel.id);
      const signShadow = this.landParcelSignShadows.get(parcel.id);
      if (signSprite) {
        signSprite.setVisible(!isOwnedOrClaimed);
        if (!isOwnedOrClaimed) {
          if (signSprite.texture?.key !== 'obj_land_parcel_sign_sale' && this.textures.exists('obj_land_parcel_sign_sale')) {
            signSprite.setTexture('obj_land_parcel_sign_sale');
          }
          signSprite.clearTint();
        }
      }
      if (signShadow) {
        signShadow.setVisible(!isOwnedOrClaimed);
      }
      this.mapSystem.setProtectedProp(parcel.signTile.x, parcel.signTile.y, !isOwnedOrClaimed);
      this.forceCullNextFrame = true;
    }
  }

  public recordPendingDismantle(building: PlacedBuilding): void {
    this.pendingDismantles.set(building.id, { ...building });
  }

  public hasPendingDismantle(buildingId: string): boolean {
    return this.pendingDismantles.has(buildingId);
  }

  public renderFarmPlotOwnershipOverlays(): void {
    if (!this.farmPlotOverlayGfx || !this.add) return;

    this.farmPlotOverlayGfx.clear();
    if (!this.contextualHudVisible) {
      this.forceCullNextFrame = true;
      return;
    }
    const effectiveUid = this.networkSystem?.localPlayerId || this.playerProfile?.name;
    const ownersMap = this.buildingSystem?.farmPlotOwners || {};
    const waterMap = this.networkSystem?.farmPlotWaterState || {};
    const activeDayKey =
      this.atmosphereSystem?.getCurrentClockSnapshot().rainDayKey ||
      this.networkSystem?.worldClock?.rainDayKey ||
      '';
    this.lastRenderedWaterDayKey = activeDayKey;

    for (const plot of FARM_PLOTS) {
      const { minX, minY, maxX, maxY } = plot.bounds;
      const nRaw = MapSystem.tileToWorld(minX - 0.5, minY - 0.5);
      const eRaw = MapSystem.tileToWorld(maxX + 0.5, minY - 0.5);
      const sRaw = MapSystem.tileToWorld(maxX + 0.5, maxY + 0.5);
      const wRaw = MapSystem.tileToWorld(minX - 0.5, maxY + 0.5);

      const n = { x: nRaw.x, y: nRaw.y + 16 };
      const e = { x: eRaw.x, y: eRaw.y + 16 };
      const s = { x: sRaw.x, y: sRaw.y + 16 };
      const w = { x: wRaw.x, y: wRaw.y + 16 };

      const owner = ownersMap[plot.id];
      const isMine = Boolean(owner && effectiveUid && owner.ownerId === effectiveUid);
      const waterRec = waterMap[plot.id];
      const isWateredToday = Boolean(owner && activeDayKey && waterRec && waterRec.wateredDayKey === activeDayKey);

      const borderCol = isMine ? 0x22c55e : owner ? 0x38bdf8 : 0xf59e0b;
      const borderAlpha = isMine ? 0.94 : owner ? 0.90 : 0.80;
      const fillAlpha = isMine ? 0.08 : owner ? 0.06 : 0.03;
      const stakeTopCol = isMine ? 0x16a34a : owner ? 0x0284c7 : 0xb45309;

      this.farmPlotOverlayGfx.fillStyle(borderCol, fillAlpha);
      this.farmPlotOverlayGfx.beginPath();
      this.farmPlotOverlayGfx.moveTo(n.x, n.y);
      this.farmPlotOverlayGfx.lineTo(e.x, e.y);
      this.farmPlotOverlayGfx.lineTo(s.x, s.y);
      this.farmPlotOverlayGfx.lineTo(w.x, w.y);
      this.farmPlotOverlayGfx.closePath();
      this.farmPlotOverlayGfx.fillPath();

      // Step 60: Subtle moist soil sheen when today's rain or manual watering is active
      if (isWateredToday) {
        this.farmPlotOverlayGfx.fillStyle(0x0284c7, 0.16);
        this.farmPlotOverlayGfx.beginPath();
        this.farmPlotOverlayGfx.moveTo(n.x, n.y);
        this.farmPlotOverlayGfx.lineTo(e.x, e.y);
        this.farmPlotOverlayGfx.lineTo(s.x, s.y);
        this.farmPlotOverlayGfx.lineTo(w.x, w.y);
        this.farmPlotOverlayGfx.closePath();
        this.farmPlotOverlayGfx.fillPath();
      }

      this.farmPlotOverlayGfx.lineStyle(isMine || owner ? 2.4 : 2, borderCol, borderAlpha);
      this.farmPlotOverlayGfx.beginPath();
      this.farmPlotOverlayGfx.moveTo(n.x, n.y);
      this.farmPlotOverlayGfx.lineTo(e.x, e.y);
      this.farmPlotOverlayGfx.lineTo(s.x, s.y);
      this.farmPlotOverlayGfx.lineTo(w.x, w.y);
      this.farmPlotOverlayGfx.closePath();
      this.farmPlotOverlayGfx.strokePath();

      // Step 66: Distinguish Inner Planting Area vs Outer 1-tile Fence Perimeter ring
      const inner = getFarmPlotInnerPlantingBounds(plot);
      if (inner.maxX >= inner.minX && inner.maxY >= inner.minY) {
        const inNRaw = MapSystem.tileToWorld(inner.minX - 0.5, inner.minY - 0.5);
        const inERaw = MapSystem.tileToWorld(inner.maxX + 0.5, inner.minY - 0.5);
        const inSRaw = MapSystem.tileToWorld(inner.maxX + 0.5, inner.maxY + 0.5);
        const inWRaw = MapSystem.tileToWorld(inner.minX - 0.5, inner.maxY + 0.5);
        const inN = { x: inNRaw.x, y: inNRaw.y + 16 };
        const inE = { x: inERaw.x, y: inERaw.y + 16 };
        const inS = { x: inSRaw.x, y: inSRaw.y + 16 };
        const inW = { x: inWRaw.x, y: inWRaw.y + 16 };

        const innerLineCol = isMine ? 0x86efac : owner ? 0x7dd3fc : 0xfde68a;
        const innerLineAlpha = isMine ? 0.52 : owner ? 0.38 : 0.28;
        this.farmPlotOverlayGfx.lineStyle(1.3, innerLineCol, innerLineAlpha);
        this.farmPlotOverlayGfx.beginPath();
        this.farmPlotOverlayGfx.moveTo(inN.x, inN.y);
        this.farmPlotOverlayGfx.lineTo(inE.x, inE.y);
        this.farmPlotOverlayGfx.lineTo(inS.x, inS.y);
        this.farmPlotOverlayGfx.lineTo(inW.x, inW.y);
        this.farmPlotOverlayGfx.closePath();
        this.farmPlotOverlayGfx.strokePath();

        this.farmPlotOverlayGfx.fillStyle(innerLineCol, isMine ? 0.65 : 0.42);
        for (const ic of [inN, inE, inS, inW]) {
          this.farmPlotOverlayGfx.fillCircle(ic.x, ic.y, 1.6);
        }
      }

      for (const corner of [n, e, s, w]) {
        this.farmPlotOverlayGfx.fillStyle(0x451a03, 0.92);
        this.farmPlotOverlayGfx.fillRect(corner.x - 2, corner.y - 6, 4, 7);
        this.farmPlotOverlayGfx.fillStyle(stakeTopCol, 0.96);
        this.farmPlotOverlayGfx.fillRect(corner.x - 1.5, corner.y - 7, 3, 2.5);
      }

      // Gate Entrance visual posts & threshold marker (never blocks movement)
      if (plot.gateTile) {
        const gx = plot.gateTile.x;
        const gy = plot.gateTile.y;
        let gStartRaw: { x: number; y: number };
        let gEndRaw: { x: number; y: number };
        if (plot.gateTile.side === 'north') {
          gStartRaw = MapSystem.tileToWorld(gx - 0.45, gy - 0.5);
          gEndRaw = MapSystem.tileToWorld(gx + 0.45, gy - 0.5);
        } else if (plot.gateTile.side === 'south') {
          gStartRaw = MapSystem.tileToWorld(gx - 0.45, gy + 0.5);
          gEndRaw = MapSystem.tileToWorld(gx + 0.45, gy + 0.5);
        } else if (plot.gateTile.side === 'west') {
          gStartRaw = MapSystem.tileToWorld(gx - 0.5, gy - 0.45);
          gEndRaw = MapSystem.tileToWorld(gx - 0.5, gy + 0.45);
        } else {
          gStartRaw = MapSystem.tileToWorld(gx + 0.5, gy - 0.45);
          gEndRaw = MapSystem.tileToWorld(gx + 0.5, gy + 0.45);
        }
        const g1 = { x: gStartRaw.x, y: gStartRaw.y + 16 };
        const g2 = { x: gEndRaw.x, y: gEndRaw.y + 16 };

        // Warm threshold bar along the gate opening
        this.farmPlotOverlayGfx.lineStyle(3.2, 0xfef3c7, 0.85);
        this.farmPlotOverlayGfx.beginPath();
        this.farmPlotOverlayGfx.moveTo(g1.x, g1.y);
        this.farmPlotOverlayGfx.lineTo(g2.x, g2.y);
        this.farmPlotOverlayGfx.strokePath();

        // Two slightly taller gate posts flanking the entrance
        for (const postPt of [g1, g2]) {
          this.farmPlotOverlayGfx.fillStyle(0x78350f, 0.96);
          this.farmPlotOverlayGfx.fillRect(postPt.x - 2.2, postPt.y - 10, 4.4, 10.5);
          this.farmPlotOverlayGfx.fillStyle(0xfbbf24, 0.96);
          this.farmPlotOverlayGfx.fillRect(postPt.x - 1.8, postPt.y - 11.5, 3.6, 2.5);
        }
      }

      // Step 80: Keep world uncluttered — clear any legacy permanent multi-line world text boxes.
      // Ownership & owner name render cleanly on proximity via the progressive HUD pill & plot modal.
    }

    for (const badge of this.farmPlotLabels.values()) {
      badge.destroy();
    }
    this.farmPlotLabels.clear();
    this.updateNearbyFarmPlotHudInfo();
  }

  private createAnimatedFish(): void {
    this.animatedFish = [];
    const preferredSeeds: Array<readonly [number, number, number, number, 'fish' | 'koi']> = [
      // Mirror Lake
      [14, 58, 0.32, 0.14, 'fish'],
      [18, 63, -0.26, 0.22, 'fish'],
      [23, 60, 0.28, -0.18, 'fish'],
      [27, 65, -0.34, -0.12, 'fish'],
      [19, 68, 0.30, 0.10, 'fish'],
      [13, 64, 0.22, -0.24, 'fish'],
      [24, 55, -0.25, 0.20, 'fish'],
      // Emerald Glade Lake (East Forest)
      [82, 20, 0.28, 0.14, 'fish'],
      [88, 22, -0.30, 0.15, 'fish'],
      [85, 25, 0.24, -0.16, 'fish'],
      [91, 20, -0.22, -0.18, 'fish'],
      // Highland Mountain Spring Lake (Northwest)
      [15, 13, 0.26, 0.12, 'fish'],
      [19, 15, -0.28, 0.14, 'fish'],
      [21, 12, 0.20, -0.18, 'fish'],
      // Silverbrook River (Highland springhead -> Homestead -> South Meadow outflow)
      [115, 34, -0.16, 0.26, 'fish'],
      [104, 58, -0.22, 0.22, 'fish'],
      [90, 65, -0.24, 0.20, 'fish'],
      [74, 75, -0.22, 0.24, 'fish'],
      [56, 88, -0.20, 0.24, 'fish'],
      [33, 127, -0.18, 0.26, 'fish'],
      [25, 139, -0.20, 0.24, 'fish'],
      // Step 79 South Nature Park Circular Pond (koi & golden pond fish swimming underneath the bridge)
      ...NATURE_PARK_KOI_SEEDS,
    ];

    for (let i = 0; i < preferredSeeds.length; i++) {
      const [sx, sy, vx, vy, fishKind] = preferredSeeds[i];
      let waterTile: { tx: number; ty: number } | null = null;
      if (this.mapSystem.isTileInBounds(sx, sy) && this.mapSystem.getTile(sx, sy) === 'water') {
        waterTile = { tx: sx, ty: sy };
      } else {
        for (let r = 1; r <= 4 && !waterTile; r++) {
          for (let dy = -r; dy <= r && !waterTile; dy++) {
            for (let dx = -r; dx <= r && !waterTile; dx++) {
              const cx = sx + dx;
              const cy = sy + dy;
              if (this.mapSystem.isTileInBounds(cx, cy) && this.mapSystem.getTile(cx, cy) === 'water') {
                waterTile = { tx: cx, ty: cy };
              }
            }
          }
        }
      }
      if (!waterTile) continue;

      const texPrefix: 'obj_swim_fish' | 'obj_swim_koi' =
        fishKind === 'koi' ? 'obj_swim_koi' : 'obj_swim_fish';
      const { x, y } = MapSystem.tileToWorld(waterTile.tx, waterTile.ty);
      const texKey = vx - vy >= 0 ? `${texPrefix}_r` : `${texPrefix}_l`;
      const sprite = this.add.sprite(x, y + 16, texKey);
      sprite.setOrigin(0.5, 0.5);
      sprite.setDepth(-19995.5);
      sprite.setAlpha(fishKind === 'koi' ? 0.94 : 0.88);
      this.animatedFish.push({
        sprite,
        tileX: waterTile.tx,
        tileY: waterTile.ty,
        vx,
        vy,
        phase: i * 0.9,
        texPrefix,
      });
    }
  }

  private createJumpingFishPool(): void {
    this.jumpingFishEligibleTiles = [];
    this.jumpingFishPool = [];
    this.nextFishJumpAt = 1600;

    const spotSet = new Set(
      this.resourceSystem.nodes.filter((n) => n.type === 'lake_fish').map((n) => `${n.tileX}_${n.tileY}`)
    );
    for (let ty = this.mapSystem.minY + 4; ty <= this.mapSystem.maxY - 4; ty++) {
      for (let tx = this.mapSystem.minX + 4; tx <= this.mapSystem.maxX - 4; tx++) {
        if (this.mapSystem.getTile(tx, ty) !== 'water') continue;
        if (spotSet.has(`${tx}_${ty}`)) continue;
        const depth = this.mapSystem.getWaterDepth(tx, ty);
        if (depth < 0.44) continue;
        const flowCell = this.mapSystem.isSilverbrookRiverTile(tx, ty)
          ? this.mapSystem.getRiverFlowCell(tx, ty)
          : null;
        if (flowCell && (flowCell.zoneKind === 'cascade' || flowCell.zoneKind === 'riffle')) continue;
        this.jumpingFishEligibleTiles.push({ tx, ty });
      }
    }

    const MAX_JUMPING_FISH = 4;
    for (let i = 0; i < MAX_JUMPING_FISH; i++) {
      const sprite = this.add
        .image(0, 0, 'obj_jumping_fish_0')
        .setOrigin(0.5, 0.5)
        .setDepth(-19993)
        .setVisible(false);
      const splash = this.add
        .image(0, 0, 'fx_fish_splash_ring')
        .setOrigin(0.5, 0.5)
        .setDepth(-19993.5)
        .setVisible(false);
      this.jumpingFishPool.push({
        sprite,
        splash,
        active: false,
        baseX: 0,
        baseY: 0,
        tileX: 0,
        tileY: 0,
        age: 0,
        duration: 0.88,
        peakH: 16,
        dirX: 1,
        splashedEntry: false,
      });
    }
  }

  private getFootprintWorldPos(tileX: number, tileY: number, width: number, height: number): { x: number; y: number; depth: number } {
    const cx = tileX + (width - 1) / 2;
    const cy = tileY + (height - 1) / 2;
    const pos = MapSystem.tileToWorld(cx, cy);
    return {
      x: pos.x,
      y: pos.y + 16,
      depth: (cx + cy) * 100 + 65,
    };
  }

  private getBuildingVisualConfig(
    type: BuildingType,
    rotation: FenceRotation = 0,
    tileX?: number,
    tileY?: number,
    fenceSource?: ReadonlyArray<PlacedBuilding> | ReadonlySet<string>,
    isOpen = false
  ): { tex: string; originY: number } {
    if (isFenceBuildingType(type)) {
      const rot = BuildingSystem.normalizeRotation(rotation);
      if (tileX !== undefined && tileY !== undefined) {
        const info = computeFenceConnectionMask(
          fenceSource ?? this.buildingSystem.buildings,
          tileX,
          tileY,
          rot,
          type,
          isOpen
        );
        return { tex: info.textureKey, originY: 38 / 56 };
      }
      if (isFenceGateType(type)) {
        const axis = rot % 2 === 0 ? 'nw_se' : 'ne_sw';
        return {
          tex: `obj_${type}_${isOpen ? 'open' : 'closed'}_${axis}`,
          originY: 38 / 56,
        };
      }
      const baseMask = rot % 2 === 0 ? 5 : 10;
      if (type === 'fence_gate_post') {
        return { tex: `obj_fence_gate_post_m${baseMask}`, originY: 38 / 56 };
      }
      if (type === 'fence_corner_post') {
        return { tex: `obj_fence_corner_post_m${baseMask}`, originY: 38 / 56 };
      }
      const braced = rot >= 2;
      return { tex: `obj_fence_wood_${braced ? 'b_' : ''}m${baseMask}`, originY: 38 / 56 };
    }

    if (isDecorativePathType(type)) {
      const rot = BuildingSystem.normalizeRotation(rotation);
      if (tileX !== undefined && tileY !== undefined) {
        const info = computePathConnectionMask(
          fenceSource ?? this.buildingSystem.buildings,
          tileX,
          tileY,
          type,
          rot
        );
        return { tex: info.textureKey, originY: 0.5 };
      }
      const orient = rot % 2 === 0 ? 0 : 1;
      return { tex: `obj_${type}_m0_r${orient}`, originY: 0.5 };
    }

    switch (type) {
      case 'house_small':
        return { tex: 'obj_house_small', originY: 158 / 204 };
      case 'house_medium':
        return { tex: 'obj_house_medium', originY: 186 / 244 };
      case 'house_large':
        return { tex: 'obj_house_large', originY: 208 / 276 };
      case 'campfire':
        return { tex: 'obj_campfire', originY: 0.75 };
      case 'storage_box':
        return { tex: 'obj_storage_box', originY: 0.8 };
      case 'lantern':
      case 'lamp_tall_wood':
      case 'lamp_rustic_farm':
      case 'lamp_garden':
      case 'lamp_stone_wood':
      case 'lamp_fence_small':
        return { tex: `obj_${type}`, originY: 0.9 };
      case 'house_sign':
        return { tex: 'obj_house_sign', originY: 46 / 52 };
      case 'wooden_mailbox':
        return { tex: 'obj_wooden_mailbox', originY: 48 / 56 };
      case 'dog_house':
        return { tex: 'obj_dog_house', originY: 0.86 };
      case 'cat_house':
        return { tex: 'obj_cat_house', originY: 0.86 };
      case 'decor_bench':
        return { tex: 'obj_bench', originY: 0.83 };
      case 'decor_stone_bench':
        return { tex: 'obj_decor_stone_bench', originY: 0.83 };
      case 'decor_wood_table':
        return { tex: 'obj_decor_wood_table', originY: 0.83 };
      case 'decor_picnic_set':
        return { tex: 'obj_decor_picnic_set', originY: 0.82 };
      case 'decor_flower_pot':
        return { tex: 'obj_flower_pot', originY: 0.85 };
      case 'decor_flowerbed':
        return { tex: 'obj_town_flowerbed', originY: 0.65 };
      case 'decor_flower_stand':
        return { tex: 'obj_flower_stand', originY: 0.84 };
      case 'decor_wildflower_patch':
      case 'decor_colorful_flowers':
      case 'decor_rose_bush':
      case 'decor_sunflower_cluster':
      case 'decor_lavender_patch':
      case 'decor_white_blossom':
      case 'decor_dense_flowers':
      case 'decor_ground_flower':
        return { tex: `obj_${type}`, originY: 0.72 };
      case 'decor_wood_flower_pot':
      case 'decor_stone_flower_pot':
        return { tex: `obj_${type}`, originY: 0.84 };
      case 'decor_tree_small':
      case 'decor_tree_blossom':
      case 'decor_tree_fruit':
      case 'decor_tree_tall_pine':
        return { tex: `obj_${type}`, originY: 0.88 };
      case 'decor_bush_green':
      case 'decor_bush_round':
        return { tex: `obj_${type}`, originY: 0.82 };
      case 'decor_wood_planter':
      case 'decor_stone_planter':
      case 'decor_produce_crates':
      case 'decor_hay_bale':
        return { tex: `obj_${type}`, originY: 0.84 };
      case 'decor_flower_basket':
        return { tex: 'obj_decor_flower_basket', originY: 0.78 };
      case 'decor_stone_cluster':
        return { tex: 'obj_decor_stone_cluster', originY: 0.74 };
      case 'decor_garden_post':
      case 'decor_farm_sign':
        return { tex: `obj_${type}`, originY: 0.88 };
      case 'decor_water_barrel':
        return { tex: 'obj_decor_water_barrel', originY: 0.85 };
      default:
        return { tex: 'obj_house_small', originY: 158 / 204 };
    }
  }

  private createTownLandmarks(): void {
    this.townNpcs = [];
    this.townBuildingSprites = [];
    this.tallLandmarkSprites = [];
    for (const light of this.townLights) {
      light.sprite.destroy();
    }
    this.townLights = [];

    const addTownBuildingGlow = (
      x: number,
      y: number,
      buildingDepth: number,
      kind:
        | 'house_bakery'
        | 'house_general'
        | 'house_grocery'
        | 'house_blacksmith'
        | 'house_florist'
        | 'house_clothing'
        | 'town_house'
        | 'house_town_hall'
        | 'house_inn',
      parentBuilding: Phaser.GameObjects.Sprite
    ) => {
      const anchors = getBuildingLightAnchors(kind);
      for (let i = 0; i < anchors.windows.length; i++) {
        const w = anchors.windows[i];
        const isForgeHearth = kind === 'house_blacksmith' && i === anchors.windows.length - 1;
        const winSprite = this.add
          .image(x + w.dx, y + w.dy, isForgeHearth ? 'fx_glow_fire' : w.side === 'left' ? 'fx_window_glow_l' : 'fx_window_glow_r')
          .setOrigin(0.5)
          .setDepth(buildingDepth + 1)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0);
        if (isForgeHearth) {
          winSprite.setScale(0.32);
        }
        this.townLights.push({
          sprite: winSprite,
          baseAlpha: isForgeHearth ? 0.9 : 0.88,
          baseScale: isForgeHearth ? 0.34 : 1.0,
          flicker: isForgeHearth,
          alwaysWarmMin: isForgeHearth ? 0.45 : 0,
          phase: x * 0.03 + i * 1.1,
          parentBuilding,
        });
      }
      if (anchors.sconce) {
        const sconceGlow = this.add
          .image(x + anchors.sconce.dx, y + anchors.sconce.dy, 'fx_glow_warm')
          .setOrigin(0.5)
          .setDepth(buildingDepth + 1)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.40)
          .setAlpha(0);
        this.townLights.push({
          sprite: sconceGlow,
          baseAlpha: 0.52,
          baseScale: 0.40,
          flicker: true,
          alwaysWarmMin: 0,
          phase: x * 0.04 + 0.7,
          parentBuilding,
        });
      }
      const halo = this.add
        .image(x, y + anchors.haloOffsetY, 'fx_glow_warm')
        .setOrigin(0.5)
        .setDepth(24510)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(anchors.haloScale)
        .setAlpha(0);
      this.townLights.push({
        sprite: halo,
        baseAlpha: 0.34,
        baseScale: anchors.haloScale,
        flicker: false,
        alwaysWarmMin: 0,
        phase: x * 0.02,
      });
    };

    const placeTownBuilding = (
      tileX: number,
      tileY: number,
      width: number,
      height: number,
      tex: string,
      originY: number,
      label?: string,
      labelColor = '#fef08a',
      labelOffsetY = 120
    ) => {
      const { x, y, depth } = this.getFootprintWorldPos(tileX, tileY, width, height);
      const bld = this.add.sprite(x, y, tex);
      bld.setOrigin(0.5, originY);
      bld.setDepth(depth);
      this.townBuildingSprites.push(bld);
      this.registerStaticCulled(bld, x, y, 'world');
      for (let dy = 0; dy < height; dy++) {
        for (let dx = 0; dx < width; dx++) {
          this.mapSystem.setCollision(tileX + dx, tileY + dy, true);
        }
      }
      if (tex === 'obj_house_bakery') addTownBuildingGlow(x, y, depth, 'house_bakery', bld);
      else if (tex === 'obj_house_general') addTownBuildingGlow(x, y, depth, 'house_general', bld);
      else if (tex === 'obj_house_grocery') addTownBuildingGlow(x, y, depth, 'house_grocery', bld);
      else if (tex === 'obj_house_blacksmith') addTownBuildingGlow(x, y, depth, 'house_blacksmith', bld);
      else if (tex === 'obj_house_florist') addTownBuildingGlow(x, y, depth, 'house_florist', bld);
      else if (tex === 'obj_house_aunty_gyi') addTownBuildingGlow(x, y, depth, 'house_clothing', bld);
      else if (tex === 'obj_town_house') addTownBuildingGlow(x, y, depth, 'town_house', bld);
      else if (tex === 'obj_house_town_hall') addTownBuildingGlow(x, y, depth, 'house_town_hall', bld);
      else if (tex === 'obj_house_inn') addTownBuildingGlow(x, y, depth, 'house_inn', bld);

      if (label) {
        const bldLabel = createCrispWorldText(this, x, y - labelOffsetY, label, 'building', {
          color: labelColor,
        })
          .setOrigin(0.5)
          .setDepth(depth + 6);
        this.registerStaticCulled(bldLabel, x, y - labelOffsetY, 'world');
      }
    };

    const placeTownProp = (tileX: number, tileY: number, tex: string, originY = 0.85, solid = true, shadowScale: [number, number] = [1.0, 0.7]) => {
      const p = MapSystem.tileToWorld(tileX, tileY);
      const d = (tileX + tileY) * 100;
      const propShadow = this.add.image(p.x + 1.5, p.y + 16.5, 'shadow_round').setOrigin(0.5, 0.5).setDepth(d + 20).setAlpha(0.22).setScale(shadowScale[0], shadowScale[1]);
      this.registerStaticCulled(propShadow, p.x + 1.5, p.y + 16.5, 'shadow');
      const prop = this.add.sprite(p.x, p.y + 16, tex);
      prop.setOrigin(0.5, originY);
      prop.setDepth(d + 35);
      this.registerStaticCulled(prop, p.x, p.y + 16, 'world');
      this.mapSystem.setProtectedProp(tileX, tileY, true);
      if (solid) this.mapSystem.setCollision(tileX, tileY, true);
      return prop;
    };

    const spawnTownNpc = (
      tileX: number,
      tileY: number,
      tex: string,
      label: string,
      labelColor: string,
      defaultDir: 'down' | 'left' | 'right' | 'up',
      role: 'merchant' | 'blacksmith' | 'baker' | 'grocer' | 'florist' | 'elder' | 'settler' | 'farmer',
      offsetX = 0,
      offsetY = 0,
      options?: {
        stationaryIdle?: boolean;
        labelDepth?: number;
        labelOffsetY?: number;
        labelBg?: string;
      }
    ) => {
      const pos = MapSystem.tileToWorld(tileX, tileY);
      const sx = pos.x + offsetX;
      const sy = pos.y + 16 + offsetY;
      const d = (tileX + tileY) * 100;
      const dirFrame = this.getDirectionRowOffset(defaultDir);

      const shadow = this.add.image(sx + 1.5, sy + 0.5, 'shadow_round').setOrigin(0.5, 0.5).setDepth(d + 21).setAlpha(0.46).setScale(0.92, 0.68);
      const npc = this.add.sprite(sx, sy, tex, dirFrame);
      npc.setOrigin(0.5, 0.90);
      npc.setScale(CHARACTER_WORLD_SCALE);
      npc.setDepth(d + 52);

      // Keep NPCs physically solid so players cannot walk straight through villagers
      this.mapSystem.setProtectedProp(tileX, tileY, true);
      this.mapSystem.setCollision(tileX, tileY, true);

      const labelOffsetY = options?.labelOffsetY ?? -44;
      const labelDepth = options?.labelDepth ?? 25048;
      const nameText = createCrispWorldText(this, sx, sy + labelOffsetY, label, 'npc', {
        color: labelColor,
        ...(options?.labelBg ? { backgroundColor: options.labelBg } : {}),
      })
        .setOrigin(0.5)
        .setDepth(labelDepth);

      const idx = this.townNpcs.length;
      this.townNpcs.push({
        sprite: npc,
        shadow,
        nameText,
        baseX: sx,
        baseY: sy,
        tileX,
        tileY,
        defaultDir,
        role,
        phase: (tileX * 1.3 + tileY * 0.7) % (Math.PI * 2),
        cyclePeriodMs: 4600 + idx * 670,
        offsetMs: idx * 1130,
        stationaryIdle: Boolean(options?.stationaryIdle),
        labelOffsetY,
      });
    };

    // === 1. CENTRAL VILLAGE PLAZA (Player spawns cleanly at 30, 30) ===
    const fountainPos = MapSystem.tileToWorld(30, 29);
    const plazaMedallion = this.add
      .image(fountainPos.x, fountainPos.y + 16, 'fx_plaza_medallion')
      .setOrigin(0.5, 0.5)
      .setDepth(30 + 29 + 0.35);
    this.registerStaticCulled(plazaMedallion, fountainPos.x, fountainPos.y + 16, 'world');
    const fountainShadow = this.add.image(fountainPos.x + 1.5, fountainPos.y + 16.5, 'shadow_round').setOrigin(0.5, 0.5).setDepth(59 * 100 + 20).setAlpha(0.24).setScale(1.48, 1.08);
    this.registerStaticCulled(fountainShadow, fountainPos.x + 1.5, fountainPos.y + 16.5, 'shadow');
    const fountain = this.add.sprite(fountainPos.x, fountainPos.y + 16, 'obj_town_fountain');
    fountain.setOrigin(0.5, 56 / 72);
    fountain.setDepth(59 * 100 + 35);
    this.tallLandmarkSprites.push(fountain);
    this.registerStaticCulled(fountain, fountainPos.x, fountainPos.y + 16, 'world');
    this.mapSystem.setCollision(30, 29, true);
    const fountainLabel = createCrispWorldText(
      this,
      fountainPos.x,
      fountainPos.y - 44,
      'မြို့လယ်ရေပန်း (Town Fountain)',
      'building',
      { color: '#e0f2fe', backgroundColor: 'rgba(15,23,42,0.90)' }
    )
      .setOrigin(0.5)
      .setDepth(59 * 100 + 40);
    this.registerStaticCulled(fountainLabel, fountainPos.x, fountainPos.y - 44, 'world');

    // Town Fountain Plaza Night Soft Glow
    const plazaGlow = this.add
      .image(fountainPos.x, fountainPos.y - 6, 'fx_glow_plaza')
      .setOrigin(0.5)
      .setDepth(24510)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.38)
      .setAlpha(0);
    this.townLights.push({
      sprite: plazaGlow,
      baseAlpha: 0.58,
      baseScale: 1.38,
      flicker: false,
      alwaysWarmMin: 0,
      phase: 0.4,
    });

    // Street Lanterns framing the Central Plaza
    for (const [lx, ly] of [[28, 28], [32, 28], [28, 32], [32, 32]]) {
      placeTownProp(lx, ly, 'obj_lantern', 0.9, true, [0.75, 0.5]);
      const lp = MapSystem.tileToWorld(lx, ly);
      const lanternGlow = this.add
        .image(lp.x, lp.y - 8, 'fx_glow_warm')
        .setOrigin(0.5)
        .setDepth(24512)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.05)
        .setAlpha(0);
      this.townLights.push({
        sprite: lanternGlow,
        baseAlpha: 0.72,
        baseScale: 1.05,
        flicker: true,
        alwaysWarmMin: 0,
        phase: lx * 0.7 + ly * 1.1,
      });
    }

    // Plaza Bench + Elder Arthur beside fountain
    placeTownProp(28, 29, 'obj_bench', 0.83, true, [1.1, 0.72]);
    spawnTownNpc(29, 29, 'npc_elder', 'အာသာ (ရွာလူကြီး)', '#a7f3d0', 'down', 'elder', -4, 0);

    // === 2. NORTH-WEST QUARTER: BAKERY HOUSE, GENERAL STORE & CLOTHING BOUTIQUE ===
    // Bakery House (3x2 at 23..25, 22..23)
    placeTownBuilding(23, 22, 3, 2, 'obj_house_bakery', 176 / 232, 'မုန့်ဖိုအိမ် (Bakery House)', '#fed7aa', 136);
    placeTownProp(25, 24, 'obj_shelf_bakery', 0.86, true, [0.95, 0.65]);
    spawnTownNpc(24, 24, 'npc_baker', 'ကလာရာ (မုန့်ဖုတ်သမား)', '#fcd34d', 'down', 'baker', 0, 2);

    // General Store (3x2 at 22..24, 26..27)
    placeTownBuilding(22, 26, 3, 2, 'obj_house_general', 182 / 240, 'အထွေထွေကုန်စုံဆိုင် (General Store)', '#fef08a', 148);
    placeTownProp(25, 27, 'obj_crate_fruit', 0.83, true, [0.8, 0.55]);
    placeTownProp(22, 28, 'obj_barrel', 0.87, true, [0.75, 0.52]);
    spawnTownNpc(24, 28, 'npc_merchant', 'ဘားနဘီ (ကုန်သည်)', '#fef08a', 'down', 'merchant', 0, 2);

    // Aunty Gyi Clothing Boutique (2x2 at 27..28, 23..24) — Coming Soon Preparation
    placeTownBuilding(27, 23, 2, 2, 'obj_house_aunty_gyi', 154 / 200, '👗 Aunty Gyi Clothing', '#f9a8d4', 122);

    // === 2B. EXPANDED WEST TOWN CIVIC DISTRICT (Town Hall, Cozy Inn, Residence, Market & SW Pocket Park) ===
    // Civic Town Hall (3x2 at 12..14, 22..23)
    placeTownBuilding(12, 22, 3, 2, 'obj_house_town_hall', 196 / 256, 'မြို့တော်ခန်းမ (Town Hall)', '#bae6fd', 156);
    placeTownProp(11, 23, 'obj_flower_pot', 0.85, true, [0.75, 0.52]);
    spawnTownNpc(14, 24, 'npc_clerk', 'ဦးကျော် (မြို့တော်စာရေး)', '#bae6fd', 'down', 'elder', 0, 0);

    // Cozy Travelers Inn (3x2 at 11..13, 26..27)
    placeTownBuilding(11, 26, 3, 2, 'obj_house_inn', 186 / 244, 'ခရီးသွားတည်းခိုခန်း (Cozy Inn)', '#fde68a', 148);
    spawnTownNpc(13, 28, 'npc_settler', 'မေသဇင် (တည်းခိုခန်းရှင်)', '#fde68a', 'down', 'settler', 0, 2);

    // West Town Two-Story Residence (2x2 at 19..20, 23..24)
    placeTownBuilding(19, 23, 2, 2, 'obj_town_house', 170 / 220);
    placeTownProp(18, 24, 'obj_flower_pot', 0.85, true, [0.75, 0.52]);
    placeTownProp(20, 27, 'obj_bench', 0.83, true, [1.1, 0.72]);

    // West Market Stalls & SW Pocket Park (tx 11..20, ty 33..38)
    placeTownProp(12, 33, 'obj_bakery_stall', 0.86, true, [1.25, 0.82]);
    placeTownProp(14, 33, 'obj_shop_stall', 0.84, true, [1.35, 0.88]);
    placeTownProp(11, 34, 'obj_crate_fruit', 0.83, true, [0.8, 0.55]);
    placeTownProp(15, 34, 'obj_barrel', 0.87, true, [0.75, 0.52]);
    spawnTownNpc(13, 34, 'npc_west_merchant', 'သီဟ (အနောက်ဈေးသည်)', '#fdba74', 'down', 'merchant', 0, 0);

    placeTownProp(18, 35, 'obj_bench', 0.83, true, [1.1, 0.72]);
    placeTownProp(14, 37, 'obj_bench', 0.83, true, [1.1, 0.72]);
    placeTownProp(19, 38, 'obj_picnic_table', 0.81, true, [1.2, 0.78]);
    for (const [fx, fy] of [[18, 34], [11, 38]]) {
      placeTownProp(fx, fy, 'obj_flower_pot', 0.85, true, [0.75, 0.52]);
    }

    // === 3. NORTH-EAST QUARTER: BLACKSMITH SHOP & VILLAGE COTTAGE ===
    // Blacksmith Forge (3x2 at 33..35, 23..24)
    placeTownBuilding(33, 23, 3, 2, 'obj_house_blacksmith', 176 / 232, 'ပန်းပဲဖို (Blacksmith Forge)', '#fca5a5', 136);
    // Interactive Workbench & Anvil at (33, 25)
    placeTownProp(33, 25, 'obj_craft_bench', 0.80, true, [1.25, 0.82]);
    const wbPos = MapSystem.tileToWorld(33, 25);
    const wbLabel = createCrispWorldText(
      this,
      wbPos.x,
      wbPos.y - 36,
      'လက်မှုလုပ်ငန်းခုံ (Workbench)',
      'building',
      { color: '#93c5fd' }
    )
      .setOrigin(0.5)
      .setDepth((33 + 25) * 100 + 42);
    this.registerStaticCulled(wbLabel, wbPos.x, wbPos.y - 36, 'world');
    placeTownProp(35, 25, 'obj_rack_blacksmith', 0.86, true, [0.95, 0.65]);
    spawnTownNpc(34, 25, 'npc_blacksmith', 'ဒေါ်နယ် (ပန်းပဲဆရာ)', '#f87171', 'down', 'blacksmith', 0, 2);

    // Village Two-Story Residence (2x2 at 36..37, 26..27)
    placeTownBuilding(36, 26, 2, 2, 'obj_town_house', 170 / 220);
    placeTownProp(35, 27, 'obj_flower_pot', 0.85, true, [0.75, 0.52]);

    // === 4. SOUTH-WEST QUARTER: GROCERY SHOP & FLOWER SHOP ===
    // Fresh Grocery Shop (3x2 at 23..25, 33..34)
    placeTownBuilding(23, 33, 3, 2, 'obj_house_grocery', 176 / 232, 'ကုန်စိမ်းနှင့်သစ်သီးဆိုင် (Grocery)', '#86efac', 136);
    placeTownProp(23, 35, 'obj_shelf_grocery', 0.86, true, [0.95, 0.65]);
    placeTownProp(25, 35, 'obj_crate_fruit', 0.83, true, [0.8, 0.55]);
    spawnTownNpc(24, 35, 'npc_grocer', 'မာယာ (ကုန်စိမ်းသည်)', '#86efac', 'down', 'grocer', 0, 2);

    // Flower Shop (2x2 at 26..27, 35..36)
    placeTownBuilding(26, 35, 2, 2, 'obj_house_florist', 154 / 200, 'ပန်းဆိုင်လေး (Flower Shop)', '#f9a8d4', 122);
    placeTownProp(28, 35, 'obj_flower_stand', 0.84, true, [0.95, 0.65]);
    placeTownProp(26, 37, 'obj_flower_pot', 0.85, true, [0.75, 0.52]);
    spawnTownNpc(28, 36, 'npc_florist', 'ဒေစီ (ပန်းသည်မလေး)', '#f472b6', 'down', 'florist', 2, 0);

    // === 4B. STEP 95: TOWN CENTER PREMIUM PET SHOP BOUTIQUE (tx: 19..21, ty: 33..34) ===
    placeTownBuilding(
      PET_SHOP_CONFIG.bounds.minX,
      PET_SHOP_CONFIG.bounds.minY,
      3,
      2,
      PET_SHOP_CONFIG.buildingTex,
      122 / 144,
      PET_SHOP_CONFIG.displayLabel,
      '#fde68a',
      138
    );
    placeTownProp(19, 35, 'obj_flower_pot', 0.85, true, [0.75, 0.52]);
    placeTownProp(21, 35, 'obj_flower_pot', 0.85, true, [0.75, 0.52]);
    spawnTownNpc(
      PET_SHOP_CONFIG.merchant.tileX,
      PET_SHOP_CONFIG.merchant.tileY,
      PET_SHOP_CONFIG.merchant.npcKey,
      PET_SHOP_CONFIG.merchant.labelMy,
      '#fff8eb',
      PET_SHOP_CONFIG.merchant.facing,
      'merchant',
      0,
      0,
      {
        stationaryIdle: true,
        labelDepth: 25090,
        labelOffsetY: -49,
        labelBg: 'rgba(18, 22, 28, 0.88)',
      }
    );
    const petShopLanternPos = MapSystem.tileToWorld(20, 34);
    const petShopGlow = this.add
      .image(petShopLanternPos.x, petShopLanternPos.y - 14, 'fx_glow_warm')
      .setOrigin(0.5)
      .setDepth(24512)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.1)
      .setAlpha(0);
    this.townLights.push({
      sprite: petShopGlow,
      baseAlpha: 0.65,
      baseScale: 1.1,
      flicker: true,
      alwaysWarmMin: 0,
      phase: 2.1,
    });
    // Animated Pet Boutique display companions outside window (purely decorative)
    this.petDisplaySprites = [];
    for (const dp of PET_SHOP_CONFIG.displayPets) {
      const bDef = getPetBreedDef(dp.breedId);
      if (!bDef || !this.textures.exists(bDef.spriteKey)) continue;
      const wp = MapSystem.tileToWorld(dp.tileX, dp.tileY);
      const sp = this.add
        .sprite(wp.x, wp.y + 16, bDef.spriteKey, 3)
        .setOrigin(0.5, 0.88)
        .setScale(bDef.scale * 0.92)
        .setDepth((dp.tileX + dp.tileY) * 100 + 50);
      if (dp.species === 'cat') sp.setFlipX(true);
      this.petDisplaySprites.push({ sprite: sp, baseY: wp.y + 16, phase: dp.tileX * 1.3 });
    }

    // === 5. SOUTH-EAST QUARTER: OUTDOOR MARKET & POCKET PARK ===
    // Outdoor Market Stalls & Goods
    placeTownProp(33, 32, 'obj_bakery_stall', 0.86, true, [1.25, 0.82]);
    placeTownProp(36, 32, 'obj_shop_stall', 0.84, true, [1.35, 0.88]);
    placeTownProp(34, 34, 'obj_picnic_table', 0.81, true, [1.2, 0.78]);
    placeTownProp(36, 34, 'obj_crate_fruit', 0.83, true, [0.8, 0.55]);
    spawnTownNpc(35, 33, 'npc_market_vendor', 'အာရီယာ (ဈေးသည်)', '#fdba74', 'down', 'settler', 0, 0);

    // Pocket Park (ပန်းခြံငယ်)
    placeTownProp(33, 37, 'obj_bench', 0.83, true, [1.1, 0.72]);
    placeTownProp(36, 37, 'obj_bench', 0.83, true, [1.1, 0.72]);
    placeTownProp(35, 37, 'obj_picnic_table', 0.81, true, [1.2, 0.78]);
    for (const [fx, fy] of [[32, 36], [37, 36], [34, 38]]) {
      placeTownProp(fx, fy, 'obj_flower_pot', 0.85, true, [0.75, 0.52]);
    }

    // === 6. VILLAGE ENTRANCE ARCHWAYS & DIRECTIONAL SIGNPOSTS ===
    const gateSpecs: Array<{ tx: number; ty: number; tex: 'obj_town_gate_ns' | 'obj_town_gate_ew' }> = [
      { tx: 30.5, ty: 20, tex: 'obj_town_gate_ns' },
      { tx: 30.5, ty: 40, tex: 'obj_town_gate_ns' },
      { tx: 10, ty: 30.5, tex: 'obj_town_gate_ew' },
      { tx: 39, ty: 30.5, tex: 'obj_town_gate_ew' },
    ];
    for (const gate of gateSpecs) {
      const gp = MapSystem.tileToWorld(gate.tx, gate.ty);
      const gateSprite = this.add.sprite(gp.x, gp.y + 16, gate.tex);
      gateSprite.setOrigin(0.5, 83 / 98);
      // Higher than player depth (tx+ty)*100+52 on that tile so player passes cleanly under the archway beam
      gateSprite.setDepth((gate.tx + gate.ty) * 100 + 78);
      this.tallLandmarkSprites.push(gateSprite);
      this.registerStaticCulled(gateSprite, gp.x, gp.y + 16, 'world');
      const gateGlow = this.add
        .image(gp.x, gp.y - 22, 'fx_glow_warm')
        .setOrigin(0.5)
        .setDepth(24512)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.95)
        .setAlpha(0);
      this.townLights.push({
        sprite: gateGlow,
        baseAlpha: 0.62,
        baseScale: 0.95,
        flicker: true,
        alwaysWarmMin: 0,
        phase: gate.tx * 0.5 + gate.ty * 0.8,
      });
    }

    for (const [sx, sy] of [[32, 39], [10, 32], [39, 32]]) {
      placeTownProp(sx, sy, 'obj_signpost', 0.91, true, [0.75, 0.48]);
    }

    // === 6B. ZONE ENTRANCE PIXEL SIGNPOSTS (All 7 World Zones, visible to all multiplayer peers) ===
    for (const sign of ZONE_SIGNPOSTS) {
      const p = MapSystem.tileToWorld(sign.tileX, sign.tileY);
      placeTownProp(sign.tileX, sign.tileY, `obj_signpost_zone_${sign.facing}`, 0.89, true, [0.85, 0.52]);
      const signLabel = createCrispWorldText(this, p.x, p.y - 40, sign.label, 'signpost', {
        color: sign.color,
      })
        .setOrigin(0.5)
        .setDepth(25046);
      this.registerStaticCulled(signLabel, p.x, p.y - 40, 'world');
    }

    // === 7. STEP 64: DEDICATED FARMING SERVICE ZONE (South of Mirror Lake, Outside Homestead Plots) ===
    const wellTileX = FARMING_SERVICE_ZONE.well.tileX;
    const wellTileY = FARMING_SERVICE_ZONE.well.tileY;
    const wellPos = MapSystem.tileToWorld(wellTileX, wellTileY);
    placeTownProp(wellTileX, wellTileY, 'obj_water_well', 0.84, true, [1.2, 0.82]);
    const wellLabel = createCrispWorldText(this, wellPos.x, wellPos.y - 36, FARMING_SERVICE_ZONE.well.label, 'building', {
      color: '#7dd3fc',
    })
      .setOrigin(0.5)
      .setDepth((wellTileX + wellTileY) * 100 + 38);
    this.registerStaticCulled(wellLabel, wellPos.x, wellPos.y - 36, 'world');

    for (const prop of FARMING_SERVICE_ZONE.props) {
      this.mapSystem.setProtectedProp(prop.tx, prop.ty, true);
      placeTownProp(prop.tx, prop.ty, prop.tex, prop.originY, prop.solid, prop.shadowScale);
      if ('hasLanternGlow' in prop && prop.hasLanternGlow) {
        const gp = MapSystem.tileToWorld(prop.tx, prop.ty);
        const lanternGlow = this.add
          .image(gp.x, gp.y + 16 + (prop.glowOffsetY ?? -24), 'fx_glow_warm')
          .setOrigin(0.5)
          .setDepth(24512)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.0)
          .setAlpha(0);
        this.townLights.push({
          sprite: lanternGlow,
          baseAlpha: 0.74,
          baseScale: 1.0,
          flicker: true,
          alwaysWarmMin: 0,
          phase: prop.tx * 0.7 + prop.ty * 1.1,
        });
      }
    }

    // === 7B. STEP 65: COUNTRYSIDE FARM MARKET & COVERED REST PAVILION (Ambient Village Gathering Zone) ===
    for (const prop of FARM_COUNTRYSIDE_PROPS) {
      this.mapSystem.setProtectedProp(prop.tx, prop.ty, true);
      placeTownProp(prop.tx, prop.ty, prop.tex, prop.originY, prop.solid, [
        prop.shadowScale[0],
        prop.shadowScale[1],
      ]);
      if (prop.hasLanternGlow) {
        const gp = MapSystem.tileToWorld(prop.tx, prop.ty);
        const lanternGlow = this.add
          .image(gp.x, gp.y + 16 + (prop.glowOffsetY ?? -26), 'fx_glow_warm')
          .setOrigin(0.5)
          .setDepth(24512)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(prop.tex === 'obj_countryside_pavilion' ? 1.24 : 1.02)
          .setAlpha(0);
        this.townLights.push({
          sprite: lanternGlow,
          baseAlpha: prop.tex === 'obj_countryside_pavilion' ? 0.8 : 0.74,
          baseScale: prop.tex === 'obj_countryside_pavilion' ? 1.24 : 1.02,
          flicker: true,
          alwaysWarmMin: 0,
          phase: prop.tx * 0.63 + prop.ty * 0.91,
        });
      }
    }

    this.mapSystem.setProtectedProp(
      FARM_COUNTRYSIDE_MARKET_VENDOR.tileX,
      FARM_COUNTRYSIDE_MARKET_VENDOR.tileY,
      true
    );
    spawnTownNpc(
      FARM_COUNTRYSIDE_MARKET_VENDOR.tileX,
      FARM_COUNTRYSIDE_MARKET_VENDOR.tileY,
      FARM_COUNTRYSIDE_MARKET_VENDOR.spriteKey,
      FARM_COUNTRYSIDE_MARKET_VENDOR.name,
      FARM_COUNTRYSIDE_MARKET_VENDOR.color,
      FARM_COUNTRYSIDE_MARKET_VENDOR.facing,
      FARM_COUNTRYSIDE_MARKET_VENDOR.role,
      2,
      2
    );

    spawnTownNpc(
      FARMING_SERVICE_ZONE.farmer.tileX,
      FARMING_SERVICE_ZONE.farmer.tileY,
      'npc_farmer',
      FARMING_SERVICE_ZONE.farmer.name,
      '#86efac',
      'down',
      'farmer',
      4,
      2
    );

    // Farm Plot Entrance Wooden Signboards (placed on 1-tile dirt border beside gate, non-blocking)
    for (const plot of FARM_PLOTS) {
      if (!plot.signTile) continue;
      const sx = plot.signTile.x;
      const sy = plot.signTile.y;
      this.mapSystem.setProtectedProp(sx, sy, true);
      const sp = MapSystem.tileToWorld(sx, sy);
      const signShadow = this.add
        .image(sp.x + 1, sp.y + 16.5, 'shadow_round')
        .setOrigin(0.5, 0.5)
        .setDepth((sx + sy) * 100 + 18)
        .setAlpha(0.32)
        .setScale(0.76, 0.48);
      this.registerStaticCulled(signShadow, sp.x + 1, sp.y + 16.5, 'shadow');
      const signSprite = this.add.sprite(sp.x, sp.y + 16, 'obj_farm_plot_sign');
      signSprite.setOrigin(0.5, 0.88);
      signSprite.setDepth((sx + sy) * 100 + 44);
      this.farmPlotSignSprites.set(plot.id, signSprite);
      this.registerStaticCulled(signSprite, sp.x, sp.y + 16, 'world');
    }

    // Homestead Land Parcel Corner Signboards (non-blocking interactive signposts)
    for (const parcel of HOMESTEAD_PARCELS) {
      const sx = parcel.signTile.x;
      const sy = parcel.signTile.y;
      const isOwnedAtInit = Boolean(this.buildingSystem?.landParcels?.[parcel.id]);
      this.mapSystem.setProtectedProp(sx, sy, !isOwnedAtInit);
      const sp = MapSystem.tileToWorld(sx, sy);
      const signShadow = this.add
        .image(sp.x + 1, sp.y + 16.5, 'shadow_round')
        .setOrigin(0.5, 0.5)
        .setDepth((sx + sy) * 100 + 18)
        .setAlpha(0.28)
        .setScale(0.68, 0.44)
        .setVisible(!isOwnedAtInit);
      this.landParcelSignShadows.set(parcel.id, signShadow);
      this.registerStaticCulled(
        signShadow,
        sp.x + 1,
        sp.y + 16.5,
        'shadow',
        () => !this.buildingSystem?.landParcels?.[parcel.id]
      );
      const signSprite = this.add.sprite(sp.x, sp.y + 16, 'obj_land_parcel_sign_sale');
      signSprite.setOrigin(0.5, 0.88);
      signSprite.setDepth((sx + sy) * 100 + 44);
      signSprite.setVisible(!isOwnedAtInit);
      this.landParcelSignSprites.set(parcel.id, signSprite);
      this.registerStaticCulled(
        signSprite,
        sp.x,
        sp.y + 16,
        'world',
        () => !this.buildingSystem?.landParcels?.[parcel.id]
      );
    }
    this.renderLandParcelOwnershipOverlays();

    // Step 92: Central Livestock Market Pavilion, Stalls, Layered Display Pens & Props
    this.buildCentralLivestockMarket();

    // Step 87/92/94: Consolidated Livestock Merchants with Burmese names above stalls & safe stationary idle
    for (const merchant of LIVESTOCK_MERCHANTS) {
      const displayLabel =
        merchant.nameMy && merchant.shortLabelMy
          ? `${merchant.nameMy} • ${merchant.shortLabelMy}`
          : merchant.shortName;
      spawnTownNpc(
        merchant.tileX,
        merchant.tileY,
        merchant.npcKey,
        displayLabel,
        '#fff8eb',
        merchant.facing,
        merchant.npcKey.replace('npc_', '') as any,
        0,
        0,
        {
          stationaryIdle: true,
          labelDepth: 25090,
          labelOffsetY: -49,
          labelBg: 'rgba(18, 22, 28, 0.88)',
        }
      );
    }

    // Step 86: Northern Ranch Zone Plot Signboards (non-blocking interactive wooden deed signs)
    for (const plot of RANCH_PLOTS) {
      const sx = plot.signTile.x;
      const sy = plot.signTile.y;
      this.mapSystem.setProtectedProp(sx, sy, true);
      const sp = MapSystem.tileToWorld(sx, sy);
      const existingOwner = this.networkSystem?.ranchPlots?.[plot.id];
      const isOwnedAtInit = Boolean(existingOwner && existingOwner.status === 'owned');

      const signShadow = this.add
        .image(sp.x + 1, sp.y + 16.5, 'shadow_round')
        .setOrigin(0.5, 0.5)
        .setDepth((sx + sy) * 100 + 18)
        .setAlpha(0.3)
        .setScale(0.72, 0.46);
      this.ranchPlotSignShadows.set(plot.id, signShadow);
      this.registerStaticCulled(signShadow, sp.x + 1, sp.y + 16.5, 'shadow');

      const signTex = isOwnedAtInit ? 'obj_land_parcel_sign_owned' : 'obj_land_parcel_sign_sale';
      const signSprite = this.add.sprite(sp.x, sp.y + 16, signTex);
      signSprite.setOrigin(0.5, 0.88);
      signSprite.setDepth((sx + sy) * 100 + 44);
      this.ranchPlotSignSprites.set(plot.id, signSprite);
      this.registerStaticCulled(signSprite, sp.x, sp.y + 16, 'world');

      const initialText =
        isOwnedAtInit && existingOwner
          ? `${plot.shortLabel}\nပိုင်ရှင်: ${existingOwner.ownerName}`
          : `ရောင်းရန် • ${plot.shortLabel}\n🪙 ${plot.purchasePrice.toLocaleString()}`;
      const label = createCrispWorldText(
        this,
        Math.round(sp.x),
        Math.round(sp.y - 22),
        initialText,
        'farmPlot',
        {
          color: isOwnedAtInit ? '#bbf7d0' : '#fef3c7',
          backgroundColor: isOwnedAtInit ? 'rgba(15, 42, 26, 0.90)' : 'rgba(69, 26, 3, 0.90)',
        }
      )
        .setOrigin(0.5, 1)
        .setDepth((sx + sy) * 100 + 48)
        .setAlign('center');
      this.ranchPlotSignLabels.set(plot.id, label);
      this.registerStaticCulled(label, sp.x, sp.y - 22, 'world', () => this.contextualHudVisible);
    }
    this.renderRanchPlotOwnershipOverlays();
    this.syncRanchBuildings();
    this.syncRanchAnimalMotionStates();

    // === 8. STEP 7 & STEP 14: CURATED ZONE LANDMARK PROPS, FISHING PIERS & BRIDGE/PIER LOUNGES ===
    for (const spec of [...STEP7_LANDMARK_PROPS, ...STEP14_SCENIC_PROPS]) {
      const p = MapSystem.tileToWorld(spec.tx, spec.ty);
      const d = (spec.tx + spec.ty) * 100;
      const specShadow = this.add
        .image(p.x + 1.5, p.y + 16.5, 'shadow_round')
        .setOrigin(0.5, 0.5)
        .setDepth(d + 20)
        .setAlpha(spec.solid ? 0.22 : 0.16)
        .setScale(spec.shadowScale[0], spec.shadowScale[1]);
      this.registerStaticCulled(specShadow, p.x + 1.5, p.y + 16.5, 'shadow');

      const prop = this.add.sprite(p.x, p.y + 16, spec.tex);
      prop.setOrigin(0.5, spec.originY);
      prop.setDepth(d + (spec.solid ? 35 : 25));
      this.registerStaticCulled(prop, p.x, p.y + 16, 'world');
      if (prop.height >= 64) {
        this.tallLandmarkSprites.push(prop);
      }

      if (spec.protectedProp) {
        this.mapSystem.setProtectedProp(spec.tx, spec.ty, true);
      }
      if (spec.solid) {
        this.mapSystem.setCollision(spec.tx, spec.ty, true);
      }

      if (spec.hasLanternGlow) {
        const gScale = spec.glowScale ?? 1.02;
        const lanternGlow = this.add
          .image(p.x, p.y + 16 + (spec.glowOffsetY ?? -24), 'fx_glow_warm')
          .setOrigin(0.5)
          .setDepth(24512)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(gScale)
          .setAlpha(0);
        this.townLights.push({
          sprite: lanternGlow,
          baseAlpha: spec.glowScale && spec.glowScale > 1.2 ? 0.82 : 0.72,
          baseScale: gScale,
          flicker: true,
          alwaysWarmMin: 0,
          phase: spec.tx * 0.7 + spec.ty * 1.1,
        });
      }

      if (spec.hasWaterReflection && this.textures.exists('fx_water_warm_reflection')) {
        const reflScale = spec.glowScale && spec.glowScale > 1.2 ? 0.92 : 0.74;
        const waterReflection = this.add
          .image(p.x - 4, p.y + (spec.reflectionOffsetY ?? 34), 'fx_water_warm_reflection')
          .setOrigin(0.5)
          .setDepth(-19994.5)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(reflScale)
          .setAlpha(0);
        this.townLights.push({
          sprite: waterReflection,
          baseAlpha: spec.glowScale && spec.glowScale > 1.2 ? 0.36 : 0.30,
          baseScale: reflScale,
          flicker: true,
          alwaysWarmMin: 0,
          phase: spec.tx * 0.53 + spec.ty * 0.97,
        });
      }
    }

    // === 9. LAKESIDE 2-SEATER CEDAR BENCHES (Shared Pier & Overlook Seating) ===
    for (const bench of LAKESIDE_DOUBLE_BENCHES) {
      placeTownProp(bench.tileX, bench.tileY, bench.textureKey, bench.originY, true, [1.22, 0.78]);
    }

    // === 10. STEP 77: SOUTH NATURE PARK & CHILDREN'S PLAYGROUND ===
    for (const prop of NATURE_PARK_PROPS) {
      if (prop.protectedProp) {
        this.mapSystem.setProtectedProp(prop.tx, prop.ty, true);
      }
      const p = MapSystem.tileToWorld(prop.tx, prop.ty);
      const d = (prop.tx + prop.ty) * 100;
      const specShadow = this.add
        .image(p.x + 1.5, p.y + 16.5, 'shadow_round')
        .setOrigin(0.5, 0.5)
        .setDepth(d + 20)
        .setAlpha(prop.solid ? 0.22 : 0.14)
        .setScale(prop.shadowScale[0], prop.shadowScale[1]);
      this.registerStaticCulled(specShadow, p.x + 1.5, p.y + 16.5, 'shadow');

      const sprite = this.add.sprite(p.x, p.y + 16, prop.tex);
      sprite.setOrigin(0.5, prop.originY);
      sprite.setDepth(d + (prop.solid ? 35 : 24));
      this.registerStaticCulled(sprite, p.x, p.y + 16, 'world');
      if (sprite.height >= 64) {
        this.tallLandmarkSprites.push(sprite);
      }
      if (prop.solid) {
        this.mapSystem.setCollision(prop.tx, prop.ty, true);
      }
      if (prop.sway === 'flora') {
        this.swayingFlora.push({
          sprite,
          wx: p.x,
          wy: p.y + 16,
          tileX: prop.tx,
          tileY: prop.ty,
          phase: (prop.tx * 0.61 + prop.ty * 0.43) % (Math.PI * 2),
          amp: prop.swayAmp ?? 0.026,
          pushEnergy: 0,
          pushDir: 1,
        });
      }
      if (prop.tex === 'obj_park_fountain') {
        const rippleOverlay = this.add.sprite(p.x, p.y + 16, 'fx_park_fountain_ripple_0');
        rippleOverlay.setOrigin(0.5, prop.originY);
        rippleOverlay.setDepth(d + 36);
        this.animatedWaterProps.push({
          sprite: rippleOverlay,
          kind: 'fountain_ripple',
          baseX: p.x,
          baseY: p.y + 16,
          phase: 0,
          speed: 0.0024,
        });
      }
      if (prop.hasLanternGlow) {
        const gScale = prop.glowScale ?? 1.04;
        const glow = this.add
          .image(p.x, p.y + 16 + (prop.glowOffsetY ?? -26), 'fx_glow_warm')
          .setOrigin(0.5)
          .setDepth(24512)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(gScale)
          .setAlpha(0);
        this.townLights.push({
          sprite: glow,
          baseAlpha: gScale > 1.2 ? 0.8 : 0.72,
          baseScale: gScale,
          flicker: true,
          alwaysWarmMin: 0,
          phase: prop.tx * 0.67 + prop.ty * 0.93,
        });
      }
    }

    for (const ride of NATURE_PARK_PLAYGROUND) {
      this.mapSystem.setProtectedProp(ride.tx, ride.ty, true);
      const rp = MapSystem.tileToWorld(ride.tx, ride.ty);
      const rd = (ride.tx + ride.ty) * 100;
      if (ride.kind === 'swing') {
        placeTownProp(ride.tx, ride.ty, 'obj_park_swing_frame', 0.90, true, [1.55, 0.95]);
        const hookY = rp.y + 16 + PLAYGROUND_GEOMETRY.swing.hookOffsetY;
        const seatSprite = this.add.sprite(rp.x, hookY, 'obj_park_swing_seat');
        seatSprite.setOrigin(0.5, 0);
        seatSprite.setDepth(rd + 53);
        this.registerStaticCulled(seatSprite, rp.x, hookY, 'world');
        this.playgroundAnimatedParts.set(ride.id, {
          kind: 'swing',
          tx: ride.tx,
          ty: ride.ty,
          sprite: seatSprite,
          phaseSeed: ride.tx * 0.71 + ride.ty * 0.37,
        });
      } else if (ride.kind === 'seesaw') {
        placeTownProp(ride.tx, ride.ty, 'obj_park_seesaw_base', 0.85, true, [1.5, 0.92]);
        const pivotY = rp.y + 16 + PLAYGROUND_GEOMETRY.seesaw.pivotOffsetY;
        const boardSprite = this.add.sprite(rp.x, pivotY, 'obj_park_seesaw_board');
        boardSprite.setOrigin(0.5, 0.5);
        boardSprite.setDepth(rd + 38);
        boardSprite.setRotation(PLAYGROUND_GEOMETRY.seesaw.idleTiltRad);
        this.registerStaticCulled(boardSprite, rp.x, pivotY, 'world');
        this.playgroundAnimatedParts.set(ride.id, {
          kind: 'seesaw',
          tx: ride.tx,
          ty: ride.ty,
          sprite: boardSprite,
          phaseSeed: ride.tx * 0.53 + ride.ty * 0.19,
        });
      } else {
        placeTownProp(ride.tx, ride.ty, ride.tex, 0.88, true, [1.65, 1.0]);
      }
    }

    for (const bench of NATURE_PARK_BENCHES) {
      this.mapSystem.setProtectedProp(bench.tileX, bench.tileY, true);
      placeTownProp(
        bench.tileX,
        bench.tileY,
        bench.textureKey || 'obj_park_bench',
        bench.originY ?? 0.84,
        true,
        [1.38, 0.86]
      );
    }

    for (const platform of NATURE_PARK_REST_PLATFORMS) {
      this.mapSystem.setProtectedProp(platform.tileX, platform.tileY, true);
      const pp = MapSystem.tileToWorld(platform.tileX, platform.tileY);
      const pd = (platform.tileX + platform.tileY) * 100;
      const platShadow = this.add
        .image(pp.x + 2, pp.y + 18, 'shadow_round')
        .setOrigin(0.5, 0.5)
        .setDepth(pd + 12)
        .setAlpha(0.18)
        .setScale(2.1, 1.25);
      this.registerStaticCulled(platShadow, pp.x + 2, pp.y + 18, 'shadow');

      const platSprite = this.add.sprite(
        pp.x,
        pp.y + 16,
        platform.textureKey || 'obj_park_rest_blanket'
      );
      platSprite.setOrigin(0.5, platform.originY ?? 0.58);
      platSprite.setDepth(pd + 18);
      this.registerStaticCulled(platSprite, pp.x, pp.y + 16, 'world');
    }
  }

  private renderStep7ZoneComposition(): void {
    const occupiedNodeCoords = new Set(this.resourceSystem.nodes.map((n) => `${n.tileX}_${n.tileY}`));
    const placements = WorldComposition.generateZoneComposition(this.mapSystem, occupiedNodeCoords);

    for (const item of placements) {
      const { x, y } = MapSystem.tileToWorld(item.tx, item.ty);
      if (item.solid) {
        this.mapSystem.setCollision(item.tx, item.ty, true);
        const itemShadow = this.add
          .image(x + 3, y + 17, 'shadow_round')
          .setOrigin(0.5, 0.5)
          .setDepth((item.tx + item.ty) * 100 + 20)
          .setAlpha(0.18)
          .setScale(1.26, 0.86);
        this.registerStaticCulled(itemShadow, x + 3, y + 17, 'shadow');
      }

      const img = this.add.image(x, y + 16, item.key);
      img.setOrigin(0.5, item.originY);
      const isRiverStone = item.key === 'obj_river_stone' || item.key === 'obj_river_rock_cluster';
      const isWaterSurfaceProp = item.sway === 'lily' || isRiverStone;
      img.setDepth(isWaterSurfaceProp ? (isRiverStone ? -19996 : -19995) : (item.tx + item.ty) * 100 + item.depthOffset);
      img.setFlipX(item.flipX);
      img.setAlpha(item.alpha);
      if (item.sway !== 'lily' && item.sway !== 'reed') {
        this.registerStaticCulled(img, x, y + 16, 'world');
      }

      if (item.key.startsWith('obj_tree')) {
        const treeSprite = img as unknown as Phaser.GameObjects.Sprite;
        this.interactiveTreesAndBushes.push({
          sprite: treeSprite,
          wx: x,
          wy: y + 16,
          tileX: item.tx,
          tileY: item.ty,
          isTree: true,
          isBlossom: false,
          baseScale: 1,
          phase: (item.tx * 0.52 + item.ty * 0.78) % (Math.PI * 2),
          rustleEnergy: 0,
          rustleCooldownUntil: 0,
        });
      }

      if (isRiverStone) {
        const foam = this.add.image(x, y + 16, 'fx_river_rock_foam');
        foam.setOrigin(0.5, 0.5);
        foam.setDepth(-19996.5);
        this.animatedWaterProps.push({
          sprite: foam,
          kind: 'rock_foam',
          baseX: x,
          baseY: y + 16,
          phase: (item.tx * 0.67 + item.ty * 0.89) % (Math.PI * 2),
          speed: 0.0022,
        });
      }

      if (item.sway === 'flora') {
        this.swayingFlora.push({
          sprite: img,
          wx: x,
          wy: y + 16,
          tileX: item.tx,
          tileY: item.ty,
          phase: (item.tx * 0.61 + item.ty * 0.43) % (Math.PI * 2),
          amp: item.swayAmp ?? 0.036,
          pushEnergy: 0,
          pushDir: 1,
        });
      } else if (item.sway === 'lily' || item.sway === 'reed') {
        this.animatedWaterProps.push({
          sprite: img,
          kind: item.sway,
          baseX: x,
          baseY: y + 16,
          phase: (item.tx * 0.73 + item.ty * 0.59) % (Math.PI * 2),
          speed: item.sway === 'lily' ? 0.0023 : 0.0027,
        });
      }
    }
  }

  public renderResourceNodes(): void {
    const now = Date.now();

    for (const node of this.resourceSystem.nodes) {
      const isDepleted = !!(node.depletedUntil && node.depletedUntil > now);
      const key = node.id;
      let sprite = this.resourceSprites.get(key);

      if (!sprite) {
        const { x, y } = MapSystem.tileToWorld(node.tileX, node.tileY);
        let tex = 'obj_tree';
        let originY = 0.85;
        let treeScale = 1;
        let treeFlipX = false;

        let animalScale = 1;
        if (node.type === 'tree') {
          // Step 94: Natural rounded Broadleaf trees across Ranch, outer ridge transition, and roadsides (zero spiky pine sprites)
          const treeHash = hash2D(node.tileX, node.tileY, 613);
          const pick = treeHash % 100;
          const isGladeZone = node.tileX >= 70 && node.tileX <= 104 && node.tileY >= 12 && node.tileY <= 34;

          if (isGladeZone) {
            if (pick < 24) tex = 'obj_tree_blossom';
            else if (pick < 44) tex = 'obj_tree_blossom_1';
            else if (pick < 64) tex = 'obj_tree_birch';
            else if (pick < 80) tex = 'obj_tree_birch_1';
            else tex = 'obj_tree_oak_1';
          } else {
            if (pick < 28) tex = 'obj_tree';
            else if (pick < 52) tex = 'obj_tree_oak_1';
            else if (pick < 68) tex = 'obj_tree_birch';
            else if (pick < 82) tex = 'obj_tree_birch_1';
            else if (pick < 91) tex = 'obj_tree_blossom';
            else tex = 'obj_tree_blossom_1';
          }

          originY = 0.88;
          const treeScalePresets = [0.9, 0.96, 1.0, 1.06, 1.12];
          treeScale = treeScalePresets[treeHash % treeScalePresets.length];
          treeFlipX = ((treeHash >>> 3) & 1) === 1;
        } else if (node.type === 'rock') {
          const rockHash = hash2D(node.tileX, node.tileY, 719);
          const rVariant = node.rockVariant ?? (rockHash % 3);
          if (rVariant === 1) {
            tex = 'obj_rock_1';
          } else if (rVariant === 2) {
            tex = 'obj_rock_2';
          } else {
            tex = (node.tileX + node.tileY) % 4 === 0 ? 'obj_cliff_rock' : 'obj_rock';
          }
          originY = 0.78;
        } else if (node.type === 'bush') {
          tex = node.spriteVariant === 'tall_grass' ? 'obj_harvest_grass' : 'obj_bush';
          originY = node.spriteVariant === 'tall_grass' ? 0.82 : 0.78;
        } else if (node.type === 'animal') {
          const kind: AnimalKind = node.animalKind || ((node.tileX + node.tileY) % 2 === 0 ? 'rabbit' : 'deer');
          const species = ANIMAL_SPECIES[kind];
          tex = species.textureKey;
          originY = species.originY;
          animalScale = species.scale;
        } else if (node.type === 'lake_fish') {
          tex = 'obj_lake_fish';
          originY = 0.5;
        }

        const rockScale =
          node.type === 'rock'
            ? [0.92, 0.98, 1.04, 1.1][hash2D(node.tileX, node.tileY, 727) % 4]
            : 1;

        // Consistent top-left sun -> SE soft ambient contact shadow (subtle so baked sprite shadow never double-darkens)
        if (node.type !== 'lake_fish') {
          const sx = node.type === 'tree' ? x + 3 : node.type === 'rock' ? x + 2.5 : x + 2;
          const sy = node.type === 'tree' ? y + 17 : node.type === 'rock' ? y + 17 : y + 16.5;
          const shadow = this.add.image(sx, sy, 'shadow_round');
          shadow.setOrigin(0.5, 0.5);
          shadow.setDepth((node.tileX + node.tileY) * 100 + 20);
          if (node.type === 'tree') {
            shadow.setAlpha(0.18);
            shadow.setScale(1.38 * treeScale, 0.94 * treeScale);
          } else if (node.type === 'rock') {
            shadow.setAlpha(0.22);
            shadow.setScale(1.12 * rockScale, 0.82 * rockScale);
          } else if (tex === 'res_animal_rabbit') {
            shadow.setAlpha(0.18);
            shadow.setScale(0.68, 0.52);
          } else {
            shadow.setAlpha(0.20);
            shadow.setScale(0.88, 0.65);
          }
          this.resourceShadows.set(key, shadow);
        }

        sprite = this.add.sprite(x, y + 16, tex);
        sprite.setOrigin(0.5, originY);
        if (node.type === 'tree') {
          sprite.setScale(treeScale);
          sprite.setFlipX(treeFlipX);
        } else if (node.type === 'rock') {
          sprite.setScale(rockScale);
        } else if (node.type === 'animal' && animalScale !== 1) {
          sprite.setScale(animalScale);
        }
        sprite.setDepth((node.tileX + node.tileY) * 100 + 50);
        this.resourceSprites.set(key, sprite);

        if (node.type === 'tree' || node.type === 'bush') {
          this.interactiveTreesAndBushes.push({
            sprite,
            wx: x,
            wy: y + 16,
            tileX: node.tileX,
            tileY: node.tileY,
            isTree: node.type === 'tree',
            isBlossom: tex.includes('blossom'),
            baseScale: node.type === 'tree' ? treeScale : 1,
            phase: (node.tileX * 0.52 + node.tileY * 0.78) % (Math.PI * 2),
            rustleEnergy: 0,
            rustleCooldownUntil: 0,
          });
        }

        // Gentle breathing animation for animals & fish ripples
        if (node.type === 'animal') {
          this.tweens.add({
            targets: sprite,
            y: y + 14,
            duration: 1200,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        } else if (node.type === 'lake_fish') {
          this.tweens.add({
            targets: sprite,
            scaleY: 1.15,
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      }

      // Update visibility and alpha for depleted state (viewport culling overrides visible when offscreen)
      const shadow = this.resourceShadows.get(key);
      const camView = this.cameras?.main?.worldView;
      const hasCam = Boolean(camView && camView.width > 0 && camView.height > 0);
      const pad = this.qualityProfile.cullingPadPx + 110;
      const inView =
        !hasCam ||
        WorldScene.isPointInPaddedView(
          sprite.x,
          sprite.y,
          camView!.x,
          camView!.y,
          camView!.right,
          camView!.bottom,
          pad
        );
      if (isDepleted) {
        if (sprite.visible) sprite.setVisible(false);
        if (shadow?.visible) shadow.setVisible(false);
      } else {
        const nextSpriteVis = inView;
        if (sprite.visible !== nextSpriteVis) sprite.setVisible(nextSpriteVis);
        if (shadow) {
          const shadowAllowed =
            this.qualityProfile.shadowMode !== 'minimal' || node.type === 'animal';
          const nextShadowVis = nextSpriteVis && shadowAllowed;
          if (shadow.visible !== nextShadowVis) shadow.setVisible(nextShadowVis);
        }
      }
    }
    this.forceCullNextFrame = true;
  }

  private getBuildingBlockedTileSet(): Set<string> {
    const blocked = new Set<string>();
    for (const b of this.buildingSystem.buildings) {
      const fp = BuildingSystem.getFootprint(b.type);
      const w = b.width || fp.width;
      const h = b.height || fp.height;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          blocked.add(`${b.tileX + dx}_${b.tileY + dy}`);
        }
      }
    }
    return blocked;
  }

  private destroyPlacedBuildingLights(id: string): void {
    const entries = this.placedBuildingLights.get(id);
    if (!entries) return;
    for (const entry of entries) {
      entry.sprite.destroy();
    }
    this.placedBuildingLights.delete(id);
  }

  private syncPlacedBuildingLights(
    b: PlacedBuilding,
    x: number,
    y: number,
    renderDepth: number,
    parentBuilding?: Phaser.GameObjects.Sprite
  ): void {
    this.destroyPlacedBuildingLights(b.id);
    const items: Array<{
      sprite: Phaser.GameObjects.Image;
      baseAlpha: number;
      baseScale: number;
      flicker: boolean;
      alwaysWarmMin: number;
      phase: number;
      parentBuilding?: Phaser.GameObjects.Sprite;
    }> = [];

    const phase = (b.tileX * 0.9 + b.tileY * 1.3) % (Math.PI * 2);

    const effectiveLampType =
      isLampBuildingType(b.type)
        ? b.type
        : b.type === 'fence_corner_post' && isLampBuildingType(b.attachedLampType)
        ? b.attachedLampType
        : null;

    if (effectiveLampType) {
      const lampOffsetY = b.type === 'fence_corner_post' ? -22 : effectiveLampType === 'lamp_fence_small' ? -18 : -25;
      const glowScale =
        effectiveLampType === 'lamp_tall_wood'
          ? 1.18
          : effectiveLampType === 'lamp_fence_small'
          ? 0.92
          : 1.06;
      const glow = this.add
        .image(x, y + lampOffsetY, 'fx_glow_warm')
        .setOrigin(0.5)
        .setDepth(24512)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(glowScale)
        .setAlpha(0);
      items.push({
        sprite: glow,
        baseAlpha: effectiveLampType === 'lamp_fence_small' ? 0.68 : 0.78,
        baseScale: glowScale,
        flicker: true,
        alwaysWarmMin: 0,
        phase,
      });
    } else if (b.type === 'campfire') {
      const glow = this.add
        .image(x, y - 6, 'fx_glow_fire')
        .setOrigin(0.5)
        .setDepth(24512)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.15)
        .setAlpha(0);
      items.push({ sprite: glow, baseAlpha: 0.85, baseScale: 1.15, flicker: true, alwaysWarmMin: 0.28, phase });
    } else if (b.type === 'house_small' || b.type === 'house_medium' || b.type === 'house_large') {
      const anchors = getBuildingLightAnchors(b.type);
      for (let i = 0; i < anchors.windows.length; i++) {
        const w = anchors.windows[i];
        const win = this.add
          .image(x + w.dx, y + w.dy, w.side === 'left' ? 'fx_window_glow_l' : 'fx_window_glow_r')
          .setOrigin(0.5)
          .setDepth(renderDepth + 1)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0);
        items.push({
          sprite: win,
          baseAlpha: 0.9,
          baseScale: 1.0,
          flicker: false,
          alwaysWarmMin: 0,
          phase: phase + i,
          parentBuilding,
        });
      }
      if (anchors.sconce) {
        const sconceGlow = this.add
          .image(x + anchors.sconce.dx, y + anchors.sconce.dy, 'fx_glow_warm')
          .setOrigin(0.5)
          .setDepth(renderDepth + 1)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.40)
          .setAlpha(0);
        items.push({
          sprite: sconceGlow,
          baseAlpha: 0.52,
          baseScale: 0.40,
          flicker: true,
          alwaysWarmMin: 0,
          phase: phase + 0.7,
          parentBuilding,
        });
      }
      const halo = this.add
        .image(x, y + anchors.haloOffsetY, 'fx_glow_warm')
        .setOrigin(0.5)
        .setDepth(24510)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(anchors.haloScale)
        .setAlpha(0);
      items.push({ sprite: halo, baseAlpha: 0.36, baseScale: anchors.haloScale, flicker: false, alwaysWarmMin: 0, phase });
    }

    if (items.length > 0) {
      this.placedBuildingLights.set(b.id, items);
    }
  }

  public removeBuildingSprite(id: string): void {
    const sprite = this.buildingSprites.get(id);
    if (sprite) {
      sprite.destroy();
      this.buildingSprites.delete(id);
    }
    const signLabel = this.buildingSignLabels.get(id);
    if (signLabel) {
      signLabel.destroy();
      this.buildingSignLabels.delete(id);
    }
    const lampOverlay = this.buildingLampOverlays.get(id);
    if (lampOverlay) {
      lampOverlay.destroy();
      this.buildingLampOverlays.delete(id);
    }
    const mailBadge = this.buildingMailBadges.get(id);
    if (mailBadge) {
      this.tweens?.killTweensOf(mailBadge);
      mailBadge.destroy();
      this.buildingMailBadges.delete(id);
    }
    this.destroyPlacedBuildingLights(id);
  }

  public refreshHouseSignLabels(): void {
    if (!this.add) return;
    for (const b of this.buildingSystem.buildings) {
      if (b.type !== 'house_sign') continue;
      const label = this.buildingSignLabels.get(b.id);
      if (label) {
        const ownerDisplay = (b.placedBy || 'ပိုင်ရှင်').trim() || 'ပိုင်ရှင်';
        label.setText(`🏡 ${ownerDisplay}`);
      }
    }
  }

  public refreshMailboxBadges(): void {
    if (!this.add || !this.textures?.exists('obj_mailbox_mail_badge')) return;
    const localUid = this.networkSystem?.localPlayerId || undefined;
    const unclaimed = Math.max(0, Math.round(this.networkSystem?.unclaimedMailboxCount ?? 0));
    const activeMailboxIds = new Set<string>();

    for (const b of this.buildingSystem.buildings) {
      if (b.type !== 'wooden_mailbox') continue;
      const isMine = this.buildingSystem.isPersonalBuilding(
        b,
        localUid,
        this.playerProfile?.name
      );
      if (!isMine || unclaimed <= 0) continue;

      activeMailboxIds.add(b.id);
      const fp = BuildingSystem.getFootprint(b.type);
      const w = b.width || fp.width;
      const h = b.height || fp.height;
      const { x, y, depth } = this.getFootprintWorldPos(b.tileX, b.tileY, w, h);
      const baseX = Math.round(x);
      const baseY = Math.round(y - 52);
      const badgeDepth = Math.max(depth + 20, 25040);

      const existingBadge = this.buildingMailBadges.get(b.id);
      if (existingBadge) {
        const prevBaseY = Number(existingBadge.getData('baseY') ?? baseY);
        const moved = Math.abs(existingBadge.x - baseX) > 1 || Math.abs(prevBaseY - baseY) > 1;
        existingBadge.setDepth(badgeDepth);
        if (moved) {
          this.tweens?.killTweensOf(existingBadge);
          existingBadge.setPosition(baseX, baseY);
          existingBadge.setData('baseY', baseY);
          this.tweens?.add({
            targets: existingBadge,
            y: baseY - 5,
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      } else {
        const badge = this.add.image(baseX, baseY, 'obj_mailbox_mail_badge');
        badge.setOrigin(0.5, 1);
        badge.setDepth(badgeDepth);
        badge.setData('baseY', baseY);
        this.buildingMailBadges.set(b.id, badge);
        this.tweens?.add({
          targets: badge,
          y: baseY - 5,
          duration: 900,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    for (const [id, badge] of this.buildingMailBadges.entries()) {
      if (!activeMailboxIds.has(id)) {
        this.tweens?.killTweensOf(badge);
        badge.destroy();
        this.buildingMailBadges.delete(id);
      }
    }
  }

  public renderPlacedBuildings(): void {
    // Clear removed sprites
    const currentBuildingIds = new Set(this.buildingSystem.buildings.map((b) => b.id));
    for (const [id, sprite] of this.buildingSprites.entries()) {
      if (!currentBuildingIds.has(id)) {
        sprite.destroy();
        this.buildingSprites.delete(id);
        this.destroyPlacedBuildingLights(id);
      }
    }
    for (const [id, label] of this.buildingSignLabels.entries()) {
      const b = this.buildingSystem.buildings.find((item) => item.id === id);
      if (!currentBuildingIds.has(id) || !b || b.type !== 'house_sign') {
        label.destroy();
        this.buildingSignLabels.delete(id);
      }
    }
    for (const [id, overlay] of this.buildingLampOverlays.entries()) {
      const b = this.buildingSystem.buildings.find((item) => item.id === id);
      if (!currentBuildingIds.has(id) || !b || b.type !== 'fence_corner_post' || !isLampBuildingType(b.attachedLampType)) {
        overlay.destroy();
        this.buildingLampOverlays.delete(id);
      }
    }

    // Render placed buildings centered accurately on their isometric footprints
    for (const b of this.buildingSystem.buildings) {
      const fp = BuildingSystem.getFootprint(b.type);
      const w = b.width || fp.width;
      const h = b.height || fp.height;
      const { x, y, depth } = this.getFootprintWorldPos(b.tileX, b.tileY, w, h);
      const renderDepth =
        b.type === 'campfire'
          ? (b.tileX + b.tileY) * 100 + 35
          : isDecorativePathType(b.type)
          ? (b.tileX + b.tileY) * 100 + 8
          : isSeatableBuildingType(b.type)
          ? (b.tileX + b.tileY) * 100 + 48
          : depth;
      const rot = BuildingSystem.normalizeRotation(b.rotation);
      const { tex, originY } = this.getBuildingVisualConfig(
        b.type,
        rot,
        b.tileX,
        b.tileY,
        this.buildingSystem.buildings,
        Boolean(b.isOpen)
      );

      const syncCornerLampOverlay = () => {
        if (b.type === 'fence_corner_post' && isLampBuildingType(b.attachedLampType)) {
          const capTex = getCornerPostLampOverlayTextureKey(b.attachedLampType);
          const existingCap = this.buildingLampOverlays.get(b.id);
          if (existingCap) {
            existingCap.setTexture(capTex);
            existingCap.setOrigin(0.5, 38 / 56);
            existingCap.setPosition(x, y);
            existingCap.setDepth(renderDepth + 1);
          } else {
            const cap = this.add.image(x, y, capTex);
            cap.setOrigin(0.5, 38 / 56);
            cap.setDepth(renderDepth + 1);
            this.buildingLampOverlays.set(b.id, cap);
          }
        } else {
          const staleCap = this.buildingLampOverlays.get(b.id);
          if (staleCap) {
            staleCap.destroy();
            this.buildingLampOverlays.delete(b.id);
          }
        }
      };

      const syncHouseSignLabel = () => {
        if (b.type !== 'house_sign') return;
        const ownerDisplay = (b.placedBy || 'ပိုင်ရှင်').trim() || 'ပိုင်ရှင်';
        const signText = `🏡 ${ownerDisplay}`;
        const existingLabel = this.buildingSignLabels.get(b.id);
        if (existingLabel) {
          existingLabel.setPosition(Math.round(x), Math.round(y - 44));
          existingLabel.setText(signText);
          existingLabel.setDepth(Math.max(renderDepth + 15, 25033));
        } else {
          const label = createCrispWorldText(
            this,
            Math.round(x),
            Math.round(y - 44),
            signText,
            'farmPlot',
            {
              color: '#fef3c7',
              backgroundColor: 'rgba(69, 26, 3, 0.90)',
            }
          )
            .setOrigin(0.5, 1)
            .setDepth(Math.max(renderDepth + 15, 25033))
            .setVisible(this.contextualHudVisible);
          this.buildingSignLabels.set(b.id, label);
        }
      };

      const existing = this.buildingSprites.get(b.id);
      if (existing) {
        existing.setTexture(tex);
        existing.setOrigin(0.5, originY);
        existing.setPosition(x, y);
        existing.setDepth(renderDepth);
        syncCornerLampOverlay();
        this.syncPlacedBuildingLights(b, x, y, renderDepth, existing);
        syncHouseSignLabel();
        continue;
      }

      const sprite = this.add.sprite(x, y, tex);
      sprite.setOrigin(0.5, originY);
      sprite.setDepth(renderDepth);
      this.buildingSprites.set(b.id, sprite);
      syncCornerLampOverlay();
      this.syncPlacedBuildingLights(b, x, y, renderDepth, sprite);
      syncHouseSignLabel();

      // Campfire animated ember glow
      if (b.type === 'campfire') {
        this.tweens.add({
          targets: sprite,
          scaleX: 1.08,
          scaleY: 1.05,
          duration: 400,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    this.refreshMailboxBadges();
    this.forceCullNextFrame = true;
  }

  public applyQualityProfile(profile: QualityProfile): void {
    this.qualityProfile = profile;
    this.forceCullNextFrame = true;
    this.lastDynamicLightsInvalidated = true;
    this.lastLightUpdateAt = -Infinity;
    this.lastWaterUpdateAt = -Infinity;
  }

  public handleAppHidden(): void {
    this.isAppHidden = true;
  }

  public handleAppVisible(): void {
    this.isAppHidden = false;
    this.forceCullNextFrame = true;
    this.lastDynamicLightsInvalidated = true;
    this.lastLightUpdateAt = -Infinity;
    this.lastWaterUpdateAt = -Infinity;
    this.updateVisibleGroundChunks(true);
  }

  private spawnTransientParticle(opts: {
    x: number;
    y: number;
    texKey: string;
    depth: number;
    vx: number;
    vy: number;
    gravityY?: number;
    lifeSec: number;
    startScale?: number;
    endScale?: number;
    startAlpha?: number;
    rotSpeed?: number;
    tint?: number;
  }): void {
    if (this.transientParticlePool.length === 0) return;
    let slot = this.transientParticlePool.find((p) => !p.active);
    if (!slot) {
      // Recycle oldest slot smoothly under heavy burst
      slot = this.transientParticlePool[0];
      for (let i = 1; i < this.transientParticlePool.length; i++) {
        if (this.transientParticlePool[i].age > slot.age) {
          slot = this.transientParticlePool[i];
        }
      }
    }
    slot.active = true;
    slot.age = 0;
    slot.life = Math.max(0.12, opts.lifeSec);
    slot.vx = opts.vx;
    slot.vy = opts.vy;
    slot.gravityY = opts.gravityY ?? 0;
    slot.rotSpeed = opts.rotSpeed ?? 0;
    slot.startScale = opts.startScale ?? 1;
    slot.endScale = opts.endScale ?? 0.55;
    slot.startAlpha = opts.startAlpha ?? 1;

    slot.sprite.setTexture(opts.texKey);
    slot.sprite.setPosition(opts.x, opts.y);
    slot.sprite.setDepth(opts.depth);
    slot.sprite.setScale(slot.startScale);
    slot.sprite.setAlpha(slot.startAlpha);
    slot.sprite.setRotation(0);
    if (typeof opts.tint === 'number') {
      slot.sprite.setTint(opts.tint);
    } else {
      slot.sprite.clearTint();
    }
    slot.sprite.setVisible(true);
  }

  private updateTransientParticles(dt: number): void {
    if (this.transientParticlePool.length === 0 || dt <= 0) return;
    for (const p of this.transientParticlePool) {
      if (!p.active) continue;
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        p.active = false;
        p.sprite.setVisible(false);
        continue;
      }
      p.vy += p.gravityY * dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      if (p.rotSpeed !== 0) {
        p.sprite.angle += p.rotSpeed * dt;
      }
      const scale = p.startScale + (p.endScale - p.startScale) * t;
      p.sprite.setScale(scale);
      p.sprite.setAlpha(Math.max(0, p.startAlpha * (1 - t * t)));
    }
  }

  private updateViewportCulling(time: number, force = false): void {
    const camView = this.cameras?.main?.worldView;
    if (!camView || camView.width <= 0 || camView.height <= 0) return;

    const camMovedSignificantly =
      Number.isNaN(this.lastCullViewX) ||
      Math.abs(camView.x - this.lastCullViewX) > 22 ||
      Math.abs(camView.y - this.lastCullViewY) > 22 ||
      Math.abs(camView.width - this.lastCullViewW) > 12 ||
      Math.abs(camView.height - this.lastCullViewH) > 12;

    if (!force && !camMovedSignificantly && time - this.lastCullAt < this.qualityProfile.cullIntervalMs) {
      return;
    }

    this.lastCullAt = time;
    this.lastCullViewX = camView.x;
    this.lastCullViewY = camView.y;
    this.lastCullViewW = camView.width;
    this.lastCullViewH = camView.height;
    this.forceCullNextFrame = false;

    const vx = camView.x;
    const vy = camView.y;
    const vr = camView.right;
    const vb = camView.bottom;
    const propPad = this.qualityProfile.cullingPadPx;
    const tallPad = propPad + 140;
    const allowPropShadows = this.qualityProfile.shadowMode === 'full';
    const allowEssentialShadows = this.qualityProfile.shadowMode !== 'minimal';

    let visibleCount = 0;
    let activeCount = 0;

    for (const entry of this.staticCulledEntries) {
      activeCount++;
      if (entry.shouldShow && !entry.shouldShow()) {
        if (entry.obj.visible) entry.obj.setVisible(false);
        continue;
      }
      if (entry.category === 'shadow' && !allowPropShadows) {
        if (entry.obj.visible) entry.obj.setVisible(false);
        continue;
      }
      const inView = WorldScene.isPointInPaddedView(entry.wx, entry.wy, vx, vy, vr, vb, tallPad);
      if (entry.obj.visible !== inView) {
        entry.obj.setVisible(inView);
      }
      if (inView) visibleCount++;
    }

    for (const badge of this.farmPlotLabels.values()) {
      activeCount++;
      const inView = this.contextualHudVisible && WorldScene.isPointInPaddedView(badge.x, badge.y, vx, vy, vr, vb, tallPad);
      if (badge.visible !== inView) badge.setVisible(inView);
      if (inView) visibleCount++;
    }

    const nowMs = Date.now();
    for (const node of this.resourceSystem.nodes) {
      const sprite = this.resourceSprites.get(node.id);
      if (!sprite) continue;
      activeCount++;
      const isDepleted = Boolean(node.depletedUntil && node.depletedUntil > nowMs);
      const shadow = this.resourceShadows.get(node.id);
      if (isDepleted) {
        if (sprite.visible) sprite.setVisible(false);
        if (shadow?.visible) shadow.setVisible(false);
        continue;
      }
      const inView = WorldScene.isPointInPaddedView(sprite.x, sprite.y, vx, vy, vr, vb, tallPad);
      if (sprite.visible !== inView) sprite.setVisible(inView);
      if (inView) visibleCount++;
      if (shadow) {
        const shadowAllowed = allowEssentialShadows || node.type === 'animal';
        const showShadow = inView && shadowAllowed;
        if (shadow.visible !== showShadow) shadow.setVisible(showShadow);
      }
    }

    for (const [id, sprite] of this.buildingSprites.entries()) {
      activeCount++;
      const inView = WorldScene.isPointInPaddedView(sprite.x, sprite.y, vx, vy, vr, vb, tallPad);
      if (sprite.visible !== inView) sprite.setVisible(inView);
      if (inView) visibleCount++;

      const signLabel = this.buildingSignLabels.get(id);
      const showSignLabel = inView && this.contextualHudVisible;
      if (signLabel && signLabel.visible !== showSignLabel) signLabel.setVisible(showSignLabel);
      const lampOverlay = this.buildingLampOverlays.get(id);
      if (lampOverlay && lampOverlay.visible !== inView) lampOverlay.setVisible(inView);
      const mailBadge = this.buildingMailBadges.get(id);
      if (mailBadge && mailBadge.visible !== inView) mailBadge.setVisible(inView);
    }

    for (const entry of this.cropTileVisuals.values()) {
      activeCount++;
      const inView = WorldScene.isPointInPaddedView(entry.sprite.x, entry.sprite.y, vx, vy, vr, vb, propPad);
      if (entry.sprite.visible !== inView) entry.sprite.setVisible(inView);
      const showWet = inView && Boolean(entry.state.wateredToday);
      if (entry.wetOverlay.visible !== showWet) entry.wetOverlay.setVisible(showWet);
      if (entry.sparkle) {
        const showSparkle = inView && entry.state.stage >= 4;
        if (entry.sparkle.visible !== showSparkle) entry.sparkle.setVisible(showSparkle);
      }
      if (inView) visibleCount++;
    }

    this.lastVisibleObjectCount = visibleCount;
    this.lastActiveObjectCount = activeCount;
  }

  private finishUpdateFrame(delta: number, workStartMs: number): void {
    if (!this.graphicsController) return;
    const rawDelta =
      typeof this.game?.loop?.rawDelta === 'number' && this.game.loop.rawDelta > 0
        ? this.game.loop.rawDelta
        : delta;
    const workDurationMs =
      workStartMs > 0 && typeof performance !== 'undefined'
        ? Math.max(0, performance.now() - workStartMs)
        : 0;

    let activeParticles = 0;
    for (const p of this.transientParticlePool) {
      if (p.active) activeParticles++;
    }
    for (const w of this.wildlifePool) {
      if (w.active) activeParticles++;
    }
    for (const lf of this.flutterLeafPool) {
      if (lf.active) activeParticles++;
    }
    for (const rp of this.shoreRipplePool) {
      if (rp.active) activeParticles++;
    }
    for (const sp of this.rainSplashPool) {
      if (sp.active) activeParticles++;
    }

    this.graphicsController.updateSceneMetrics({
      activeRenderedObjects: this.lastActiveObjectCount,
      visibleObjects: this.lastVisibleObjectCount,
      activeParticles,
    });
    this.graphicsController.recordFrameSample(rawDelta, workDurationMs);
  }

  /**
   * Return validated, bounded, walkable coordinates + facingDirection for persistent save
   */
  public getSafeSavePosition(): {
    tileX: number;
    tileY: number;
    facingDirection: 'down' | 'left' | 'right' | 'up';
  } {
    const rawX =
      this.localSeatedBenchId && this.preSitTile
        ? this.preSitTile.x
        : Number.isFinite(this.playerTileX)
        ? this.playerTileX
        : this.lastValidWalkableX;
    const rawY =
      this.localSeatedBenchId && this.preSitTile
        ? this.preSitTile.y
        : Number.isFinite(this.playerTileY)
        ? this.playerTileY
        : this.lastValidWalkableY;
    const clampedX = Math.max(this.mapSystem.minX, Math.min(this.mapSystem.maxX, Math.round(rawX * 100) / 100));
    const clampedY = Math.max(this.mapSystem.minY, Math.min(this.mapSystem.maxY, Math.round(rawY * 100) / 100));

    if (this.isPositionWalkable(clampedX, clampedY)) {
      return {
        tileX: clampedX,
        tileY: clampedY,
        facingDirection: this.playerDirection,
      };
    }

    const intX = Math.round(clampedX);
    const intY = Math.round(clampedY);
    if (this.mapSystem.isWalkable(intX, intY)) {
      return {
        tileX: intX,
        tileY: intY,
        facingDirection: this.playerDirection,
      };
    }

    if (this.isPositionWalkable(this.lastValidWalkableX, this.lastValidWalkableY)) {
      return {
        tileX: Math.round(this.lastValidWalkableX * 100) / 100,
        tileY: Math.round(this.lastValidWalkableY * 100) / 100,
        facingDirection: this.playerDirection,
      };
    }

    const fallback = this.mapSystem.findNearestWalkableTile(intX, intY);
    return {
      tileX: fallback.tileX,
      tileY: fallback.tileY,
      facingDirection: this.playerDirection,
    };
  }

  public teleportAfterHouseExit(tileX: number, tileY: number): void {
    const safe = this.mapSystem.findNearestWalkableTile(tileX, tileY);
    const nextX = safe.snapped
      ? safe.tileX
      : Math.max(this.mapSystem.minX, Math.min(this.mapSystem.maxX, tileX));
    const nextY = safe.snapped
      ? safe.tileY
      : Math.max(this.mapSystem.minY, Math.min(this.mapSystem.maxY, tileY));

    this.playerTileX = nextX;
    this.playerTileY = nextY;
    this.lastValidWalkableX = nextX;
    this.lastValidWalkableY = nextY;
    this.playerDirection = 'down';
    this.isMoving = false;
    this.smoothMoveX = 0;
    this.smoothMoveY = 0;
    this.wasMovingLastFrame = false;
    this.localJumpStartedAt = 0;
    this.lastEmittedTargetId = null;
    this.forceCullNextFrame = true;

    const wp = MapSystem.tileToWorld(nextX, nextY);
    if (this.playerSprite) {
      this.playerSprite.setPosition(wp.x, wp.y + 16);
      this.playerSprite.setDepth((nextX + nextY) * 100 + 52);
      this.playerSprite.setFrame(this.getDirectionRowOffset('down'));
      this.syncLayerTransformsToBase(
        this.playerClothingLayerSlots,
        this.playerSprite,
        (nextX + nextY) * 100 + 52
      );
    }
    const curZoom = this.cameras?.main?.zoom || 1;
    this.playerNameplate?.setPosition(wp.x, wp.y - 29, curZoom);
    if (!this.playerNameplate) {
      this.playerNameText?.setPosition(Math.round(wp.x), Math.round(wp.y - 29));
    }
    if (this.cameras?.main) {
      this.camFollowX = wp.x;
      this.camFollowY = wp.y;
      this.cameras.main.centerOn(wp.x, wp.y);
    }
    this.checkNearbyInteractions();
  }

  private createPlayer(): void {
    // Safety walkability check so saved player coordinates never spawn inside water, cliffs, trees, or structures
    const safeSpawn = this.mapSystem.findNearestWalkableTile(this.playerTileX, this.playerTileY);
    if (safeSpawn.snapped) {
      this.playerTileX = safeSpawn.tileX;
      this.playerTileY = safeSpawn.tileY;
    } else {
      this.playerTileX = Math.max(this.mapSystem.minX, Math.min(this.mapSystem.maxX, this.playerTileX));
      this.playerTileY = Math.max(this.mapSystem.minY, Math.min(this.mapSystem.maxY, this.playerTileY));
    }
    this.lastValidWalkableX = this.playerTileX;
    this.lastValidWalkableY = this.playerTileY;

    const { x, y } = MapSystem.tileToWorld(this.playerTileX, this.playerTileY);

    // Player layered ambient + contact ground shadow (SE sunlight offset)
    this.playerShadow = this.add.image(x + 1.5, y + 16.5, 'shadow_round');
    this.playerShadow.setOrigin(0.5, 0.5);
    this.playerShadow.setDepth((this.playerTileX + this.playerTileY) * 100 + 21);
    this.playerShadow.setAlpha(0.5).setScale(0.96, 0.72);

    const initialEquipped = this.playerProfile.equippedClothing;
    const textureKey = PixelArtGenerator.ensurePlayerAppearanceTexture(this.textures, {
      gender: this.playerProfile.gender,
      faceShape: this.playerProfile.faceShape,
      hairStyle: this.playerProfile.hairStyle,
      hairColor: this.playerProfile.hairColor,
      skinTone: this.playerProfile.skinTone,
      hideBaseSkirt: Boolean(initialEquipped?.pants || initialEquipped?.suit),
      hideBaseBoots: Boolean(initialEquipped?.shoes),
    });
    const initialFrame = this.getDirectionRowOffset(this.playerDirection);
    this.playerSprite = this.add.sprite(x, y + 16, textureKey, initialFrame);
    this.playerSprite.setOrigin(0.5, 0.90);
    this.playerSprite.setScale(CHARACTER_WORLD_SCALE); // 3x HD 96x132 spritesheet rendered at exact 32x44 world size
    this.playerSprite.setDepth((this.playerTileX + this.playerTileY) * 100 + 52);

    // Held action tool sprite overlay (Axe, Pickaxe, Scythe, Hunt)
    this.playerToolSprite = this.add.sprite(x, y, 'tool_axe');
    this.playerToolSprite.setScale(0.76);
    this.playerToolSprite.setDepth((this.playerTileX + this.playerTileY) * 100 + 54);
    this.playerToolSprite.setVisible(false);

    // Carried water bucket badge when player is holding water from the well
    this.playerWaterBadgeSprite = this.add.sprite(x, y, 'tool_water_bucket');
    this.playerWaterBadgeSprite.setScale(0.6);
    this.playerWaterBadgeSprite.setDepth((this.playerTileX + this.playerTileY) * 100 + 54);
    this.playerWaterBadgeSprite.setVisible(false);

    const initialTitleState = resolveVerifiedTitleState({
      ownedTitleIds: this.playerProfile.ownedTitleIds,
      equippedTitleId: this.playerProfile.equippedTitleId,
    });

    const initialLevel =
      this.playerProfile.level ?? this.networkSystem?.localProgression?.level ?? 1;

    // Player floating prestige nameplate (kept crisp above atmosphere overlay; renders title only when owned+equipped)
    this.playerNameplate = new PlayerNameplateVisual({
      scene: this,
      x,
      y: y - 28,
      name: this.playerProfile.name || 'ကစားသမား',
      level: initialLevel,
      title: initialTitleState.equippedTitle,
      isLocal: true,
      depth: 25050,
    });
    this.playerNameText = this.playerNameplate.textObj;

    // Gathering progress bar graphics & fishing rod/line overlays
    this.gatherProgressBarBg = this.add.graphics().setDepth(25055).setVisible(false);
    this.gatherProgressBarFill = this.add.graphics().setDepth(25056).setVisible(false);
    this.remoteFishingGraphics = this.add.graphics().setDepth(9994);
    this.fishingGraphics = this.add.graphics().setDepth(9995);

    this.applyEquippedClothing(this.playerProfile.equippedClothing);
  }

  public static formatPlayerNameplateText(
    name: string,
    title?: TitleDefinition | null
  ): string {
    const cleanName = name || 'ကစားသမား';
    if (!title) return cleanName;
    const titleLabel = (title.nameMy || title.name || '').trim();
    if (!titleLabel) return cleanName;
    const prefix = title.icon ? `${title.icon} ` : '';
    return `${prefix}[${titleLabel}] ${cleanName}`;
  }

  public refreshLocalPlayerNameplate(): void {
    if (!this.playerNameplate && !this.playerNameText) return;
    const titleState = resolveVerifiedTitleState({
      ownedTitleIds: this.playerProfile.ownedTitleIds,
      equippedTitleId: this.playerProfile.equippedTitleId,
    });
    const resolvedLevel =
      this.playerProfile.level ?? this.networkSystem?.localProgression?.level ?? 1;
    if (this.playerNameplate) {
      this.playerNameplate.update({
        scene: this,
        name: this.playerProfile.name || 'ကစားသမား',
        level: resolvedLevel,
        title: titleState.equippedTitle,
        allowRichFx: this.qualityProfile?.level !== 'low',
      });
    } else if (this.playerNameText && 'setText' in this.playerNameText) {
      this.playerNameText.setText(
        WorldScene.formatPlayerNameplateText(
          this.playerProfile.name || 'ကစားသမား',
          titleState.equippedTitle
        )
      );
    }
  }

  private findRemotePlayerHitAtWorldPoint(worldX: number, worldY: number): string | null {
    const pad = this.isTouchViewportActive() ? 10 : 5;
    let bestId: string | null = null;
    let bestDepth = -Infinity;

    for (const [id, entry] of this.remotePlayerSprites) {
      if (!entry.sprite.visible) continue;
      if (!this.networkSystem.remotePlayers.has(id)) continue;

      const sb = entry.sprite.getBounds();
      const nb = entry.nameText.getBounds();
      const hitSprite =
        worldX >= sb.left - pad &&
        worldX <= sb.right + pad &&
        worldY >= sb.top - pad &&
        worldY <= sb.bottom + pad;
      const hitName =
        worldX >= nb.left - pad &&
        worldX <= nb.right + pad &&
        worldY >= nb.top - pad &&
        worldY <= nb.bottom + pad;

      if (hitSprite || hitName) {
        const depthScore = entry.sprite.depth;
        if (depthScore >= bestDepth) {
          bestDepth = depthScore;
          bestId = id;
        }
      }
    }

    return bestId;
  }

  private syncOutfitLayerSprites(
    layerMap: Partial<Record<ClothingEquipmentSlot, Phaser.GameObjects.Sprite | null>>,
    equipped: EquippedClothingState | undefined | null,
    gender: 'male' | 'female',
    baseSprite: Phaser.GameObjects.Sprite
  ): void {
    const visibleLayers = ClothingSystem.getEffectiveVisibleOutfit(equipped, gender);
    const desiredBySlot = new Map<ClothingEquipmentSlot, string>();
    for (const layer of visibleLayers) {
      desiredBySlot.set(layer.slot, layer.textureKey);
    }

    const frameIndex = typeof baseSprite.frame?.name === 'number'
      ? baseSprite.frame.name
      : Number(baseSprite.frame?.name) || 0;

    for (const slot of CLOTHING_RENDER_LAYER_ORDER) {
      const desiredTex = desiredBySlot.get(slot);
      const existing = layerMap[slot];

      if (!desiredTex || !this.textures.exists(desiredTex)) {
        if (existing) {
          existing.destroy();
          delete layerMap[slot];
        }
        continue;
      }

      if (!existing) {
        const layerSprite = this.add.sprite(baseSprite.x, baseSprite.y, desiredTex, frameIndex);
        layerSprite.setOrigin(0.5, 0.90);
        layerSprite.setScale(baseSprite.scaleX, baseSprite.scaleY);
        layerSprite.setVisible(baseSprite.visible);
        layerMap[slot] = layerSprite;
      } else if (existing.texture.key !== desiredTex) {
        existing.setTexture(desiredTex, frameIndex);
      }
    }
  }

  private syncLayerTransformsToBase(
    layerMap: Partial<Record<ClothingEquipmentSlot, Phaser.GameObjects.Sprite | null>> | undefined,
    baseSprite: Phaser.GameObjects.Sprite,
    baseDepth: number
  ): void {
    if (!layerMap) return;
    const frameIndex = typeof baseSprite.frame?.name === 'number'
      ? baseSprite.frame.name
      : Number(baseSprite.frame?.name) || 0;

    for (let i = 0; i < CLOTHING_RENDER_LAYER_ORDER.length; i++) {
      const slot = CLOTHING_RENDER_LAYER_ORDER[i];
      const layerSprite = layerMap[slot];
      if (!layerSprite) continue;

      layerSprite.setPosition(baseSprite.x, baseSprite.y);
      layerSprite.setAngle(baseSprite.angle);
      layerSprite.setScale(baseSprite.scaleX, baseSprite.scaleY);
      layerSprite.setAlpha(baseSprite.alpha);
      layerSprite.setVisible(baseSprite.visible);
      layerSprite.setDepth(baseDepth + (i + 1) * 0.08);
      const layerFrameIndex = typeof layerSprite.frame?.name === 'number'
        ? layerSprite.frame.name
        : Number(layerSprite.frame?.name);
      if (layerFrameIndex !== frameIndex) {
        layerSprite.setFrame(frameIndex);
      }
    }
  }

  public applyEquippedClothing(equipped?: EquippedClothingState | null): void {
    const clean = ClothingSystem.normalizeEquippedClothing(
      equipped !== undefined ? equipped : this.playerProfile.equippedClothing,
      this.playerProfile.ownedClothing,
      this.playerProfile.gender
    );
    this.playerProfile.equippedClothing = clean;

    if (!this.playerSprite || !this.textures) return;
    const baseTex = PixelArtGenerator.ensurePlayerAppearanceTexture(this.textures, {
      gender: this.playerProfile.gender,
      faceShape: this.playerProfile.faceShape,
      hairStyle: this.playerProfile.hairStyle,
      hairColor: this.playerProfile.hairColor,
      skinTone: this.playerProfile.skinTone,
      hideBaseSkirt: Boolean(clean?.pants || clean?.suit),
      hideBaseBoots: Boolean(clean?.shoes),
    });
    if (this.playerSprite.texture.key !== baseTex) {
      const currentFrame =
        typeof this.playerSprite.frame?.name === 'number'
          ? this.playerSprite.frame.name
          : Number(this.playerSprite.frame?.name) || 0;
      this.playerSprite.setTexture(baseTex, currentFrame);
    }

    this.syncOutfitLayerSprites(
      this.playerClothingLayerSlots,
      clean,
      this.playerProfile.gender,
      this.playerSprite
    );
    this.syncLayerTransformsToBase(
      this.playerClothingLayerSlots,
      this.playerSprite,
      (this.playerTileX + this.playerTileY) * 100 + 52
    );
  }

  private createRemoteSettlers(): void {
    // Initial render of existing remote players in room
    for (const [id, peer] of this.networkSystem.remotePlayers) {
      this.getOrCreateRemoteSprite(id, peer);
    }
  }

  private getOrCreateRemoteSprite(id: string, peer: any) {
    let entry = this.remotePlayerSprites.get(id);
    if (!entry) {
      const tileX = typeof peer.tileX === 'number' ? peer.tileX : (peer.positionX ?? 30);
      const tileY = typeof peer.tileY === 'number' ? peer.tileY : (peer.positionY ?? 30);
      const displayName = peer.name || peer.playerName || 'ကစားသမား';
      const dir = (peer.direction || peer.facingDirection || 'down') as 'down' | 'left' | 'right' | 'up';
      const { x, y } = MapSystem.tileToWorld(tileX, tileY);

      // Shadow for remote player
      const rShadow = this.add.image(x + 1.5, y + 16.5, 'shadow_round');
      rShadow.setOrigin(0.5, 0.5);
      rShadow.setDepth((tileX + tileY) * 100 + 21);
      rShadow.setAlpha(0.48).setScale(0.95, 0.72);
      this.remotePlayerShadows.set(id, rShadow);

      const tex = PixelArtGenerator.ensurePlayerAppearanceTexture(this.textures, {
        gender: peer.gender === 'female' ? 'female' : 'male',
        faceShape: peer.faceShape,
        hairStyle: peer.hairStyle,
        hairColor: peer.hairColor,
        skinTone: peer.skinTone,
        hideBaseSkirt: Boolean(peer.equippedClothing?.pants || peer.equippedClothing?.suit),
        hideBaseBoots: Boolean(peer.equippedClothing?.shoes),
      });
      const sprite = this.add.sprite(x, y + 16, tex, this.getDirectionRowOffset(dir));
      sprite.setOrigin(0.5, 0.90);
      sprite.setScale(CHARACTER_WORLD_SCALE);
      sprite.setDepth((tileX + tileY) * 100 + 52);
      sprite.setInteractive({ useHandCursor: true });

      const toolSprite = this.add.sprite(x, y, 'tool_axe');
      toolSprite.setScale(0.76);
      toolSprite.setDepth((tileX + tileY) * 100 + 54);
      toolSprite.setVisible(false);

      const nameplate = new PlayerNameplateVisual({
        scene: this,
        x,
        y: y - 28,
        name: displayName,
        level: peer.level ?? 1,
        title: peer.equippedTitle,
        isLocal: false,
        depth: 25049,
        interactive: true,
      });
      const nameText = nameplate.textObj;

      const clothingLayers: Partial<Record<ClothingEquipmentSlot, Phaser.GameObjects.Sprite>> = {};
      this.syncOutfitLayerSprites(
        clothingLayers,
        peer.equippedClothing,
        peer.gender === 'female' ? 'female' : 'male',
        sprite
      );
      this.syncLayerTransformsToBase(clothingLayers, sprite, (tileX + tileY) * 100 + 52);

      let hash = 0;
      for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
      entry = {
        sprite,
        toolSprite,
        clothingLayers,
        nameText,
        nameplate,
        animCycle: 0,
        settleMs: 0,
        lastStep: 0,
        phaseOffset: (Math.abs(hash) % 100) * 0.03,
        gatherElapsedMs: 0,
        lastGatherStrike: 0,
        jumpStartedAt: 0,
        jumpDurationMs: JUMP_DURATION_MS,
        slideStartedAt: 0,
        lastSeatedBenchId: null,
      };
      this.remotePlayerSprites.set(id, entry);
    }
    if (peer.interiorHouseId) {
      entry.sprite.setVisible(false);
      entry.toolSprite.setVisible(false);
      entry.nameplate.setVisible(false);
      this.remotePlayerShadows.get(id)?.setVisible(false);
      this.syncLayerTransformsToBase(entry.clothingLayers, entry.sprite, 0);
    }
    return entry;
  }

  private setupNetworkListeners(): void {
    // 1. Remote Player Joined
    this.networkSystem.on('player_joined', (evt) => {
      const { player } = evt.payload;
      const syncedPeer = this.networkSystem.remotePlayers.get(player.playerId) || player;
      const entry = this.getOrCreateRemoteSprite(player.playerId, syncedPeer);
      const baseTex = PixelArtGenerator.ensurePlayerAppearanceTexture(this.textures, {
        gender: syncedPeer.gender === 'female' ? 'female' : 'male',
        faceShape: syncedPeer.faceShape,
        hairStyle: syncedPeer.hairStyle,
        hairColor: syncedPeer.hairColor,
        skinTone: syncedPeer.skinTone,
        hideBaseSkirt: Boolean(syncedPeer.equippedClothing?.pants || syncedPeer.equippedClothing?.suit),
        hideBaseBoots: Boolean(syncedPeer.equippedClothing?.shoes),
      });
      if (entry.sprite.texture.key !== baseTex) {
        const frameIdx =
          typeof entry.sprite.frame?.name === 'number'
            ? entry.sprite.frame.name
            : Number(entry.sprite.frame?.name) || 0;
        entry.sprite.setTexture(baseTex, frameIdx);
      }
      entry.nameplate.update({
        scene: this,
        name: syncedPeer.name || player.playerName || 'ကစားသမား',
        level: syncedPeer.level ?? player.level ?? 1,
        title: syncedPeer.equippedTitle,
      });
      this.syncOutfitLayerSprites(
        entry.clothingLayers,
        syncedPeer.equippedClothing,
        syncedPeer.gender === 'female' ? 'female' : 'male',
        entry.sprite
      );
      this.syncLayerTransformsToBase(
        entry.clothingLayers,
        entry.sprite,
        (syncedPeer.tileX + syncedPeer.tileY) * 100 + 52
      );
      this.spawnFloatingText(player.positionX, player.positionY, `${player.playerName} မြို့ထဲသို့ ဝင်ရောက်လာပါပြီ!`, '#67e8f9');
    });

    // 1B. Remote Player Outfit Changed
    this.networkSystem.on('player_outfit', (evt) => {
      const { playerId, equippedClothing } = evt.payload;
      const entry = this.remotePlayerSprites.get(playerId);
      const peer = this.networkSystem.remotePlayers.get(playerId);
      if (entry && peer) {
        const baseTex = PixelArtGenerator.ensurePlayerAppearanceTexture(this.textures, {
          gender: peer.gender === 'female' ? 'female' : 'male',
          faceShape: peer.faceShape,
          hairStyle: peer.hairStyle,
          hairColor: peer.hairColor,
          skinTone: peer.skinTone,
          hideBaseSkirt: Boolean(equippedClothing?.pants || equippedClothing?.suit),
          hideBaseBoots: Boolean(equippedClothing?.shoes),
        });
        if (entry.sprite.texture.key !== baseTex) {
          const frameIdx =
            typeof entry.sprite.frame?.name === 'number'
              ? entry.sprite.frame.name
              : Number(entry.sprite.frame?.name) || 0;
          entry.sprite.setTexture(baseTex, frameIdx);
        }
        this.syncOutfitLayerSprites(
          entry.clothingLayers,
          equippedClothing,
          peer.gender === 'female' ? 'female' : 'male',
          entry.sprite
        );
        this.syncLayerTransformsToBase(
          entry.clothingLayers,
          entry.sprite,
          (peer.tileX + peer.tileY) * 100 + 52
        );
      }
    });

    // 1C. Authoritative Player Rename Sync
    this.networkSystem.on('player_renamed', (evt) => {
      const { playerId, playerName } = evt.payload || {};
      if (!playerId || typeof playerName !== 'string') return;
      if (playerId === this.networkSystem.localPlayerId) {
        this.playerProfile.name = playerName;
        this.refreshLocalPlayerNameplate();
        return;
      }
      const entry = this.remotePlayerSprites.get(playerId);
      const peer = this.networkSystem.remotePlayers.get(playerId);
      if (entry) {
        entry.nameplate.update({
          scene: this,
          name: playerName,
          level: peer?.level ?? 1,
          title: peer?.equippedTitle,
        });
      }
    });

    // 1C-2. Real-time Prestige Level Sync
    this.networkSystem.on('player_level_updated', (evt) => {
      const { playerId, level, leveledUp } = (evt.payload || {}) as {
        playerId?: string;
        level?: number;
        leveledUp?: boolean;
      };
      if (!playerId || typeof level !== 'number') return;
      if (playerId === this.networkSystem.localPlayerId) {
        this.playerProfile.level = level;
        this.refreshLocalPlayerNameplate();
        return;
      }
      const entry = this.remotePlayerSprites.get(playerId);
      const peer = this.networkSystem.remotePlayers.get(playerId);
      if (entry && peer) {
        entry.nameplate.update({
          scene: this,
          name: peer.name || 'ကစားသမား',
          level,
          title: peer.equippedTitle,
        });
        if (leveledUp && !peer.interiorHouseId && entry.sprite.visible) {
          this.spawnFloatingText(peer.tileX, peer.tileY - 0.6, `⭐ Level ${level}!`, '#fde047');
        }
      }
    });

    // 1D. Remote Player Jump Sync
    this.networkSystem.on('player_jumped', (evt) => {
      const { playerId, durationMs } = evt.payload || {};
      if (!playerId || playerId === this.networkSystem.localPlayerId) return;
      const peer = this.networkSystem.remotePlayers.get(playerId);
      if (!peer) return;
      const entry = this.getOrCreateRemoteSprite(playerId, peer);
      if (peer.seatedBenchId) return;
      entry.jumpStartedAt = Date.now();
      entry.jumpDurationMs =
        typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs > 120
          ? durationMs
          : JUMP_DURATION_MS;
    });

    // 2. Remote Player Left
    this.networkSystem.on('player_left', (evt) => {
      const { playerId } = evt.payload;
      const entry = this.remotePlayerSprites.get(playerId);
      if (entry) {
        for (const layerSprite of Object.values(entry.clothingLayers)) {
          layerSprite?.destroy();
        }
        entry.sprite.destroy();
        entry.toolSprite.destroy();
        entry.nameplate.destroy();
        this.remotePlayerSprites.delete(playerId);
      }
      const shadow = this.remotePlayerShadows.get(playerId);
      if (shadow) {
        shadow.destroy();
        this.remotePlayerShadows.delete(playerId);
      }
    });

    // 3. Shared Resource Harvested
    this.networkSystem.on('resource_harvested', (evt) => {
      const { nodeId, respawnAt, harvestedBy } = evt.payload;
      const node = this.resourceSystem.nodes.find((n) => n.id === nodeId);
      if (node) {
        node.depletedUntil = respawnAt;
        if (node.type === 'tree' || node.type === 'rock') {
          this.mapSystem.setCollision(node.tileX, node.tileY, false);
        }
        this.renderResourceNodes();

        // If another player harvested it, show visual feedback
        if (harvestedBy !== this.networkSystem.localPlayerId) {
          const peer = this.networkSystem.remotePlayers.get(harvestedBy);
          const harvesterName = peer ? peer.name : 'ကစားသမားတစ်ဦး';
          this.spawnFloatingText(node.tileX, node.tileY, `${harvesterName} မှ ရိတ်သိမ်းသွားပါသည်`, '#94a3b8');
        }
      }
    });

    // 3B. Authoritative Server Fishing Catch Result
    this.networkSystem.on('fishing_result', (evt) => {
      const payload = evt.payload as {
        ok: boolean;
        sessionId?: string;
        nodeId: string;
        caught: boolean;
        itemId: 'fish';
        quantity: number;
        respawnAt?: number;
        inventorySlots?: any[];
        reason?: string;
        code?: string;
      };
      if (!payload) return;

      const fs = this.fishingState;
      const targetNode =
        fs?.node && fs.node.id === payload.nodeId
          ? fs.node
          : this.resourceSystem.nodes.find((n) => n.id === payload.nodeId);

      // Ignore stale session callbacks that don't match an active claim
      if (fs && payload.sessionId && fs.sessionId !== payload.sessionId) {
        return;
      }

      this.fishingState = null;
      this.fishingGraphics?.clear();
      this.hadLocalFishingDraw = false;
      this.networkSystem.broadcastActionState(this.playerTileX, this.playerTileY, this.playerDirection, 'idle');
      this.onFishingStateChange?.(null);

      if (Array.isArray(payload.inventorySlots)) {
        this.inventorySystem.replaceSlotsFromServer(payload.inventorySlots);
      }

      if (!payload.ok) {
        SoundSynth.playRustle();
        this.spawnFloatingText(
          targetNode?.tileX ?? this.playerTileX,
          targetNode?.tileY ?? this.playerTileY,
          payload.reason || 'ငါးမျှားခြင်း မအောင်မြင်ပါ',
          '#f87171'
        );
        return;
      }

      if (!payload.caught || payload.quantity <= 0) {
        SoundSynth.playRustle();
        this.spawnFloatingText(
          targetNode?.tileX ?? this.playerTileX,
          targetNode?.tileY ?? this.playerTileY,
          'လွဲသွားပြီ — အစိမ်းရောင်ဇုန်ထဲတွင် ဆွဲတင်မှ ငါး ၃ ကောင်ရမည်',
          '#fbbf24'
        );
        return;
      }

      if (targetNode) {
        targetNode.depletedUntil = payload.respawnAt || Date.now() + 20000;
      }

      let displayCount = payload.quantity;
      if (!Array.isArray(payload.inventorySlots)) {
        const remainingCapacity = this.inventorySystem.getRemainingCapacity('fish');
        const grantCount = Math.min(payload.quantity, remainingCapacity);
        if (grantCount <= 0) {
          SoundSynth.playRustle();
          this.spawnFloatingText(
            this.playerTileX,
            this.playerTileY,
            '🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိပါ',
            '#f87171'
          );
          this.renderResourceNodes();
          return;
        }
        this.inventorySystem.addItem('fish', grantCount);
        displayCount = grantCount;
      }

      SoundSynth.playSuccess();
      const itemDef = ITEMS.fish;
      const nodeName = itemDef ? itemDef.name : 'ငါး';
      this.spawnFloatingText(
        targetNode?.tileX ?? this.playerTileX,
        targetNode?.tileY ?? this.playerTileY,
        `✨ အထူးအမိ! +${displayCount} ${nodeName}`,
        '#4ade80'
      );
      this.renderResourceNodes();
      this.onResourceGathered?.();
      this.onStateChanged?.();
    });

    // 4. Shared Resource Respawned
    this.networkSystem.on('resource_respawned', (evt) => {
      const { nodeId } = evt.payload;
      const node = this.resourceSystem.nodes.find((n) => n.id === nodeId);
      if (node) {
        const blockedTiles = this.getBuildingBlockedTileSet();
        if (!ResourceSystem.isNodeRespawnSafe(node, this.mapSystem, blockedTiles)) {
          return;
        }
        node.depletedUntil = undefined;
        node.currentHealth = node.maxHealth;
        if (node.type === 'tree' || node.type === 'rock') {
          this.mapSystem.setCollision(node.tileX, node.tileY, true);
        }
        this.renderResourceNodes();
      }
    });

    // 5. Shared Building Placed or Moved
    this.networkSystem.on('building_placed', (evt) => {
      const incoming = evt.payload as PlacedBuilding;
      this.pendingPlacements.delete(incoming.id);
      for (const [pendingKey, pendingVal] of this.pendingPlacements.entries()) {
        if (pendingVal.attachedToCornerId === incoming.id) {
          this.pendingPlacements.delete(pendingKey);
        }
      }
      const fp = BuildingSystem.getFootprint(incoming.type);
      const building: PlacedBuilding = {
        ...incoming,
        width: incoming.width || fp.width,
        height: incoming.height || fp.height,
        rotation:
          isFenceBuildingType(incoming.type) || isDecorativePathType(incoming.type)
            ? BuildingSystem.normalizeRotation(incoming.rotation)
            : 0,
        ...(isFenceGateType(incoming.type) ? { isOpen: Boolean(incoming.isOpen) } : {}),
        ...(incoming.type === 'fence_corner_post' && isLampBuildingType(incoming.attachedLampType)
          ? { attachedLampType: incoming.attachedLampType }
          : {}),
      };
      const existingIdx = this.buildingSystem.buildings.findIndex((b) => b.id === building.id);
      if (existingIdx !== -1) {
        const prev = this.buildingSystem.buildings[existingIdx];
        const posOrRotChanged =
          prev.tileX !== building.tileX ||
          prev.tileY !== building.tileY ||
          BuildingSystem.normalizeRotation(prev.rotation) !== BuildingSystem.normalizeRotation(building.rotation) ||
          Boolean(prev.isOpen) !== Boolean(building.isOpen) ||
          prev.attachedLampType !== building.attachedLampType;
        if (posOrRotChanged) {
          for (let dy = 0; dy < prev.height; dy++) {
            for (let dx = 0; dx < prev.width; dx++) {
              this.mapSystem.setCollision(prev.tileX + dx, prev.tileY + dy, false);
            }
          }
          this.buildingSystem.buildings[existingIdx] = {
            ...building,
            storage: prev.storage || building.storage,
          };
          if (BuildingSystem.isBuildingSolid(building)) {
            for (let dy = 0; dy < building.height; dy++) {
              for (let dx = 0; dx < building.width; dx++) {
                this.mapSystem.setCollision(building.tileX + dx, building.tileY + dy, true);
              }
            }
            this.nudgePlayerIfInsideBuilding(building.tileX, building.tileY, building.width, building.height);
          }
          this.renderPlacedBuildings();
        }
      } else {
        this.buildingSystem.buildings.push(building);
        if (BuildingSystem.isBuildingSolid(building)) {
          for (let dy = 0; dy < building.height; dy++) {
            for (let dx = 0; dx < building.width; dx++) {
              this.mapSystem.setCollision(building.tileX + dx, building.tileY + dy, true);
            }
          }
          this.nudgePlayerIfInsideBuilding(building.tileX, building.tileY, building.width, building.height);
        }
        this.renderPlacedBuildings();
        const isMine = this.buildingSystem.isPersonalBuilding(
          building,
          this.networkSystem.localPlayerId || undefined,
          this.playerProfile.name
        );
        if (!isMine) {
          this.spawnFloatingText(building.tileX, building.tileY, `အဆောက်အအုံအသစ် ဆောက်လုပ်ပြီးပါပြီ!`, '#34d399');
        }
      }
    });

    // 5B. Server-authoritative Land Ownership / Building Rejection Rollback
    this.networkSystem.on('build_rejected', (evt) => {
      const { buildingId, reason, message, inventorySlots } = evt.payload || {};
      const pending = buildingId ? this.pendingPlacements.get(buildingId) : undefined;
      if (buildingId) {
        this.pendingPlacements.delete(buildingId);
      }

      if (Array.isArray(inventorySlots)) {
        this.inventorySystem.replaceSlotsFromServer(inventorySlots);
      }

      if (pending) {
        if (pending.attachedToCornerId) {
          const corner = this.buildingSystem.buildings.find((b) => b.id === pending.attachedToCornerId);
          if (corner) {
            delete corner.attachedLampType;
          }
          if (!Array.isArray(inventorySlots)) {
            this.inventorySystem.addItem(pending.building.type, 1);
          }
        } else if (pending.isMove && pending.prevBuilding) {
          const idx = this.buildingSystem.buildings.findIndex((b) => b.id === pending.building.id);
          if (idx !== -1) {
            const cur = this.buildingSystem.buildings[idx];
            for (let dy = 0; dy < cur.height; dy++) {
              for (let dx = 0; dx < cur.width; dx++) {
                this.mapSystem.setCollision(cur.tileX + dx, cur.tileY + dy, false);
              }
            }
            this.buildingSystem.buildings[idx] = { ...pending.prevBuilding };
            if (BuildingSystem.isBuildingSolid(pending.prevBuilding)) {
              for (let dy = 0; dy < pending.prevBuilding.height; dy++) {
                for (let dx = 0; dx < pending.prevBuilding.width; dx++) {
                  this.mapSystem.setCollision(pending.prevBuilding.tileX + dx, pending.prevBuilding.tileY + dy, true);
                }
              }
            }
          }
        } else {
          const idx = this.buildingSystem.buildings.findIndex((b) => b.id === pending.building.id);
          if (idx !== -1) {
            const cur = this.buildingSystem.buildings[idx];
            for (let dy = 0; dy < cur.height; dy++) {
              for (let dx = 0; dx < cur.width; dx++) {
                this.mapSystem.setCollision(cur.tileX + dx, cur.tileY + dy, false);
              }
            }
            this.buildingSystem.buildings.splice(idx, 1);
          }
          if (!Array.isArray(inventorySlots)) {
            if (pending.usedRawFence && isFenceBuildingType(pending.building.type)) {
              const req = getFenceRawMaterialRequirement(pending.building.type);
              if (req.wood > 0) this.inventorySystem.addItem('wood', req.wood);
              if (req.stone > 0) this.inventorySystem.addItem('stone', req.stone);
              if (req.fiber > 0) this.inventorySystem.addItem('fiber', req.fiber);
            } else {
              this.inventorySystem.addItem(pending.building.type, 1);
            }
          }
        }
        this.renderPlacedBuildings();
        this.onStateChanged?.();
      }

      const noticeMsg =
        message ||
        reason ||
        'အဆောက်အအုံ ဆောက်လုပ်/ပြင်ဆင်ခွင့် ငြင်းပယ်ခံရပါသည်';
      SoundSynth.playRustle();
      this.spawnFloatingText(this.playerTileX, this.playerTileY, noticeMsg, '#f87171');
      this.onPlacementNotice?.(noticeMsg, 'error');
      if (this.buildModeType) {
        this.updateBuildPreview(this.selectedPlacementTile.tx, this.selectedPlacementTile.ty);
      }
    });

    // 5C. Lakeside 2-Seater Bench State Sync
    const syncLocalBenchSeat = (benchSeats?: Record<string, [string | null, string | null]>) => {
      if (!this.localSeatedBenchId) return;
      const localId = this.networkSystem.localPlayerId;
      if (!localId) return;
      const pair = benchSeats?.[this.localSeatedBenchId] || this.networkSystem.benchSeats.get(this.localSeatedBenchId);
      if (!pair || (pair[0] !== localId && pair[1] !== localId)) {
        this.standUpFromBench(false);
        this.spawnFloatingText(this.playerTileX, this.playerTileY, 'ထိုင်ခုံနေရာ ပြည့်သွားပါပြီ', '#fbbf24');
      } else {
        this.localSeatedSeatIndex = pair[0] === localId ? 0 : 1;
      }
    };
    this.networkSystem.on('bench_state', (evt) => {
      syncLocalBenchSeat(evt.payload?.benchSeats);
    });

    // 5D. Modular Fence Gate Toggle Sync & Server Bench/Action Errors
    this.networkSystem.on('gate_toggled', (evt) => {
      const { buildingId, isOpen } = evt.payload || {};
      if (!buildingId) return;
      const target = this.buildingSystem.buildings.find((b) => b.id === buildingId);
      if (!target || !isFenceGateType(target.type)) return;
      if (Boolean(target.isOpen) !== Boolean(isOpen)) {
        this.buildingSystem.toggleGate(buildingId, this.mapSystem, Boolean(isOpen));
        this.renderPlacedBuildings();
      }
    });

    this.networkSystem.on('server_error', (evt) => {
      const payload = evt.payload as { code?: string; message?: string };
      if (!payload) return;
      if (payload.code === 'BENCH_FULL') {
        this.standUpFromBench(false);
        const msg = payload.message || 'ဤထိုင်ခုံ ၂ နေရာစလုံး ပြည့်နေပါပြီ';
        SoundSynth.playRustle();
        this.spawnFloatingText(this.playerTileX, this.playerTileY, msg, '#fbbf24');
        this.onPlacementNotice?.(msg, 'warning');
      }
    });

    // 6. Shared Building Dismantled
    this.networkSystem.on('building_dismantled', (evt) => {
      const { buildingId } = evt.payload;
      this.pendingDismantles.delete(buildingId);
      if (this.localSeatedBenchId === buildingId) {
        this.standUpFromBench(false);
      }
      const idx = this.buildingSystem.buildings.findIndex((b) => b.id === buildingId);
      if (idx !== -1) {
        const b = this.buildingSystem.buildings[idx];
        for (let dy = 0; dy < b.height; dy++) {
          for (let dx = 0; dx < b.width; dx++) {
            this.mapSystem.setCollision(b.tileX + dx, b.tileY + dy, false);
          }
        }
        this.buildingSystem.buildings.splice(idx, 1);
        this.renderPlacedBuildings();
      }
    });

    // 6B. Server-authoritative Dismantle Rejection Rollback
    this.networkSystem.on('dismantle_rejected', (evt) => {
      const { buildingId, building, code, message, inventorySlots } = evt.payload || {};
      const pending = buildingId ? this.pendingDismantles.get(buildingId) : undefined;
      if (buildingId) {
        this.pendingDismantles.delete(buildingId);
      }

      if (Array.isArray(inventorySlots)) {
        this.inventorySystem.replaceSlotsFromServer(inventorySlots);
      }

      const restoreSource = code === 'NOT_FOUND' ? undefined : pending || building;
      if (restoreSource) {
        const fp = BuildingSystem.getFootprint(restoreSource.type);
        const restored: PlacedBuilding = {
          ...restoreSource,
          width: restoreSource.width || fp.width,
          height: restoreSource.height || fp.height,
          rotation:
            isFenceBuildingType(restoreSource.type) || isDecorativePathType(restoreSource.type)
              ? BuildingSystem.normalizeRotation(restoreSource.rotation)
              : 0,
          ...(isFenceGateType(restoreSource.type) ? { isOpen: Boolean(restoreSource.isOpen) } : {}),
          ...(restoreSource.type === 'fence_corner_post' && isLampBuildingType(restoreSource.attachedLampType)
            ? { attachedLampType: restoreSource.attachedLampType }
            : {}),
        };
        if (!this.buildingSystem.buildings.some((b) => b.id === restored.id)) {
          this.buildingSystem.buildings.push(restored);
          if (BuildingSystem.isBuildingSolid(restored)) {
            for (let dy = 0; dy < restored.height; dy++) {
              for (let dx = 0; dx < restored.width; dx++) {
                this.mapSystem.setCollision(restored.tileX + dx, restored.tileY + dy, true);
              }
            }
          }
        }
        if (pending && !Array.isArray(inventorySlots)) {
          this.inventorySystem.removeItem(restored.type, 1);
          if (restored.type === 'fence_corner_post' && isLampBuildingType(restored.attachedLampType)) {
            this.inventorySystem.removeItem(restored.attachedLampType, 1);
          }
        }
        this.renderPlacedBuildings();
        this.onStateChanged?.();
      }

      const noticeMsg = message || 'ဤအဆောက်အအုံကို ဖျက်သိမ်းခွင့်မရှိပါ';
      SoundSynth.playRustle();
      this.spawnFloatingText(this.playerTileX, this.playerTileY, noticeMsg, '#f87171');
      this.onPlacementNotice?.(noticeMsg, 'error');
    });

    // 6C. Live Farming Plot & Homestead Land Parcel Ownership Sync
    this.networkSystem.on('farm_plot_updated', (evt) => {
      const nextOwners = evt.payload?.farmPlotOwners || this.networkSystem.farmPlotOwners || {};
      this.buildingSystem.setFarmPlotOwners(nextOwners);
      this.renderFarmPlotOwnershipOverlays();
      if (this.buildModeType) {
        this.redrawBuildableZoneGraphics();
        this.updateBuildPreview(this.selectedPlacementTile.tx, this.selectedPlacementTile.ty);
      }
    });

    this.networkSystem.on('land_parcels_updated', (evt) => {
      const nextParcels = evt.payload?.landParcels || this.networkSystem.landParcels || {};
      this.buildingSystem.setLandParcels(nextParcels);
      this.renderLandParcelOwnershipOverlays();
      if (this.buildModeType) {
        this.redrawBuildableZoneGraphics();
        this.updateBuildPreview(this.selectedPlacementTile.tx, this.selectedPlacementTile.ty);
      }
    });

    this.networkSystem.on('land_parcel_purchase_result', (evt) => {
      if (evt.payload?.ok) {
        this.buildingSystem.setLandParcels(this.networkSystem.landParcels);
        this.renderLandParcelOwnershipOverlays();
        if (this.buildModeType) {
          this.redrawBuildableZoneGraphics();
          this.updateBuildPreview(this.selectedPlacementTile.tx, this.selectedPlacementTile.ty);
        }
      }
    });

    this.networkSystem.on('ranch_plots_updated', () => {
      this.renderRanchPlotOwnershipOverlays();
    });

    this.networkSystem.on('ranch_plot_purchase_result', (evt) => {
      if (evt.payload?.ok) {
        this.renderRanchPlotOwnershipOverlays();
      }
    });

    this.networkSystem.on('ranch_buildings_updated', () => {
      this.syncRanchBuildings();
    });

    this.networkSystem.on('ranch_building_result', (evt) => {
      if (evt.payload?.ok) {
        this.syncRanchBuildings();
      }
    });

    this.networkSystem.on('ranch_animals_updated', () => {
      this.syncRanchBuildings();
      this.syncRanchAnimalMotionStates();
    });

    this.networkSystem.on('ranch_animal_assign_result', (evt) => {
      if (evt.payload?.ok) {
        this.syncRanchBuildings();
        this.syncRanchAnimalMotionStates();
      }
    });

    this.networkSystem.on('ranch_animals_motion', () => {
      this.syncRanchAnimalMotionStates();
    });

    const applyRoomState = (state: any) => {
      if (!state) return;
      if (state.worldClock) {
        this.atmosphereSystem?.syncServerClock(state.worldClock as WorldClockSnapshot);
      }
      if (state.farmPlotOwners) {
        this.buildingSystem.setFarmPlotOwners(state.farmPlotOwners);
        this.renderFarmPlotOwnershipOverlays();
      } else if (state.farmPlotWaterState) {
        this.renderFarmPlotOwnershipOverlays();
      }
      if (state.landParcels) {
        this.buildingSystem.setLandParcels(state.landParcels);
        this.renderLandParcelOwnershipOverlays();
      }
      if (state.ranchPlots) {
        this.renderRanchPlotOwnershipOverlays();
      }
      if (state.ranchBuildings) {
        this.syncRanchBuildings();
      }
      if (state.ranchAnimalStates || state.ranchAnimals) {
        this.syncRanchAnimalMotionStates();
      }
      if (Array.isArray(state.wildlife)) {
        this.syncServerWildlifeStates(state.wildlife as WildlifeStateSnapshot[]);
      }
      if (Array.isArray(state.nightMushrooms)) {
        this.syncNightMushroomStates(state.nightMushrooms as NightMushroomNodeSnapshot[]);
      }
      if (state.farmCropTiles) {
        this.syncFarmCropTiles(state.farmCropTiles as FarmCropTilesMap);
      }
      this.updateNearbyWaterPrompt();
      if (state.benchSeats) {
        syncLocalBenchSeat(state.benchSeats);
      }
      if (state.depletedResources) {
        let changedRes = false;
        for (const [nodeId, respawnAt] of Object.entries(state.depletedResources)) {
          const node = this.resourceSystem.nodes.find((n) => n.id === nodeId);
          if (node && node.depletedUntil !== (respawnAt as number)) {
            node.depletedUntil = respawnAt as number;
            if (node.type === 'tree' || node.type === 'rock') {
              this.mapSystem.setCollision(node.tileX, node.tileY, false);
            }
            changedRes = true;
          }
        }
        if (changedRes) {
          this.renderResourceNodes();
        }
      }

      if (state.placedBuildings) {
        let changedBld = false;
        let hydratedMineFromServer = false;
        for (const rawB of state.placedBuildings) {
          const fp = BuildingSystem.getFootprint(rawB.type);
          const b: PlacedBuilding = {
            ...rawB,
            width: rawB.width || fp.width,
            height: rawB.height || fp.height,
            rotation:
              isFenceBuildingType(rawB.type) || isDecorativePathType(rawB.type)
                ? BuildingSystem.normalizeRotation(rawB.rotation)
                : 0,
            ...(isFenceGateType(rawB.type) ? { isOpen: Boolean(rawB.isOpen) } : {}),
            ...(rawB.type === 'fence_corner_post' && isLampBuildingType(rawB.attachedLampType)
              ? { attachedLampType: rawB.attachedLampType }
              : {}),
          };
          const existingBox = this.buildingSystem.buildings.find((existing) => existing.id === b.id);
          if (!existingBox) {
            this.buildingSystem.buildings.push(b);
            if (BuildingSystem.isBuildingSolid(b)) {
              for (let dy = 0; dy < b.height; dy++) {
                for (let dx = 0; dx < b.width; dx++) {
                  this.mapSystem.setCollision(b.tileX + dx, b.tileY + dy, true);
                }
              }
              this.nudgePlayerIfInsideBuilding(b.tileX, b.tileY, b.width, b.height);
            }
            if (
              this.buildingSystem.isPersonalBuilding(
                b,
                this.networkSystem.localPlayerId || undefined,
                this.playerProfile.name
              )
            ) {
              hydratedMineFromServer = true;
            }
            changedBld = true;
          } else {
            if (existingBox.type === 'storage_box' && Array.isArray(rawB.storage)) {
              existingBox.storage = rawB.storage.map((s: any) => ({ item: s.item, quantity: s.quantity }));
            }
            if (existingBox.attachedLampType !== b.attachedLampType) {
              existingBox.attachedLampType = b.attachedLampType;
              changedBld = true;
            }
            if (isFenceGateType(existingBox.type) && Boolean(existingBox.isOpen) !== Boolean(b.isOpen)) {
              existingBox.isOpen = Boolean(b.isOpen);
              const solid = BuildingSystem.isBuildingSolid(existingBox);
              for (let dy = 0; dy < existingBox.height; dy++) {
                for (let dx = 0; dx < existingBox.width; dx++) {
                  this.mapSystem.setCollision(existingBox.tileX + dx, existingBox.tileY + dy, solid);
                }
              }
              changedBld = true;
            }
          }
        }
        if (changedBld) {
          this.renderPlacedBuildings();
          if (hydratedMineFromServer) {
            this.onStateChanged?.();
          }
        }
      }

      // Sync remote player sprites & outfits on room hydration
      for (const [pid, peer] of this.networkSystem.remotePlayers) {
        const entry = this.getOrCreateRemoteSprite(pid, peer);
        this.syncOutfitLayerSprites(
          entry.clothingLayers,
          peer.equippedClothing,
          peer.gender === 'female' ? 'female' : 'male',
          entry.sprite
        );
        this.syncLayerTransformsToBase(
          entry.clothingLayers,
          entry.sprite,
          (peer.tileX + peer.tileY) * 100 + 52
        );
      }
    };

    // 6D. Step 60 Authoritative World Clock, Wildlife, Night Mushrooms & Farm Moisture Sync
    this.networkSystem.on('world_clock', (evt) => {
      if (evt.payload) {
        this.atmosphereSystem?.syncServerClock(evt.payload as WorldClockSnapshot);
      }
    });

    this.networkSystem.on('wildlife_sync', (evt) => {
      const list = evt.payload?.wildlife;
      if (Array.isArray(list)) {
        this.syncServerWildlifeStates(list as WildlifeStateSnapshot[]);
      }
    });

    this.networkSystem.on('wildlife_attack_result', (evt) => {
      const res = evt.payload;
      if (!res) return;
      if (res.updated) {
        this.syncServerWildlifeStates([res.updated as WildlifeStateSnapshot], true);
      }
      if (!res.ok) {
        if (res.code !== 'ATTACK_COOLDOWN' && res.reason) {
          SoundSynth.playRustle();
          this.spawnFloatingText(this.playerTileX, this.playerTileY, res.reason, '#fbbf24');
        }
        return;
      }

      const targetVis = this.serverWildlifeVisuals.get(res.wildlifeId);
      const fxTileX = res.updated?.tileX ?? targetVis?.state.tileX ?? this.playerTileX;
      const fxTileY = res.updated?.tileY ?? targetVis?.state.tileY ?? this.playerTileY;

      SoundSynth.playWildlifeHit(Boolean(res.resisted));
      this.spawnToolImpactEffects(fxTileX, fxTileY, this.localCombatTool);

      if (res.resisted && res.warning) {
        this.spawnFloatingText(fxTileX, fxTileY, res.warning, '#fbbf24');
        this.onPlacementNotice?.(res.warning, 'warning');
      } else if (res.killed) {
        SoundSynth.playSuccess();
        const dropDef = res.dropItem ? ITEMS[res.dropItem as ItemId] : undefined;
        const dropLabel = dropDef ? dropDef.name : res.dropItem || 'ပစ္စည်း';
        this.spawnFloatingText(
          fxTileX,
          fxTileY,
          `✨ +${res.dropQty ?? 1} ${dropLabel}`,
          '#4ade80'
        );
        this.onResourceGathered?.();
        this.onStateChanged?.();
      } else if (res.damage > 0) {
        this.spawnFloatingText(fxTileX, fxTileY, `-${res.damage} HP`, '#fde047');
      }
    });

    this.networkSystem.on('mushroom_sync', (evt) => {
      const list = evt.payload?.nightMushrooms;
      if (Array.isArray(list)) {
        this.syncNightMushroomStates(list as NightMushroomNodeSnapshot[]);
      }
    });

    this.networkSystem.on('mushroom_gather_result', (evt) => {
      const res = evt.payload;
      if (!res) return;
      if (res.node) {
        this.syncNightMushroomStates([res.node as NightMushroomNodeSnapshot], true);
      }
      if (res.ok) {
        SoundSynth.playSuccess();
        const itemDef = res.itemId ? ITEMS[res.itemId as ItemId] : undefined;
        const name = itemDef ? itemDef.name : 'ညမှိုထူး';
        this.spawnFloatingText(
          res.node?.tileX ?? this.playerTileX,
          res.node?.tileY ?? this.playerTileY,
          `🍄 +${res.quantity ?? 1} ${name}`,
          '#c084fc'
        );
        this.onResourceGathered?.();
        this.onStateChanged?.();
      } else if (res.reason) {
        SoundSynth.playRustle();
        this.spawnFloatingText(this.playerTileX, this.playerTileY, res.reason, '#fbbf24');
      }
    });

    this.networkSystem.on('farm_water_sync', () => {
      this.renderFarmPlotOwnershipOverlays();
      this.updateNearbyWaterPrompt();
    });

    this.networkSystem.on('farm_water_result', (evt) => {
      this.renderFarmPlotOwnershipOverlays();
      this.updateNearbyWaterPrompt();
      const res = evt.payload;
      if (!res) return;
      if (res.ok) {
        SoundSynth.playWater();
        this.spawnFloatingText(
          this.playerTileX,
          this.playerTileY,
          '💧 စိုက်ပျိုးမြေကွက်ကို ရေလောင်းပြီးပါပြီ',
          '#38bdf8'
        );
      } else if (res.reason) {
        SoundSynth.playRustle();
        this.spawnFloatingText(this.playerTileX, this.playerTileY, res.reason, '#fbbf24');
      }
    });

    this.networkSystem.on('farm_crops_sync', (evt) => {
      if (evt.payload?.farmCropTiles) {
        this.syncFarmCropTiles(evt.payload.farmCropTiles as FarmCropTilesMap);
      }
    });

    this.networkSystem.on('crop_action_result', (evt) => {
      if (evt.payload?.farmCropTiles) {
        this.syncFarmCropTiles(evt.payload.farmCropTiles as FarmCropTilesMap);
      }
    });

    this.networkSystem.on('well_fetch_result', (evt) => {
      const units = evt?.payload?.waterUnits ?? this.networkSystem.playerWaterUnits ?? 0;
      if (evt?.payload?.ok && units > 0) {
        this.waterBucketState = transitionBucketOnWellFetch(units, this.time?.now ?? Date.now());
      } else if (units <= 0) {
        this.stowWaterBucket();
      }
      this.updateNearbyWaterPrompt();
      if (this.selectiveWateringActive) {
        this.redrawSelectiveWateringOverlay();
        this.emitSelectiveWateringState();
      }
    });

    this.networkSystem.on('water_batch_result', (evt) => {
      if (evt.payload?.farmCropTiles) {
        this.syncFarmCropTiles(evt.payload.farmCropTiles as FarmCropTilesMap);
      }
      if (evt.payload?.ok && !this.selectiveWateringActive) {
        this.waterBucketState = transitionBucketOnWateringComplete(
          this.networkSystem.playerWaterUnits,
          this.time?.now ?? Date.now()
        );
      }
      this.updateNearbyWaterPrompt();
    });

    this.networkSystem.on('status_changed', (evt) => {
      const st = evt?.payload?.status;
      if (st === 'disconnected' || st === 'auth_error' || st === 'room_full') {
        this.stowWaterBucket();
      }
    });

    // 7. Full Room State Hydration
    this.networkSystem.on('room_state', (evt) => {
      applyRoomState(evt.payload);
    });
    if (this.networkSystem.lastRoomState) {
      applyRoomState(this.networkSystem.lastRoomState);
    }
    if (this.networkSystem.worldClock) {
      this.atmosphereSystem?.syncServerClock(this.networkSystem.worldClock);
    }
    if (this.networkSystem.wildlifeStates.length > 0) {
      this.syncServerWildlifeStates(this.networkSystem.wildlifeStates);
    }
    if (this.networkSystem.nightMushrooms.length > 0) {
      this.syncNightMushroomStates(this.networkSystem.nightMushrooms);
    }
    if (Object.keys(this.networkSystem.farmCropTiles || {}).length > 0) {
      this.syncFarmCropTiles(this.networkSystem.farmCropTiles);
    }
    if (Object.keys(this.networkSystem.landParcels || {}).length > 0) {
      this.buildingSystem.setLandParcels(this.networkSystem.landParcels);
      this.renderLandParcelOwnershipOverlays();
    }
  }

  private setupControls(): void {
    if (this.input.keyboard) {
      this.input.keyboard.disableGlobalCapture();
      this.cursors = this.input.keyboard.createCursorKeys();
      // Pass enableCapture = false so Phaser NEVER preventDefault()s characters typed into DOM <input>/<textarea>
      this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W, false);
      this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A, false);
      this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S, false);
      this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D, false);
      this.keyE = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E, false);
      this.keyF = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F, false);
      this.keyI = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.I, false);
      this.keyB = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.B, false);
      this.keyC = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.C, false);
      this.keyM = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M, false);
      this.keyR = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R, false);
      this.keyEnter = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER, false);
      this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE, false);
      this.input.keyboard.clearCaptures();
      this.syncKeyboardInputEnabled();

      if (typeof window !== 'undefined') {
        if (this.domFocusInListener) window.removeEventListener('focusin', this.domFocusInListener);
        if (this.domFocusOutListener) window.removeEventListener('focusout', this.domFocusOutListener);
        this.domFocusInListener = () => this.syncKeyboardInputEnabled();
        this.domFocusOutListener = () => this.syncKeyboardInputEnabled();
        window.addEventListener('focusin', this.domFocusInListener);
        window.addEventListener('focusout', this.domFocusOutListener);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
          if (this.domFocusInListener) window.removeEventListener('focusin', this.domFocusInListener);
          if (this.domFocusOutListener) window.removeEventListener('focusout', this.domFocusOutListener);
          this.domFocusInListener = undefined;
          this.domFocusOutListener = undefined;
        });
      }

      // E: Interact / Gather
      this.keyE.on('down', () => {
        if (this.isShortcutBlocked()) return;
        this.triggerInteraction();
      });

      // F: Open Food & Cooking
      this.keyF.on('down', () => {
        if (this.isShortcutBlocked()) return;
        if (this.onOpenUIModal) this.onOpenUIModal('food');
      });

      // I: Open Inventory
      this.keyI.on('down', () => {
        if (this.isShortcutBlocked()) return;
        if (this.onOpenUIModal) this.onOpenUIModal('inventory');
      });

      // B: Toggle Build & Craft Menu
      this.keyB.on('down', () => {
        if (this.isShortcutBlocked()) return;
        if (this.onOpenUIModal) this.onOpenUIModal('building');
      });

      // C: Open Building & Crafting
      this.keyC.on('down', () => {
        if (this.isShortcutBlocked()) return;
        if (this.onOpenUIModal) this.onOpenUIModal('building');
      });

      // M: Open Map
      this.keyM.on('down', () => {
        if (this.isShortcutBlocked()) return;
        if (this.onOpenUIModal) this.onOpenUIModal('map');
      });

      // R: Rotate modular fence/gate/post/path preview
      this.keyR.on('down', () => {
        if (this.isShortcutBlocked()) return;
        if (
          this.buildModeType &&
          (isFenceBuildingType(this.buildModeType) || isDecorativePathType(this.buildModeType))
        ) {
          this.rotateBuildPreview();
        }
      });

      // Enter: Confirm building placement when build mode active
      this.keyEnter.on('down', () => {
        if (this.isShortcutBlocked()) return;
        if (this.buildModeType) {
          this.confirmPlacementFromUI();
        }
      });

      // Space: Standalone Jump action (independent of [E] interact)
      this.keySpace.on('down', (_key: Phaser.Input.Keyboard.Key, evt?: KeyboardEvent) => {
        if (evt?.repeat) return;
        if (this.isShortcutBlocked()) return;
        this.triggerJump();
      });

      // Keyboard Zoom shortcuts: + / = (zoom in), - / _ (zoom out), 0 (reset zoom)
      this.input.keyboard.on('keydown', (evt: KeyboardEvent) => {
        if (this.isShortcutBlocked()) return;
        if (evt.key === '=' || evt.key === '+') {
          this.adjustZoom(WorldScene.ZOOM_STEP);
        } else if (evt.key === '-' || evt.key === '_') {
          this.adjustZoom(-WorldScene.ZOOM_STEP);
        } else if (evt.key === '0') {
          this.resetZoom();
        }
      });

      // ESC: Cancel Build Mode, Seed Planting Mode, or active Fishing if active
      this.input.keyboard.on('keydown-ESC', () => {
        if (this.isShortcutBlocked()) return;
        if (this.fishingState) {
          this.cancelFishing(false);
        } else if (this.activeSeedItemId) {
          this.setPlantingSeed(null);
        } else if (this.buildModeType) {
          this.setBuildMode(null);
        }
      });
    }

    // Support two-finger pinch zoom cleanly on mobile touchscreens
    this.input.addPointer(1);

    // Desktop mouse wheel zoom smoothly around camera center
    this.input.on(
      'wheel',
      (_pointer: Phaser.Input.Pointer, _currentlyOver: Phaser.GameObjects.GameObject[], _dx: number, deltaY: number) => {
        if (this.isUiOverlayOpen) return;
        if (Math.abs(deltaY) < 0.5) return;
        this.adjustZoom(deltaY < 0 ? WorldScene.ZOOM_STEP : -WorldScene.ZOOM_STEP);
      }
    );

    // Pointer click/tap for mouse movement, remote player inspection, or building preview pinning
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isUiOverlayOpen) return;
      const p1 = this.input.pointer1;
      const p2 = this.input.pointer2;
      if (p1.isDown && p2.isDown) {
        this.isPinching = true;
        this.pendingRemotePlayerTap = null;
        this.pinchStartDist = Math.max(12, Math.hypot(p1.x - p2.x, p1.y - p2.y));
        this.pinchStartZoom = this.camTargetZoom;
        this.pinchCooldownUntil = Date.now() + 240;
        return;
      }
      if (this.isPinching || Date.now() < this.pinchCooldownUntil) return;

      const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const { tx, ty } = MapSystem.worldToTile(worldPoint.x, worldPoint.y);

      if (!this.buildModeType && !this.activeSeedItemId) {
        const hitRemoteId = this.findRemotePlayerHitAtWorldPoint(worldPoint.x, worldPoint.y);
        if (hitRemoteId) {
          this.pendingRemotePlayerTap = { id: hitRemoteId, downX: pointer.x, downY: pointer.y };
          return;
        }
      }
      this.pendingRemotePlayerTap = null;

      if (this.selectiveWateringActive) {
        if (Date.now() < this.placementCooldown) return;
        this.handleSelectiveWaterTileClick(tx, ty);
        return;
      }

      if (this.buildModeType) {
        const downRes = handleBuildModePointerDown(this.buildInputState, {
          buildModeActive: true,
          isUiOverlayOpen: this.isUiOverlayOpen,
          isPinching: this.isPinching,
          nowMs: Date.now(),
          placementCooldownUntil: this.placementCooldown,
          tx,
          ty,
          screenX: pointer.x,
          screenY: pointer.y,
        });
        this.buildInputState = downRes.nextState;
        this.isPlacementPinned = downRes.nextState.isPlacementPinned;
        this.selectedPlacementTile = { ...downRes.nextState.selectedTile };
        if (downRes.shouldUpdatePreview) {
          this.updateBuildPreview(downRes.nextState.selectedTile.tx, downRes.nextState.selectedTile.ty);
        }
        return;
      } else if (this.activeSeedItemId) {
        if (Date.now() < this.placementCooldown) return;
        this.seedTargetTile = { tx, ty };
        this.updateSeedPreview(tx, ty);
        const plantDist = Math.hypot(this.playerTileX - tx, this.playerTileY - ty);
        if (plantDist <= 3.5) {
          void this.attemptPlantSeed(tx, ty);
        } else {
          this.walkTowardsTile(tx, ty);
        }
      } else {
        // Check exact tile footprint first (non-path structures prioritized over path tiles),
        // then fall back to isometric sprite visual bounds so tall flower pots, lamps, bushes, and benches tap cleanly.
        const exactMatches = this.buildingSystem.buildings.filter(
          (b) => tx >= b.tileX && tx < b.tileX + b.width && ty >= b.tileY && ty < b.tileY + b.height
        );
        let clickedBuilding: PlacedBuilding | undefined =
          exactMatches.find((b) => !isDecorativePathType(b.type)) || exactMatches[0];

        if (!clickedBuilding) {
          let bestVisualDepth = -Infinity;
          for (const b of this.buildingSystem.buildings) {
            if (isDecorativePathType(b.type)) continue;
            const spr = this.buildingSprites.get(b.id);
            if (!spr || !spr.visible) continue;
            const sw = spr.displayWidth || spr.width || 32;
            const sh = spr.displayHeight || spr.height || 32;
            const left = spr.x - sw * spr.originX - 4;
            const right = left + sw + 8;
            const top = spr.y - sh * spr.originY - 4;
            const bottom = spr.y + 4;
            if (worldPoint.x >= left && worldPoint.x <= right && worldPoint.y >= top && worldPoint.y <= bottom) {
              if (spr.depth > bestVisualDepth) {
                bestVisualDepth = spr.depth;
                clickedBuilding = b;
              }
            }
          }
        }

        if (clickedBuilding) {
          const isPathTile = isDecorativePathType(clickedBuilding.type);
          const isForceManageGesture =
            pointer.rightButtonDown() ||
            Boolean((pointer.event as MouseEvent | undefined)?.shiftKey);
          const isExplicitManageGesture =
            isForceManageGesture ||
            Math.hypot(this.playerTileX - clickedBuilding.tileX, this.playerTileY - clickedBuilding.tileY) <= 1.38;

          // For walkable decorative paths, left-click ahead lets the player walk naturally along the path;
          // right-click, Shift+click, or tapping right beside/under your feet opens Move / Rotate / Dismantle.
          if (!isPathTile || isExplicitManageGesture) {
            const dist = Math.hypot(
              this.playerTileX - (clickedBuilding.tileX + clickedBuilding.width / 2),
              this.playerTileY - (clickedBuilding.tileY + clickedBuilding.height / 2)
            );
            if (dist <= 3.5) {
              const isOwner = this.buildingSystem.isPersonalBuilding(
                clickedBuilding,
                this.networkSystem.localPlayerId || undefined,
                this.playerProfile.name
              );
              if (clickedBuilding.type === 'wooden_mailbox' && !(isOwner && isForceManageGesture)) {
                SoundSynth.playSuccess();
                this.onOpenMailbox?.(clickedBuilding);
                return;
              }
              if (!isOwner) {
                this.spawnFloatingText(
                  clickedBuilding.tileX,
                  clickedBuilding.tileY,
                  `${clickedBuilding.placedBy || 'အခြားကစားသမား'} ၏ အဆောက်အအုံ`,
                  '#94a3b8'
                );
                return;
              }
              if (this.onSelectPlacedBuilding) {
                this.onSelectPlacedBuilding(clickedBuilding);
                return;
              }
            } else {
              // Player is distant: walk towards building
              this.walkTowardsTile(clickedBuilding.tileX, clickedBuilding.tileY);
              return;
            }
          }
        }

        // Check if player clicked directly on a planted crop tile BEFORE opening plot signboard modal
        const clickedCrop = this.cropTileVisuals.get(`${tx},${ty}`)?.state || this.networkSystem.farmCropTiles[`${tx},${ty}`];
        if (clickedCrop) {
          const cropDist = Math.hypot(this.playerTileX - tx, this.playerTileY - ty);
          if (cropDist <= 2.35) {
            const effectiveUid = this.networkSystem.localPlayerId || this.playerProfile.name;
            const plot = getFarmPlotAtTile(tx, ty);
            const plotOwner = plot ? this.buildingSystem.farmPlotOwners[plot.id] : undefined;
            const isOwner = Boolean(
              effectiveUid && (plotOwner ? plotOwner.ownerId === effectiveUid : clickedCrop.ownerId === effectiveUid)
            );
            const canCooperativeWater = Boolean(
              !isOwner && plotOwner && clickedCrop.stage < 4 && !clickedCrop.wateredToday
            );
            const spec = getCropById(clickedCrop.cropId);
            if (isOwner && clickedCrop.stage >= 4) {
              void this.triggerCropHarvest(clickedCrop);
            } else if ((isOwner || canCooperativeWater) && clickedCrop.stage < 4 && !clickedCrop.wateredToday) {
              void this.triggerCropWater(clickedCrop);
            } else if (spec) {
              const pct = Math.round((clickedCrop.growthProgressRatio || 0) * 100);
              const stageTxt = CROP_GROWTH_STAGE_LABELS_MY[clickedCrop.stage] || '';
              const waterBadge = clickedCrop.wateredToday ? ' • 💧 ရေလောင်းပြီး' : ' • ☀️ ရေလိုအပ်';
              SoundSynth.playRustle();
              this.spawnFloatingText(
                tx,
                ty,
                `${spec.cropIcon} ${spec.nameMy} (${pct}%)${clickedCrop.stage < 4 ? waterBadge : ''}`,
                clickedCrop.stage >= 4 ? '#fde047' : clickedCrop.wateredToday ? '#7dd3fc' : '#fde68a'
              );
              if (stageTxt && !isOwner) {
                this.onPlacementNotice?.(`${spec.nameMy} — ${stageTxt}`, 'info');
              }
            }
            return;
          }
          this.walkTowardsTile(tx, ty);
          return;
        }

        // Check if player clicked on a Farming District Plot or its Entrance Signboard
        const clickedFarmPlot =
          getFarmPlotAtTile(tx, ty) ||
          FARM_PLOTS.find((p) => p.signTile && p.signTile.x === tx && p.signTile.y === ty);
        if (clickedFarmPlot) {
          const clampedX = Math.max(clickedFarmPlot.bounds.minX, Math.min(clickedFarmPlot.bounds.maxX, this.playerTileX));
          const clampedY = Math.max(clickedFarmPlot.bounds.minY, Math.min(clickedFarmPlot.bounds.maxY, this.playerTileY));
          const borderDist = Math.hypot(this.playerTileX - clampedX, this.playerTileY - clampedY);
          if (borderDist <= 3.5 && this.onSelectFarmPlot) {
            SoundSynth.playRustle();
            this.onSelectFarmPlot(clickedFarmPlot);
            return;
          }
          this.walkTowardsTile(tx, ty);
          return;
        }

        // Check if player clicked on an unowned Homestead Land Parcel Corner Signboard
        const clickedLandParcel = HOMESTEAD_PARCELS.find(
          (p) =>
            p.signTile.x === tx &&
            p.signTile.y === ty &&
            !this.buildingSystem?.landParcels?.[p.id]
        );
        if (clickedLandParcel) {
          const signDist = Math.hypot(
            this.playerTileX - clickedLandParcel.signTile.x,
            this.playerTileY - clickedLandParcel.signTile.y
          );
          if (signDist <= 3.5 && this.onSelectLandParcel) {
            SoundSynth.playRustle();
            this.onSelectLandParcel(clickedLandParcel);
            return;
          }
          this.walkTowardsTile(tx, ty);
          return;
        }

        // Step 86: Check if player clicked on a Northern Ranch Plot wooden signboard (available or owned)
        const clickedRanchPlot = RANCH_PLOTS.find(
          (p) => Math.hypot(p.signTile.x - tx, p.signTile.y - ty) <= 1.05
        );
        if (clickedRanchPlot) {
          const signDist = Math.hypot(
            this.playerTileX - clickedRanchPlot.signTile.x,
            this.playerTileY - clickedRanchPlot.signTile.y
          );
          if (signDist <= 4.0 && this.onSelectRanchPlot) {
            SoundSynth.playRustle();
            this.onSelectRanchPlot(clickedRanchPlot);
            return;
          }
          this.walkTowardsTile(clickedRanchPlot.signTile.x, clickedRanchPlot.signTile.y);
          return;
        }

        // Step 87: Check if player clicked on one of the 3 Livestock Merchants in Northern Ranch Zone
        const clickedMerchant = LIVESTOCK_MERCHANTS.find(
          (m) => Math.hypot(m.tileX - tx, m.tileY - ty) <= 1.25
        );
        if (clickedMerchant) {
          const mDist = Math.hypot(
            this.playerTileX - clickedMerchant.tileX,
            this.playerTileY - clickedMerchant.tileY
          );
          if (mDist <= 3.8 && this.onSelectLivestockMerchant) {
            SoundSynth.playRustle();
            this.onSelectLivestockMerchant(clickedMerchant);
            return;
          }
          this.walkTowardsTile(clickedMerchant.tileX, clickedMerchant.tileY + 1);
          return;
        }

        // Step 88: Check if player clicked on a Ranch Building (Chicken Coop / Cow Barn / Pig Pen)
        const clickedRanchBuilding = Array.from(this.ranchBuildingVisuals.values()).find(({ record }) => {
          const cx = record.tileX + record.width * 0.5;
          const cy = record.tileY + record.height * 0.5;
          return (
            tx >= record.tileX - 0.6 &&
            tx <= record.tileX + record.width - 0.4 &&
            ty >= record.tileY - 0.8 &&
            ty <= record.tileY + record.height - 0.2
          ) || Math.hypot(cx - tx, cy - ty) <= Math.max(record.width, record.height) * 0.55;
        });
        if (clickedRanchBuilding) {
          const b = clickedRanchBuilding.record;
          const bDist = Math.hypot(this.playerTileX - b.doorTileX, this.playerTileY - b.doorTileY);
          if (bDist <= 4.4 && this.onSelectRanchBuilding) {
            SoundSynth.playRustle();
            this.onSelectRanchBuilding(b);
            return;
          }
          this.walkTowardsTile(b.doorTileX, b.doorTileY + 1);
          return;
        }

        // Tap to walk or gather
        this.handleClickMoveOrGather(tx, ty);
      }
    });

    // Pointer move: two-finger pinch zoom OR hover/build preview update
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const p1 = this.input.pointer1;
      const p2 = this.input.pointer2;
      if (this.isPinching && p1.isDown && p2.isDown) {
        const currDist = Math.max(12, Math.hypot(p1.x - p2.x, p1.y - p2.y));
        const nextZoom = WorldScene.clampZoom(this.pinchStartZoom * (currDist / this.pinchStartDist));
        this.camTargetZoom = nextZoom;
        this.hasManualZoom = true;
        this.pinchCooldownUntil = Date.now() + 240;
        return;
      }

      const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const { tx, ty } = MapSystem.worldToTile(worldPoint.x, worldPoint.y);
      this.hoverTile = { tx, ty };

      if (this.mapSystem.isTileInBounds(tx, ty)) {
        const zone = this.mapSystem.getZoneAt(tx, ty);
        if (this.onTileHover) {
          this.onTileHover(tx, ty, zone.name);
        }
      }

      const isTouchPtr = isTouchPointerInput(pointer);
      if (this.buildModeType) {
        const moveRes = handleBuildModePointerMove(this.buildInputState, {
          buildModeActive: true,
          isUiOverlayOpen: this.isUiOverlayOpen,
          isPinching: this.isPinching,
          nowMs: Date.now(),
          pinchCooldownUntil: this.pinchCooldownUntil,
          placementCooldownUntil: this.placementCooldown,
          isPointerDown: pointer.isDown,
          isTouchPointer: isTouchPtr,
          tx,
          ty,
          screenX: pointer.x,
          screenY: pointer.y,
        });
        this.buildInputState = moveRes.nextState;
        this.isPlacementPinned = moveRes.nextState.isPlacementPinned;
        this.selectedPlacementTile = { ...moveRes.nextState.selectedTile };
        if (moveRes.shouldUpdatePreview) {
          this.updateBuildPreview(moveRes.nextState.selectedTile.tx, moveRes.nextState.selectedTile.ty);
        }
      } else if (this.activeSeedItemId && !isTouchPtr) {
        this.seedTargetTile = { tx, ty };
        this.updateSeedPreview(tx, ty);
      }
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      this.buildInputState = handleBuildModePointerUp(this.buildInputState);
      this.isPlacementPinned = this.buildInputState.isPlacementPinned;

      if (this.isPinching && (!this.input.pointer1.isDown || !this.input.pointer2.isDown)) {
        this.isPinching = false;
        this.pinchCooldownUntil = Date.now() + 220;
        this.pendingRemotePlayerTap = null;
        return;
      }

      const tap = this.pendingRemotePlayerTap;
      this.pendingRemotePlayerTap = null;
      if (
        tap &&
        !this.isUiOverlayOpen &&
        !this.buildModeType &&
        !this.activeSeedItemId &&
        Date.now() >= this.pinchCooldownUntil &&
        Math.hypot(pointer.x - tap.downX, pointer.y - tap.downY) <= 14
      ) {
        const peer = this.networkSystem.remotePlayers.get(tap.id);
        if (peer && this.onSelectRemotePlayer) {
          SoundSynth.playRustle();
          this.onSelectRemotePlayer(peer);
        }
      }
    });
  }

  private isTouchViewportActive(): boolean {
    if (typeof window === 'undefined') return false;
    const w = this.scale.width || window.innerWidth;
    const h = this.scale.height || window.innerHeight;
    const hasCoarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const hasTouch = (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) || 'ontouchstart' in window;
    return hasCoarse || (hasTouch && w <= 1180) || w < 768 || (w <= 1024 && h <= 540);
  }

  private getDesiredCameraTarget(zoom: number): { x: number; y: number } {
    const pScreenX = this.playerSprite ? this.playerSprite.x : MapSystem.tileToWorld(this.playerTileX, this.playerTileY).x;
    const pFootY = this.playerSprite ? this.playerSprite.y : MapSystem.tileToWorld(this.playerTileX, this.playerTileY).y + 16;
    // Character originY is 0.90 at feet; center camera slightly upward on torso/head (-14px),
    // and compensate cleanly on mobile portrait/landscape for bottom touch HUD clearance.
    const biasScreenPx = WorldScene.computeViewportVerticalBiasPx(
      this.scale.width,
      this.scale.height,
      this.isTouchViewportActive()
    );
    const z = zoom > 0 ? zoom : 1;
    return {
      x: pScreenX,
      y: pFootY - 14 + biasScreenPx / z,
    };
  }

  private setupCamera(): void {
    const leftCorner = MapSystem.tileToWorld(MAP_CONFIG.MIN_X, MAP_CONFIG.MAX_Y);
    const rightCorner = MapSystem.tileToWorld(MAP_CONFIG.MAX_X, MAP_CONFIG.MIN_Y);
    const topCorner = MapSystem.tileToWorld(MAP_CONFIG.MIN_X, MAP_CONFIG.MIN_Y);
    const bottomCorner = MapSystem.tileToWorld(MAP_CONFIG.MAX_X, MAP_CONFIG.MAX_Y);

    const boundX = leftCorner.x - 420;
    const boundY = topCorner.y - 360;
    const totalW = (rightCorner.x + 420) - boundX;
    const totalH = (bottomCorner.y + 340) - boundY;

    const cam = this.cameras.main;
    cam.setBounds(boundX, boundY, totalW, totalH);
    cam.setRoundPixels(true);

    this.hasManualZoom = false;
    this.camTargetZoom = WorldScene.computeRecommendedZoom(this.scale.width, this.scale.height);
    cam.setZoom(this.camTargetZoom);

    const initialTarget = this.getDesiredCameraTarget(this.camTargetZoom);
    this.camFollowX = WorldScene.snapToPixelGrid(initialTarget.x, this.camTargetZoom);
    this.camFollowY = WorldScene.snapToPixelGrid(initialTarget.y, this.camTargetZoom);
    cam.centerOn(this.camFollowX, this.camFollowY);

    this.scale.off('resize', this.handleViewportResize, this);
    this.scale.on('resize', this.handleViewportResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleViewportResize, this);
      this.stowWaterBucket();
      for (const layerSprite of Object.values(this.playerClothingLayerSlots)) {
        layerSprite?.destroy();
      }
      this.playerClothingLayerSlots = {};
    });
  }

  private handleViewportResize(gameSize: Phaser.Structs.Size): void {
    const w = gameSize.width;
    const h = gameSize.height;
    if (w <= 0 || h <= 0) return;

    if (this.atmosphereOverlay) {
      const spanW = Math.max(3600, Math.ceil(w / 0.72) + 240);
      const spanH = Math.max(3600, Math.ceil(h / 0.72) + 240);
      this.atmosphereOverlay.setPosition(w / 2, h / 2);
      this.atmosphereOverlay.setSize(spanW, spanH);
    }

    if (!this.hasManualZoom) {
      this.camTargetZoom = WorldScene.computeRecommendedZoom(w, h);
    }

    const cam = this.cameras.main;
    if (cam) {
      const target = this.getDesiredCameraTarget(cam.zoom);
      this.camFollowX = WorldScene.snapToPixelGrid(target.x, cam.zoom);
      this.camFollowY = WorldScene.snapToPixelGrid(target.y, cam.zoom);
      cam.centerOn(this.camFollowX, this.camFollowY);
    }
  }

  private updateCameraPresentation(dt: number): void {
    const cam = this.cameras.main;
    if (!cam) return;

    // 1. Smooth, jump-free zoom interpolation clamped cleanly to [0.75, 1.6]
    const zoomDiff = this.camTargetZoom - cam.zoom;
    if (Math.abs(zoomDiff) > 0.0008) {
      const zAlpha = WorldScene.computeExponentialLerpAlpha(16, dt);
      cam.setZoom(WorldScene.clampZoom(cam.zoom + zoomDiff * zAlpha));
    } else if (cam.zoom !== this.camTargetZoom) {
      cam.setZoom(this.camTargetZoom);
    }

    // 2. FPS-independent exponential camera follow with zero-overshoot / zero-drift settle
    const target = this.getDesiredCameraTarget(cam.zoom);
    const dx = target.x - this.camFollowX;
    const dy = target.y - this.camFollowY;
    const followRate = this.isMoving ? 10.5 : 15.0;
    const alpha = WorldScene.computeExponentialLerpAlpha(followRate, dt);

    if (!this.isMoving && Math.abs(dx) < 0.28 && Math.abs(dy) < 0.28) {
      this.camFollowX = WorldScene.snapToPixelGrid(target.x, cam.zoom);
      this.camFollowY = WorldScene.snapToPixelGrid(target.y, cam.zoom);
    } else {
      this.camFollowX += dx * alpha;
      this.camFollowY += dy * alpha;
    }

    cam.centerOn(
      WorldScene.snapToPixelGrid(this.camFollowX, cam.zoom),
      WorldScene.snapToPixelGrid(this.camFollowY, cam.zoom)
    );
  }

  private setupBuildPreviewSprites(): void {
    this.buildGridHighlights = [];
    for (let i = 0; i < 9; i++) {
      const h = this.add.sprite(0, 0, 'grid_valid').setVisible(false).setDepth(25040);
      this.buildGridHighlights.push(h);
    }
    this.buildGhostSprite = this.add.sprite(0, 0, 'obj_house_small').setVisible(false).setAlpha(0.75).setDepth(25041);

    // Step 61: Seed planting tile preview highlight & seedling ghost
    this.seedPreviewHighlight = this.add.sprite(0, 0, 'grid_valid').setVisible(false).setDepth(25039);
    this.seedPreviewSprite = this.add
      .sprite(0, 0, 'crop_wheat_s1')
      .setOrigin(0.5, 0.8)
      .setAlpha(0.8)
      .setVisible(false)
      .setDepth(25040);

    // Draw isometric outline of Buildable Zones (Homestead 40..114 + owned Farm Plots for fences & crops)
    this.buildableZoneGraphics = this.add.graphics().setDepth(25035).setVisible(false);
    this.redrawBuildableZoneGraphics();
  }

  private redrawBuildableZoneGraphics(): void {
    const g = this.buildableZoneGraphics;
    if (!g) return;
    g.clear();

    if (this.buildModeType) {
      const { minX, minY, maxX, maxY } = BUILDABLE_ZONE_BOUNDS;
      const nw = MapSystem.tileToWorld(minX, minY);
      const ne = MapSystem.tileToWorld(maxX, minY);
      const se = MapSystem.tileToWorld(maxX, maxY);
      const sw = MapSystem.tileToWorld(minX, maxY);
      g.lineStyle(3, 0x34d399, 0.72);
      g.beginPath();
      g.moveTo(nw.x, nw.y);
      g.lineTo(ne.x + 32, ne.y + 16);
      g.lineTo(se.x, se.y + 32);
      g.lineTo(sw.x - 32, sw.y + 16);
      g.closePath();
      g.strokePath();
    }

    const isFenceOrLampBuild = Boolean(
      this.buildModeType &&
        (isFenceBuildingType(this.buildModeType) || isLampBuildingType(this.buildModeType))
    );

    if (this.activeSeedItemId || isFenceOrLampBuild) {
      const effectiveUid = this.networkSystem?.localPlayerId || this.playerProfile?.name;
      const owners = this.buildingSystem?.farmPlotOwners || {};
      for (const plot of FARM_PLOTS) {
        const rec = owners[plot.id];
        if (!rec || !effectiveUid || rec.ownerId !== effectiveUid) continue;
        const nRaw = MapSystem.tileToWorld(plot.bounds.minX - 0.5, plot.bounds.minY - 0.5);
        const eRaw = MapSystem.tileToWorld(plot.bounds.maxX + 0.5, plot.bounds.minY - 0.5);
        const sRaw = MapSystem.tileToWorld(plot.bounds.maxX + 0.5, plot.bounds.maxY + 0.5);
        const wRaw = MapSystem.tileToWorld(plot.bounds.minX - 0.5, plot.bounds.maxY + 0.5);
        g.lineStyle(3, 0x4ade80, 0.95);
        g.beginPath();
        g.moveTo(nRaw.x, nRaw.y + 16);
        g.lineTo(eRaw.x, eRaw.y + 16);
        g.lineTo(sRaw.x, sRaw.y + 16);
        g.lineTo(wRaw.x, wRaw.y + 16);
        g.closePath();
        g.strokePath();

        if (this.activeSeedItemId) {
          const inner = getFarmPlotInnerPlantingBounds(plot);
          if (inner.maxX >= inner.minX && inner.maxY >= inner.minY) {
            const inN = MapSystem.tileToWorld(inner.minX - 0.5, inner.minY - 0.5);
            const inE = MapSystem.tileToWorld(inner.maxX + 0.5, inner.minY - 0.5);
            const inS = MapSystem.tileToWorld(inner.maxX + 0.5, inner.maxY + 0.5);
            const inW = MapSystem.tileToWorld(inner.minX - 0.5, inner.maxY + 0.5);
            g.fillStyle(0x4ade80, 0.08);
            g.beginPath();
            g.moveTo(inN.x, inN.y + 16);
            g.lineTo(inE.x, inE.y + 16);
            g.lineTo(inS.x, inS.y + 16);
            g.lineTo(inW.x, inW.y + 16);
            g.closePath();
            g.fillPath();

            g.lineStyle(1.8, 0x86efac, 0.85);
            g.beginPath();
            g.moveTo(inN.x, inN.y + 16);
            g.lineTo(inE.x, inE.y + 16);
            g.lineTo(inS.x, inS.y + 16);
            g.lineTo(inW.x, inW.y + 16);
            g.closePath();
            g.strokePath();
          }
        }

        if (isFenceOrLampBuild) {
          const highlightCorners = Boolean(
            this.buildModeType === 'fence_corner_post' || isLampBuildingType(this.buildModeType!)
          );
          const perimeterTiles = getFarmPlotFencePerimeterTiles(plot);
          for (const pt of perimeterTiles) {
            const tn = MapSystem.tileToWorld(pt.tx - 0.44, pt.ty - 0.44);
            const te = MapSystem.tileToWorld(pt.tx + 0.44, pt.ty - 0.44);
            const ts = MapSystem.tileToWorld(pt.tx + 0.44, pt.ty + 0.44);
            const tw = MapSystem.tileToWorld(pt.tx - 0.44, pt.ty + 0.44);

            const isGate = pt.role === 'gate_threshold';
            const isCorner = pt.role === 'fence_corner';
            const fillCol = isGate ? 0xfbbf24 : isCorner && highlightCorners ? 0xf59e0b : 0x34d399;
            const fillAlpha = isGate ? 0.18 : isCorner && highlightCorners ? 0.24 : 0.09;
            const strokeAlpha = isGate ? 0.82 : isCorner && highlightCorners ? 0.88 : 0.42;

            g.fillStyle(fillCol, fillAlpha);
            g.beginPath();
            g.moveTo(tn.x, tn.y + 16);
            g.lineTo(te.x, te.y + 16);
            g.lineTo(ts.x, ts.y + 16);
            g.lineTo(tw.x, tw.y + 16);
            g.closePath();
            g.fillPath();

            g.lineStyle(isGate || (isCorner && highlightCorners) ? 1.8 : 1.1, fillCol, strokeAlpha);
            g.beginPath();
            g.moveTo(tn.x, tn.y + 16);
            g.lineTo(te.x, te.y + 16);
            g.lineTo(ts.x, ts.y + 16);
            g.lineTo(tw.x, tw.y + 16);
            g.closePath();
            g.strokePath();
          }
        }
      }
    }
  }

  private createAtmosphereAndWeather(): void {
    if (!this.atmosphereSystem) {
      this.atmosphereSystem = new WorldAtmosphereSystem();
    }

    const w = Math.max(3600, Math.ceil(this.scale.width / 0.72) + 240);
    const h = Math.max(3600, Math.ceil(this.scale.height / 0.72) + 240);
    this.atmosphereOverlay = this.add
      .rectangle(this.scale.width / 2, this.scale.height / 2, w, h, 0x0f1734, 0)
      .setScrollFactor(0)
      .setDepth(24500);

    // Lightweight fixed pool of 46 camera-space diagonal rain streaks
    this.rainDropPool = [];
    for (let i = 0; i < 46; i++) {
      const drop = this.add
        .image(0, 0, 'fx_rain_drop')
        .setScrollFactor(0)
        .setDepth(24520)
        .setVisible(false)
        .setScale(0.85 + (i % 3) * 0.14);
      this.rainDropPool.push({
        sprite: drop,
        rx: ((i * 73) % 1000) / 1000,
        ry: ((i * 197) % 1000) / 1000,
        speedMul: 0.85 + (i % 5) * 0.11,
        baseAlpha: 0.42 + (i % 4) * 0.1,
      });
    }

    // Lightweight fixed pool of 18 world-space ground/water splash ripples
    this.rainSplashPool = [];
    for (let i = 0; i < 18; i++) {
      const sp = this.add
        .image(0, 0, 'fx_rain_splash')
        .setOrigin(0.5)
        .setDepth(200)
        .setVisible(false);
      this.rainSplashPool.push({
        sprite: sp,
        active: false,
        age: 0,
        life: 0.38,
        maxScale: 1.0,
      });
    }

    this.refreshAtmosphereImmediately();
  }

  public refreshAtmosphereImmediately(): void {
    const snap = this.atmosphereSystem.evaluate();
    this.currentAtmosphereSnapshot = snap;

    if (this.atmosphereOverlay) {
      const alphaStep = Math.round(snap.tintAlpha * 250);
      if (snap.tintColor !== this.lastOverlayTintColor || alphaStep !== this.lastOverlayTintAlphaStep) {
        this.lastOverlayTintColor = snap.tintColor;
        this.lastOverlayTintAlphaStep = alphaStep;
        this.atmosphereOverlay.setFillStyle(snap.tintColor, snap.tintAlpha);
      }
    }
    this.lastDynamicLightsInvalidated = true;

    const hudKey = `${snap.formattedTimeMy}|${snap.phase}|${snap.weather}|${snap.weatherEffectsEnabled}`;
    if (hudKey !== this.lastAtmosphereHudKey) {
      this.lastAtmosphereHudKey = hudKey;
      this.onAtmosphereChange?.(snap);
    }
  }

  private updateAtmosphereAndWeather(time: number, dt: number): void {
    if (!this.atmosphereSystem) return;
    this.atmosphereSystem.advance(dt * 1000);
    const snap = this.atmosphereSystem.evaluate();
    this.currentAtmosphereSnapshot = snap;

    // 1. Smooth Day/Night Ambient Screen Tint (dirty-checked to avoid redundant Graphic fills)
    if (this.atmosphereOverlay) {
      const alphaStep = Math.round(snap.tintAlpha * 250);
      if (snap.tintColor !== this.lastOverlayTintColor || alphaStep !== this.lastOverlayTintAlphaStep) {
        this.lastOverlayTintColor = snap.tintColor;
        this.lastOverlayTintAlphaStep = alphaStep;
        this.atmosphereOverlay.setFillStyle(snap.tintColor, snap.tintAlpha);
      }
    }

    // 2. Dynamic Town & Placed-Building Lights + Window/Sconce Glows (adaptive throttle & viewport-culled)
    const camView = this.cameras.main.worldView;
    const lightPad = this.qualityProfile.cullingPadPx + 60;
    const viewMinX = camView.x - lightPad;
    const viewMaxX = camView.right + lightPad;
    const viewMinY = camView.y - lightPad;
    const viewMaxY = camView.bottom + lightPad;

    const lightMode = this.qualityProfile.dynamicLightMode;
    const lightDue =
      this.lastDynamicLightsInvalidated ||
      this.qualityProfile.lightUpdateIntervalMs <= 0 ||
      time - this.lastLightUpdateAt >= this.qualityProfile.lightUpdateIntervalMs;

    if (lightDue) {
      this.lastLightUpdateAt = time;
      this.lastDynamicLightsInvalidated = false;

      const updateLightList = (
        lights: Array<{
          sprite: Phaser.GameObjects.Image;
          baseAlpha: number;
          baseScale: number;
          flicker: boolean;
          alwaysWarmMin: number;
          phase: number;
          parentBuilding?: Phaser.GameObjects.Sprite;
        }>
      ) => {
        for (const light of lights) {
          if (!this.qualityProfile.waterReflectionsEnabled && light.sprite.texture?.key === 'fx_water_warm_reflection') {
            if (light.sprite.visible) light.sprite.setVisible(false);
            continue;
          }
          const effectiveLevel = Math.max(light.alwaysWarmMin, snap.lightIntensity);
          const sx = light.sprite.x;
          const sy = light.sprite.y;
          const inView = sx >= viewMinX && sx <= viewMaxX && sy >= viewMinY && sy <= viewMaxY;
          if (effectiveLevel <= 0.015 || !inView) {
            if (light.sprite.visible) light.sprite.setVisible(false);
            continue;
          }
          if (!light.sprite.visible) light.sprite.setVisible(true);
          const flickerMul =
            lightMode === 'static'
              ? 1
              : light.flicker && lightMode === 'full'
              ? 0.92 + 0.08 * Math.sin(time * 0.0065 + light.phase) * Math.cos(time * 0.011 + light.phase * 0.5)
              : 0.96 + 0.04 * Math.sin(time * 0.002 + light.phase);
          const occlusionMul = light.parentBuilding ? light.parentBuilding.alpha : 1;
          light.sprite.setAlpha(Math.min(1, light.baseAlpha * effectiveLevel * flickerMul * occlusionMul));
          if (light.flicker && lightMode === 'full') {
            light.sprite.setScale(light.baseScale * (0.97 + 0.04 * Math.sin(time * 0.008 + light.phase)));
          } else if (light.sprite.scaleX !== light.baseScale) {
            light.sprite.setScale(light.baseScale);
          }
        }
      };

      updateLightList(this.townLights);
      for (const entries of this.placedBuildingLights.values()) {
        updateLightList(entries);
      }
    }

    // 3. Optional Lightweight Rain Streaks & Ground/Water Splashes (scaled by quality tier)
    const rainAlpha = snap.effectiveRainIntensity;
    if (rainAlpha > 0.02) {
      const halfSpanW = (this.scale.width / 2) / 0.72 + 120;
      const halfSpanH = (this.scale.height / 2) / 0.72 + 100;
      const cx = this.scale.width / 2;
      const cy = this.scale.height / 2;
      const spanW = halfSpanW * 2;
      const spanH = halfSpanH * 2;
      const maxDrops = Math.min(this.rainDropPool.length, this.qualityProfile.rainMaxDrops);

      for (let i = 0; i < this.rainDropPool.length; i++) {
        const drop = this.rainDropPool[i];
        if (i >= maxDrops) {
          if (drop.sprite.visible) drop.sprite.setVisible(false);
          continue;
        }
        drop.rx -= (0.28 * drop.speedMul) * dt;
        drop.ry += (1.18 * drop.speedMul) * dt;
        if (drop.ry > 1) {
          drop.ry -= 1;
          drop.rx = (drop.rx + 0.37) % 1;
        }
        if (drop.rx < 0) drop.rx += 1;

        drop.sprite.setVisible(true);
        drop.sprite.setPosition(cx - halfSpanW + drop.rx * spanW, cy - halfSpanH + drop.ry * spanH);
        drop.sprite.setAlpha(drop.baseAlpha * rainAlpha);
      }

      // Spawn and animate pooled ground & water surface splashes inside camera view
      const maxSplashes = Math.min(this.rainSplashPool.length, this.qualityProfile.rainMaxSplashes);
      const splashRate = 22 * (maxSplashes / Math.max(1, this.rainSplashPool.length));
      this.rainSplashSpawnAccum += dt * (splashRate * rainAlpha);
      for (let i = 0; i < this.rainSplashPool.length; i++) {
        const sp = this.rainSplashPool[i];
        if (i >= maxSplashes) {
          if (sp.active || sp.sprite.visible) {
            sp.active = false;
            sp.sprite.setVisible(false);
          }
          continue;
        }
        if (sp.active) {
          sp.age += dt;
          if (sp.age >= sp.life) {
            sp.active = false;
            sp.sprite.setVisible(false);
          } else {
            const p = sp.age / sp.life;
            sp.sprite.setScale(0.45 + p * sp.maxScale);
            sp.sprite.setAlpha((1 - p) * 0.7 * rainAlpha);
          }
        } else if (this.rainSplashSpawnAccum >= 1 && camView.width > 0 && camView.height > 0) {
          this.rainSplashSpawnAccum -= 1;
          const wx = camView.x + Math.random() * camView.width;
          const wy = camView.y + Math.random() * camView.height;
          const { tx, ty } = MapSystem.worldToTile(wx, wy);
          if (this.mapSystem.isTileInBounds(tx, ty)) {
            const tile = this.mapSystem.getTile(tx, ty);
            if (tile !== 'cliff') {
              const isWater = tile === 'water';
              sp.active = true;
              sp.age = 0;
              sp.life = isWater ? 0.48 : 0.32;
              sp.maxScale = isWater ? 0.95 : 0.65;
              sp.sprite.setTexture(isWater ? 'fx_water_rain_ripple' : 'fx_rain_splash');
              sp.sprite.setPosition(wx, wy);
              sp.sprite.setDepth((tx + ty) * 100 + 22);
              sp.sprite.setScale(0.45);
              sp.sprite.setAlpha(0.7 * rainAlpha);
              sp.sprite.setVisible(true);
            }
          }
        }
      }
    } else {
      this.rainSplashSpawnAccum = 0;
      for (const drop of this.rainDropPool) {
        if (drop.sprite.visible) drop.sprite.setVisible(false);
      }
      for (const sp of this.rainSplashPool) {
        if (sp.active || sp.sprite.visible) {
          sp.active = false;
          sp.sprite.setVisible(false);
        }
      }
    }

    // 4. Refresh Farm Plot water overlays cleanly on UTC day rollover + subtle rain audio
    if (rainAlpha > 0.05 && snap.weatherEffectsEnabled && time - this.lastRainAudioBurstAt >= 950) {
      this.lastRainAudioBurstAt = time;
      SoundSynth.playRainAmbienceBurst(rainAlpha);
    }
    if (snap.rainDayKey && snap.rainDayKey !== this.lastRenderedWaterDayKey) {
      this.renderFarmPlotOwnershipOverlays();
    }

    // 5. Emit HUD update only when minute/phase/season/weather changes
    const hudKey = `${snap.formattedTimeMy}|${snap.phase}|${snap.season}|${snap.weather}|${snap.weatherEffectsEnabled}`;
    if (hudKey !== this.lastAtmosphereHudKey) {
      this.lastAtmosphereHudKey = hudKey;
      this.onAtmosphereChange?.(snap);
    }
  }

  private createStep6EnvironmentAndWildlife(): void {
    this.wildlifePool = [];
    const addWildlifePool = (kind: WildlifeKind, count: number, tex: string, additive = false) => {
      for (let i = 0; i < count; i++) {
        const texKey = kind === 'butterfly' && i % 2 === 1 ? 'fx_butterfly_1' : tex;
        const sp = this.add
          .image(0, 0, texKey)
          .setOrigin(0.5)
          .setDepth(kind === 'firefly' ? 24515 : kind === 'bird' ? 24120 : 24100)
          .setVisible(false);
        if (additive) {
          sp.setBlendMode(Phaser.BlendModes.ADD);
        }
        this.wildlifePool.push({
          sprite: sp,
          kind,
          active: false,
          wx: 0,
          wy: 0,
          vx: 0,
          vy: 0,
          phase: i * 1.37,
          age: 0,
          life: 10,
        });
      }
    };

    addWildlifePool('butterfly', WILDLIFE_POOL_CONFIG.MAX_BUTTERFLIES, 'fx_butterfly_0', false);
    addWildlifePool('dragonfly', WILDLIFE_POOL_CONFIG.MAX_DRAGONFLIES, 'fx_dragonfly', false);
    addWildlifePool('firefly', WILDLIFE_POOL_CONFIG.MAX_FIREFLIES, 'fx_firefly', true);
    addWildlifePool('bird', WILDLIFE_POOL_CONFIG.MAX_BIRDS, 'fx_bird', false);

    // Pooled falling leaves & blossom petals for tree pass-by rustle
    this.flutterLeafPool = [];
    for (let i = 0; i < WILDLIFE_POOL_CONFIG.MAX_FLUTTER_LEAVES; i++) {
      const sp = this.add
        .image(0, 0, 'fx_leaf_flutter')
        .setOrigin(0.5)
        .setDepth(24110)
        .setVisible(false);
      this.flutterLeafPool.push({
        sprite: sp,
        active: false,
        vx: 0,
        vy: 0,
        age: 0,
        life: 0.9,
        phase: i * 0.9,
      });
    }

    // Pooled shoreline ripples when player walks near lake/river edges
    this.shoreRipplePool = [];
    for (let i = 0; i < WILDLIFE_POOL_CONFIG.MAX_SHORE_RIPPLES; i++) {
      const sp = this.add
        .image(0, 0, 'fx_water_rain_ripple')
        .setOrigin(0.5)
        .setDepth(200)
        .setVisible(false);
      this.shoreRipplePool.push({
        sprite: sp,
        active: false,
        age: 0,
        life: 0.55,
      });
    }

    // Reusable pooled transient particles for crop & tool bursts (avoids GC spikes on mobile)
    this.transientParticlePool = [];
    for (let i = 0; i < 28; i++) {
      const sp = this.add
        .image(0, 0, 'fx_hit_spark')
        .setOrigin(0.5)
        .setDepth(24520)
        .setVisible(false);
      this.transientParticlePool.push({
        sprite: sp,
        active: false,
        age: 0,
        life: 0.4,
        vx: 0,
        vy: 0,
        gravityY: 0,
        rotSpeed: 0,
        startScale: 1,
        endScale: 0.5,
        startAlpha: 1,
      });
    }
  }

  private spawnFlutterLeaf(wx: number, wy: number, isBlossom: boolean): void {
    for (const leaf of this.flutterLeafPool) {
      if (!leaf.active) {
        leaf.active = true;
        leaf.age = 0;
        leaf.life = 0.85 + Math.random() * 0.45;
        leaf.vx = (Math.random() - 0.5) * 26;
        leaf.vy = 14 + Math.random() * 14;
        leaf.sprite.setTexture(isBlossom ? 'fx_blossom_petal' : 'fx_leaf_flutter');
        leaf.sprite.setPosition(wx + (Math.random() - 0.5) * 16, wy - 28 - Math.random() * 18);
        leaf.sprite.setAlpha(0.92);
        leaf.sprite.setScale(0.95);
        leaf.sprite.setVisible(true);
        return;
      }
    }
  }

  private spawnShoreRipple(wx: number, wy: number, tileX: number, tileY: number): void {
    for (const rp of this.shoreRipplePool) {
      if (!rp.active) {
        rp.active = true;
        rp.age = 0;
        rp.life = 0.55;
        rp.sprite.setPosition(wx, wy + 14);
        rp.sprite.setDepth((tileX + tileY) * 100 + 23);
        rp.sprite.setScale(0.45);
        rp.sprite.setAlpha(0.58);
        rp.sprite.setVisible(true);
        return;
      }
    }
  }

  private updateStep6EnvironmentAndWildlife(time: number, dt: number, deltaMs: number): void {
    const camView = this.cameras.main.worldView;
    if (camView.width <= 0 || camView.height <= 0) return;

    const pad = this.qualityProfile.cullingPadPx;
    const minX = camView.x - pad;
    const maxX = camView.right + pad;
    const minY = camView.y - pad;
    const maxY = camView.bottom + pad;

    const snap = this.currentAtmosphereSnapshot;
    const phase = snap?.phase ?? 'day';
    const rainIntensity = snap?.effectiveRainIntensity ?? 0;
    const windSpeedMul = 1 + rainIntensity * 0.45;
    const swayMode = this.qualityProfile.swayMode;
    const allowAmbientFx = this.qualityProfile.ambientParticlesEnabled;

    const { x: playerWx, y: playerWy } = MapSystem.tileToWorld(this.playerTileX, this.playerTileY);

    // 1. Camera-Culled Flora Breeze & Gentle Pass-by Push
    if (swayMode !== 'off') {
      for (const fl of this.swayingFlora) {
        if (!fl.sprite.visible) continue;
        if (fl.wx < minX || fl.wx > maxX || fl.wy < minY || fl.wy > maxY) continue;

        if (this.isMoving && Math.abs(fl.tileX - this.playerTileX) <= 1 && Math.abs(fl.tileY - this.playerTileY) <= 1) {
          const dist = Math.hypot(fl.tileX - this.playerTileX, fl.tileY - this.playerTileY);
          if (dist < 0.92 && fl.pushEnergy < 0.65) {
            fl.pushEnergy = 1.0;
            fl.pushDir = fl.wx >= playerWx ? 1 : -1;
          }
        }

        if (fl.pushEnergy > 0) {
          fl.pushEnergy = Math.max(0, fl.pushEnergy - dt * 1.9);
        }

        const breeze = Math.sin(time * 0.0022 * windSpeedMul + fl.phase) * fl.amp * windSpeedMul;
        const pushOffset = fl.pushEnergy * fl.pushDir * 0.16;
        fl.sprite.setRotation(breeze + pushOffset);
      }
    }

    // 2. Camera-Culled Tree Canopy Sway & Pass-by Leaf Rustle (Collision Untouched)
    for (const tb of this.interactiveTreesAndBushes) {
      if (!tb.sprite.visible) continue;
      if (tb.wx < minX || tb.wx > maxX || tb.wy < minY || tb.wy > maxY) continue;

      if (
        allowAmbientFx &&
        this.isMoving &&
        time >= tb.rustleCooldownUntil &&
        Math.abs(tb.tileX - this.playerTileX) <= 2 &&
        Math.abs(tb.tileY - this.playerTileY) <= 2
      ) {
        const dist = Math.hypot(tb.tileX - this.playerTileX, tb.tileY - this.playerTileY);
        const triggerRadius = tb.isTree ? 1.62 : 1.15;
        if (dist <= triggerRadius) {
          tb.rustleEnergy = 1.0;
          tb.rustleCooldownUntil = time + 1150;
          this.spawnFlutterLeaf(tb.wx, tb.wy, tb.isBlossom);
          if (tb.isTree && Math.random() < 0.65) {
            this.spawnFlutterLeaf(tb.wx + 6, tb.wy - 4, tb.isBlossom);
          }
          if (time - this.lastFoliageSoundTime > 950) {
            this.lastFoliageSoundTime = time;
            SoundSynth.playSoftFoliageBrush();
          }
        }
      }

      if (tb.rustleEnergy > 0) {
        tb.rustleEnergy = Math.max(0, tb.rustleEnergy - dt * 1.65);
      }

      if (swayMode === 'off' && tb.rustleEnergy <= 0.01) {
        if (tb.sprite.rotation !== 0) tb.sprite.setRotation(0);
        continue;
      }

      const windAmp = swayMode === 'off' ? 0 : tb.isTree ? 0.015 : 0.025;
      const windSway = windAmp > 0 ? Math.sin(time * 0.0014 * windSpeedMul + tb.phase) * windAmp * windSpeedMul : 0;
      const rustleWobble = Math.sin(time * 0.024 + tb.phase) * tb.rustleEnergy * (tb.isTree ? 0.045 : 0.075);
      tb.sprite.setRotation(windSway + rustleWobble);
      if (tb.isTree) {
        tb.sprite.setScale(
          tb.baseScale * (1 + tb.rustleEnergy * 0.025),
          tb.baseScale * (1 - tb.rustleEnergy * 0.015)
        );
      }
    }

    // 3. Pooled Fluttering Leaves
    for (const leaf of this.flutterLeafPool) {
      if (!leaf.active) continue;
      if (!allowAmbientFx) {
        leaf.active = false;
        leaf.sprite.setVisible(false);
        continue;
      }
      leaf.age += dt;
      if (leaf.age >= leaf.life) {
        leaf.active = false;
        leaf.sprite.setVisible(false);
        continue;
      }
      const p = leaf.age / leaf.life;
      leaf.sprite.x += (leaf.vx + Math.sin(time * 0.008 + leaf.phase) * 18) * dt;
      leaf.sprite.y += leaf.vy * dt;
      leaf.sprite.setRotation(Math.sin(time * 0.01 + leaf.phase) * 0.7);
      leaf.sprite.setAlpha((1 - p) * 0.9);
    }

    // 4. Shoreline Water Proximity Detection & Visual Ripples
    let nearWater = false;
    const ptx = Math.round(this.playerTileX);
    const pty = Math.round(this.playerTileY);
    let adjWaterX = -1;
    let adjWaterY = -1;
    for (let dy = -2; dy <= 2 && !nearWater; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = ptx + dx;
        const ny = pty + dy;
        if (this.mapSystem.isTileInBounds(nx, ny) && this.mapSystem.getTile(nx, ny) === 'water') {
          nearWater = true;
          if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
            adjWaterX = nx;
            adjWaterY = ny;
          }
          break;
        }
      }
    }

    if (allowAmbientFx && this.isMoving && adjWaterX >= 0 && time >= this.nextShoreRippleTime) {
      this.nextShoreRippleTime = time + 420;
      const wp = MapSystem.tileToWorld(adjWaterX, adjWaterY);
      this.spawnShoreRipple(wp.x, wp.y, adjWaterX, adjWaterY);
    }

    for (const rp of this.shoreRipplePool) {
      if (!rp.active) continue;
      if (!allowAmbientFx) {
        rp.active = false;
        rp.sprite.setVisible(false);
        continue;
      }
      rp.age += dt;
      if (rp.age >= rp.life) {
        rp.active = false;
        rp.sprite.setVisible(false);
        continue;
      }
      const p = rp.age / rp.life;
      rp.sprite.setScale(0.45 + p * 0.8);
      rp.sprite.setAlpha((1 - p) * 0.56);
    }

    // 5. Biome & Time-Aware Pooled Ambient Wildlife (Zero Collisions, scaled by quality tier)
    const wildlifePad = 210;
    const wScale = this.qualityProfile.wildlifeScale;
    const kindLimits: Record<WildlifeKind, number> = {
      butterfly: Math.max(1, Math.round(WILDLIFE_POOL_CONFIG.MAX_BUTTERFLIES * wScale)),
      dragonfly: Math.max(1, Math.round(WILDLIFE_POOL_CONFIG.MAX_DRAGONFLIES * wScale)),
      firefly: Math.max(1, Math.round(WILDLIFE_POOL_CONFIG.MAX_FIREFLIES * wScale)),
      bird: Math.max(1, Math.round(WILDLIFE_POOL_CONFIG.MAX_BIRDS * wScale)),
    };
    const kindSeen: Record<WildlifeKind, number> = {
      butterfly: 0,
      dragonfly: 0,
      firefly: 0,
      bird: 0,
    };

    let spawnQuotaThisFrame = wScale >= 0.9 ? 2 : 1;
    for (const w of this.wildlifePool) {
      const slotIdxInKind = kindSeen[w.kind]++;
      if (slotIdxInKind >= kindLimits[w.kind] || !AmbientLifeSystem.shouldBeActive(w.kind, phase, rainIntensity)) {
        if (w.active || w.sprite.visible) {
          w.active = false;
          w.sprite.setVisible(false);
        }
        continue;
      }

      if (w.active) {
        w.age += dt;
        const outOfView =
          w.wx < camView.x - wildlifePad ||
          w.wx > camView.right + wildlifePad ||
          w.wy < camView.y - wildlifePad ||
          w.wy > camView.bottom + wildlifePad;

        if (w.age >= w.life || outOfView) {
          w.active = false;
          w.sprite.setVisible(false);
          continue;
        }

        const fadeIn = Math.min(1, w.age / 0.8);
        const fadeOut = Math.min(1, Math.max(0, (w.life - w.age) / 0.9));
        const lifeAlpha = Math.min(fadeIn, fadeOut);

        if (w.kind === 'butterfly') {
          w.wx += (w.vx + Math.sin(time * 0.003 + w.phase) * 14) * dt;
          w.wy += (w.vy + Math.cos(time * 0.004 + w.phase) * 10) * dt;
          w.sprite.setPosition(w.wx, w.wy - 8 + Math.sin(time * 0.008 + w.phase) * 3.5);
          w.sprite.setScale(0.42 + 0.58 * Math.abs(Math.sin(time * 0.016 + w.phase)), 0.9);
          w.sprite.setAlpha(0.92 * lifeAlpha);
        } else if (w.kind === 'dragonfly') {
          const dart = 0.28 + 0.72 * Math.max(0, Math.sin(time * 0.0032 + w.phase));
          w.wx += w.vx * dart * dt;
          w.wy += w.vy * dart * dt;
          w.sprite.setPosition(w.wx, w.wy - 6 + Math.sin(time * 0.01 + w.phase) * 2.5);
          w.sprite.setRotation(w.vx >= 0 ? 0.2 : -0.2);
          w.sprite.setAlpha(0.88 * lifeAlpha);
        } else if (w.kind === 'firefly') {
          w.wx += (w.vx + Math.sin(time * 0.0018 + w.phase) * 10) * dt;
          w.wy += (w.vy + Math.cos(time * 0.0022 + w.phase) * 7) * dt;
          w.sprite.setPosition(w.wx, w.wy - 10);
          const pulse = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(time * 0.0048 + w.phase));
          w.sprite.setAlpha(pulse * lifeAlpha);
          w.sprite.setScale(0.75 + 0.35 * pulse);
        } else {
          // Songbird gliding softly overhead
          w.wx += w.vx * dt;
          w.wy += w.vy * dt;
          w.sprite.setPosition(w.wx, w.wy);
          w.sprite.setScale(1, 0.65 + 0.35 * Math.sin(time * 0.014 + w.phase));
          w.sprite.setAlpha(0.82 * lifeAlpha);
        }
      } else if (spawnQuotaThisFrame > 0) {
        spawnQuotaThisFrame--;
        const wx = camView.x + Math.random() * camView.width;
        const wy = camView.y + Math.random() * camView.height;
        const { tx, ty } = MapSystem.worldToTile(wx, wy);
        if (AmbientLifeSystem.isValidHabitatTile(w.kind, tx, ty, this.mapSystem)) {
          w.active = true;
          w.age = 0;
          w.life = w.kind === 'bird' ? 7 + Math.random() * 4 : 9 + Math.random() * 6;
          w.wx = wx;
          w.wy = w.kind === 'bird' ? wy - 65 : wy;
          if (w.kind === 'bird') {
            const dir = Math.random() < 0.5 ? 1 : -1;
            w.vx = dir * (48 + Math.random() * 24);
            w.vy = -12 + (Math.random() - 0.5) * 16;
          } else if (w.kind === 'dragonfly') {
            w.vx = (Math.random() - 0.5) * 34;
            w.vy = (Math.random() - 0.5) * 18;
          } else if (w.kind === 'firefly') {
            w.vx = (Math.random() - 0.5) * 14;
            w.vy = (Math.random() - 0.5) * 9;
          } else {
            w.vx = (Math.random() - 0.5) * 24;
            w.vy = (Math.random() - 0.5) * 14;
          }
          w.sprite.setPosition(w.wx, w.wy);
          w.sprite.setAlpha(0);
          w.sprite.setVisible(true);
        }
      }
    }

    // 6. Optional Gentle Ambient Nature Sound Scheduler (Built-in SoundSynth)
    this.ambientAudioAccumMs += deltaMs;
    if (this.ambientAudioAccumMs >= this.ambientAudioIntervalMs) {
      this.ambientAudioAccumMs = 0;
      this.ambientAudioIntervalMs = 5800 + Math.random() * 3400;
      if (SoundSynth.ambientEnabled) {
        const inForestOrGlade = (ptx >= 38 && pty <= 52) || (ptx >= 70 && ptx <= 104 && pty <= 34);
        const cue = AmbientLifeSystem.selectAmbientCue(
          phase,
          nearWater,
          inForestOrGlade,
          rainIntensity,
          Math.random()
        );
        if (cue === 'bird') SoundSynth.playAmbientBirdChirp();
        else if (cue === 'water') SoundSynth.playAmbientWaterLap();
        else if (cue === 'cricket') SoundSynth.playAmbientNightCricket();
        else if (cue === 'wind') SoundSynth.playAmbientWindGust();
      }
    }
  }

  public rotateBuildPreview(): void {
    if (
      !this.buildModeType ||
      (!isFenceBuildingType(this.buildModeType) && !isDecorativePathType(this.buildModeType))
    ) {
      return;
    }
    this.hasManualBuildRotation = true;
    this.buildRotation = ((this.buildRotation + 1) % 4) as FenceRotation;
    SoundSynth.playRustle();
    this.updateBuildPreview(this.selectedPlacementTile.tx, this.selectedPlacementTile.ty);
  }

  public unpinBuildPlacement(): void {
    if (!this.buildModeType) return;
    this.buildInputState = handleBuildModeUnpin(this.buildInputState);
    this.isPlacementPinned = false;
    this.updateBuildPreview(this.selectedPlacementTile.tx, this.selectedPlacementTile.ty);
  }

  public setBuildMode(type: BuildingType | null, movingBuildingId?: string): void {
    if (type) {
      this.stowWaterBucket();
      if (this.selectiveWateringActive) {
        this.setSelectiveWateringMode(false);
      }
    }
    if (type && this.activeSeedItemId) {
      this.setPlantingSeed(null);
    }
    this.buildModeType = type;
    this.movingBuildingId = movingBuildingId || null;
    this.hasManualBuildRotation = false;
    this.isPlacementPinned = false;
    this.buildInputState = createInitialBuildPlacementInputState(this.selectedPlacementTile);
    this.placementCooldown = Date.now() + 260;

    if (!type) {
      this.buildRotation = 0;
      this.selectedPlacementTile = { tx: 30, ty: 30 };
      this.buildInputState = createInitialBuildPlacementInputState({ tx: 30, ty: 30 });
      for (const h of this.buildGridHighlights) h.setVisible(false);
      if (this.buildGhostSprite) this.buildGhostSprite.setVisible(false);
      if (this.buildableZoneGraphics && !this.activeSeedItemId) {
        this.buildableZoneGraphics.setVisible(false);
      }
      if (this.lastBuildTargetAnchorKey !== 'none') {
        this.lastBuildTargetAnchorKey = 'none';
        this.onBuildTargetScreenAnchorChange?.(null);
      }
      if (this.onPlacementStatusChange) {
        this.onPlacementStatusChange({
          active: false,
          buildingType: null,
          isMoving: false,
          tileX: 0,
          tileY: 0,
          rotation: 0,
          valid: false,
          comboHint: undefined,
          isPinned: false,
        });
      }
    } else {
      if (movingBuildingId) {
        const existing = this.buildingSystem.buildings.find((b) => b.id === movingBuildingId);
        this.buildRotation = existing ? BuildingSystem.normalizeRotation(existing.rotation) : 0;
      } else {
        this.buildRotation = 0;
      }

      const { tex, originY } = this.getBuildingVisualConfig(type, this.buildRotation);

      if (this.buildGhostSprite) {
        this.buildGhostSprite.setTexture(tex);
        this.buildGhostSprite.setOrigin(0.5, originY);
        this.buildGhostSprite.setVisible(true);
      }
      if (this.buildableZoneGraphics) {
        this.redrawBuildableZoneGraphics();
        this.buildableZoneGraphics.setVisible(true);
      }

      // Default preview spot: 2 tiles away from player in current facing direction
      let ox = this.playerDirection === 'right' ? 2 : this.playerDirection === 'left' ? -2 : 0;
      let oy = this.playerDirection === 'down' ? 2 : this.playerDirection === 'up' ? -2 : 0;
      if (ox === 0 && oy === 0) oy = 2;

      let initTx = Math.round(this.playerTileX + ox);
      let initTy = Math.round(this.playerTileY + oy);
      if (!this.mapSystem.isTileInBounds(initTx, initTy)) {
        initTx = Math.round(this.playerTileX);
        initTy = Math.round(this.playerTileY);
      }

      this.selectedPlacementTile = { tx: initTx, ty: initTy };
      this.buildInputState = createInitialBuildPlacementInputState({ tx: initTx, ty: initTy });
      this.updateBuildPreview(initTx, initTy);
    }
    this.renderLandParcelOwnershipOverlays();
  }

  public updateBuildPreview(tx: number, ty: number): void {
    if (!this.buildModeType || !this.buildGhostSprite) return;

    this.selectedPlacementTile = { tx, ty };
    this.buildInputState = {
      ...this.buildInputState,
      selectedTile: { tx, ty },
    };

    const hoverFarmPlot = getFarmPlotAtTile(tx, ty);
    const hoverFarmRole = hoverFarmPlot ? getFarmPlotTileZoneRole(hoverFarmPlot, tx, ty) : 'outside';
    if (
      !this.movingBuildingId &&
      !this.hasManualBuildRotation &&
      isFenceBuildingType(this.buildModeType) &&
      hoverFarmPlot &&
      (hoverFarmRole === 'fence_perimeter' ||
        hoverFarmRole === 'gate_threshold' ||
        hoverFarmRole === 'fence_corner')
    ) {
      this.buildRotation = getSuggestedFarmEdgeRotation(hoverFarmPlot, tx, ty);
    }

    let previewVisual: { tex: string; originY: number };
    if (isFenceBuildingType(this.buildModeType) || isDecorativePathType(this.buildModeType)) {
      const existingStructures = (
        this.movingBuildingId
          ? this.buildingSystem.buildings.filter((b) => b.id !== this.movingBuildingId)
          : this.buildingSystem.buildings
      ).filter((b) => !(b.tileX === tx && b.tileY === ty));
      const previewBuilding: PlacedBuilding = {
        id: '__preview__',
        type: this.buildModeType,
        tileX: tx,
        tileY: ty,
        width: 1,
        height: 1,
        rotation: this.buildRotation,
        isOpen: false,
        placedBy: this.playerProfile?.name || '',
        createdAt: 0,
      };
      previewVisual = this.getBuildingVisualConfig(
        this.buildModeType,
        this.buildRotation,
        tx,
        ty,
        [...existingStructures, previewBuilding],
        false
      );
    } else {
      previewVisual = this.getBuildingVisualConfig(this.buildModeType, this.buildRotation);
    }

    this.buildGhostSprite.setTexture(previewVisual.tex);
    this.buildGhostSprite.setOrigin(0.5, previewVisual.originY);

    const fp = BuildingSystem.getFootprint(this.buildModeType);
    const { x: ghostX, y: ghostY } = this.getFootprintWorldPos(tx, ty, fp.width, fp.height);
    this.buildGhostSprite.setPosition(ghostX, ghostY);

    const remotePositions = Array.from(this.remotePlayerSprites.values()).map((rp) => {
      const tile = MapSystem.worldToTile(rp.sprite.x, rp.sprite.y - 16);
      return { x: tile.tx, y: tile.ty };
    });

    const npcPositions = this.townNpcs.map((n) => ({ tileX: n.tileX, tileY: n.tileY }));
    const resourcePositions = this.resourceSystem.nodes
      .filter((n) => !n.depletedUntil || n.depletedUntil <= Date.now())
      .map((n) => ({ tileX: n.tileX, tileY: n.tileY }));

    const effectiveOwnerId = this.networkSystem.localPlayerId || this.playerProfile.name;

    const check = this.buildingSystem.canPlaceBuilding(
      this.buildModeType,
      tx,
      ty,
      this.mapSystem,
      { x: this.playerTileX, y: this.playerTileY },
      remotePositions,
      npcPositions,
      resourcePositions,
      this.movingBuildingId || undefined,
      {
        ownerId: effectiveOwnerId,
        checkLandOwnership: true,
        crops: this.networkSystem?.farmCropTiles,
      }
    );
    this.lastPlacementCheck = check;

    let hasItemOrMoving = !!this.movingBuildingId;
    let insufficientReason: string | undefined;
    let stockLabel: string | undefined;

    if (isFenceBuildingType(this.buildModeType) && !this.movingBuildingId) {
      const plan = getContinuousFenceCostPlan(this.inventorySystem, this.buildModeType);
      const req = getFenceRawMaterialRequirement(this.buildModeType);
      hasItemOrMoving = plan.canAfford;
      const parts = [`အိတ်: ${plan.inBag}`];
      if (req.wood > 0) parts.push(`🪵 ${plan.woodHave}`);
      if (req.stone > 0) parts.push(`🪨 ${plan.stoneHave}`);
      if (req.fiber > 0) parts.push(`🌾 ${plan.fiberHave}`);
      stockLabel = parts.join(' | ');
      if (!plan.canAfford) {
        insufficientReason = formatFenceInsufficientMessage(plan);
      }
    } else if (!this.movingBuildingId) {
      hasItemOrMoving = this.inventorySystem.hasItem(this.buildModeType, 1);
      if (!hasItemOrMoving) {
        insufficientReason = 'အိတ်ထဲတွင် အဆောက်အအုံ မလုံလောက်ပါ';
      }
    }

    const isValid = check.valid && hasItemOrMoving;

    // Highlight every tile inside the footprint (1x1, 2x2, 3x2, or 3x3)
    let hIdx = 0;
    for (let dy = 0; dy < fp.height; dy++) {
      for (let dx = 0; dx < fp.width; dx++) {
        const hl = this.buildGridHighlights[hIdx++];
        if (!hl) continue;
        const tp = MapSystem.tileToWorld(tx + dx, ty + dy);
        hl.setPosition(tp.x, tp.y + 16);
        hl.setTexture(isValid ? 'grid_valid' : 'grid_invalid');
        hl.setVisible(true);
      }
    }
    for (let i = hIdx; i < this.buildGridHighlights.length; i++) {
      this.buildGridHighlights[i].setVisible(false);
    }

    if (isValid) {
      this.buildGhostSprite.setTint(0x4ade80); // Vibrant Emerald Green tint
      this.buildGhostSprite.setAlpha(0.84);
    } else {
      this.buildGhostSprite.setTint(0xf87171); // Crisp Rose Red tint
      this.buildGhostSprite.setAlpha(0.68);
    }

    const attachableCornerPreview =
      !this.movingBuildingId && isLampBuildingType(this.buildModeType)
        ? findAttachableCornerPost(
            this.buildingSystem.buildings,
            this.buildModeType,
            tx,
            ty,
            effectiveOwnerId
          )
        : null;
    const comboHint = attachableCornerPreview
      ? '🏮 ခြံထောင့်တိုင်ပေါ်တွင် တစ်ကွက်တည်း ပေါင်းစပ်တပ်ဆင်မည်'
      : isValid && hoverFarmPlot && !this.movingBuildingId && isFenceBuildingType(this.buildModeType)
      ? hoverFarmRole === 'planting_interior'
        ? '💡 အပြင်ဘက် ခြံစည်းရိုးနယ်နိမိတ်ပေါ်တွင် ဆောက်ပါ (အတွင်းဘက်တွင် သီးနှံစိုက်နိုင်သည်)'
        : hoverFarmRole === 'gate_threshold' && !isFenceGateType(this.buildModeType)
        ? '🚪 ဤနေရာသည် ခြံဝင်ပေါက် (Gate) နေရာဖြစ်သည်'
        : undefined
      : undefined;

    const ownedBuildingAtTile = !this.movingBuildingId
      ? this.buildingSystem.buildings.find(
          (b) =>
            tx >= b.tileX &&
            tx < b.tileX + b.width &&
            ty >= b.tileY &&
            ty < b.tileY + b.height &&
            this.buildingSystem.isPersonalBuilding(
              b,
              this.networkSystem.localPlayerId || undefined,
              this.playerProfile.name
            )
        ) || null
      : null;

    if (this.onPlacementStatusChange) {
      this.onPlacementStatusChange({
        active: true,
        buildingType: this.buildModeType,
        isMoving: !!this.movingBuildingId,
        tileX: tx,
        tileY: ty,
        rotation: this.buildRotation,
        valid: isValid,
        reason: !hasItemOrMoving ? insufficientReason : check.reason,
        stockLabel,
        comboHint,
        ownedBuildingAtTile,
        isPinned: this.isPlacementPinned,
      });
    }
    this.emitBuildTargetScreenAnchor(ghostX, ghostY);
  }

  public confirmPlacementFromUI(tx?: number, ty?: number): void {
    const targetX = tx ?? this.selectedPlacementTile.tx;
    const targetY = ty ?? this.selectedPlacementTile.ty;
    this.confirmBuildingPlacement(targetX, targetY);
  }

  public confirmBuildingPlacement(tx: number, ty: number): void {
    if (!this.buildModeType) return;
    if (Date.now() < this.placementCooldown) return;

    const remotePositions = Array.from(this.remotePlayerSprites.values()).map((rp) => {
      const tile = MapSystem.worldToTile(rp.sprite.x, rp.sprite.y - 16);
      return { x: tile.tx, y: tile.ty };
    });

    const npcPositions = this.townNpcs.map((n) => ({ tileX: n.tileX, tileY: n.tileY }));
    const resourcePositions = this.resourceSystem.nodes
      .filter((n) => !n.depletedUntil || n.depletedUntil <= Date.now())
      .map((n) => ({ tileX: n.tileX, tileY: n.tileY }));

    const ownerUid = this.networkSystem.localPlayerId || undefined;
    const effectiveOwnerId = ownerUid || this.playerProfile.name;

    // 1. Move Mode Execution
    if (this.movingBuildingId) {
      const prevTarget = this.buildingSystem.buildings.find((b) => b.id === this.movingBuildingId);
      const prevSnapshot = prevTarget ? { ...prevTarget } : undefined;

      const moved = this.buildingSystem.moveBuilding(
        this.movingBuildingId,
        tx,
        ty,
        this.mapSystem,
        { x: this.playerTileX, y: this.playerTileY },
        remotePositions,
        npcPositions,
        resourcePositions,
        this.buildRotation,
        effectiveOwnerId,
        this.networkSystem?.farmCropTiles
      );

      if (moved) {
        if (prevSnapshot) {
          this.pendingPlacements.set(moved.id, {
            building: { ...moved },
            usedRawFence: false,
            isMove: true,
            prevBuilding: prevSnapshot,
          });
        }
        SoundSynth.playBuild();
        this.spawnFloatingText(moved.tileX, moved.tileY, 'အဆောက်အအုံရွှေ့ပြောင်းပြီးပါပြီ!', '#4ade80');
        this.renderPlacedBuildings();
        this.networkSystem.broadcastBuilding(moved);
        this.nudgePlayerIfInsideBuilding(moved.tileX, moved.tileY, moved.width, moved.height);
        this.setBuildMode(null);
        if (this.onBuildingBuilt) this.onBuildingBuilt(true);
        if (this.onStateChanged) this.onStateChanged();
      } else {
        SoundSynth.playRustle();
        if (this.lastPlacementCheck.reason) {
          this.spawnFloatingText(tx, ty, this.lastPlacementCheck.reason, '#f87171');
        }
      }
      return;
    }

    // 2. New Placement Execution (with single-unit continuous fence/post/gate deduction)
    let usedRawFence = false;
    if (isFenceBuildingType(this.buildModeType)) {
      const plan = getContinuousFenceCostPlan(this.inventorySystem, this.buildModeType);
      if (!plan.canAfford) {
        const msg = formatFenceInsufficientMessage(plan, this.buildModeType);
        SoundSynth.playRustle();
        this.spawnFloatingText(tx, ty, msg, '#fbbf24');
        this.onPlacementNotice?.(msg, 'warning');
        this.setBuildMode(null);
        return;
      }

      const preCheck = this.buildingSystem.canPlaceBuilding(
        this.buildModeType,
        tx,
        ty,
        this.mapSystem,
        { x: this.playerTileX, y: this.playerTileY },
        remotePositions,
        npcPositions,
        resourcePositions,
        undefined,
        {
          ownerId: effectiveOwnerId,
          checkLandOwnership: true,
          crops: this.networkSystem?.farmCropTiles,
        }
      );
      if (!preCheck.valid) {
        SoundSynth.playRustle();
        if (preCheck.reason) {
          this.spawnFloatingText(tx, ty, preCheck.reason, '#f87171');
        }
        return;
      }

      if (plan.source === 'raw') {
        const req = getFenceRawMaterialRequirement(this.buildModeType);
        if (req.wood > 0) this.inventorySystem.removeItem('wood', req.wood);
        if (req.stone > 0) this.inventorySystem.removeItem('stone', req.stone);
        if (req.fiber > 0) this.inventorySystem.removeItem('fiber', req.fiber);
        this.inventorySystem.addItem(this.buildModeType, 1);
        usedRawFence = true;
      }
    }

    const placedLampType = !this.movingBuildingId && isLampBuildingType(this.buildModeType)
      ? (this.buildModeType as LampBuildingType)
      : null;
    const existingCornerBefore = placedLampType
      ? findAttachableCornerPost(
          this.buildingSystem.buildings,
          placedLampType,
          tx,
          ty,
          effectiveOwnerId
        )
      : null;

    const placed = this.buildingSystem.placeBuilding(
      this.buildModeType,
      tx,
      ty,
      this.playerProfile.name,
      this.mapSystem,
      this.inventorySystem,
      { x: this.playerTileX, y: this.playerTileY },
      remotePositions,
      npcPositions,
      resourcePositions,
      this.buildRotation,
      effectiveOwnerId,
      this.networkSystem?.farmCropTiles
    );

    if (placed) {
      const isCornerLampAttach = Boolean(existingCornerBefore && placedLampType);
      const outgoingBuilding: PlacedBuilding =
        isCornerLampAttach && placedLampType
          ? {
              id: `bld_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              type: placedLampType,
              tileX: tx,
              tileY: ty,
              width: 1,
              height: 1,
              rotation: 0,
              placedBy: this.playerProfile.name,
              ownerId: effectiveOwnerId,
              createdAt: Date.now(),
            }
          : placed;

      this.pendingPlacements.set(outgoingBuilding.id, {
        building: { ...outgoingBuilding },
        usedRawFence,
        isMove: false,
        attachedToCornerId: existingCornerBefore?.id,
      });
      SoundSynth.playBuild();
      this.spawnFloatingText(
        placed.tileX,
        placed.tileY,
        isCornerLampAttach ? '🏮 ခြံထောင့်တိုင်ပေါ် မီးအိမ်တပ်ဆင်ပြီး!' : 'အဆောက်အအုံဆောက်လုပ်ပြီးပါပြီ!',
        '#4ade80'
      );
      this.renderPlacedBuildings();
      this.networkSystem.broadcastBuilding(outgoingBuilding, usedRawFence);
      this.nudgePlayerIfInsideBuilding(placed.tileX, placed.tileY, placed.width, placed.height);

      if (this.onBuildingBuilt) this.onBuildingBuilt(false);
      if (this.onStateChanged) this.onStateChanged();

      if (isFenceBuildingType(this.buildModeType)) {
        const nextPlan = getContinuousFenceCostPlan(this.inventorySystem, this.buildModeType);
        if (!nextPlan.canAfford) {
          const msg = formatFenceInsufficientMessage(nextPlan, this.buildModeType);
          this.setBuildMode(null);
          this.spawnFloatingText(tx, ty, msg, '#fbbf24');
          this.onPlacementNotice?.(msg, 'warning');
        } else {
          const placedType = this.buildModeType;
          const nextTile = getNextContinuousFenceTile(
            this.mapSystem,
            tx,
            ty,
            this.buildRotation,
            (nx, ny) =>
              this.buildingSystem.canPlaceBuilding(
                placedType,
                nx,
                ny,
                this.mapSystem,
                { x: this.playerTileX, y: this.playerTileY },
                remotePositions,
                npcPositions,
                resourcePositions,
                undefined,
                {
                  ownerId: effectiveOwnerId,
                  checkLandOwnership: true,
                  crops: this.networkSystem?.farmCropTiles,
                }
              ).valid
          );
          const nextTx = nextTile ? nextTile.tileX : tx;
          const nextTy = nextTile ? nextTile.tileY : ty;
          this.buildInputState = handleBuildModePlacementConfirmed(this.buildInputState, {
            nextAutoTile: { tx: nextTx, ty: nextTy },
          });
          this.isPlacementPinned = this.buildInputState.isPlacementPinned;
          this.updateBuildPreview(nextTx, nextTy);
        }
      } else if (isDecorativePathType(this.buildModeType)) {
        const remainingPaths = this.inventorySystem.getItemCount(this.buildModeType);
        if (remainingPaths <= 0) {
          this.setBuildMode(null);
        } else {
          const placedType = this.buildModeType;
          const nextTile = getNextContinuousPathTile(
            this.mapSystem,
            tx,
            ty,
            this.buildRotation,
            (nx, ny) =>
              this.buildingSystem.canPlaceBuilding(
                placedType,
                nx,
                ny,
                this.mapSystem,
                { x: this.playerTileX, y: this.playerTileY },
                remotePositions,
                npcPositions,
                resourcePositions,
                undefined,
                {
                  ownerId: effectiveOwnerId,
                  checkLandOwnership: true,
                  crops: this.networkSystem?.farmCropTiles,
                }
              ).valid
          );
          const nextTx = nextTile ? nextTile.tileX : tx;
          const nextTy = nextTile ? nextTile.tileY : ty;
          this.buildInputState = handleBuildModePlacementConfirmed(this.buildInputState, {
            nextAutoTile: { tx: nextTx, ty: nextTy },
          });
          this.isPlacementPinned = this.buildInputState.isPlacementPinned;
          this.updateBuildPreview(nextTx, nextTy);
        }
      } else if (!this.inventorySystem.hasItem(this.buildModeType, 1)) {
        this.setBuildMode(null);
      } else {
        this.buildInputState = handleBuildModePlacementConfirmed(this.buildInputState);
        this.isPlacementPinned = this.buildInputState.isPlacementPinned;
        this.updateBuildPreview(tx, ty);
      }
    } else {
      if (usedRawFence && isFenceBuildingType(this.buildModeType)) {
        const req = getFenceRawMaterialRequirement(this.buildModeType);
        this.inventorySystem.removeItem(this.buildModeType, 1);
        if (req.wood > 0) this.inventorySystem.addItem('wood', req.wood);
        if (req.stone > 0) this.inventorySystem.addItem('stone', req.stone);
        if (req.fiber > 0) this.inventorySystem.addItem('fiber', req.fiber);
      }
      SoundSynth.playRustle();
      if (this.lastPlacementCheck.reason) {
        this.spawnFloatingText(tx, ty, this.lastPlacementCheck.reason, '#f87171');
      }
    }
  }

  /**
   * Safely nudges the player outside a newly placed or moved building footprint
   * to guarantee the player NEVER gets stuck inside an obstacle!
   */
  private nudgePlayerIfInsideBuilding(bX: number, bY: number, width: number, height: number): void {
    const pIntX = Math.round(this.playerTileX);
    const pIntY = Math.round(this.playerTileY);

    if (pIntX >= bX && pIntX < bX + width && pIntY >= bY && pIntY < bY + height) {
      const candidates = [
        { x: bX - 1, y: bY },
        { x: bX + width, y: bY },
        { x: bX, y: bY - 1 },
        { x: bX, y: bY + height },
        { x: bX - 1, y: bY + height },
        { x: bX + width, y: bY - 1 },
      ];
      for (const c of candidates) {
        if (this.mapSystem.isWalkable(c.x, c.y)) {
          this.playerTileX = c.x;
          this.playerTileY = c.y;
          break;
        }
      }
    }
  }

  private handleClickMoveOrGather(tx: number, ty: number): void {
    if (this.isGathering) return;

    if (this.fishingState) {
      const distFishing = Math.hypot(
        this.fishingState.node.tileX - tx,
        this.fishingState.node.tileY - ty
      );
      if (distFishing <= 1.5) {
        this.triggerFishingCatch();
        return;
      }
      this.cancelFishing(false);
    }

    // Check if clicked directly on an active Night Mushroom (night-only)
    if (this.currentAtmosphereSnapshot?.isNight) {
      for (const entry of this.nightMushroomVisuals.values()) {
        const m = entry.node;
        if (!m.active) continue;
        if (Math.hypot(m.tileX - tx, m.tileY - ty) <= 1.25) {
          if (Math.hypot(m.tileX - this.playerTileX, m.tileY - this.playerTileY) <= 2.3) {
            this.triggerMushroomGather(m);
            return;
          }
          this.walkTowardsTile(m.tileX, m.tileY);
          return;
        }
      }
    }

    // Check if clicked directly on an alive Server Wildlife entity
    let tappedWildlife: WildlifeStateSnapshot | null = null;
    let bestTapDist = 1.45;
    for (const entry of this.serverWildlifeVisuals.values()) {
      const w = entry.state;
      if (!w.alive) continue;
      const d = Math.hypot(w.tileX - tx, w.tileY - ty);
      if (d <= bestTapDist) {
        bestTapDist = d;
        tappedWildlife = w;
      }
    }
    if (tappedWildlife) {
      const distToPlayer = Math.hypot(tappedWildlife.tileX - this.playerTileX, tappedWildlife.tileY - this.playerTileY);
      if (distToPlayer <= 2.85) {
        this.triggerWildlifeAttack(tappedWildlife);
        return;
      }
      this.walkTowardsTile(tappedWildlife.tileX, tappedWildlife.tileY);
      return;
    }

    // Check if clicked directly on an interactive node
    const nearby = this.resourceSystem.getNearbyNode(tx, ty, 1.2);
    if (nearby) {
      const distToPlayer = Math.hypot(nearby.tileX - this.playerTileX, nearby.tileY - this.playerTileY);
      if (distToPlayer <= 1.8) {
        this.startGathering(nearby);
        return;
      }
    }

    // Otherwise walk towards tile if in bounds
    if (this.mapSystem.isTileInBounds(tx, ty)) {
      this.walkTowardsTile(tx, ty);
    }
  }

  private walkTowardsTile(targetTx: number, targetTy: number): void {
    const dx = targetTx - this.playerTileX;
    const dy = targetTy - this.playerTileY;

    let stepX = 0;
    let stepY = 0;

    if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) > 0.1) {
      stepX = Math.sign(dx);
    } else if (Math.abs(dy) > 0.1) {
      stepY = Math.sign(dy);
    }

    const nextTx = Math.round(this.playerTileX + stepX * 0.65);
    const nextTy = Math.round(this.playerTileY + stepY * 0.65);

    if (this.mapSystem.isWalkable(nextTx, nextTy)) {
      this.playerTileX += stepX * 0.45;
      this.playerTileY += stepY * 0.45;
      if (stepX > 0) this.playerDirection = 'right';
      else if (stepX < 0) this.playerDirection = 'left';
      else if (stepY > 0) this.playerDirection = 'down';
      else if (stepY < 0) this.playerDirection = 'up';
    }
  }

  private getLiveBenchOccupancy(benchId: string, maxOccupants: number): (string | null)[] {
    const base = this.networkSystem.benchSeats.get(benchId) || [];
    const out: (string | null)[] = Array.from({ length: maxOccupants }, (_, i) => base[i] ?? null);
    const localId = this.networkSystem.localPlayerId || '__local__';
    if (
      this.localSeatedBenchId === benchId &&
      this.localSeatedSeatIndex !== null &&
      this.localSeatedSeatIndex >= 0 &&
      this.localSeatedSeatIndex < out.length &&
      !out[this.localSeatedSeatIndex]
    ) {
      out[this.localSeatedSeatIndex] = localId;
    }
    return out;
  }

  private sitOnNearbyBench(bench: TwoSeaterBenchDef): void {
    const localId = this.networkSystem.localPlayerId || '__local__';
    const maxOccupants = bench.maxOccupants ?? 2;
    const targetLen = maxOccupants > 2 ? maxOccupants : 2;
    const rawExisting = this.networkSystem.benchSeats.get(bench.id) || [];
    const existingSeats: (string | null)[] = Array.from(
      { length: targetLen },
      (_, i) => rawExisting[i] ?? null
    );
    let seatIdx: number | null = null;
    for (let i = 0; i < maxOccupants; i++) {
      if (!existingSeats[i] || existingSeats[i] === localId) {
        seatIdx = i;
        break;
      }
    }

    if (seatIdx === null) {
      SoundSynth.playRustle();
      this.spawnFloatingText(
        bench.tileX,
        bench.tileY,
        maxOccupants === 1
          ? 'ဤနေရာတွင် အခြားသူတစ်ဦး အသုံးပြုနေပါသည်'
          : maxOccupants > 2
          ? `ဤ ${maxOccupants} ဦးထိုင် နားနေနေရာ ပြည့်နေပါပြီ`
          : 'ဤထိုင်ခုံ ၂ နေရာစလုံး ပြည့်နေပါပြီ',
        '#fbbf24'
      );
      return;
    }

    if (bench.playgroundKind === 'slide') {
      this.preSitTile = { x: bench.tileX, y: bench.tileY + 1 };
    } else if (this.isPositionWalkable(this.playerTileX, this.playerTileY)) {
      this.preSitTile = { x: this.playerTileX, y: this.playerTileY };
    } else {
      this.preSitTile = { x: this.lastValidWalkableX, y: this.lastValidWalkableY };
    }

    this.stowWaterBucket();
    this.localJumpStartedAt = 0;
    this.smoothMoveX = 0;
    this.smoothMoveY = 0;
    this.isMoving = false;
    this.localSeatedBenchId = bench.id;
    this.localSeatedSeatIndex = seatIdx;
    this.localRideStartedAt = bench.playgroundKind ? Date.now() : 0;
    const seatFacing = bench.seatOffsets[seatIdx]?.facing ?? bench.facing;
    this.playerDirection = seatFacing;

    const updatedSeats = [...existingSeats];
    updatedSeats[seatIdx] = localId;
    this.networkSystem.benchSeats.set(bench.id, updatedSeats);

    this.networkSystem.sitOnBench(bench.id, seatIdx);
    this.networkSystem.broadcastActionState(bench.tileX, bench.tileY, seatFacing, 'idle');
    SoundSynth.playRustle();
  }

  private standUpFromBench(broadcast = true): void {
    if (!this.localSeatedBenchId) return;
    const benchId = this.localSeatedBenchId;
    const localId = this.networkSystem.localPlayerId || '__local__';

    const existingSeats = this.networkSystem.benchSeats.get(benchId);
    if (existingSeats) {
      this.networkSystem.benchSeats.set(
        benchId,
        existingSeats.map((occ) => (occ === localId ? null : occ))
      );
    }

    this.localSeatedBenchId = null;
    this.localSeatedSeatIndex = null;
    this.localRideStartedAt = 0;

    if (this.preSitTile && this.isPositionWalkable(this.preSitTile.x, this.preSitTile.y)) {
      this.playerTileX = this.preSitTile.x;
      this.playerTileY = this.preSitTile.y;
    } else {
      const safe = this.mapSystem.findNearestWalkableTile(this.playerTileX, this.playerTileY);
      this.playerTileX = safe.tileX;
      this.playerTileY = safe.tileY;
    }
    this.preSitTile = null;
    this.lastValidWalkableX = this.playerTileX;
    this.lastValidWalkableY = this.playerTileY;

    this.playerSprite?.setScale(CHARACTER_WORLD_SCALE, CHARACTER_WORLD_SCALE);
    this.playerSprite?.setAngle(0);

    if (broadcast) {
      this.networkSystem.standFromBench();
      this.networkSystem.broadcastActionState(this.playerTileX, this.playerTileY, this.playerDirection, 'idle');
    }
  }

  public triggerJump(): boolean {
    const nowMs = Date.now();
    const isAlreadyJumping =
      this.localJumpStartedAt > 0 && nowMs - this.localJumpStartedAt < this.localJumpDurationMs;
    const inCooldown = nowMs < this.localJumpCooldownUntil;
    const allowed = canTriggerLocalJump({
      isUiOverlayOpen: this.isUiOverlayOpen,
      isDomTextInputFocused: WorldScene.isDomTextInputFocused(),
      isSeated: Boolean(this.localSeatedBenchId),
      isGathering: this.isGathering,
      isFishing: Boolean(this.fishingState),
      isAlreadyJumping,
      inCooldown,
    });
    if (!allowed) return false;

    this.localJumpStartedAt = nowMs;
    this.localJumpDurationMs = JUMP_DURATION_MS;
    this.localJumpCooldownUntil = nowMs + JUMP_DURATION_MS + JUMP_COOLDOWN_MS;
    SoundSynth.playRustle();
    this.networkSystem.triggerJump(nowMs);
    return true;
  }

  public openManageForBuilding(buildingId: string): boolean {
    const target = this.buildingSystem?.buildings.find((b) => b.id === buildingId);
    if (!target) return false;
    const isOwner = this.buildingSystem.isPersonalBuilding(
      target,
      this.networkSystem.localPlayerId || undefined,
      this.playerProfile.name
    );
    if (!isOwner) return false;
    SoundSynth.playRustle();
    this.onSelectPlacedBuilding?.(target);
    return true;
  }

  public openNearbyFarmPlotModal(): boolean {
    if (!this.nearbyFarmPlot || !this.onSelectFarmPlot) return false;
    SoundSynth.playRustle();
    this.onSelectFarmPlot(this.nearbyFarmPlot);
    return true;
  }

  public triggerInteraction(): void {
    if (this.isGathering) return;

    // -1. Stand up cleanly if locally seated on a lakeside 2-seater bench
    if (this.localSeatedBenchId) {
      this.standUpFromBench(true);
      return;
    }

    // 0. Active Fishing Timing Trigger (Works seamlessly with [E] key and Mobile [E] Touch Button)
    if (this.fishingState) {
      this.triggerFishingCatch();
      return;
    }

    // 1. Town Shop check
    if (this.isNearShop) {
      SoundSynth.playCoin();
      if (this.onOpenUIModal) this.onOpenUIModal('shop');
      return;
    }

    // 1A. Farmer NPC Seed Shop (South of Mirror Lake at 39,90)
    if (this.isNearFarmerNpc) {
      SoundSynth.playCoin();
      if (this.onOpenUIModal) this.onOpenUIModal('farmer_shop');
      return;
    }

    // 1B. Village Water Well (South of Mirror Lake at 35,87)
    if (this.isNearWaterWell) {
      void this.triggerWellFetchWater();
      return;
    }

    // 1C. Aunty Gyi Clothing Boutique
    if (this.isNearClothingShop) {
      SoundSynth.playCoin();
      if (this.onOpenUIModal) this.onOpenUIModal('clothing_shop');
      return;
    }

    // 2. Crafting Station check -> Building & Crafting (Tools tab)
    if (this.isNearCraftStation) {
      SoundSynth.playBuild();
      if (this.onOpenUIModal) this.onOpenUIModal('crafting');
      return;
    }

    // 3. Modular Fence Gate Toggle (Open/Close via [E] for smooth walk-through)
    if (this.nearbyGateBuilding) {
      if (this.onToggleGate) {
        SoundSynth.playRustle();
        this.onToggleGate(this.nearbyGateBuilding.id);
      } else {
        const toggled = this.buildingSystem.toggleGate(this.nearbyGateBuilding.id, this.mapSystem);
        if (toggled) {
          SoundSynth.playRustle();
          this.renderPlacedBuildings();
          this.networkSystem.toggleGate(this.nearbyGateBuilding.id);
          this.onStateChanged?.();
        }
      }
      return;
    }

    // 3A. Step 61: Seed Planting Mode, Ripe Crop Harvest & Dry Crop Watering
    if (this.activeSeedItemId) {
      void this.attemptPlantSeed(this.seedTargetTile.tx, this.seedTargetTile.ty);
      return;
    }

    if (this.nearbyHarvestCrop) {
      void this.triggerCropHarvest(this.nearbyHarvestCrop);
      return;
    }

    if (this.nearbyDryCrop) {
      void this.triggerCropWater(this.nearbyDryCrop);
      return;
    }

    // 3B. Personal/Visitor House Front Door Entry (takes priority over generic house manage unless standing closer to mailbox/storage)
    const placedIsUtilityCloser =
      this.nearbyPlacedBuilding &&
      (this.nearbyPlacedBuilding.type === 'wooden_mailbox' ||
        this.nearbyPlacedBuilding.type === 'storage_box') &&
      this.nearbyPlacedBuildingDist < this.nearbyEnterableHouseDist;

    if (this.nearbyEnterableHouse && !placedIsUtilityCloser) {
      SoundSynth.playRustle();
      this.onRequestEnterHouse?.(this.nearbyEnterableHouse);
      return;
    }

    // 3C. Placed Building check (Mailbox, Storage, Cottage, Fence, Lantern, Campfire)
    if (this.nearbyPlacedBuilding) {
      if (this.nearbyPlacedBuilding.type === 'wooden_mailbox') {
        SoundSynth.playSuccess();
        this.onOpenMailbox?.(this.nearbyPlacedBuilding);
        return;
      }
      if (this.nearbyPlacedBuilding.type === 'storage_box') {
        SoundSynth.playSuccess();
        if (this.onOpenUIModal) this.onOpenUIModal('storage', this.nearbyPlacedBuilding);
        return;
      }
      if (this.onSelectPlacedBuilding) {
        this.onSelectPlacedBuilding(this.nearbyPlacedBuilding);
        return;
      }
    }

    // 4. Resource Node vs Lakeside 2-Seater Bench proximity
    const nearbyNode = this.resourceSystem.getNearbyNode(this.playerTileX, this.playerTileY, 1.65);
    const nodeDist = nearbyNode
      ? Math.hypot(nearbyNode.tileX - this.playerTileX, nearbyNode.tileY - this.playerTileY)
      : Number.POSITIVE_INFINITY;
    const benchDist = this.nearbyDoubleBench
      ? Math.hypot(this.nearbyDoubleBench.tileX - this.playerTileX, this.nearbyDoubleBench.tileY - this.playerTileY)
      : Number.POSITIVE_INFINITY;

    if (this.nearbyDoubleBench && (!nearbyNode || benchDist < nodeDist)) {
      this.sitOnNearbyBench(this.nearbyDoubleBench);
      return;
    }

    if (this.nearbyNightMushroom && this.currentAtmosphereSnapshot?.isNight) {
      this.triggerMushroomGather(this.nearbyNightMushroom);
      return;
    }

    const wildlifeDist = this.nearbyServerWildlife
      ? Math.hypot(this.nearbyServerWildlife.tileX - this.playerTileX, this.nearbyServerWildlife.tileY - this.playerTileY)
      : Number.POSITIVE_INFINITY;
    if (this.nearbyServerWildlife && (!nearbyNode || wildlifeDist <= nodeDist + 0.35)) {
      this.triggerWildlifeAttack(this.nearbyServerWildlife);
      return;
    }

    if (nearbyNode) {
      this.startGathering(nearbyNode);
      return;
    }

    if (this.nearbyDoubleBench) {
      this.sitOnNearbyBench(this.nearbyDoubleBench);
      return;
    }

    // 5. Campfire cooking check -> Dedicated Food & Cooking UI
    if (this.isNearCampfire) {
      if (this.onOpenUIModal) this.onOpenUIModal('food', { filter: 'campfire' });
      return;
    }

    // 5B. Step 87: Northern Ranch Zone Livestock Merchants (must precede generic village NPC check)
    if (this.nearbyLivestockMerchant && this.onSelectLivestockMerchant) {
      SoundSynth.playRustle();
      this.onSelectLivestockMerchant(this.nearbyLivestockMerchant);
      return;
    }

    // 5C. Step 95: Town Center Pet Shop & Living Pet Interaction
    if (this.nearbyPetShopMerchant && this.onOpenPetShop) {
      SoundSynth.playRustle();
      this.onOpenPetShop();
      return;
    }
    if (this.nearbyPetId && this.onSelectPet) {
      SoundSynth.playRustle();
      this.onSelectPet(this.nearbyPetId);
      return;
    }

    // 6. Friendly Village NPC conversation check (Baker, Florist, Elder, Farmer)
    if (this.nearbyVillageNpc) {
      SoundSynth.playRustle();
      this.spawnFloatingText(Math.round(this.playerTileX), Math.round(this.playerTileY) - 1, this.nearbyVillageNpc.message, '#fde68a');
      return;
    }

    // 7. Zone Entrance Signpost directional hint
    if (this.nearbySignpost) {
      SoundSynth.playRustle();
      this.spawnFloatingText(this.nearbySignpost.tileX, this.nearbySignpost.tileY, this.nearbySignpost.hint, this.nearbySignpost.color);
      return;
    }

    // 8. Farming District Plot purchase / management modal
    if (this.nearbyFarmPlot && this.onSelectFarmPlot) {
      SoundSynth.playRustle();
      this.onSelectFarmPlot(this.nearbyFarmPlot);
      return;
    }

    // 8B. Homestead Land Parcel ownership / purchase modal
    if (this.nearbyLandParcel && this.onSelectLandParcel) {
      SoundSynth.playRustle();
      this.onSelectLandParcel(this.nearbyLandParcel);
      return;
    }

    // 8C. Step 86: Northern Ranch Zone plot ownership / purchase modal
    if (this.nearbyRanchPlot && this.onSelectRanchPlot) {
      SoundSynth.playRustle();
      this.onSelectRanchPlot(this.nearbyRanchPlot);
      return;
    }

    // 8D. Step 88: Ranch Building (Chicken Coop / Cow Barn / Pig Pen) management / info modal
    if (this.nearbyRanchBuilding && this.onSelectRanchBuilding) {
      SoundSynth.playRustle();
      this.onSelectRanchBuilding(this.nearbyRanchBuilding);
      return;
    }

    // 9. Non-solid placed decorations & walkable decorative paths fallback ([E] to move/remove)
    if (this.nearbyNonSolidDecor && this.onSelectPlacedBuilding) {
      SoundSynth.playRustle();
      this.onSelectPlacedBuilding(this.nearbyNonSolidDecor);
    }
  }

  private getDirectionRowOffset(dir: 'down' | 'left' | 'right' | 'up'): number {
    return dir === 'down' ? 0 : dir === 'left' ? 4 : dir === 'right' ? 8 : 12;
  }

  private isPositionBlockedBySeatedPlayer(tx: number, ty: number): boolean {
    if (!this.networkSystem || this.networkSystem.benchSeats.size === 0) return false;
    const localId = this.networkSystem.localPlayerId || '__local__';
    const hw = MAP_CONFIG.TILE_WIDTH / 2;
    const hh = MAP_CONFIG.TILE_HEIGHT / 2;
    for (const [benchId, seats] of this.networkSystem.benchSeats.entries()) {
      if (this.localSeatedBenchId === benchId) continue;
      if (!seats.some((s) => Boolean(s && s !== localId))) continue;
      const bench = resolveBenchDef(benchId, this.buildingSystem?.buildings);
      if (!bench) continue;
      const bw = MapSystem.tileToWorld(bench.tileX, bench.tileY);
      for (let i = 0; i < seats.length; i++) {
        const occId = seats[i];
        if (!occId || occId === localId) continue;
        const offset = bench.seatOffsets[i];
        if (!offset) continue;
        const wx = bw.x + offset.dx;
        const wy = bw.y + offset.dy;
        const dx = wx - MAP_CONFIG.ORIGIN_X;
        const dy = wy - MAP_CONFIG.ORIGIN_Y;
        const seatFracX = (dx / hw + dy / hh) / 2;
        const seatFracY = (dy / hh - dx / hw) / 2;
        if (Math.hypot(tx - seatFracX, ty - seatFracY) < 0.44) {
          return true;
        }
      }
    }
    return false;
  }

  private isPositionWalkable(tx: number, ty: number): boolean {
    const r = WorldScene.PLAYER_COLLISION_RADIUS;
    const corners: [number, number][] = [
      [tx - r, ty - r],
      [tx + r, ty - r],
      [tx - r, ty + r],
      [tx + r, ty + r],
    ];
    for (const [sx, sy] of corners) {
      if (!this.mapSystem.isWalkable(Math.round(sx), Math.round(sy))) {
        return false;
      }
    }
    if (!this.localSeatedBenchId && this.isPositionBlockedBySeatedPlayer(tx, ty)) {
      return false;
    }
    // Step 88: Solid Ranch Building walls block movement while open doorway tiles remain walkable
    if (this.ranchBuildingVisuals.size > 0) {
      const rtx = Math.round(tx);
      const rty = Math.round(ty);
      for (const { record } of this.ranchBuildingVisuals.values()) {
        if (isTileBlockedByRanchBuilding(record, rtx, rty)) {
          return false;
        }
      }
    }
    // Step 92: Keep players naturally outside fenced Central Livestock Market display pens
    if (isTileInMarketDisplayPen(tx, ty)) {
      return false;
    }
    return true;
  }

  private startGathering(node: ResourceNode): void {
    const gate = this.resourceSystem.canGatherNode(node, this.inventorySystem);
    if (!gate.allowed) {
      SoundSynth.playRustle();
      this.spawnFloatingText(node.tileX, node.tileY, gate.reason || 'ကိရိယာ လိုအပ်သည်', '#f87171');
      if (node.type === 'lake_fish') {
        this.showFishingRodGuidance();
      }
      return;
    }

    if (node.type === 'lake_fish') {
      this.startFishing(node);
      return;
    }

    if (!this.inventorySystem.canFitItem(node.yieldItem, node.yieldAmount)) {
      SoundSynth.playRustle();
      this.spawnFloatingText(
        node.tileX,
        node.tileY,
        '🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိပါ — ပစ္စည်းအချို့ သိမ်း/ရောင်းပါ',
        '#f87171'
      );
      return;
    }

    // Face the resource node smoothly while gathering
    const dx = node.tileX - this.playerTileX;
    const dy = node.tileY - this.playerTileY;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (Math.abs(dx) > 0.05) this.playerDirection = dx >= 0 ? 'right' : 'left';
    } else {
      if (Math.abs(dy) > 0.05) this.playerDirection = dy >= 0 ? 'down' : 'up';
    }

    const actionTool = WorldScene.getToolForResourceNode(node.type);
    this.stowWaterBucket();
    this.localJumpStartedAt = 0;
    this.isGathering = true;
    this.currentGatheringNode = node;
    this.gatherActionTool = actionTool;
    this.gatherStrikeCount = 0;
    this.gatherProgress = 0;
    this.gatherTotalDuration = this.resourceSystem.getGatherDuration(node, this.inventorySystem);

    // Sync initial tool swing frame & multiplayer gathering action state
    if (actionTool) {
      const { x: px, y: py } = MapSystem.tileToWorld(this.playerTileX, this.playerTileY);
      const depth = (this.playerTileX + this.playerTileY) * 100 + 52;
      this.applyToolSwingVisual(
        this.playerSprite,
        this.playerToolSprite,
        px,
        py + 16,
        depth,
        this.playerDirection,
        actionTool,
        0
      );
      this.syncLayerTransformsToBase(this.playerClothingLayerSlots, this.playerSprite, depth);
      this.networkSystem.broadcastActionState(
        this.playerTileX,
        this.playerTileY,
        this.playerDirection,
        'gathering',
        actionTool
      );
    }

    // Subtle anticipation audio on start
    if (node.type === 'bush' || node.type === 'animal') {
      SoundSynth.playRustle();
    }

    this.gatherProgressBarBg.setVisible(true);
    this.gatherProgressBarFill.setVisible(true);
  }

  private applyToolSwingVisual(
    charSprite: Phaser.GameObjects.Sprite,
    toolSprite: Phaser.GameObjects.Sprite,
    footX: number,
    footY: number,
    baseDepth: number,
    direction: 'down' | 'left' | 'right' | 'up',
    tool: ActionToolKind,
    elapsedMs: number
  ) {
    const pose = WorldScene.computeToolSwingPose(direction, tool, elapsedMs);
    const rowOffset = this.getDirectionRowOffset(direction);
    const actionFrame = pose.cyclePhase >= 0.42 && pose.cyclePhase <= 0.72 ? 1 : 0;

    charSprite.setFrame(rowOffset + actionFrame);
    charSprite.setPosition(footX, footY + pose.playerOffsetY);
    charSprite.setAngle(pose.playerLeanAngleDeg);
    charSprite.setScale(
      CHARACTER_WORLD_SCALE * pose.playerSquashX,
      CHARACTER_WORLD_SCALE * pose.playerSquashY
    );

    if (toolSprite.texture.key !== pose.textureKey) {
      toolSprite.setTexture(pose.textureKey);
    }
    toolSprite.setFlipX(pose.flipX);
    toolSprite.setOrigin(pose.flipX ? 0.78 : 0.22, 0.80);
    toolSprite.setPosition(footX + pose.offsetX, footY + pose.offsetY);
    toolSprite.setAngle(pose.angleDeg);
    toolSprite.setDepth(baseDepth + pose.depthOffset);
    toolSprite.setVisible(true);

    return pose;
  }

  private spawnToolImpactEffects(tileX: number, tileY: number, tool: ActionToolKind, nodeId?: string): void {
    const { x, y } = MapSystem.tileToWorld(tileX, tileY);
    const texKey =
      tool === 'axe'
        ? 'fx_chip_wood'
        : tool === 'pickaxe'
        ? 'fx_chip_stone'
        : tool === 'scythe'
        ? 'fx_chip_grass'
        : 'fx_hit_spark';
    const baseDepth = (tileX + tileY) * 100 + 68;

    const particleCount = Math.max(1, Math.min(4, this.qualityProfile.toolParticleCap));
    for (let i = 0; i < particleCount; i++) {
      const angle =
        -Math.PI * 0.85 +
        (i / Math.max(1, particleCount - 1)) * Math.PI * 0.7 +
        (Math.random() - 0.5) * 0.35;
      const dist = 10 + Math.random() * 10;
      const lifeSec = 0.32 + Math.random() * 0.09;
      this.spawnTransientParticle({
        x: x + (Math.random() - 0.5) * 6,
        y: y + 4,
        texKey,
        depth: baseDepth,
        vx: (Math.cos(angle) * dist) / lifeSec,
        vy: (Math.sin(angle) * dist + 7) / lifeSec,
        lifeSec,
        startScale: 0.85 + Math.random() * 0.25,
        endScale: 0.45,
        startAlpha: 1,
        rotSpeed: (Math.random() - 0.5) * 360,
      });
    }

    if (!nodeId) return;

    // Subtle organic impact shake/recoil on target node (never alters tile coordinates)
    const foliage = this.interactiveTreesAndBushes.find(
      (f) => f.tileX === tileX && f.tileY === tileY
    );
    if (foliage) {
      foliage.rustleEnergy = Math.max(foliage.rustleEnergy, 0.95);
      return;
    }

    const nodeSprite = this.resourceSprites.get(nodeId);
    if (nodeSprite && nodeSprite.visible && !nodeSprite.getData('isHitRecoiling')) {
      nodeSprite.setData('isHitRecoiling', true);
      const origScaleX = nodeSprite.scaleX;
      const origScaleY = nodeSprite.scaleY;
      this.tweens.add({
        targets: nodeSprite,
        scaleX: origScaleX * 1.07,
        scaleY: origScaleY * 0.93,
        angle: tool === 'pickaxe' ? -2.5 : 3.5,
        duration: 85,
        yoyo: true,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          nodeSprite.setScale(origScaleX, origScaleY);
          nodeSprite.setAngle(0);
          nodeSprite.setData('isHitRecoiling', false);
        },
      });
    }
  }

  public cancelGathering(silent = false): void {
    if (!this.isGathering) return;
    this.isGathering = false;
    this.currentGatheringNode = null;
    this.gatherActionTool = null;
    this.gatherStrikeCount = 0;
    this.gatherProgress = 0;

    const { x: pScreenX, y: pScreenY } = MapSystem.tileToWorld(this.playerTileX, this.playerTileY);
    this.playerSprite.setPosition(pScreenX, pScreenY + 16);
    this.playerSprite.setAngle(0);
    this.playerSprite.setScale(CHARACTER_WORLD_SCALE, CHARACTER_WORLD_SCALE);
    this.playerSprite.setFrame(this.getDirectionRowOffset(this.playerDirection));
    this.syncLayerTransformsToBase(
      this.playerClothingLayerSlots,
      this.playerSprite,
      (this.playerTileX + this.playerTileY) * 100 + 52
    );
    this.playerToolSprite?.setVisible(false);

    this.gatherProgressBarBg.setVisible(false);
    this.gatherProgressBarFill.setVisible(false);

    this.networkSystem.broadcastActionState(
      this.playerTileX,
      this.playerTileY,
      this.playerDirection,
      'idle'
    );

    if (!silent) {
      this.spawnFloatingText(this.playerTileX, this.playerTileY, 'လုပ်ဆောင်မှု ရပ်နားလိုက်သည်', '#94a3b8');
    }
  }

  public startFishing(node: ResourceNode): void {
    if (this.fishingState || this.isGathering) return;

    if (this.inventorySystem.getRemainingCapacity('fish') < 3) {
      SoundSynth.playRustle();
      this.spawnFloatingText(
        this.playerTileX,
        this.playerTileY,
        '🎒 အိတ်ထဲတွင် ငါး ၃ ကောင်အတွက် နေရာလွတ်မရှိပါ — ပစ္စည်းအချို့ သိမ်း/ရောင်းပါ',
        '#f87171'
      );
      return;
    }

    // Orient character toward fishing water spot
    const dx = node.tileX - this.playerTileX;
    const dy = node.tileY - this.playerTileY;
    if (Math.abs(dx) >= Math.abs(dy)) {
      this.playerDirection = dx >= 0 ? 'right' : 'left';
    } else {
      this.playerDirection = dy >= 0 ? 'down' : 'up';
    }

    this.stowWaterBucket();
    this.localJumpStartedAt = 0;
    const sessionId = `fish_${Date.now()}_${++this.fishingSessionSeq}`;
    this.fishingState = {
      sessionId,
      node,
      phase: 'waiting',
      elapsedMs: 0,
      waitDurationMs: 2000 + Math.floor(Math.random() * 2500),
      biteDurationMs: 4500,
      cursorPos: 0.10,
      cursorDir: 1,
      sweetMin: 0.34,
      sweetMax: 0.66,
      resolved: false,
      pendingServerClaim: false,
    };

    if (this.networkSystem.status === 'connected') {
      this.networkSystem.startFishingSession(node.id, sessionId);
    }

    SoundSynth.playWater();
    this.spawnFloatingText(node.tileX, node.tileY, '🎣 ငါးမျှားကြိုးချလိုက်ပြီ...', '#7dd3fc');
    this.networkSystem.broadcastActionState(this.playerTileX, this.playerTileY, this.playerDirection, 'fishing');
    this.emitFishingHudState(true);
  }

  public triggerFishingCatch(): void {
    if (!this.fishingState || this.fishingState.resolved || this.fishingState.pendingServerClaim) return;
    const fs = this.fishingState;

    if (fs.phase === 'waiting') {
      SoundSynth.playRustle();
      this.spawnFloatingText(this.playerTileX, this.playerTileY, 'စောလွန်းသေးသည် — ငါးကိုက်ချိန်စောင့်ပါ!', '#fbbf24');
      this.cancelFishing(true);
      return;
    }

    const inSweetSpot = fs.cursorPos >= fs.sweetMin && fs.cursorPos <= fs.sweetMax;
    fs.resolved = true;

    if (this.networkSystem.status === 'connected') {
      fs.pendingServerClaim = true;
      this.networkSystem.claimFishingCatch(fs.node.id, fs.sessionId, inSweetSpot);
      return;
    }

    // Offline single-player fallback: strictly 3 fish inside green zone, 0 fish if missed
    if (!inSweetSpot) {
      SoundSynth.playRustle();
      this.spawnFloatingText(
        fs.node.tileX,
        fs.node.tileY,
        'လွဲသွားပြီ — အစိမ်းရောင်ဇုန်ထဲတွင် ဆွဲတင်မှ ငါး ၃ ကောင်ရမည်',
        '#fbbf24'
      );
      this.cancelFishing(true);
      return;
    }

    const now = Date.now();
    if (fs.node.depletedUntil && fs.node.depletedUntil > now) {
      SoundSynth.playRustle();
      this.spawnFloatingText(fs.node.tileX, fs.node.tileY, 'ငါးပြန်ပေါ်ရန် စောင့်ဆိုင်းနေပါသည်', '#f87171');
      this.cancelFishing(true);
      return;
    }

    const remainingCap = this.inventorySystem.getRemainingCapacity('fish');
    if (remainingCap < 3) {
      SoundSynth.playRustle();
      this.spawnFloatingText(
        this.playerTileX,
        this.playerTileY,
        '🎒 အိတ်ထဲတွင် ငါး ၃ ကောင်အတွက် နေရာလွတ်မရှိပါ',
        '#f87171'
      );
      this.cancelFishing(true);
      return;
    }

    const award = 3;
    const harvested = this.resourceSystem.harvestNode(
      fs.node,
      this.inventorySystem,
      this.mapSystem,
      award
    );

    SoundSynth.playSuccess();
    const itemDef = ITEMS[harvested.item as ItemId];
    const nodeName = itemDef ? itemDef.name : harvested.item;
    this.spawnFloatingText(
      fs.node.tileX,
      fs.node.tileY,
      `✨ အထူးအမိ! +${harvested.amount} ${nodeName}`,
      '#4ade80'
    );

    this.renderResourceNodes();
    this.cancelFishing(true);

    this.onResourceGathered?.();
    this.onStateChanged?.();
  }

  public cancelFishing(silent = false): void {
    if (!this.fishingState) return;
    this.fishingState = null;
    this.fishingGraphics?.clear();
    this.hadLocalFishingDraw = false;
    this.networkSystem.broadcastActionState(this.playerTileX, this.playerTileY, this.playerDirection, 'idle');
    this.onFishingStateChange?.(null);
    if (!silent) {
      this.spawnFloatingText(this.playerTileX, this.playerTileY, 'ငါးမျှားခြင်း ရပ်နားလိုက်သည်', '#94a3b8');
    }
  }

  private emitFishingHudState(force = false): void {
    if (!this.onFishingStateChange) return;
    if (!this.fishingState) {
      this.onFishingStateChange(null);
      return;
    }
    const now = Date.now();
    if (!force && now - this.fishingHudLastEmit < 32) return;
    this.fishingHudLastEmit = now;

    const fs = this.fishingState;
    this.onFishingStateChange({
      active: true,
      phase: fs.phase,
      cursorPos: fs.cursorPos,
      sweetMin: fs.sweetMin,
      sweetMax: fs.sweetMax,
      timeLeftRatio: fs.phase === 'bite' ? Math.max(0, 1 - fs.elapsedMs / fs.biteDurationMs) : 1,
    });
  }

  private drawFishingRodVisual(
    g: Phaser.GameObjects.Graphics,
    casterX: number,
    casterY: number,
    direction: 'down' | 'left' | 'right' | 'up',
    targetX: number,
    targetY: number,
    time: number,
    isBiting: boolean
  ): void {
    const dirVec =
      direction === 'right'
        ? { hx: 9, hy: -18, tx: 22, ty: -29 }
        : direction === 'left'
        ? { hx: -9, hy: -18, tx: -22, ty: -29 }
        : direction === 'up'
        ? { hx: 6, hy: -21, tx: 14, ty: -33 }
        : { hx: 7, hy: -15, tx: 16, ty: -27 };

    const handX = casterX + dirVec.hx;
    const handY = casterY + 16 + dirVec.hy;
    const rodTipX = casterX + dirVec.tx;
    const rodTipY = casterY + 16 + dirVec.ty + (isBiting ? Math.sin(time * 0.025) * 2.2 : Math.sin(time * 0.004) * 0.7);

    // Wooden rod shaft & warm handle
    g.lineStyle(2.4, 0x78350f, 1);
    g.beginPath();
    g.moveTo(handX, handY);
    g.lineTo(rodTipX, rodTipY);
    g.strokePath();

    // Subtle rod tip flex highlight
    g.lineStyle(1.4, 0xd97706, 1);
    g.beginPath();
    g.moveTo(handX + (rodTipX - handX) * 0.45, handY + (rodTipY - handY) * 0.45);
    g.lineTo(rodTipX, rodTipY);
    g.strokePath();

    // Bobber position in water
    const bobOffset = isBiting ? Math.sin(time * 0.028) * 3.5 : Math.sin(time * 0.005) * 1.4;
    const bobX = targetX;
    const bobY = targetY + 14 + bobOffset;

    // Fishing line
    g.lineStyle(1, 0xe2e8f0, 0.85);
    g.beginPath();
    g.moveTo(rodTipX, rodTipY);
    g.lineTo(bobX, bobY);
    g.strokePath();

    // Water ripple rings around bobber
    const rippleRadius = isBiting ? 9 + ((time * 0.018) % 6) : 5 + ((time * 0.006) % 4);
    g.lineStyle(isBiting ? 1.8 : 1.1, isBiting ? 0xfacc15 : 0x7dd3fc, isBiting ? 0.85 : 0.55);
    g.strokeEllipse(bobX, targetY + 15, rippleRadius * 2, rippleRadius);

    // Red-and-white float bobber
    g.fillStyle(0xffffff, 1);
    g.fillCircle(bobX, bobY + 1.5, 2.5);
    g.fillStyle(isBiting ? 0xfacc15 : 0xef4444, 1);
    g.fillCircle(bobX, bobY - 0.8, 2.5);
  }

  private finishGathering(): void {
    if (!this.currentGatheringNode) return;

    if (
      !this.inventorySystem.canFitItem(
        this.currentGatheringNode.yieldItem,
        this.currentGatheringNode.yieldAmount
      )
    ) {
      SoundSynth.playRustle();
      this.spawnFloatingText(
        this.currentGatheringNode.tileX,
        this.currentGatheringNode.tileY,
        '🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိပါ',
        '#f87171'
      );
      this.cancelGathering(true);
      return;
    }

    const harvested = this.resourceSystem.harvestNode(
      this.currentGatheringNode,
      this.inventorySystem,
      this.mapSystem
    );

    // Audio & floating text
    SoundSynth.playSuccess();
    const itemDef = ITEMS[harvested.item as ItemId];
    const nodeName = itemDef ? itemDef.name : harvested.item;
    this.spawnFloatingText(
      this.currentGatheringNode.tileX,
      this.currentGatheringNode.tileY,
      `+${harvested.amount} ${nodeName}`,
      '#facc15'
    );

    this.networkSystem.broadcastHarvest(this.currentGatheringNode.id);
    this.renderResourceNodes();

    // Reset gathering state & return cleanly to Idle
    this.isGathering = false;
    this.currentGatheringNode = null;
    this.gatherActionTool = null;
    this.gatherStrikeCount = 0;
    this.gatherProgress = 0;

    const { x: pScreenX, y: pScreenY } = MapSystem.tileToWorld(this.playerTileX, this.playerTileY);
    this.playerSprite.setPosition(pScreenX, pScreenY + 16);
    this.playerSprite.setAngle(0);
    this.playerSprite.setScale(CHARACTER_WORLD_SCALE, CHARACTER_WORLD_SCALE);
    this.playerSprite.setFrame(this.getDirectionRowOffset(this.playerDirection));
    this.syncLayerTransformsToBase(
      this.playerClothingLayerSlots,
      this.playerSprite,
      (this.playerTileX + this.playerTileY) * 100 + 52
    );
    this.playerToolSprite?.setVisible(false);

    this.gatherProgressBarBg.setVisible(false);
    this.gatherProgressBarFill.setVisible(false);

    this.networkSystem.broadcastActionState(
      this.playerTileX,
      this.playerTileY,
      this.playerDirection,
      'idle'
    );

    if (this.onResourceGathered) {
      this.onResourceGathered();
    }
    if (this.onStateChanged) {
      this.onStateChanged();
    }
  }

  public spawnFloatingText(tileX: number, tileY: number, message: string, color = '#ffffff'): void {
    const { x, y } = MapSystem.tileToWorld(tileX, tileY);
    const txt = createCrispWorldText(this, x, y - 20, message, 'floating', {
      color,
    })
      .setOrigin(0.5)
      .setDepth(25060);

    this.tweens.add({
      targets: txt,
      y: y - 55,
      alpha: 0,
      duration: 1300,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        txt.destroy();
      },
    });
  }

  private updateAnimatedFish(time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    const camView = this.cameras.main.worldView;
    const hasCam = camView.width > 0 && camView.height > 0;
    const pad = 150;
    const minX = camView.x - pad;
    const maxX = camView.right + pad;
    const minY = camView.y - pad;
    const maxY = camView.bottom + pad;

    for (const fish of this.animatedFish) {
      // Gentle burst-and-glide swim rhythm + curved shoreline avoidance lookahead (zero allocations)
      const glide = 0.78 + 0.28 * Math.sin(time * 0.0028 + fish.phase);
      const lookX = Math.round(fish.tileX + fish.vx * 0.55);
      const lookY = Math.round(fish.tileY + fish.vy * 0.55);
      const lookTile = this.mapSystem.isTileInBounds(lookX, lookY) ? this.mapSystem.getTile(lookX, lookY) : null;
      const lookClear =
        lookTile === 'water' || (isTileInNaturePark(lookX, lookY) && lookTile === 'bridge');

      if (!lookClear) {
        const turnAngle = (fish.phase % 2 > 1 ? 1 : -1) * 1.35 * dt;
        const cosA = Math.cos(turnAngle);
        const sinA = Math.sin(turnAngle);
        const rvx = fish.vx * cosA - fish.vy * sinA;
        const rvy = fish.vx * sinA + fish.vy * cosA;
        fish.vx = rvx;
        fish.vy = rvy;
      }

      const nextX = fish.tileX + fish.vx * glide * dt;
      const nextY = fish.tileY + fish.vy * glide * dt;
      const checkX = Math.round(nextX);
      const checkY = Math.round(nextY);
      const nextTile = this.mapSystem.isTileInBounds(checkX, checkY) ? this.mapSystem.getTile(checkX, checkY) : null;

      if (
        nextTile === 'water' ||
        (isTileInNaturePark(checkX, checkY) && nextTile === 'bridge')
      ) {
        fish.tileX = nextX;
        fish.tileY = nextY;
      } else {
        // Gentle curved deflection inside water without ever stepping on shore
        const turnX = -fish.vx * 0.78 + fish.vy * 0.58;
        const turnY = -fish.vy * 0.78 - fish.vx * 0.58;
        fish.vx = Math.abs(turnX) < 0.08 && Math.abs(turnY) < 0.08 ? -fish.vx : turnX;
        fish.vy = Math.abs(turnX) < 0.08 && Math.abs(turnY) < 0.08 ? -fish.vy : turnY;
      }

      const { x, y } = MapSystem.tileToWorld(fish.tileX, fish.tileY);
      if (hasCam && (x < minX || x > maxX || y < minY || y > maxY)) {
        if (fish.sprite.visible) fish.sprite.setVisible(false);
        continue;
      }
      if (!fish.sprite.visible) fish.sprite.setVisible(true);

      const bobY = Math.sin(time * 0.0038 + fish.phase) * 1.5;
      fish.sprite.setPosition(x, y + 16 + bobY);
      // Stay cleanly beneath wooden bridges (-19980) and floating lilypads (-19995), above water shimmer (-19997)
      fish.sprite.setDepth(-19995.5);
      fish.sprite.setRotation(Math.sin(time * 0.005 + fish.phase) * 0.06);

      const expectedTex = fish.vx - fish.vy >= 0 ? `${fish.texPrefix}_r` : `${fish.texPrefix}_l`;
      if (fish.sprite.texture.key !== expectedTex) {
        fish.sprite.setTexture(expectedTex);
      }
    }
  }

  private updateJumpingFish(time: number, dt: number): void {
    if (this.jumpingFishPool.length === 0 || this.jumpingFishEligibleTiles.length === 0) return;

    const camView = this.cameras.main.worldView;
    const hasCam = camView.width > 0 && camView.height > 0;

    let activeCount = 0;
    for (const jf of this.jumpingFishPool) {
      if (!jf.active) continue;
      activeCount++;
      jf.age += dt;
      const t = jf.age / jf.duration;
      if (t >= 1) {
        jf.active = false;
        jf.sprite.setVisible(false);
        jf.splash.setVisible(false);
        continue;
      }

      if (t < 0.72) {
        const arc = t / 0.72;
        const arcY = 4 * arc * (1 - arc) * jf.peakH;
        const driftX = (arc - 0.5) * 14 * jf.dirX;
        const depthBase = -3;
        jf.sprite.setVisible(true);
        jf.sprite.setPosition(jf.baseX + driftX, jf.baseY - arcY);
        jf.sprite.setFlipX(jf.dirX < 0);
        jf.sprite.setDepth(depthBase);
        const targetTex = arc < 0.5 ? 'obj_jumping_fish_0' : 'obj_jumping_fish_1';
        if (jf.sprite.texture.key !== targetTex) jf.sprite.setTexture(targetTex);
        jf.sprite.setAlpha(arc < 0.12 ? arc / 0.12 : arc > 0.88 ? (1 - arc) / 0.12 : 0.96);

        if (arc < 0.25) {
          jf.splash.setVisible(true);
          jf.splash.setPosition(jf.baseX - 6 * jf.dirX, jf.baseY + 1);
          jf.splash.setScale(0.45 + arc * 1.4);
          jf.splash.setAlpha(0.55 * (1 - arc / 0.25));
        } else {
          jf.splash.setVisible(false);
        }
      } else {
        jf.sprite.setVisible(false);
        const splashProgress = (t - 0.72) / 0.28;
        jf.splash.setVisible(true);
        jf.splash.setPosition(jf.baseX + 7 * jf.dirX, jf.baseY + 1);
        jf.splash.setScale(0.55 + splashProgress * 0.9);
        jf.splash.setAlpha(0.82 * (1 - splashProgress));
      }
    }

    const maxJumpers = this.qualityProfile.jumpingFishMax;
    if (hasCam && maxJumpers > 0 && time >= this.nextFishJumpAt && activeCount < maxJumpers) {
      this.nextFishJumpAt = time + 1900 + Math.random() * 1700;
      const slot = this.jumpingFishPool.find((j) => !j.active);
      if (!slot) return;

      const pad = 24;
      const count = this.jumpingFishEligibleTiles.length;
      for (let attempt = 0; attempt < 16; attempt++) {
        const pick = this.jumpingFishEligibleTiles[Math.floor(Math.random() * count)];
        const wp = MapSystem.tileToWorld(pick.tx, pick.ty);
        if (
          wp.x >= camView.x + pad &&
          wp.x <= camView.right - pad &&
          wp.y + 16 >= camView.y + pad &&
          wp.y + 16 <= camView.bottom - pad
        ) {
          slot.active = true;
          slot.tileX = pick.tx;
          slot.tileY = pick.ty;
          slot.baseX = wp.x;
          slot.baseY = wp.y + 15;
          slot.age = 0;
          slot.duration = 0.82 + Math.random() * 0.22;
          slot.peakH = 14 + Math.random() * 6;
          slot.dirX = Math.random() < 0.5 ? 1 : -1;
          slot.splashedEntry = false;
          slot.sprite.setTexture('obj_jumping_fish_0').setVisible(true);
          slot.splash.setVisible(false);
          break;
        }
      }
    }
  }

  private updateAnimatedWaterEnvironment(time: number, snap: AtmosphereSnapshot | null = null): void {
    const waterMode = this.qualityProfile.waterAnimationMode;
    const waterIntervalMs = waterMode === 'full' ? 0 : waterMode === 'reduced' ? 65 : 160;
    if (waterIntervalMs > 0 && time - this.lastWaterUpdateAt < waterIntervalMs) {
      return;
    }
    this.lastWaterUpdateAt = time;

    const camView = this.cameras.main.worldView;
    const hasCam = camView.width > 0 && camView.height > 0;
    const pad = this.qualityProfile.cullingPadPx + 20;
    const minX = camView.x - pad;
    const maxX = camView.right + pad;
    const minY = camView.y - pad;
    const maxY = camView.bottom + pad;

    const sunlightFactor = snap?.sunlightFactor ?? 1;
    const phase = snap?.phase ?? 'day';
    const rainIntensity = snap?.effectiveRainIntensity ?? 0;
    const shimmerMul = (0.44 + 0.56 * sunlightFactor) * (1 - rainIntensity * 0.32);
    const reflectionTint = phase === 'evening' ? 0xfdba74 : phase === 'night' ? 0xbae6fd : 0xffffff;
    const expectedGlintKey = phase === 'night' ? 'fx_water_moon_glint' : 'fx_water_sun_glint';
    const allowReflections = this.qualityProfile.waterReflectionsEnabled;

    for (const item of this.animatedWaterProps) {
      if (!allowReflections && (item.kind === 'glint' || item.kind === 'reflection')) {
        if (item.sprite.visible) item.sprite.setVisible(false);
        continue;
      }
      if (waterMode === 'minimal' && (item.kind === 'swirl' || item.kind === 'shimmer' || item.kind === 'fountain_ripple')) {
        if (item.sprite.visible) item.sprite.setVisible(false);
        continue;
      }

      if (hasCam) {
        const sx = item.baseX;
        const sy = item.baseY;
        if (sx < minX || sx > maxX || sy < minY || sy > maxY) {
          if (item.sprite.visible) item.sprite.setVisible(false);
          continue;
        }
        if (!item.sprite.visible) item.sprite.setVisible(true);
      }

      if (waterMode === 'minimal' && (item.kind === 'lily' || item.kind === 'reed')) {
        continue;
      }

      if (item.kind === 'fountain_ripple') {
        const frameIdx = Math.floor((time + item.phase * 1000) / 420) % 2;
        const rippleKey = frameIdx === 0 ? 'fx_park_fountain_ripple_0' : 'fx_park_fountain_ripple_1';
        if (item.sprite.texture.key !== rippleKey) {
          item.sprite.setTexture(rippleKey);
        }
        item.sprite.setAlpha(0.72 + 0.24 * sunlightFactor);
      } else if (item.kind === 'flow') {
        const cycle = ((time * item.speed + item.phase) % 1 + 1) % 1;
        const drift = (cycle - 0.5) * (10 + (item.speedMul ?? 1) * 3);
        item.sprite.setPosition(
          item.baseX + (item.dirX ?? 0.85) * drift,
          item.baseY + (item.dirY ?? 0.52) * drift
        );
        item.sprite.setAlpha(Math.sin(cycle * Math.PI) * (0.28 + 0.34 * sunlightFactor));
      } else if (item.kind === 'cascade') {
        const pulse = 0.5 + 0.5 * Math.sin(time * item.speed + item.phase);
        item.sprite.setAlpha((0.68 + 0.24 * pulse) * (0.65 + 0.35 * sunlightFactor));
        item.sprite.setScale(1, 0.96 + pulse * 0.08);
      } else if (item.kind === 'riffle') {
        const pulse = 0.5 + 0.5 * Math.sin(time * item.speed + item.phase);
        item.sprite.setAlpha((0.36 + 0.38 * pulse) * (0.62 + 0.38 * sunlightFactor));
        item.sprite.setScale(0.95 + pulse * 0.1, 0.95 + pulse * 0.08);
      } else if (item.kind === 'swirl') {
        item.sprite.setRotation(time * item.speed + item.phase);
        item.sprite.setAlpha((0.18 + 0.24 * (0.5 + 0.5 * Math.sin(time * 0.0018 + item.phase))) * (0.55 + 0.45 * sunlightFactor));
      } else if (item.kind === 'rock_foam') {
        const pulse = 0.5 + 0.5 * Math.sin(time * item.speed + item.phase);
        item.sprite.setScale(0.92 + pulse * 0.14);
        item.sprite.setAlpha((0.28 + 0.34 * pulse) * (0.65 + 0.35 * sunlightFactor));
      } else if (item.kind === 'glint') {
        if (item.sprite.texture.key !== expectedGlintKey) {
          item.sprite.setTexture(expectedGlintKey);
        }
        item.sprite.setTint(reflectionTint);
        const glintMul = phase === 'night' ? 0.62 * (1 - rainIntensity * 0.45) : shimmerMul;
        const wave = 0.5 + 0.5 * Math.sin(time * item.speed + item.phase);
        item.sprite.setAlpha((0.16 + 0.48 * wave) * glintMul);
      } else if (item.kind === 'shimmer') {
        item.sprite.setAlpha((0.24 + 0.52 * (0.5 + 0.5 * Math.sin(time * item.speed + item.phase))) * shimmerMul);
      } else if (item.kind === 'reflection') {
        item.sprite.setTint(reflectionTint);
        const reflMul = phase === 'night' ? 0.54 : shimmerMul;
        item.sprite.setAlpha((0.18 + 0.30 * (0.5 + 0.5 * Math.sin(time * item.speed + item.phase))) * reflMul);
      } else if (item.kind === 'lily') {
        item.sprite.y = item.baseY - 1 + Math.sin(time * item.speed + item.phase) * 1.1;
      } else if (item.kind === 'reed') {
        item.sprite.angle = Math.sin(time * item.speed + item.phase) * 2.6;
      }
    }
  }

  public update(time: number, delta: number): void {
    if (this.isAppHidden) return;
    const workStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
    const dt = Math.min(0.05, Math.max(0, delta) / 1000);

    // 0. Step 5 World Atmosphere & Weather + Step 6 Camera-Culled Flora, Wildlife & Water + Ground Chunks + Step 73 Culling/Pool
    this.updateVisibleGroundChunks();
    this.updateViewportCulling(time, this.forceCullNextFrame);
    this.updateAtmosphereAndWeather(time, dt);
    this.updateAnimatedFish(time, delta);
    this.updateJumpingFish(time, dt);
    this.updateAnimatedWaterEnvironment(time, this.currentAtmosphereSnapshot);
    this.updateStep6EnvironmentAndWildlife(time, dt, delta);
    this.updateTransientParticles(dt);
    this.updateServerWildlifeVisuals(time, dt);
    this.updateRanchBuildingCulling();
    this.updateRanchAnimalVisuals(time, dt);
    this.updateMarketDisplayAnimals(time);
    this.updateNightMushroomVisuals(time);
    this.updateCropVisualAnimations(time);

    // Read current directional input first so movement never gets frozen stubbornly during gather actions
    let keyX = 0;
    let keyY = 0;

    if (!this.isShortcutBlocked() && this.cursors && this.keyW) {
      if (this.cursors.left.isDown || this.keyA.isDown) keyX -= 1;
      if (this.cursors.right.isDown || this.keyD.isDown) keyX += 1;
      if (this.cursors.up.isDown || this.keyW.isDown) keyY -= 1;
      if (this.cursors.down.isDown || this.keyS.isDown) keyY += 1;
      if (this.keySpace && Phaser.Input.Keyboard.JustDown(this.keySpace)) {
        this.triggerJump();
      }
    }

    const keyNorm = WorldScene.normalizeMovementInput(keyX, keyY, false);
    const joyNorm = this.isUiOverlayOpen
      ? { x: 0, y: 0, magnitude: 0 }
      : WorldScene.normalizeMovementInput(this.joystickVector.x, this.joystickVector.y, true);
    const activeInput = joyNorm.magnitude > 0 ? joyNorm : keyNorm;

    const targetMoveX = activeInput.x;
    const targetMoveY = activeInput.y;
    const targetMag = activeInput.magnitude;

    // 0B. Stand up cleanly if player initiates directional movement while seated on a lakeside bench
    if (this.localSeatedBenchId && targetMag > 0.16) {
      this.standUpFromBench(true);
    }

    // 1. Handle active gathering animation, hit impacts & voluntary walk-cancel
    if (this.isGathering && this.currentGatheringNode) {
      if (targetMag > 0.25 && this.gatherProgress > 180) {
        this.cancelGathering(true);
      } else {
        this.gatherProgress += delta;

        // Update progress bar above player
        const { x: px, y: py } = MapSystem.tileToWorld(this.playerTileX, this.playerTileY);
        const barW = 44;
        const barH = 6;
        const bx = px - barW / 2;
        const by = py - 36;
        const ratio = Math.min(1, this.gatherProgress / this.gatherTotalDuration);

        this.gatherProgressBarBg.clear();
        this.gatherProgressBarBg.fillStyle(0x1c1917, 0.9);
        this.gatherProgressBarBg.fillRect(bx - 1, by - 1, barW + 2, barH + 2);

        this.gatherProgressBarFill.clear();
        this.gatherProgressBarFill.fillStyle(0x22c55e, 1);
        this.gatherProgressBarFill.fillRect(bx, by, barW * ratio, barH);

        // Animate 4-direction tool swing + synced strike particles/sounds
        const activeTool =
          this.gatherActionTool ||
          WorldScene.getToolForResourceNode(this.currentGatheringNode.type) ||
          'axe';
        const playerDepth = (this.playerTileX + this.playerTileY) * 100 + 52;
        this.playerSprite.setDepth(playerDepth);
        const pose = this.applyToolSwingVisual(
          this.playerSprite,
          this.playerToolSprite,
          px,
          py + 16,
          playerDepth,
          this.playerDirection,
          activeTool,
          this.gatherProgress
        );
        this.syncLayerTransformsToBase(this.playerClothingLayerSlots, this.playerSprite, playerDepth);

        if (pose.hitBeatIndex > this.gatherStrikeCount) {
          this.gatherStrikeCount = pose.hitBeatIndex;
          if (activeTool === 'axe') SoundSynth.playChop();
          else if (activeTool === 'pickaxe') SoundSynth.playPickaxe();
          else SoundSynth.playRustle();

          this.spawnToolImpactEffects(
            this.currentGatheringNode.tileX,
            this.currentGatheringNode.tileY,
            activeTool,
            this.currentGatheringNode.id
          );
        }

        if (this.gatherProgress >= this.gatherTotalDuration) {
          this.finishGathering();
        }
        this.updateCameraPresentation(dt);
        this.finishUpdateFrame(delta, workStartMs);
        return;
      }
    }

    // Smooth FPS-independent velocity ramp (~20/s -> crisp stop & silky acceleration)
    const velAlpha = WorldScene.computeExponentialLerpAlpha(20, dt);
    this.smoothMoveX += (targetMoveX - this.smoothMoveX) * velAlpha;
    this.smoothMoveY += (targetMoveY - this.smoothMoveY) * velAlpha;
    if (targetMag === 0 && Math.hypot(this.smoothMoveX, this.smoothMoveY) < 0.015) {
      this.smoothMoveX = 0;
      this.smoothMoveY = 0;
    }

    const moveX = this.smoothMoveX;
    const moveY = this.smoothMoveY;
    const activeMoveMag = Math.min(1, Math.hypot(moveX, moveY));
    this.isMoving = targetMag > 0 || activeMoveMag > 0.015;

    // Cancel fishing if player walks away
    if (this.fishingState && this.isMoving) {
      this.cancelFishing(false);
    }

    if (this.fishingState) {
      const fs = this.fishingState;
      const clampedDelta = Math.min(50, Math.max(0, delta));
      fs.elapsedMs += clampedDelta;
      if (fs.pendingServerClaim) {
        if (fs.elapsedMs >= fs.biteDurationMs + 3500) {
          this.cancelFishing(true);
        }
      } else if (fs.phase === 'waiting') {
        if (fs.elapsedMs >= fs.waitDurationMs) {
          fs.phase = 'bite';
          fs.elapsedMs = 0;
          SoundSynth.playCoin();
          this.spawnFloatingText(fs.node.tileX, fs.node.tileY, '🐟 ငါးကိုက်ပြီ! [E]', '#4ade80');
          this.emitFishingHudState(true);
        } else {
          this.emitFishingHudState(false);
        }
      } else {
        fs.cursorPos += fs.cursorDir * (clampedDelta / 1280);
        if (fs.cursorPos >= 0.94) {
          fs.cursorPos = 0.94;
          fs.cursorDir = -1;
        } else if (fs.cursorPos <= 0.06) {
          fs.cursorPos = 0.06;
          fs.cursorDir = 1;
        }
        if (fs.elapsedMs >= fs.biteDurationMs) {
          SoundSynth.playRustle();
          this.spawnFloatingText(fs.node.tileX, fs.node.tileY, 'ငါးလွတ်သွားပြီ!', '#f87171');
          this.cancelFishing(true);
        } else {
          this.emitFishingHudState(false);
        }
      }
    }

    const rowOffset = this.getDirectionRowOffset(this.playerDirection);
    const activeSpeed = this.getEffectiveMoveSpeed();

    if (this.isMoving && activeMoveMag > 0.001) {
      // Delta-time normalized movement (constant speed across grass, roads, sand & bridges; exact keyboard/joystick parity)
      const { dx, dy } = WorldScene.computeStepVector(moveX, moveY, delta, activeSpeed, true);
      const nextX = this.playerTileX + dx;
      const nextY = this.playerTileY + dy;

      // Update dominant character facing direction smoothly from intended input vector
      const faceX = targetMag > 0 ? targetMoveX : moveX;
      const faceY = targetMag > 0 ? targetMoveY : moveY;
      if (Math.abs(faceX) >= Math.abs(faceY)) {
        if (Math.abs(faceX) > 0.01) this.playerDirection = faceX > 0 ? 'right' : 'left';
      } else {
        if (Math.abs(faceY) > 0.01) this.playerDirection = faceY > 0 ? 'down' : 'up';
      }

      const targetIntX = Math.round(nextX);
      const targetIntY = Math.round(nextY);
      const targetTile = this.mapSystem.isTileInBounds(targetIntX, targetIntY)
        ? this.mapSystem.getTile(targetIntX, targetIntY)
        : null;
      const isCurrentlyStuck = !this.isPositionWalkable(this.playerTileX, this.playerTileY);

      if (this.isPositionWalkable(nextX, nextY)) {
        this.playerTileX = nextX;
        this.playerTileY = nextY;
      } else if (isCurrentlyStuck && targetTile && targetTile !== 'water' && targetTile !== 'cliff') {
        // Player overlaps an obstacle edge: allow stepping out safely onto dry land, never into water/cliffs
        this.playerTileX = nextX;
        this.playerTileY = nextY;
      } else {
        // Smooth sub-tile axis sliding & narrow bridge/pier/riverbank entrance funneling
        let funneled = false;
        const r = WorldScene.PLAYER_COLLISION_RADIUS;
        const curTileX = Math.round(this.playerTileX);
        const curTileY = Math.round(this.playerTileY);

        const isNarrowBridgeOrBank = (tx: number, ty: number, axis: 'x' | 'y'): boolean => {
          if (!this.mapSystem.isTileInBounds(tx, ty) || !this.mapSystem.isWalkable(tx, ty)) return false;
          const t = this.mapSystem.getTile(tx, ty);
          if (t === 'bridge') return true;
          if (t !== 'dirt' && t !== 'cobble') return false;
          if (axis === 'x') {
            const topW = this.mapSystem.isTileInBounds(tx, ty - 1) && this.mapSystem.getTile(tx, ty - 1) === 'water';
            const botW = this.mapSystem.isTileInBounds(tx, ty + 1) && this.mapSystem.getTile(tx, ty + 1) === 'water';
            return topW || botW;
          }
          const leftW = this.mapSystem.isTileInBounds(tx - 1, ty) && this.mapSystem.getTile(tx - 1, ty) === 'water';
          const rightW = this.mapSystem.isTileInBounds(tx + 1, ty) && this.mapSystem.getTile(tx + 1, ty) === 'water';
          return leftW || rightW;
        };

        // 1) Moving predominantly E/W toward a narrow bridge, pier, or water-flanked riverbank: center Y onto the path
        if (
          Math.abs(dx) > 0.0005 &&
          Math.abs(dx) >= Math.abs(dy) * 1.15 &&
          !this.isPositionWalkable(nextX, this.playerTileY)
        ) {
          const frontX = Math.round(nextX + Math.sign(dx) * r);
          if (isNarrowBridgeOrBank(frontX, curTileY, 'x')) {
            const errY = curTileY - this.playerTileY;
            if (Math.abs(errY) > 0.008 && Math.abs(errY) <= 0.55) {
              const nudgeY =
                Math.sign(errY) * Math.min(Math.abs(errY), Math.max(Math.abs(dx) * 1.25, activeSpeed * dt * 0.85));
              const candY = this.playerTileY + nudgeY;
              if (this.isPositionWalkable(this.playerTileX, candY)) {
                this.playerTileY = candY;
                if (this.isPositionWalkable(nextX, candY)) {
                  this.playerTileX = nextX;
                }
                funneled = true;
              }
            }
          }
        }

        // 2) Moving predominantly N/S toward a narrow bridge, pier, or water-flanked riverbank: center X onto the path
        if (
          !funneled &&
          Math.abs(dy) > 0.0005 &&
          Math.abs(dy) >= Math.abs(dx) * 1.15 &&
          !this.isPositionWalkable(this.playerTileX, nextY)
        ) {
          const frontY = Math.round(nextY + Math.sign(dy) * r);
          if (isNarrowBridgeOrBank(curTileX, frontY, 'y')) {
            const errX = curTileX - this.playerTileX;
            if (Math.abs(errX) > 0.008 && Math.abs(errX) <= 0.55) {
              const nudgeX =
                Math.sign(errX) * Math.min(Math.abs(errX), Math.max(Math.abs(dy) * 1.25, activeSpeed * dt * 0.85));
              const candX = this.playerTileX + nudgeX;
              if (this.isPositionWalkable(candX, this.playerTileY)) {
                this.playerTileX = candX;
                if (this.isPositionWalkable(candX, nextY)) {
                  this.playerTileY = nextY;
                }
                funneled = true;
              }
            }
          }
        }

        // 3) Standard axis-sliding fallback along walls, trees, fences & lakeshores
        if (!funneled) {
          if (dx !== 0 && this.isPositionWalkable(nextX, this.playerTileY)) {
            this.playerTileX = nextX;
          } else if (dy !== 0 && this.isPositionWalkable(this.playerTileX, nextY)) {
            this.playerTileY = nextY;
          }
        }
      }

      // Smooth speed-coupled 4-beat Stardew walking gait [idle, leftStride, idle, rightStride]
      const activeRowOffset = this.getDirectionRowOffset(this.playerDirection);
      this.playerAnimCycle += dt * (activeSpeed * 1.65 * Math.max(0.55, activeMoveMag));
      const walkStep = WorldScene.WALK_FRAME_SEQUENCE[Math.floor(this.playerAnimCycle) % 4];
      this.playerLastStep = walkStep;
      this.playerSettleMs = walkStep !== 0 ? 85 : 0;
      this.playerSprite.setFrame(activeRowOffset + walkStep);

      // Accumulator-throttled network movement broadcast (~90ms cadence)
      this.netPositionAccumMs += delta;
      if (this.netPositionAccumMs >= 90) {
        this.netPositionAccumMs = 0;
        this.networkSystem.broadcastPosition(this.playerTileX, this.playerTileY, this.playerDirection, true);
      }

      if (this.isPositionWalkable(this.playerTileX, this.playerTileY)) {
        this.lastValidWalkableX = this.playerTileX;
        this.lastValidWalkableY = this.playerTileY;
      }

      // Throttled sustained-movement position save (every ~3.5s) without resetting inventory debounces
      this.moveSaveAccumMs += delta;
      if (this.moveSaveAccumMs >= 3500) {
        this.moveSaveAccumMs = 0;
        this.onMovementCheckpoint?.(false);
      }
      this.wasMovingLastFrame = true;
    } else {
      // Smooth walk-to-idle step recovery before gentle planted breathing [0 <-> 3]
      if (this.playerSettleMs > 0) {
        this.playerSettleMs = Math.max(0, this.playerSettleMs - delta);
        this.playerSprite.setFrame(rowOffset + (this.playerSettleMs > 30 ? this.playerLastStep : 0));
      } else {
        this.playerLastStep = 0;
        this.playerAnimCycle = 0;
        const breathStep = Math.floor(time / 880) % 2 === 0 ? 0 : 3;
        this.playerSprite.setFrame(rowOffset + breathStep);
      }

      if (this.wasMovingLastFrame) {
        this.wasMovingLastFrame = false;
        this.netPositionAccumMs = 0;
        this.moveSaveAccumMs = 0;
        this.networkSystem.broadcastActionState(
          this.playerTileX,
          this.playerTileY,
          this.playerDirection,
          this.fishingState ? 'fishing' : 'idle'
        );
        // Save updated position & direction cleanly when player comes to a stop
        this.onMovementCheckpoint?.(true);
      }
    }

    // 2B. Animate articulated playground hardware (Swing seats/ropes & Seesaw planks) in lockstep with live occupancy
    const nowEpochMs = Date.now();
    for (const [rideId, part] of this.playgroundAnimatedParts.entries()) {
      const occ = this.getLiveBenchOccupancy(rideId, part.kind === 'seesaw' ? 2 : 1);
      let rideStartedAt = nowEpochMs;
      if (this.localSeatedBenchId === rideId && this.localRideStartedAt > 0) {
        rideStartedAt = this.localRideStartedAt;
      } else {
        for (const peerEntry of this.remotePlayerSprites.values()) {
          if (peerEntry.lastSeatedBenchId === rideId && peerEntry.slideStartedAt > 0) {
            rideStartedAt = peerEntry.slideStartedAt;
            break;
          }
        }
      }
      const coupledPart = computePlaygroundCoupledState(
        part.kind,
        occ,
        nowEpochMs,
        rideStartedAt,
        part.phaseSeed
      );
      if (Math.abs(part.sprite.rotation - coupledPart.partAngleRad) > 0.0002) {
        part.sprite.setRotation(coupledPart.partAngleRad);
      }
    }

    // 3. Update Player Isometric Screen Position, Depth Sorting & Stride-Synced Ground Shadow
    let pScreenX: number;
    let pScreenY: number;
    let playerDepth: number;
    const seatedBench = this.localSeatedBenchId
      ? resolveBenchDef(this.localSeatedBenchId, this.buildingSystem.buildings)
      : undefined;

    if (seatedBench) {
      const seatIdx = this.localSeatedSeatIndex ?? 0;
      const animPart = this.playgroundAnimatedParts.get(seatedBench.id);
      const seatOffset = seatedBench.seatOffsets[seatIdx] || seatedBench.seatOffsets[0];
      const benchWorld = MapSystem.tileToWorld(seatedBench.tileX, seatedBench.tileY);

      if (seatedBench.playgroundKind) {
        const occ = this.getLiveBenchOccupancy(seatedBench.id, seatedBench.maxOccupants ?? 2);
        const rideTx = WorldScene.computePlaygroundRiderTransform(
          seatedBench.playgroundKind,
          seatIdx,
          nowEpochMs,
          this.localRideStartedAt,
          occ,
          animPart?.phaseSeed ?? 0
        );
        if (rideTx.slideFinished) {
          this.standUpFromBench(true);
          const wpFallback = MapSystem.tileToWorld(this.playerTileX, this.playerTileY);
          pScreenX = wpFallback.x;
          pScreenY = wpFallback.y;
          playerDepth = (this.playerTileX + this.playerTileY) * 100 + 52;
        } else {
          // computePlaygroundRiderTransform returns ground-relative offsets `(wx + dx, wy + 16 + dy)`
          pScreenX = benchWorld.x + rideTx.dx;
          pScreenY = benchWorld.y + rideTx.dy;
          const seatDepthBump = rideTx.dy >= -16 ? 1 : 0;
          playerDepth = (seatedBench.tileX + seatedBench.tileY) * 100 + 54 + seatDepthBump;
          const activeFacing = seatOffset.facing ?? seatedBench.facing;
          this.playerDirection = activeFacing;
          this.playerSprite.setPosition(pScreenX, pScreenY + 16);
          this.playerSprite.setDepth(playerDepth);
          this.playerSprite.setScale(CHARACTER_WORLD_SCALE, CHARACTER_WORLD_SCALE);
          this.playerSprite.setAngle(rideTx.angle);
          this.playerSprite.setFrame(16 + Math.floor(this.getDirectionRowOffset(activeFacing) / 4));
          this.syncLayerTransformsToBase(this.playerClothingLayerSlots, this.playerSprite, playerDepth);

          if (this.playerShadow) {
            this.playerShadow.setPosition(pScreenX + 1.5, benchWorld.y + 16.5);
            this.playerShadow.setDepth((seatedBench.tileX + seatedBench.tileY) * 100 + 21);
            this.playerShadow.setScale(0.82, 0.56);
            this.playerShadow.setAlpha(0.24);
          }

          this.playerNameplate?.setPosition(pScreenX, pScreenY - 29, this.cameras.main.zoom);
          this.playerNameplate?.updateAnimation(time, this.qualityProfile?.level !== 'low');
        }
      } else {
        pScreenX = benchWorld.x + seatOffset.dx;
        pScreenY = benchWorld.y + seatOffset.dy;
        const seatDepthBump = seatOffset.dy >= 0 ? 1 : 0;
        playerDepth = (seatedBench.tileX + seatedBench.tileY) * 100 + 54 + seatDepthBump;
        const activeFacing = seatOffset.facing ?? seatedBench.facing;
        this.playerDirection = activeFacing;
        this.playerSprite.setPosition(pScreenX, pScreenY + 16);
        this.playerSprite.setDepth(playerDepth);
        this.playerSprite.setScale(CHARACTER_WORLD_SCALE, CHARACTER_WORLD_SCALE);
        this.playerSprite.setAngle(0);
        this.playerSprite.setFrame(16 + Math.floor(this.getDirectionRowOffset(activeFacing) / 4));
        this.syncLayerTransformsToBase(this.playerClothingLayerSlots, this.playerSprite, playerDepth);

        if (this.playerShadow) {
          this.playerShadow.setPosition(pScreenX + 1.5, benchWorld.y + 16.5);
          this.playerShadow.setDepth((seatedBench.tileX + seatedBench.tileY) * 100 + 21);
          this.playerShadow.setScale(0.82, 0.56);
          this.playerShadow.setAlpha(0.24);
        }

        this.playerNameplate?.setPosition(pScreenX, pScreenY - 29, this.cameras.main.zoom);
        this.playerNameplate?.updateAnimation(time, this.qualityProfile?.level !== 'low');
      }
    } else {
      const wp = MapSystem.tileToWorld(this.playerTileX, this.playerTileY);
      pScreenX = wp.x;
      pScreenY = wp.y;
      playerDepth = (this.playerTileX + this.playerTileY) * 100 + 52;
      const nowEpochMs = Date.now();
      const jumpSample = sampleJumpVisualState(
        this.localJumpStartedAt,
        this.localJumpDurationMs,
        nowEpochMs
      );
      if (!jumpSample.isJumping && this.localJumpStartedAt > 0) {
        this.localJumpStartedAt = 0;
      }
      const elevatedY = pScreenY - jumpSample.elevationPx;

      if (time < this.localCombatSwingUntil && !this.isGathering && !this.fishingState) {
        this.localCombatSwingActive = true;
        this.applyToolSwingVisual(
          this.playerSprite,
          this.playerToolSprite,
          pScreenX,
          elevatedY + 16,
          playerDepth,
          this.playerDirection,
          this.localCombatTool,
          time - this.localCombatSwingStartedAt
        );
      } else {
        if (this.localCombatSwingActive) {
          this.localCombatSwingActive = false;
          if (!this.isMoving && !this.isGathering && !this.fishingState) {
            this.networkSystem.broadcastActionState(
              this.playerTileX,
              this.playerTileY,
              this.playerDirection,
              'idle'
            );
          }
        }
        this.playerToolSprite?.setVisible(false);
        this.playerSprite.setPosition(pScreenX, elevatedY + 16);
        this.playerSprite.setDepth(playerDepth);
        this.playerSprite.setAngle(0);
        this.playerSprite.setScale(
          jumpSample.isJumping ? jumpSample.scaleX : CHARACTER_WORLD_SCALE,
          jumpSample.isJumping ? jumpSample.scaleY : CHARACTER_WORLD_SCALE
        );
        if (jumpSample.isJumping) {
          this.playerSprite.setFrame(
            resolveJumpSpriteFramePose({
              dirRowOffset: rowOffset,
              isMoving: this.isMoving,
              walkStep: this.playerLastStep,
              jumpSample,
            })
          );
        }
      }
      this.syncLayerTransformsToBase(this.playerClothingLayerSlots, this.playerSprite, playerDepth);

      const blockedByOtherAction =
        this.isGathering ||
        Boolean(this.fishingState) ||
        Boolean(this.localSeatedBenchId) ||
        Boolean(this.buildModeType) ||
        Boolean(this.activeSeedItemId) ||
        time < this.localCombatSwingUntil;
      const bucketTick = resolveWaterBucketTick(
        this.waterBucketState,
        this.networkSystem.playerWaterUnits,
        time,
        blockedByOtherAction
      );
      this.waterBucketState = bucketTick.nextState;
      if (this.playerWaterBadgeSprite) {
        if (bucketTick.visible) {
          const walkBob = this.isMoving ? Math.sin(time * 0.018) * 1.4 : Math.sin(time * 0.004) * 0.45;
          const dirOffset = this.playerDirection === 'left' ? -13 : 13;
          const bx = pScreenX + dirOffset;
          const by = elevatedY + 2 + walkBob;
          const tiltAngle = this.waterBucketState.phase === 'watering' ? (this.playerDirection === 'left' ? -12 : 12) : 0;
          this.playerWaterBadgeSprite.setPosition(bx, by);
          this.playerWaterBadgeSprite.setAngle(tiltAngle);
          this.playerWaterBadgeSprite.setDepth(playerDepth + 2);
          this.playerWaterBadgeSprite.setVisible(true);
        } else {
          this.playerWaterBadgeSprite.setAngle(0);
          this.playerWaterBadgeSprite.setVisible(false);
        }
      }

      if (this.playerShadow) {
        const isPlayerStride = (this.isMoving && this.playerLastStep !== 0) || this.playerSettleMs > 30;
        this.playerShadow.setPosition(pScreenX + 1.5, pScreenY + 16.5);
        this.playerShadow.setDepth((this.playerTileX + this.playerTileY) * 100 + 21);
        if (jumpSample.isJumping) {
          this.playerShadow.setScale(jumpSample.shadowScaleX, jumpSample.shadowScaleY);
          this.playerShadow.setAlpha(jumpSample.shadowAlpha);
        } else {
          this.playerShadow.setScale(isPlayerStride ? 0.89 : 0.96, isPlayerStride ? 0.67 : 0.72);
          this.playerShadow.setAlpha(isPlayerStride ? 0.44 : 0.5);
        }
      }

      this.playerNameplate?.setPosition(pScreenX, elevatedY - 29, this.cameras.main.zoom);
      this.playerNameplate?.updateAnimation(time, this.qualityProfile?.level !== 'low');
    }

    // 3A. Roof, Tall Tree Canopy & Tall Landmark Occlusion Peek-Through
    this.updateBuildingOcclusion(pScreenX, pScreenY + 16, playerDepth, dt);

    // 3A-2. FPS-Independent Smooth Camera Follow, Zoom Interpolation & Bounds Clamping
    this.updateCameraPresentation(dt);

    // 3B. Render local player fishing rod & bobber
    if (this.fishingState) {
      this.fishingGraphics.clear();
      this.hadLocalFishingDraw = true;
      const targetPos = MapSystem.tileToWorld(this.fishingState.node.tileX, this.fishingState.node.tileY);
      const fishDepthSum = Math.max(
        this.playerTileX + this.playerTileY,
        this.fishingState.node.tileX + this.fishingState.node.tileY
      );
      this.fishingGraphics.setDepth(fishDepthSum * 100 + 62);
      this.drawFishingRodVisual(
        this.fishingGraphics,
        pScreenX,
        pScreenY,
        this.playerDirection,
        targetPos.x,
        targetPos.y,
        time,
        this.fishingState.phase === 'bite'
      );
    } else if (this.hadLocalFishingDraw) {
      this.fishingGraphics.clear();
      this.hadLocalFishingDraw = false;
    }

    // 3.5 Smoothly Interpolate Remote Players, Independent Animation States, Shadows & Remote Fishing (Viewport-Culled Visuals)
    if (this.hadRemoteFishingDraw) {
      this.remoteFishingGraphics.clear();
      this.hadRemoteFishingDraw = false;
    }
    let maxRemoteFishDepthSum = -1;
    const remoteLerp = 1 - Math.exp(-12 * dt);
    const camView = this.cameras.main.worldView;
    const hasCamView = camView.width > 0 && camView.height > 0;
    const entityCullPad = this.qualityProfile.cullingPadPx + 80;

    for (const [id, peer] of this.networkSystem.remotePlayers) {
      const entry = this.getOrCreateRemoteSprite(id, peer);
      const rShadow = this.remotePlayerShadows.get(id);

      // Step 81: Hide indoor peers from outdoor world rendering cleanly
      if (peer.interiorHouseId) {
        peer.tileX = peer.targetTileX;
        peer.tileY = peer.targetTileY;
        if (entry.sprite.visible) entry.sprite.setVisible(false);
        if (entry.toolSprite.visible) entry.toolSprite.setVisible(false);
        if (entry.nameplate.visible) entry.nameplate.setVisible(false);
        if (rShadow?.visible) rShadow.setVisible(false);
        this.syncLayerTransformsToBase(entry.clothingLayers, entry.sprite, 0);
        continue;
      }

      const prevTileX = peer.tileX;
      const prevTileY = peer.tileY;

      const gapDist = Math.hypot(peer.targetTileX - peer.tileX, peer.targetTileY - peer.tileY);
      if (gapDist > 6) {
        // Snap cleanly after a large teleport or initial reconnect
        peer.tileX = peer.targetTileX;
        peer.tileY = peer.targetTileY;
      } else {
        peer.tileX += (peer.targetTileX - peer.tileX) * remoteLerp;
        peer.tileY += (peer.targetTileY - peer.tileY) * remoteLerp;
        if (Math.hypot(peer.targetTileX - peer.tileX, peer.targetTileY - peer.tileY) < 0.01) {
          peer.tileX = peer.targetTileX;
          peer.tileY = peer.targetTileY;
        }
      }

      const stepDist = Math.hypot(peer.tileX - prevTileX, peer.tileY - prevTileY);
      const remainingDist = Math.hypot(peer.targetTileX - peer.tileX, peer.targetTileY - peer.tileY);
      const isPeerMoving = peer.isMoving || stepDist > 0.0025 || remainingDist > 0.04;

      const { x: rx, y: ry } = MapSystem.tileToWorld(peer.tileX, peer.tileY);
      const rBench = peer.seatedBenchId
        ? resolveBenchDef(peer.seatedBenchId, this.buildingSystem.buildings)
        : undefined;

      let targetScreenX = rx;
      let targetScreenY = ry + 16;
      if (rBench) {
        const bw = MapSystem.tileToWorld(rBench.tileX, rBench.tileY);
        const rSeatIdx = peer.seatedSeatIndex ?? 0;
        const sOffset = rBench.seatOffsets[rSeatIdx] || rBench.seatOffsets[0];
        targetScreenX = bw.x + sOffset.dx;
        targetScreenY = bw.y + sOffset.dy + 16;
      }

      const remoteInView =
        !hasCamView ||
        WorldScene.isPointInPaddedView(
          targetScreenX,
          targetScreenY,
          camView.x,
          camView.y,
          camView.right,
          camView.bottom,
          entityCullPad
        );

      if (!remoteInView) {
        if (entry.sprite.visible) entry.sprite.setVisible(false);
        if (entry.toolSprite.visible) entry.toolSprite.setVisible(false);
        if (entry.nameplate.visible) entry.nameplate.setVisible(false);
        if (rShadow?.visible) rShadow.setVisible(false);
        this.syncLayerTransformsToBase(entry.clothingLayers, entry.sprite, (peer.tileX + peer.tileY) * 100 + 52);
        continue;
      }

      if (!entry.sprite.visible) entry.sprite.setVisible(true);
      if (!entry.nameplate.visible) entry.nameplate.setVisible(true);
      if (rShadow && !rShadow.visible) rShadow.setVisible(true);

      if (rBench) {
        const rSeatIdx = peer.seatedSeatIndex ?? 0;
        if (entry.lastSeatedBenchId !== rBench.id) {
          entry.lastSeatedBenchId = rBench.id;
          entry.slideStartedAt = Date.now();
        }
        const rAnimPart = this.playgroundAnimatedParts.get(rBench.id);
        const bw = MapSystem.tileToWorld(rBench.tileX, rBench.tileY);
        const sOffset = rBench.seatOffsets[rSeatIdx] || rBench.seatOffsets[0];
        let sx = bw.x + sOffset.dx;
        let sy = bw.y + sOffset.dy;
        let rAngleDeg = 0;
        let rSeatDepthBump = sOffset.dy >= 0 ? 1 : 0;

        if (rBench.playgroundKind) {
          const rOcc = this.getLiveBenchOccupancy(rBench.id, rBench.maxOccupants ?? 2);
          const rRideTx = WorldScene.computePlaygroundRiderTransform(
            rBench.playgroundKind,
            rSeatIdx,
            Date.now(),
            entry.slideStartedAt,
            rOcc,
            rAnimPart?.phaseSeed ?? 0
          );
          sx = bw.x + rRideTx.dx;
          sy = bw.y + rRideTx.dy;
          rAngleDeg = rRideTx.angle;
          rSeatDepthBump = rRideTx.dy >= -16 ? 1 : 0;
        }
        const rSeatedDepth = (rBench.tileX + rBench.tileY) * 100 + 54 + rSeatDepthBump;
        const rFacing = sOffset.facing ?? rBench.facing;

        entry.jumpStartedAt = 0;
        entry.gatherElapsedMs = 0;
        entry.lastGatherStrike = 0;
        entry.toolSprite.setVisible(false);
        entry.sprite.setPosition(sx, sy + 16);
        entry.sprite.setDepth(rSeatedDepth);
        entry.sprite.setAngle(rAngleDeg);
        entry.sprite.setScale(CHARACTER_WORLD_SCALE, CHARACTER_WORLD_SCALE);
        entry.sprite.setFrame(16 + Math.floor(this.getDirectionRowOffset(rFacing) / 4));
        entry.nameplate.setPosition(sx, sy - 29, this.cameras.main.zoom);
        entry.nameplate.updateAnimation(time, this.qualityProfile?.level !== 'low');

        this.syncLayerTransformsToBase(entry.clothingLayers, entry.sprite, rSeatedDepth);

        if (rShadow) {
          rShadow.setPosition(sx + 1.5, bw.y + 16.5);
          rShadow.setDepth((rBench.tileX + rBench.tileY) * 100 + 21);
          rShadow.setScale(0.82, 0.56);
          rShadow.setAlpha(0.24);
        }
        continue;
      } else {
        entry.lastSeatedBenchId = null;
        entry.slideStartedAt = 0;
      }

      const rNowMs = Date.now();
      const rJump = sampleJumpVisualState(entry.jumpStartedAt, entry.jumpDurationMs, rNowMs);
      if (!rJump.isJumping && entry.jumpStartedAt > 0) {
        entry.jumpStartedAt = 0;
      }
      const rElevatedY = ry - rJump.elevationPx;

      entry.sprite.setPosition(rx, rElevatedY + 16);
      entry.sprite.setDepth((peer.tileX + peer.tileY) * 100 + 52);
      entry.nameplate.setPosition(rx, rElevatedY - 29, this.cameras.main.zoom);
      entry.nameplate.updateAnimation(time, this.qualityProfile?.level !== 'low');

      const rRow = this.getDirectionRowOffset(peer.direction);
      let rStrideActive = false;

      if (isPeerMoving) {
        entry.gatherElapsedMs = 0;
        entry.lastGatherStrike = 0;
        entry.toolSprite.setVisible(false);
        entry.sprite.setAngle(0);
        entry.sprite.setScale(
          rJump.isJumping ? rJump.scaleX : CHARACTER_WORLD_SCALE,
          rJump.isJumping ? rJump.scaleY : CHARACTER_WORLD_SCALE
        );

        const effSpeed = Math.max(
          dt > 0 ? stepDist / dt : 0,
          peer.isMoving ? WorldScene.MOVE_SPEED_TILES_PER_SEC * 0.9 : 2.5
        );
        entry.animCycle += dt * Math.min(6.0, effSpeed) * 1.65;
        const rWalkStep = WorldScene.WALK_FRAME_SEQUENCE[Math.floor(entry.animCycle) % 4];
        entry.lastStep = rWalkStep;
        entry.settleMs = rWalkStep !== 0 ? 85 : 0;
        rStrideActive = rWalkStep !== 0;
        entry.sprite.setFrame(
          resolveJumpSpriteFramePose({
            dirRowOffset: rRow,
            isMoving: true,
            walkStep: rWalkStep,
            jumpSample: rJump,
          })
        );
      } else if (entry.settleMs > 0) {
        entry.gatherElapsedMs = 0;
        entry.toolSprite.setVisible(false);
        entry.sprite.setAngle(0);
        entry.sprite.setScale(
          rJump.isJumping ? rJump.scaleX : CHARACTER_WORLD_SCALE,
          rJump.isJumping ? rJump.scaleY : CHARACTER_WORLD_SCALE
        );
        entry.settleMs = Math.max(0, entry.settleMs - delta);
        rStrideActive = entry.settleMs > 30;
        entry.sprite.setFrame(
          resolveJumpSpriteFramePose({
            dirRowOffset: rRow,
            isMoving: rStrideActive,
            walkStep: rStrideActive ? entry.lastStep : 0,
            jumpSample: rJump,
          })
        );
      } else if (peer.action === 'gathering') {
        entry.lastStep = 0;
        entry.animCycle = 0;
        entry.gatherElapsedMs += delta;
        const rTool = peer.actionTool || 'axe';
        const rDepth = (peer.tileX + peer.tileY) * 100 + 52;
        const rPose = this.applyToolSwingVisual(
          entry.sprite,
          entry.toolSprite,
          rx,
          rElevatedY + 16,
          rDepth,
          peer.direction,
          rTool,
          entry.gatherElapsedMs
        );
        if (rPose.hitBeatIndex > entry.lastGatherStrike) {
          entry.lastGatherStrike = rPose.hitBeatIndex;
          const dx = peer.direction === 'right' ? 0.75 : peer.direction === 'left' ? -0.75 : 0;
          const dy = peer.direction === 'down' ? 0.75 : peer.direction === 'up' ? -0.75 : 0;
          this.spawnToolImpactEffects(peer.tileX + dx, peer.tileY + dy, rTool);
        }
      } else if (peer.action === 'fishing') {
        entry.gatherElapsedMs = 0;
        entry.lastGatherStrike = 0;
        entry.toolSprite.setVisible(false);
        entry.sprite.setAngle(0);
        entry.sprite.setScale(
          rJump.isJumping ? rJump.scaleX : CHARACTER_WORLD_SCALE,
          rJump.isJumping ? rJump.scaleY : CHARACTER_WORLD_SCALE
        );
        entry.lastStep = 0;
        entry.animCycle = 0;
        entry.sprite.setFrame(rRow);
        const dirDx = peer.direction === 'right' ? 1.2 : peer.direction === 'left' ? -1.2 : 0;
        const dirDy = peer.direction === 'down' ? 1.2 : peer.direction === 'up' ? -1.2 : 0;
        maxRemoteFishDepthSum = Math.max(maxRemoteFishDepthSum, peer.tileX + peer.tileY + Math.max(0, dirDx + dirDy));
        const bobTarget = MapSystem.tileToWorld(peer.tileX + dirDx, peer.tileY + dirDy);
        this.hadRemoteFishingDraw = true;
        this.drawFishingRodVisual(
          this.remoteFishingGraphics,
          rx,
          ry,
          peer.direction,
          bobTarget.x,
          bobTarget.y,
          time,
          false
        );
      } else {
        entry.gatherElapsedMs = 0;
        entry.lastGatherStrike = 0;
        entry.toolSprite.setVisible(false);
        entry.sprite.setAngle(0);
        entry.sprite.setScale(
          rJump.isJumping ? rJump.scaleX : CHARACTER_WORLD_SCALE,
          rJump.isJumping ? rJump.scaleY : CHARACTER_WORLD_SCALE
        );
        entry.lastStep = 0;
        entry.animCycle = 0;
        const rBreathStep = Math.floor((time + entry.phaseOffset * 1000) / 880) % 2 === 0 ? 0 : 3;
        entry.sprite.setFrame(rRow + rBreathStep);
      }

      this.syncLayerTransformsToBase(
        entry.clothingLayers,
        entry.sprite,
        (peer.tileX + peer.tileY) * 100 + 52
      );

      if (rShadow) {
        rShadow.setPosition(rx + 1.5, ry + 16.5);
        rShadow.setDepth((peer.tileX + peer.tileY) * 100 + 21);
        if (rJump.isJumping) {
          rShadow.setScale(rJump.shadowScaleX, rJump.shadowScaleY);
          rShadow.setAlpha(rJump.shadowAlpha);
        } else {
          rShadow.setScale(rStrideActive ? 0.89 : 0.95, rStrideActive ? 0.67 : 0.72);
          rShadow.setAlpha(rStrideActive ? 0.43 : 0.48);
        }
      }
    }
    if (maxRemoteFishDepthSum >= 0) {
      this.remoteFishingGraphics.setDepth(maxRemoteFishDepthSum * 100 + 62);
    }

    // 3.8 Animate Village NPCs with staggered, independent Idle Breathing & Short Post-Patrol Walk Cycles (Viewport-Culled)
    for (const npc of this.townNpcs) {
      const npcInView =
        !hasCamView ||
        WorldScene.isPointInPaddedView(
          npc.baseX,
          npc.baseY,
          camView.x,
          camView.y,
          camView.right,
          camView.bottom,
          entityCullPad
        );
      if (!npcInView) {
        if (npc.sprite.visible) npc.sprite.setVisible(false);
        if (npc.shadow.visible) npc.shadow.setVisible(false);
        if (npc.nameText.visible) npc.nameText.setVisible(false);
        continue;
      }
      if (!npc.sprite.visible) npc.sprite.setVisible(true);
      if (!npc.shadow.visible) npc.shadow.setVisible(true);
      if (!npc.nameText.visible) npc.nameText.setVisible(true);

      const localMs = (time + npc.offsetMs) % npc.cyclePeriodMs;
      const tNorm = localMs / npc.cyclePeriodMs;

      let ox = 0;
      let oy = 0;
      let facing: 'down' | 'left' | 'right' | 'up' = npc.defaultDir;
      let step = 0;

      const isLivestockMerchantStationary =
        Boolean(npc.stationaryIdle) ||
        npc.role === ('ranch_pig_merchant' as any) ||
        npc.role === ('ranch_cow_merchant' as any) ||
        npc.role === ('ranch_chicken_merchant' as any);

      if (isLivestockMerchantStationary) {
        // Step 94: Calm, collision-safe in-place idle breathing & gentle facing glances (never clips stall/pen fences)
        ox = 0;
        oy = 0;
        if (tNorm < 0.56) {
          facing = npc.defaultDir;
        } else if (tNorm < 0.74) {
          facing = 'left';
        } else if (tNorm < 0.88) {
          facing = npc.defaultDir;
        } else {
          facing = 'right';
        }
        step = Math.floor((localMs + npc.phase * 250) / 960) % 2 === 0 ? 0 : 3;
      } else {
        // Micro-walk travel span (~6px within tile footprint so NPCs never clip neighbors)
        const strideRadiusX = npc.role === 'elder' || npc.role === 'farmer' || npc.role === 'settler' ? 6.5 : 5.0;
        const strideRadiusY = npc.role === 'blacksmith' ? -3.0 : 1.5;

        if (tNorm < 0.48) {
          // Calm idle breathing facing stall/plaza (boots firmly planted)
          facing = npc.defaultDir;
          step = Math.floor((localMs + npc.phase * 250) / 920) % 2 === 0 ? 0 : 3;
        } else if (tNorm < 0.66) {
          // Short walk out to tend goods / patrol post
          const p = (tNorm - 0.48) / 0.18;
          const ease = p * p * (3 - 2 * p);
          ox = strideRadiusX * ease;
          oy = strideRadiusY * ease;
          facing = Math.abs(strideRadiusY) > Math.abs(strideRadiusX) ? (strideRadiusY < 0 ? 'up' : 'down') : 'right';
          step = WorldScene.WALK_FRAME_SEQUENCE[Math.floor(localMs / 150) % 4];
        } else if (tNorm < 0.82) {
          // Brief pause & inspect stall / stretch
          ox = strideRadiusX;
          oy = strideRadiusY;
          facing = npc.role === 'blacksmith' ? 'up' : 'down';
          step = Math.floor(localMs / 860) % 2 === 0 ? 0 : 3;
        } else {
          // Walk smoothly back to resting spot
          const p = (tNorm - 0.82) / 0.18;
          const ease = 1 - p * p * (3 - 2 * p);
          ox = strideRadiusX * ease;
          oy = strideRadiusY * ease;
          facing = Math.abs(strideRadiusY) > Math.abs(strideRadiusX) ? (strideRadiusY < 0 ? 'down' : 'up') : 'left';
          step = WorldScene.WALK_FRAME_SEQUENCE[Math.floor(localMs / 150) % 4];
        }
      }

      const nx = npc.baseX + ox;
      const ny = npc.baseY + oy;
      const npcDepthSum = npc.tileX + npc.tileY + oy / 16;
      const labelOffsetY = npc.labelOffsetY ?? -44;
      npc.sprite.setPosition(nx, ny);
      npc.sprite.setDepth(npcDepthSum * 100 + 52);
      npc.sprite.setFrame(this.getDirectionRowOffset(facing) + step);
      npc.nameText.setPosition(Math.round(nx), Math.round(ny + labelOffsetY));

      const isNpcStride = step === 1 || step === 2;
      npc.shadow.setPosition(nx + 1.5, ny + 0.5);
      npc.shadow.setDepth(npcDepthSum * 100 + 21);
      npc.shadow.setScale(isNpcStride ? 0.86 : 0.92, isNpcStride ? 0.64 : 0.68);
      npc.shadow.setAlpha(isNpcStride ? 0.41 : 0.46);
    }

    // 3.9 Step 95: Living Pet Companions & Pet Shop Display Animals
    this.updatePetCompanions(time, delta, camView, hasCamView, entityCullPad);

    // 4. Update Interaction Proximity Detection & Merchant Compass Guide
    this.checkNearbyInteractions();
    this.updateMerchantGuide();
    this.emitPlayerWaterPromptAnchorIfNeeded(pScreenX, pScreenY);
    this.emitUnifiedScreenAnchorsIfNeeded(pScreenX, pScreenY);

    // 5. Notify React of player position ONLY on tile/zone change (eliminates 60fps React re-render storm!)
    const intX = Math.round(this.playerTileX);
    const intY = Math.round(this.playerTileY);

    if (
      this.lastReportedTileX !== intX ||
      this.lastReportedTileY !== intY ||
      this.lastReportedZone === ''
    ) {
      const currentZone = this.mapSystem.getZoneAt(intX, intY);
      const isInitial = this.lastReportedTileX === -999;
      const zoneChanged = !isInitial && this.lastReportedZone !== currentZone.name;
      this.lastReportedTileX = intX;
      this.lastReportedTileY = intY;
      this.lastReportedZone = currentZone.name;
      if (this.onPlayerMove) {
        this.onPlayerMove(intX, intY, currentZone.name);
      }
      if (zoneChanged && this.onZoneEntered) {
        this.onZoneEntered(currentZone);
      }
      if (zoneChanged && this.onMovementCheckpoint) {
        this.moveSaveAccumMs = 0;
        this.onMovementCheckpoint(true);
      }
    }

    this.finishUpdateFrame(delta, workStartMs);
  }

  private updateBuildingOcclusion(playerFootX: number, playerFootY: number, playerDepth: number, dt: number): void {
    const fadeFactor = Math.min(1, dt * 12);
    const playerHeadY = playerFootY - 26;
    const applyPeekFade = (
      bSprite: Phaser.GameObjects.Sprite,
      minCheckHeight: number,
      occludedAlpha: number,
      xInset = 12,
      bottomInset = 16
    ) => {
      if (!bSprite.visible || bSprite.height < minCheckHeight) return;

      // Fast distance cull with zero object allocations; smoothly restore if previously faded
      const nearCheck =
        Math.abs(bSprite.x - playerFootX) <= 220 && Math.abs(bSprite.y - playerFootY) <= 220;

      let occluded = false;
      if (nearCheck && playerDepth < bSprite.depth) {
        const w = bSprite.displayWidth;
        const h = bSprite.displayHeight;
        const left = bSprite.x - w * bSprite.originX;
        const right = left + w;
        const top = bSprite.y - h * bSprite.originY;
        const bottom = top + h;
        if (
          playerFootX >= left + xInset &&
          playerFootX <= right - xInset &&
          playerFootY >= top + 8 &&
          playerHeadY <= bottom - bottomInset
        ) {
          occluded = true;
        }
      }

      const targetAlpha = occluded ? occludedAlpha : 1;
      if (Math.abs(bSprite.alpha - targetAlpha) > 0.01) {
        bSprite.setAlpha(bSprite.alpha + (targetAlpha - bSprite.alpha) * fadeFactor);
      } else if (bSprite.alpha !== targetAlpha) {
        bSprite.setAlpha(targetAlpha);
      }
    };

    for (const bSprite of this.townBuildingSprites) {
      applyPeekFade(bSprite, 100, 0.58, 12, 16);
    }
    for (const bSprite of this.buildingSprites.values()) {
      applyPeekFade(bSprite, 100, 0.58, 12, 16);
    }
    for (const lSprite of this.tallLandmarkSprites) {
      const isGiantTree = lSprite.displayWidth >= 115;
      applyPeekFade(lSprite, 64, isGiantTree ? 0.50 : 0.56, isGiantTree ? 16 : 10, isGiantTree ? 20 : 14);
    }
    for (const tb of this.interactiveTreesAndBushes) {
      if (!tb.isTree) continue;
      applyPeekFade(tb.sprite, 64, 0.50, 12, 18);
    }
  }

  private emitInteractionPrompt(
    prompt: { type: string; title: string; subtitle: string; actionKey: string; targetId: string } | null
  ): void {
    const manageable =
      prompt &&
      prompt.type !== 'building_manage' &&
      prompt.type !== 'decor_manage' &&
      this.nearbyManageableBuilding
        ? {
            id: this.nearbyManageableBuilding.id,
            title:
              getModularBuildingSpec(this.nearbyManageableBuilding.type).shortName ||
              getModularBuildingSpec(this.nearbyManageableBuilding.type).title,
            isGate: isFenceGateType(this.nearbyManageableBuilding.type),
          }
        : null;
    const nextId = prompt ? `${prompt.targetId}|${manageable?.id || ''}` : null;
    if (nextId === this.lastEmittedTargetId) return;
    this.lastEmittedTargetId = nextId;
    if (this.onInteractionChange) {
      this.onInteractionChange(prompt ? { ...prompt, manageBuilding: manageable } : null);
    }
  }

  private checkNearbyInteractions(): void {
    const ptx = this.playerTileX;
    const pty = this.playerTileY;

    // A. Shops (General Store 24,28 | Grocery 24,35 | Outdoor Market 35,33)
    const distGeneral = Math.hypot(ptx - 24, pty - 28);
    const distGrocery = Math.hypot(ptx - 24, pty - 35);
    const distMarket = Math.hypot(ptx - 35, pty - 33);
    this.isNearShop = distGeneral <= 2.05 || distGrocery <= 2.05 || distMarket <= 2.0;

    // A1. Step 64 Farming Service Zone: Farmer NPC (39,90) & Water Well (35,87)
    this.isNearFarmerNpc =
      Math.hypot(ptx - FARMING_SERVICE_ZONE.farmer.tileX, pty - FARMING_SERVICE_ZONE.farmer.tileY) <=
      FARMING_SERVICE_ZONE.farmer.interactionRange;
    this.isNearWaterWell =
      Math.hypot(ptx - FARMING_SERVICE_ZONE.well.tileX, pty - FARMING_SERVICE_ZONE.well.tileY) <=
      FARMING_SERVICE_ZONE.well.interactionRange;

    // A2. Aunty Gyi Clothing Boutique (27, 25 entrance) — Closed / Coming Soon
    const distClothingShop = Math.hypot(ptx - AUNTY_GYI_LOCATION.tileX, pty - AUNTY_GYI_LOCATION.tileY);
    this.isNearClothingShop = distClothingShop <= AUNTY_GYI_LOCATION.interactionRange;

    // B. Crafting Station / Blacksmith Forge (33, 25 and 34, 25)
    const distCraft = Math.min(Math.hypot(ptx - 33, pty - 25), Math.hypot(ptx - 34, pty - 25));
    this.isNearCraftStation = distCraft <= 2.05;

    // C. Friendly Village NPCs (Bakery, Florist, Elder)
    this.nearbyVillageNpc = null;
    if (Math.hypot(ptx - 24, pty - 24) <= 1.9) {
      this.nearbyVillageNpc = {
        role: 'baker',
        title: 'ကလာရာ၏ မုန့်ဖို (Village Bakery)',
        subtitle: 'လတ်လတ်ဆတ်ဆတ် မုန့်နံ့လေးတွေ သင်းနေပါတယ်',
        message: 'မင်္ဂလာပါ! ပူပူနွေးနွေး ပေါင်မုန့်လေးတွေ ဖုတ်နေပါတယ် 🥐',
      };
    } else if (Math.hypot(ptx - 28, pty - 36) <= 1.9) {
      this.nearbyVillageNpc = {
        role: 'florist',
        title: 'ဒေစီ၏ ပန်းဆိုင်လေး (Flower Shop)',
        subtitle: 'ရောင်စုံပန်းပွင့်လေးများဖြင့် ရွာလေးကို အလှဆင်ထားသည်',
        message: 'ရွာပန်းခြံအတွက် ပန်းလှလှလေးတွေ ပြုစုနေပါတယ် 🌸',
      };
    } else if (Math.hypot(ptx - 29, pty - 29) <= 1.85) {
      this.nearbyVillageNpc = {
        role: 'elder',
        title: 'ရွာလူကြီး အာသာ (Elder Arthur)',
        subtitle: 'စကားပြောရန် [E] နှိပ်ပါ',
        message: 'Random City ရွာလေးမှ ကြိုဆိုပါတယ် လူငယ်လေး! 🏡',
      };
    } else if (Math.hypot(ptx - 14, pty - 24) <= 1.9) {
      this.nearbyVillageNpc = {
        role: 'elder',
        title: 'မြို့တော်စာရေး ဦးကျော် (Town Hall)',
        subtitle: 'စကားပြောရန် [E] နှိပ်ပါ',
        message: 'မြို့တော်ခန်းမအသစ်နဲ့ အနောက်ဘက်လမ်းသစ်တွေက ရွာလေးကို ပိုစည်ကားစေတယ်ဗျ! 🏛️',
      };
    } else if (Math.hypot(ptx - 13, pty - 28) <= 1.9) {
      this.nearbyVillageNpc = {
        role: 'settler',
        title: 'တည်းခိုခန်းရှင် မေသဇင် (Cozy Inn)',
        subtitle: 'စကားပြောရန် [E] နှိပ်ပါ',
        message: 'ခရီးပန်းလာရင် တည်းခိုခန်းရှေ့ ပန်းခြံခုံလေးမှာ ခဏနားသွားနိုင်ပါတယ်နော် ☕',
      };
    } else if (Math.hypot(ptx - 13, pty - 34) <= 1.9) {
      this.nearbyVillageNpc = {
        role: 'merchant',
        title: 'အနောက်ဈေးသည် သီဟ (West Market)',
        subtitle: 'စကားပြောရန် [E] နှိပ်ပါ',
        message: 'အနောက်ဘက် ရေကန်တံတားအသစ်နဲ့ အနောက်မြက်ခင်းပြင်ဘက်ကို သွားလည်ကြည့်ပြီးပြီလား? 🧺',
      };
    } else if (
      Math.hypot(ptx - FARM_COUNTRYSIDE_MARKET_VENDOR.tileX, pty - FARM_COUNTRYSIDE_MARKET_VENDOR.tileY) <=
      FARM_COUNTRYSIDE_MARKET_VENDOR.interactionRange
    ) {
      this.nearbyVillageNpc = {
        role: FARM_COUNTRYSIDE_MARKET_VENDOR.role,
        title: FARM_COUNTRYSIDE_MARKET_VENDOR.title,
        subtitle: FARM_COUNTRYSIDE_MARKET_VENDOR.subtitle,
        message: FARM_COUNTRYSIDE_MARKET_VENDOR.message,
      };
    }

    // D. Nearby Personal Placed Buildings, House Doors, Interactive Mailboxes & Fence Gates
    this.isNearCampfire = false;
    this.nearbyStorageChest = null;
    this.nearbyPlacedBuilding = null;
    this.nearbyEnterableHouse = null;
    this.nearbyNonSolidDecor = null;
    this.nearbyGateBuilding = null;
    this.nearbyManageableBuilding = null;
    let closestGateDist = Number.POSITIVE_INFINITY;
    let closestPlacedDist = Number.POSITIVE_INFINITY;
    let closestHouseDoorDist = Number.POSITIVE_INFINITY;
    let closestNonSolidDist = Number.POSITIVE_INFINITY;
    let closestManageableDist = Number.POSITIVE_INFINITY;
    for (const b of this.buildingSystem.buildings) {
      const centerX = b.tileX + b.width / 2;
      const centerY = b.tileY + b.height / 2;
      const dist = Math.hypot(ptx - centerX, pty - centerY);
      const radius = Math.max(1.85, Math.max(b.width, b.height) * 0.72);
      if (isHouseType(b.type)) {
        const doorCheck = isPlayerNearHouseDoor(b, ptx, pty);
        if (doorCheck.near && doorCheck.distance < closestHouseDoorDist) {
          closestHouseDoorDist = doorCheck.distance;
          this.nearbyEnterableHouse = b;
        }
      }
      if (dist <= radius) {
        const isMine = this.buildingSystem.isPersonalBuilding(
          b,
          this.networkSystem.localPlayerId || undefined,
          this.playerProfile.name
        );
        if (b.type === 'campfire') {
          this.isNearCampfire = true;
        }
        if (isFenceGateType(b.type) && dist < closestGateDist) {
          closestGateDist = dist;
          this.nearbyGateBuilding = b;
        }
        const bSpec = getModularBuildingSpec(b.type);
        const isNonSolidOnly = Boolean(bSpec.isNonSolid && bSpec.isInteractive === false);
        if (isMine && (!isNonSolidOnly || dist <= 1.38) && dist < closestManageableDist) {
          closestManageableDist = dist;
          this.nearbyManageableBuilding = b;
        }
        const allowAutoWalkPrompt =
          !isSeatableBuildingType(b.type) && !isNonSolidOnly;
        if ((isMine || b.type === 'wooden_mailbox') && allowAutoWalkPrompt && dist < closestPlacedDist) {
          closestPlacedDist = dist;
          this.nearbyPlacedBuilding = b;
          if (isMine && b.type === 'storage_box') {
            this.nearbyStorageChest = b;
          } else {
            this.nearbyStorageChest = null;
          }
        } else if (isMine && isNonSolidOnly && dist <= 1.38 && dist < closestNonSolidDist) {
          closestNonSolidDist = dist;
          this.nearbyNonSolidDecor = b;
        }
      }
    }
    this.nearbyEnterableHouseDist = closestHouseDoorDist;
    this.nearbyPlacedBuildingDist = closestPlacedDist;

    // E. Nearby Resource Node, All 2-Seater Fixed/Placed Benches, Zone Signposts, Farming Plots & Step 60 Wildlife/Mushrooms
    const nearbyNode = this.resourceSystem.getNearbyNode(ptx, pty, 1.65);
    const nearestBenchHit = findNearestBench(ptx, pty, this.buildingSystem.buildings, 1.9);
    this.nearbyDoubleBench = nearestBenchHit ? nearestBenchHit.bench : null;
    this.nearbySignpost =
      ZONE_SIGNPOSTS.find((s) => Math.hypot(ptx - s.tileX, pty - s.tileY) <= 1.85) || null;
    this.nearbyFarmPlot = getNearestInteractiveFarmPlot(ptx, pty, 1.55) || null;
    this.nearbyLandParcel = null;
    let bestParcelDist = 1.65;
    for (const parcel of HOMESTEAD_PARCELS) {
      if (this.buildingSystem?.landParcels?.[parcel.id]) continue;
      const d = Math.hypot(ptx - parcel.signTile.x, pty - parcel.signTile.y);
      if (d <= bestParcelDist) {
        bestParcelDist = d;
        this.nearbyLandParcel = parcel;
      }
    }
    this.nearbyRanchPlot = null;
    let bestRanchDist = 2.6;
    for (const plot of RANCH_PLOTS) {
      const d = Math.hypot(ptx - plot.signTile.x, pty - plot.signTile.y);
      if (d <= bestRanchDist) {
        bestRanchDist = d;
        this.nearbyRanchPlot = plot;
      }
    }
    this.nearbyRanchBuilding = null;
    let bestRanchBuildingDist = 3.2;
    for (const { record } of this.ranchBuildingVisuals.values()) {
      const d = Math.hypot(ptx - record.doorTileX, pty - record.doorTileY);
      if (d <= bestRanchBuildingDist) {
        bestRanchBuildingDist = d;
        this.nearbyRanchBuilding = record;
      }
    }
    this.nearbyLivestockMerchant = null;
    let bestMerchantDist = 2.65;
    for (const merchant of LIVESTOCK_MERCHANTS) {
      const d = Math.hypot(ptx - merchant.tileX, pty - merchant.tileY);
      if (d <= bestMerchantDist) {
        bestMerchantDist = d;
        this.nearbyLivestockMerchant = merchant;
      }
    }
    const pmDist = Math.hypot(
      ptx - PET_SHOP_CONFIG.merchant.tileX,
      pty - PET_SHOP_CONFIG.merchant.tileY
    );
    this.nearbyPetShopMerchant = pmDist <= 2.6;

    this.nearbyPetId = null;
    const localUid = this.networkSystem?.localPlayerId || '';
    let bestPetDist = 2.25;
    if (localUid) {
      for (const [petId, vis] of this.worldPetVisuals.entries()) {
        const rec = this.networkSystem?.playerPets?.[petId] as PlayerPetRecord | undefined;
        if (!rec || rec.ownerId !== localUid) continue;
        const d = Math.hypot(ptx - vis.tileX, pty - vis.tileY);
        if (d <= bestPetDist) {
          bestPetDist = d;
          this.nearbyPetId = petId;
        }
      }
    }
    this.updateNearbyWaterPrompt();
    this.updateNearbyFarmPlotHudInfo();

    this.nearbyServerWildlife = null;
    let bestWildlifeDist = 2.75;
    for (const entry of this.serverWildlifeVisuals.values()) {
      const w = entry.state;
      if (!w.alive) continue;
      const d = Math.hypot(ptx - w.tileX, pty - w.tileY);
      if (d <= bestWildlifeDist) {
        bestWildlifeDist = d;
        this.nearbyServerWildlife = w;
      }
    }

    this.nearbyNightMushroom = null;
    if (this.currentAtmosphereSnapshot?.isNight) {
      let bestMushroomDist = 2.2;
      for (const entry of this.nightMushroomVisuals.values()) {
        const m = entry.node;
        if (!m.active) continue;
        const d = Math.hypot(ptx - m.tileX, pty - m.tileY);
        if (d <= bestMushroomDist) {
          bestMushroomDist = d;
          this.nearbyNightMushroom = m;
        }
      }
    }

    this.nearbyHarvestCrop = null;
    this.nearbyDryCrop = null;
    this.nearbyDryCropIsHelper = false;
    const effectiveCropUid = this.networkSystem.localPlayerId || this.playerProfile.name;
    let bestHarvestDist = 1.65;
    let bestOwnDryDist = 1.65;
    let bestHelperDryDist = 1.65;
    let bestOwnDryCrop: PlantedCropTileState | null = null;
    let bestHelperDryCrop: PlantedCropTileState | null = null;
    for (const entry of this.cropTileVisuals.values()) {
      const c = entry.state;
      const plot = getFarmPlotAtTile(c.tx, c.ty);
      const plotOwner = plot ? this.buildingSystem.farmPlotOwners[plot.id] : undefined;
      const isMineCrop = Boolean(
        effectiveCropUid && (plotOwner ? plotOwner.ownerId === effectiveCropUid : c.ownerId === effectiveCropUid)
      );
      const d = Math.hypot(ptx - c.tx, pty - c.ty);
      if (isMineCrop && c.stage >= 4 && d <= bestHarvestDist) {
        bestHarvestDist = d;
        this.nearbyHarvestCrop = c;
      } else if (c.stage < 4 && !c.wateredToday) {
        if (isMineCrop && d <= bestOwnDryDist) {
          bestOwnDryDist = d;
          bestOwnDryCrop = c;
        } else if (!isMineCrop && plotOwner && d <= bestHelperDryDist) {
          bestHelperDryDist = d;
          bestHelperDryCrop = c;
        }
      }
    }
    if (bestOwnDryCrop) {
      this.nearbyDryCrop = bestOwnDryCrop;
      this.nearbyDryCropIsHelper = false;
    } else if (bestHelperDryCrop) {
      this.nearbyDryCrop = bestHelperDryCrop;
      this.nearbyDryCropIsHelper = true;
    }

    if (this.activeSeedItemId) {
      const targetPlot = getFarmPlotAtTile(this.seedTargetTile.tx, this.seedTargetTile.ty);
      if (!targetPlot && getFarmPlotAtTile(Math.round(ptx), Math.round(pty))) {
        const standingX = Math.round(ptx);
        const standingY = Math.round(pty);
        this.seedTargetTile = { tx: standingX, ty: standingY };
        this.updateSeedPreview(standingX, standingY);
      } else {
        this.updateSeedPreview(this.seedTargetTile.tx, this.seedTargetTile.ty);
      }
    }

    const buildGatherPrompt = (node: ResourceNode) => {
      let actionWord = 'ရိတ်သိမ်းမည်';
      let subtitleWord = 'စတင်ရိတ်သိမ်းရန်';
      let targetSuffix = '';
      if (node.type === 'tree') actionWord = 'သစ်ခုတ်မည်';
      else if (node.type === 'rock') actionWord = 'ကျောက်ခွဲမည်';
      else if (node.type === 'bush') {
        actionWord = node.spriteVariant === 'tall_grass' ? 'မြက်ပင်ရိတ်မည်' : 'အမျှင်ခူးမည်';
      } else if (node.type === 'animal') actionWord = 'အမဲလိုက်မည်';
      else if (node.type === 'lake_fish') {
        const hasRod = this.inventorySystem.hasItem('rod_basic', 1);
        targetSuffix = hasRod ? '_rod' : '_norod';
        actionWord = hasRod ? 'ငါးမျှားမည်' : '🎣 ငါးမျှားတံ လိုအပ်သည်';
        subtitleWord = hasRod ? 'စတင်ငါးမျှားရန်' : 'ဆိုင် (25🪙) သို့ ဖန်တီးခုံ';
      }

      this.emitInteractionPrompt({
        type: 'gather',
        title: actionWord,
        subtitle: subtitleWord,
        actionKey: 'E',
        targetId: `node_${node.id}${targetSuffix}`,
      });
    };

    const nearbyNodeDist = nearbyNode
      ? Math.hypot(nearbyNode.tileX - ptx, nearbyNode.tileY - pty)
      : Number.POSITIVE_INFINITY;

    // Emit compact HUD prompt only when targetId changes
    if (this.localSeatedBenchId) {
      const activeBench = resolveBenchDef(this.localSeatedBenchId, this.buildingSystem.buildings);
      const rideKind = activeBench?.playgroundKind;
      this.emitInteractionPrompt({
        type: 'bench_stand',
        title:
          rideKind === 'swing'
            ? 'ဒန်းမှ ဆင်းမည်'
            : rideKind === 'seesaw'
            ? 'စီးဆောမှ ဆင်းမည်'
            : rideKind === 'slide'
            ? 'လျှောစီးနေသည်'
            : 'ထိုင်ခုံမှ ထမည်',
        subtitle: 'လမ်းလျှောက်ရန် သို့မဟုတ် [E] နှိပ်ပါ',
        actionKey: 'E',
        targetId: `bench_stand_${this.localSeatedBenchId}`,
      });
    } else if (this.isNearShop) {
      const shopId = distGrocery <= 2.05 ? 'shop_grocery' : distMarket <= 2.0 ? 'shop_market' : 'shop_general';
      const shopTitle =
        shopId === 'shop_grocery'
          ? 'မာယာ၏ ကုန်စိမ်းဆိုင်'
          : shopId === 'shop_market'
          ? 'အာရီယာ၏ ဈေးဆိုင်တန်း'
          : 'ဘားနဘီ၏ ကုန်စုံဆိုင်';
      this.emitInteractionPrompt({
        type: 'shop',
        title: shopTitle,
        subtitle: 'ဝယ်/ရောင်းရန်',
        actionKey: 'E',
        targetId: shopId,
      });
    } else if (this.isNearFarmerNpc) {
      this.emitInteractionPrompt({
        type: 'farmer_shop',
        title: '🌾 လယ်သမားကြီး သောမတ်စ်',
        subtitle: 'မျိုးစေ့ဝယ်ရန် / သီးနှံရောင်းရန် [E]',
        actionKey: 'E',
        targetId: 'npc_farmer_shop',
      });
    } else if (this.isNearWaterWell) {
      const waterUnits = this.networkSystem.playerWaterUnits;
      const waterMax = this.networkSystem.playerMaxWaterUnits;
      this.emitInteractionPrompt({
        type: 'water_well',
        title: '💧 ရွာရေတွင်း (Water Well)',
        subtitle:
          waterMax <= 0
            ? '💧 ရေခပ်၍မရသေးပါ'
            : waterUnits >= waterMax
            ? `ရေပုံးပြည့်နေပါသည် (${waterUnits}/${waterMax})`
            : `ရေခပ်ရန် [E] (${waterUnits}/${waterMax})`,
        actionKey: 'E',
        targetId: `water_well_${waterUnits}_${waterMax}`,
      });
    } else if (this.isNearClothingShop) {
      this.emitInteractionPrompt({
        type: 'clothing_shop',
        title: AUNTY_GYI_LOCATION.name,
        subtitle: 'ဝတ်စုံများ ဝယ်ယူ/ဝတ်ဆင်ရန်',
        actionKey: 'E',
        targetId: AUNTY_GYI_LOCATION.id,
      });
    } else if (this.isNearCraftStation) {
      this.emitInteractionPrompt({
        type: 'crafting',
        title: 'လက်မှုလုပ်ငန်းခုံ',
        subtitle: 'ပစ္စည်းဖန်တီးရန်',
        actionKey: 'E',
        targetId: 'craft_station',
      });
    } else if (this.nearbyGateBuilding) {
      const gate = this.nearbyGateBuilding;
      this.emitInteractionPrompt({
        type: 'gate_toggle',
        title: gate.isOpen ? 'ခြံစည်းရိုးတံခါး ပိတ်မည်' : 'ခြံစည်းရိုးတံခါး ဖွင့်မည်',
        subtitle: gate.isOpen ? 'ပိတ်ရန် [E] နှိပ်ပါ' : 'ဖွင့်ရန် [E] နှိပ်ပါ',
        actionKey: 'E',
        targetId: `gate_${gate.id}_${gate.isOpen ? 'open' : 'closed'}`,
      });
    } else if (this.activeSeedItemId) {
      const seedSpec = getCropBySeedItemId(this.activeSeedItemId);
      this.emitInteractionPrompt({
        type: 'crop_plant',
        title: seedSpec ? `${seedSpec.seedIcon} ${seedSpec.nameMy} စိုက်ပျိုးမည်` : '🌱 မျိုးစေ့စိုက်ပျိုးမည်',
        subtitle: 'မြေကွက်ပေါ်နှိပ်ပါ သို့မဟုတ် [E] နှိပ်ပါ',
        actionKey: 'E',
        targetId: `crop_plant_${this.activeSeedItemId}_${this.seedTargetTile.tx}_${this.seedTargetTile.ty}`,
      });
    } else if (this.nearbyHarvestCrop) {
      const crop = this.nearbyHarvestCrop;
      const spec = getCropById(crop.cropId);
      this.emitInteractionPrompt({
        type: 'crop_harvest',
        title: spec
          ? `${spec.cropIcon} ${spec.nameMy} ရိတ်သိမ်းမည် (+${spec.harvestYield})`
          : '🌾 သီးနှံရိတ်သိမ်းမည်',
        subtitle: 'ရင့်ကျက်ပြီး — ရိတ်သိမ်းရန် [E] နှိပ်ပါ',
        actionKey: 'E',
        targetId: `crop_harvest_${crop.key}_${crop.stage}`,
      });
    } else if (this.nearbyDryCrop) {
      const crop = this.nearbyDryCrop;
      const spec = getCropById(crop.cropId);
      const cropPlot = getFarmPlotAtTile(crop.tx, crop.ty);
      const cropOwnerLabel =
        (cropPlot ? this.buildingSystem.farmPlotOwners[cropPlot.id]?.ownerName : undefined) ||
        crop.ownerName ||
        'အခြားသူ';
      this.emitInteractionPrompt({
        type: 'crop_water',
        title: this.nearbyDryCropIsHelper
          ? spec
            ? `💧 ${spec.nameMy} ရေလောင်းကူညီရန်`
            : '💧 ရေလောင်းကူညီရန်'
          : spec
          ? `💧 ${spec.nameMy} ရေလောင်းမည်`
          : '💧 အပင်ရေလောင်းမည်',
        subtitle: this.nearbyDryCropIsHelper
          ? `${cropOwnerLabel} ၏ စိုက်ခင်း — [E] နှိပ်ပါ`
          : 'ယနေ့ ရေမလောင်းရသေးပါ — [E] နှိပ်ပါ',
        actionKey: 'E',
        targetId: `crop_water_${crop.key}_${crop.stage}_${this.nearbyDryCropIsHelper ? 'help' : 'own'}`,
      });
    } else if (
      this.nearbyEnterableHouse &&
      !(
        this.nearbyPlacedBuilding &&
        (this.nearbyPlacedBuilding.type === 'wooden_mailbox' ||
          this.nearbyPlacedBuilding.type === 'storage_box') &&
        closestPlacedDist < closestHouseDoorDist
      )
    ) {
      const house = this.nearbyEnterableHouse;
      const bSpec = getModularBuildingSpec(house.type);
      const ownerDisplay = (house.placedBy || 'ပိုင်ရှင်').trim() || 'ပိုင်ရှင်';
      this.emitInteractionPrompt({
        type: 'house_enter',
        title: bSpec.shortName || bSpec.title,
        subtitle: `🚪 အိမ်ထဲဝင်ရန် (${ownerDisplay})`,
        actionKey: 'E',
        targetId: `house_enter_${house.id}`,
      });
    } else if (this.nearbyPlacedBuilding) {
      const b = this.nearbyPlacedBuilding;
      if (b.type === 'wooden_mailbox') {
        const isMine = this.buildingSystem.isPersonalBuilding(
          b,
          this.networkSystem.localPlayerId || undefined,
          this.playerProfile.name
        );
        const ownerDisplay = (b.placedBy || 'ကစားသမား').trim() || 'ကစားသမား';
        const mailCount = isMine ? this.networkSystem.unclaimedMailboxCount : 0;
        this.emitInteractionPrompt({
          type: 'mailbox',
          title: isMine
            ? mailCount > 0
              ? `📬 စာတိုက်ပုံး (စာအသစ် ${mailCount} စောင်)`
              : '📬 မိမိစာတိုက်ပုံး (Inbox)'
            : `🎁 ${ownerDisplay} ထံ လက်ဆောင်ပေးပို့ရန်`,
          subtitle: isMine
            ? 'စာနှင့်လက်ဆောင်များ ဖွင့်ကြည့်ရန် [E] နှိပ်ပါ'
            : 'စာတိုက်ပုံးဖွင့်၍ လက်ဆောင်ပေးပို့ရန် [E] နှိပ်ပါ',
          actionKey: 'E',
          targetId: `mailbox_${b.id}_${isMine ? mailCount : 'gift'}`,
        });
      } else {
        const bSpec = getModularBuildingSpec(b.type);
        const attachedLampLabel =
          b.type === 'fence_corner_post' && isLampBuildingType(b.attachedLampType)
            ? ` (+ ${getModularBuildingSpec(b.attachedLampType).shortName})`
            : '';
        const bName = `${bSpec.title}${attachedLampLabel}`;
        this.emitInteractionPrompt({
          type: b.type === 'storage_box' ? 'storage' : 'building_manage',
          title: bName,
          subtitle: b.type === 'storage_box' ? 'သေတ္တာဖွင့်ရန်' : 'စီမံရန် / ရွှေ့ရန်',
          actionKey: 'E',
          targetId: `bld_${b.id}`,
        });
      }
    } else if (
      this.nearbyDoubleBench &&
      (!nearbyNode ||
        (nearestBenchHit &&
          nearestBenchHit.distance <
            Math.hypot(nearbyNode.tileX - ptx, nearbyNode.tileY - pty)))
    ) {
      const bench = this.nearbyDoubleBench;
      const seats = this.networkSystem.benchSeats.get(bench.id);
      const maxOcc = bench.maxOccupants ?? 2;
      const occ = seats ? seats.filter(Boolean).length : 0;
      const rideSubtitle =
        bench.playgroundKind === 'swing'
          ? occ >= maxOcc
            ? 'အသုံးပြုနေသည် (1/1)'
            : 'ဒန်းစီးရန် [E] နှိပ်ပါ'
          : bench.playgroundKind === 'seesaw'
          ? occ >= maxOcc
            ? 'နေရာပြည့်နေသည် (၂/၂)'
            : `စီးဆောစီးရန် (${occ}/2)`
          : bench.playgroundKind === 'slide'
          ? occ >= maxOcc
            ? 'အခြားသူ လျှောစီးနေသည်'
            : 'လျှောစီးရန် [E] နှိပ်ပါ'
          : maxOcc > 2
          ? occ >= maxOcc
            ? `နေရာပြည့်နေသည် (${maxOcc}/${maxOcc})`
            : `${maxOcc} ဦးထိုင် အပန်းဖြေနေရာ (${occ}/${maxOcc})`
          : occ >= maxOcc
          ? 'နေရာပြည့်နေသည် (၂/၂)'
          : `၂ ဦးထိုင် နားနေခုံ (${occ}/2)`;
      this.emitInteractionPrompt({
        type: 'bench_sit',
        title: bench.name,
        subtitle: rideSubtitle,
        actionKey: 'E',
        targetId: `bench_${bench.id}_${occ}`,
      });
    } else if (this.nearbyNightMushroom) {
      this.emitInteractionPrompt({
        type: 'mushroom',
        title: '🌙 ညမှိုထူး ခူးဆွတ်မည်',
        subtitle: 'ညအချိန်သာ ပေါက်သော မှိုထူး (35🪙)',
        actionKey: 'E',
        targetId: `mushroom_${this.nearbyNightMushroom.id}`,
      });
    } else if (this.nearbyServerWildlife && (!nearbyNode || bestWildlifeDist <= nearbyNodeDist + 0.35)) {
      const w = this.nearbyServerWildlife;
      const hasSpear = this.inventorySystem.hasItem('hunting_spear', 1);
      const wLabel =
        w.kind === 'crocodile' ? '🐊 မိချောင်း' : w.kind === 'leopard' ? '🐆 ကျားသစ်' : '🐗 တောဝက်';
      this.emitInteractionPrompt({
        type: 'wildlife',
        title: `${wLabel} (${w.hp}/${w.maxHp} HP)`,
        subtitle:
          w.kind === 'crocodile' && !hasSpear
            ? '⚠️ မိချောင်းထိုးလှံ (Spear) လိုအပ်သည်'
            : hasSpear
            ? 'မိချောင်းထိုးလှံဖြင့် တိုက်ခိုက်မည်'
            : 'အမဲလိုက် တိုက်ခိုက်မည်',
        actionKey: 'E',
        targetId: `wild_${w.id}_${w.hp}_${hasSpear ? 'spear' : 'base'}`,
      });
    } else if (nearbyNode) {
      buildGatherPrompt(nearbyNode);
    } else if (this.nearbyDoubleBench) {
      const bench = this.nearbyDoubleBench;
      const seats = this.networkSystem.benchSeats.get(bench.id);
      const maxOcc = bench.maxOccupants ?? 2;
      const occ = seats ? seats.filter(Boolean).length : 0;
      const rideSubtitle =
        bench.playgroundKind === 'swing'
          ? occ >= maxOcc
            ? 'အသုံးပြုနေသည် (1/1)'
            : 'ဒန်းစီးရန် [E] နှိပ်ပါ'
          : bench.playgroundKind === 'seesaw'
          ? occ >= maxOcc
            ? 'နေရာပြည့်နေသည် (၂/၂)'
            : `စီးဆောစီးရန် (${occ}/2)`
          : bench.playgroundKind === 'slide'
          ? occ >= maxOcc
            ? 'အခြားသူ လျှောစီးနေသည်'
            : 'လျှောစီးရန် [E] နှိပ်ပါ'
          : maxOcc > 2
          ? occ >= maxOcc
            ? `နေရာပြည့်နေသည် (${maxOcc}/${maxOcc})`
            : `${maxOcc} ဦးထိုင် အပန်းဖြေနေရာ (${occ}/${maxOcc})`
          : occ >= maxOcc
          ? 'နေရာပြည့်နေသည် (၂/၂)'
          : `၂ ဦးထိုင် နားနေခုံ (${occ}/2)`;
      this.emitInteractionPrompt({
        type: 'bench_sit',
        title: bench.name,
        subtitle: rideSubtitle,
        actionKey: 'E',
        targetId: `bench_${bench.id}_${occ}`,
      });
    } else if (this.isNearCampfire) {
      this.emitInteractionPrompt({
        type: 'campfire',
        title: 'မီးဖို',
        subtitle: 'ချက်ပြုတ်ရန်',
        actionKey: 'E',
        targetId: 'campfire_cook',
      });
    } else if (this.nearbyLivestockMerchant) {
      const m = this.nearbyLivestockMerchant;
      this.emitInteractionPrompt({
        type: 'livestock_merchant',
        title: m.nameMy && m.shortLabelMy ? `${m.nameMy} • ${m.shortLabelMy}` : `${m.shortName} • ${m.name}`,
        subtitle: `${m.categoryLabel} ဆိုင်ဖွင့်ရန်`,
        actionKey: 'E',
        targetId: `livestock_merchant_${m.id}`,
      });
    } else if (this.nearbyPetShopMerchant) {
      this.emitInteractionPrompt({
        type: 'npc',
        title: PET_SHOP_CONFIG.merchant.labelMy,
        subtitle: 'ခွေး၊ ကြောင်နှင့် အစာဆိုင်ဖွင့်ရန်',
        actionKey: 'E',
        targetId: 'town_pet_shop',
      });
    } else if (this.nearbyPetId) {
      const pRec = this.networkSystem?.playerPets?.[this.nearbyPetId] as PlayerPetRecord | undefined;
      if (pRec) {
        this.emitInteractionPrompt({
          type: 'npc',
          title: `${pRec.species === 'dog' ? '🐕' : '🐈'} ${pRec.name}`,
          subtitle: 'အစာကျွေး / ချီယူ / ကစားရန်',
          actionKey: 'E',
          targetId: `pet_${pRec.petId}`,
        });
      }
    } else if (this.nearbyVillageNpc) {
      this.emitInteractionPrompt({
        type: 'npc',
        title: this.nearbyVillageNpc.title,
        subtitle: 'စကားပြောရန်',
        actionKey: 'E',
        targetId: `npc_${this.nearbyVillageNpc.role}`,
      });
    } else if (this.nearbySignpost) {
      this.emitInteractionPrompt({
        type: 'signpost',
        title: this.nearbySignpost.label,
        subtitle: 'လမ်းညွှန်ဖတ်ရန်',
        actionKey: 'E',
        targetId: `sign_${this.nearbySignpost.id}`,
      });
    } else if (this.nearbyFarmPlot) {
      const owner = this.buildingSystem.farmPlotOwners[this.nearbyFarmPlot.id];
      const effectiveUid = this.networkSystem.localPlayerId || this.playerProfile.name;
      const isMine = Boolean(owner && owner.ownerId === effectiveUid);
      const shortName = getShortFarmPlotName(this.nearbyFarmPlot);
      this.emitInteractionPrompt({
        type: 'farm_plot',
        title: owner
          ? `${shortName} (${owner.ownerName})`
          : `${shortName} • 🪙 ${this.nearbyFarmPlot.purchasePrice.toLocaleString()}`,
        subtitle: isMine
          ? 'သင့်မြေကွက် စီမံရန်'
          : owner
          ? 'ပိုင်ဆိုင်မှု ကြည့်ရှုရန်'
          : FARM_PLOT_PURCHASES_LOCKED
          ? 'ဆိုင်းဘုတ်ကြည့်ရန် (ဝယ်ယူမှု ယာယီပိတ်)'
          : 'ရွှေဖြင့် ဝယ်ယူရန်',
        actionKey: 'E',
        targetId: `farm_plot_${this.nearbyFarmPlot.id}_${owner ? owner.ownerId : 'free'}`,
      });
    } else if (this.nearbyLandParcel) {
      const owner = this.buildingSystem.landParcels?.[this.nearbyLandParcel.id];
      const legacy = isLegacyProtectedRecord(owner);
      const effectiveUid = this.networkSystem.localPlayerId || '';
      const isMine = Boolean(owner && !legacy && effectiveUid && owner.ownerId === effectiveUid);
      this.emitInteractionPrompt({
        type: 'land_parcel',
        title: legacy
          ? `${this.nearbyLandParcel.label} (Legacy)`
          : owner
          ? `${this.nearbyLandParcel.label} (${owner.ownerName})`
          : `${this.nearbyLandParcel.label} • 🪙 ${this.nearbyLandParcel.purchasePrice.toLocaleString()}`,
        subtitle: legacy
          ? 'မူလအဆောက်အဦး ကာကွယ်ထားသော မြေကွက်'
          : isMine
          ? 'သင့်ကိုယ်ပိုင် မြေကွက် စီမံရန်'
          : owner
          ? 'ပိုင်ဆိုင်မှု ကြည့်ရှုရန်'
          : 'ရွှေဖြင့် မြေကွက်ဝယ်ယူရန် [E]',
        actionKey: 'E',
        targetId: `land_parcel_${this.nearbyLandParcel.id}_${owner ? owner.ownerId : 'free'}`,
      });
    } else if (this.nearbyRanchPlot) {
      const owner = this.networkSystem?.ranchPlots?.[this.nearbyRanchPlot.id];
      const isOwned = Boolean(owner && owner.status === 'owned');
      const effectiveUid = this.networkSystem?.localPlayerId || '';
      const isMine = Boolean(isOwned && effectiveUid && owner?.ownerId === effectiveUid);
      this.emitInteractionPrompt({
        type: 'ranch_plot',
        title: isOwned && owner
          ? `${this.nearbyRanchPlot.shortLabel} (${owner.ownerName})`
          : `${this.nearbyRanchPlot.shortLabel} • 🪙 ${this.nearbyRanchPlot.purchasePrice.toLocaleString()}`,
        subtitle: isMine
          ? 'သင့်မွေးမြူရေးမြေကွက် ကြည့်ရှုရန်'
          : isOwned
          ? 'ပိုင်ဆိုင်မှု အချက်အလက် ကြည့်ရန်'
          : 'မွေးမြူရေးမြေကွက် ဝယ်ယူရန်',
        actionKey: 'E',
        targetId: `ranch_plot_${this.nearbyRanchPlot.id}_${isOwned && owner ? owner.ownerId : 'free'}`,
      });
    } else if (this.nearbyRanchBuilding) {
      const b = this.nearbyRanchBuilding;
      const spec = RANCH_BUILDING_CATALOG[b.type];
      const effectiveUid = this.networkSystem?.localPlayerId || '';
      const isMine = Boolean(effectiveUid && b.ownerId === effectiveUid);
      const count = Object.values(this.networkSystem?.ranchAnimals || {}).filter(
        (a) => a.assignedBuildingId === b.buildingId && !a.sold && a.status === 'owned'
      ).length;
      const storageRec = this.networkSystem?.ranchProductStorage?.[b.buildingId];
      const pending = storageRec ? Math.max(0, Math.floor(storageRec.pendingCount || 0)) : 0;
      const prodEmoji = b.type === 'chicken_coop' ? '🥚' : b.type === 'cow_barn' ? '🥛' : '';
      const prodLabel = b.type === 'chicken_coop' ? 'ကြက်ဥ' : b.type === 'cow_barn' ? 'နွားနို့' : '';
      this.emitInteractionPrompt({
        type: 'ranch_building',
        title: `${spec.labelMy} (${count}/${spec.capacity})${pending > 0 ? ` • ${prodEmoji} ${pending}` : ''}`,
        subtitle: isMine
          ? pending > 0
            ? `${prodLabel} ${pending} ခု သိမ်းယူရန် ရှိသည်`
            : 'ခြံနှင့် တိရစ္ဆာန်များ စီမံရန်'
          : `ပိုင်ရှင်: ${b.ownerName}`,
        actionKey: 'E',
        targetId: `ranch_building_${b.buildingId}_${count}_${pending}`,
      });
    } else if (this.nearbyNonSolidDecor) {
      const b = this.nearbyNonSolidDecor;
      const bSpec = getModularBuildingSpec(b.type);
      this.emitInteractionPrompt({
        type: 'decor_manage',
        title: bSpec.shortName || bSpec.title,
        subtitle: 'ရွှေ့ / ဖျက်သိမ်းရန်',
        actionKey: 'E',
        targetId: `decor_${b.id}`,
      });
    } else {
      this.emitInteractionPrompt(null);
    }
  }

  public syncRanchBuildings(): void {
    if (!this.add || !this.textures) return;
    const map = this.networkSystem?.ranchBuildings || {};
    const animals = this.networkSystem?.ranchAnimals || {};
    const seen = new Set<string>();

    for (const record of Object.values(map)) {
      if (!record || !record.buildingId) continue;
      seen.add(record.buildingId);
      const spec = RANCH_BUILDING_CATALOG[record.type];
      if (!spec) continue;

      const centerTx = record.tileX + record.width * 0.5;
      const centerTy = record.tileY + record.height * 0.5;
      const wp = MapSystem.tileToWorld(centerTx, centerTy);
      const metrics = RANCH_BUILDING_SPRITE_METRICS[record.type] || RANCH_BUILDING_SPRITE_METRICS.chicken_coop;
      const worldX = wp.x;
      const worldY = wp.y + 18;
      const depthBase = (centerTx + centerTy) * 100;
      const assignedCount = Object.values(animals).filter(
        (a) => a.assignedBuildingId === record.buildingId
      ).length;
      const labelText = `${spec.labelMy} (${assignedCount}/${spec.capacity})`;
      const effectiveUid = this.networkSystem?.localPlayerId || '';
      const isMine = Boolean(effectiveUid && record.ownerId === effectiveUid);

      const existing = this.ranchBuildingVisuals.get(record.buildingId);
      if (existing) {
        existing.record = { ...record };
        existing.worldX = worldX;
        existing.worldY = worldY;
        existing.sprite.setPosition(worldX, worldY);
        existing.sprite.setOrigin(metrics.originX, metrics.originY);
        existing.sprite.setScale(metrics.scale);
        existing.sprite.setDepth(depthBase + 38);
        // Subtle ambient contact tint only (directional sunlight shadow is baked cleanly into Step 92 artwork)
        existing.shadow.setPosition(worldX + 6, worldY + 4);
        existing.shadow.setDepth(depthBase + 12);
        existing.shadow.setAlpha(this.qualityProfile.shadowMode === 'minimal' ? 0 : 0.12);
        existing.label.setPosition(Math.round(worldX), Math.round(worldY - metrics.labelOffsetY));
        existing.label.setDepth(depthBase + 48);
        existing.label.setText(labelText);
        existing.label.setColor(isMine ? '#bbf7d0' : '#fef3c7');
        continue;
      }

      const shadowScaleX = record.type === 'cow_barn' ? 2.4 : record.type === 'pig_pen' ? 2.0 : 1.7;
      const shadowScaleY = record.type === 'cow_barn' ? 1.1 : record.type === 'pig_pen' ? 0.92 : 0.8;
      const shadow = this.add
        .image(worldX + 6, worldY + 4, 'shadow_soft')
        .setOrigin(0.5, 0.5)
        .setScale(shadowScaleX, shadowScaleY)
        .setAlpha(this.qualityProfile.shadowMode === 'minimal' ? 0 : 0.12)
        .setDepth(depthBase + 12);

      const texKey = this.textures.exists(spec.textureKey) ? spec.textureKey : 'obj_land_parcel_sign_owned';
      const sprite = this.add
        .sprite(worldX, worldY, texKey)
        .setOrigin(metrics.originX, metrics.originY)
        .setScale(metrics.scale)
        .setDepth(depthBase + 38);

      const label = createCrispWorldText(
        this,
        Math.round(worldX),
        Math.round(worldY - metrics.labelOffsetY),
        labelText,
        'farmPlot',
        {
          color: isMine ? '#bbf7d0' : '#fef3c7',
          backgroundColor: isMine ? 'rgba(15, 42, 26, 0.88)' : 'rgba(42, 28, 16, 0.88)',
        }
      )
        .setOrigin(0.5, 1)
        .setDepth(depthBase + 48)
        .setAlign('center');

      this.ranchBuildingVisuals.set(record.buildingId, {
        record: { ...record },
        sprite,
        shadow,
        label,
        worldX,
        worldY,
      });
    }

    for (const [id, entry] of this.ranchBuildingVisuals.entries()) {
      if (!seen.has(id)) {
        entry.sprite.destroy();
        entry.shadow.destroy();
        entry.label.destroy();
        this.ranchBuildingVisuals.delete(id);
      }
    }
    this.updateRanchBuildingCulling();
  }

  /**
   * Step 92: Builds the Central Livestock Market environment (protected open meadow,
   * soft feathered courtyard stepping paths, 3 timber stalls/pavilion, layered fenced
   * display pens, warm lantern glows, and strictly isolated client-local display animals).
   */
  private buildCentralLivestockMarket(): void {
    if (!this.add || !this.textures) return;

    // 1. Protect the entire Central Livestock Market footprint from random trees/rocks/flora
    for (let ty = CENTRAL_LIVESTOCK_MARKET_BOUNDS.minY; ty <= CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxY; ty++) {
      for (let tx = CENTRAL_LIVESTOCK_MARKET_BOUNDS.minX; tx <= CENTRAL_LIVESTOCK_MARKET_BOUNDS.maxX; tx++) {
        this.mapSystem.setProtectedProp(tx, ty, true);
      }
    }

    // 2. Soft feathered packed-earth courtyard walkway connecting Grand Ranch Main Road to stalls
    const courtGfx = this.add.graphics();
    courtGfx.setDepth(215);
    for (const ct of CENTRAL_MARKET_COURTYARD_TILES) {
      const p = MapSystem.tileToWorld(ct.tx, ct.ty);
      courtGfx.fillStyle(0xb99d73, 0.34);
      courtGfx.fillEllipse(p.x, p.y + 16, 46, 22);
      courtGfx.fillStyle(0xd2bc96, 0.26);
      courtGfx.fillEllipse(p.x - 4, p.y + 14, 24, 11);
    }

    // 3. Dedicated Stall Structures & Layered Fenced Display Pens (back rails -> animals -> front rails)
    const drawFenceSeg = (
      gfx: Phaser.GameObjects.Graphics,
      tx1: number,
      ty1: number,
      tx2: number,
      ty2: number,
      posts = 2
    ) => {
      const p1 = MapSystem.tileToWorld(tx1, ty1);
      const p2 = MapSystem.tileToWorld(tx2, ty2);
      const x1 = p1.x;
      const y1 = p1.y + 16;
      const x2 = p2.x;
      const y2 = p2.y + 16;
      // Split-rail cedar bars
      for (const h of [8, 16]) {
        gfx.lineStyle(4.2, 0x452713, 0.6);
        gfx.beginPath();
        gfx.moveTo(x1, y1 - h + 0.8);
        gfx.lineTo(x2, y2 - h + 0.8);
        gfx.stroke();
        gfx.lineStyle(3.2, 0x8a5d36, 0.96);
        gfx.beginPath();
        gfx.moveTo(x1, y1 - h);
        gfx.lineTo(x2, y2 - h);
        gfx.stroke();
        gfx.lineStyle(1.1, 0xc79563, 0.72);
        gfx.beginPath();
        gfx.moveTo(x1, y1 - h - 1);
        gfx.lineTo(x2, y2 - h - 1);
        gfx.stroke();
      }
      // Corner & intermediate posts
      for (let i = 0; i <= posts; i++) {
        const f = i / Math.max(1, posts);
        const px = x1 + (x2 - x1) * f;
        const py = y1 + (y2 - y1) * f;
        gfx.fillStyle(0x2d180a, 0.32);
        gfx.fillEllipse(px + 1.5, py + 1.5, 7, 3.2);
        gfx.fillStyle(0x5c3c22, 1);
        gfx.fillRect(px - 2.6, py - 21, 5.2, 22);
        gfx.fillStyle(0x9a6b41, 1);
        gfx.fillRect(px - 2.6, py - 21, 2.0, 22);
        gfx.fillStyle(0xc99c6e, 1);
        gfx.fillRect(px - 2.8, py - 22, 5.6, 2.2);
      }
    };

    for (const stall of CENTRAL_MARKET_STALLS) {
      const b = stall.penBounds;
      const penCx = (b.minX + b.maxX) * 0.5;
      const penCy = (b.minY + b.maxY) * 0.5;

      // Ground soft feathered decal inside each species display pen
      const groundGfx = this.add.graphics();
      groundGfx.setDepth(218);
      const nw = MapSystem.tileToWorld(b.minX, b.minY);
      const ne = MapSystem.tileToWorld(b.maxX, b.minY);
      const se = MapSystem.tileToWorld(b.maxX, b.maxY);
      const sw = MapSystem.tileToWorld(b.minX, b.maxY);
      const center = MapSystem.tileToWorld(penCx, penCy);

      const baseCol =
        stall.penStyle === 'pig_pen'
          ? 0x7d6142
          : stall.penStyle === 'cow_paddock'
          ? 0x788e52
          : 0xb69c6d;
      groundGfx.fillStyle(baseCol, 0.56);
      groundGfx.beginPath();
      groundGfx.moveTo(nw.x, nw.y + 16);
      groundGfx.lineTo(ne.x, ne.y + 16);
      groundGfx.lineTo(se.x, se.y + 16);
      groundGfx.lineTo(sw.x, sw.y + 16);
      groundGfx.closePath();
      groundGfx.fill();

      if (stall.penStyle === 'pig_pen') {
        groundGfx.fillStyle(0x523722, 0.65);
        groundGfx.fillEllipse(center.x + 14, center.y + 14, 42, 18);
        groundGfx.fillStyle(0xd3b05d, 0.58);
        groundGfx.fillEllipse(center.x - 18, center.y + 12, 34, 15);
      } else if (stall.penStyle === 'chicken_run') {
        groundGfx.fillStyle(0xd8ba70, 0.52);
        groundGfx.fillEllipse(center.x, center.y + 15, 42, 18);
      } else {
        groundGfx.fillStyle(0x94ad5e, 0.42);
        groundGfx.fillEllipse(center.x - 8, center.y + 16, 48, 22);
      }

      // Back fence rails (strictly behind every interior display animal)
      const backGfx = this.add.graphics();
      backGfx.setDepth((b.minX + b.minY) * 100 + 10);
      drawFenceSeg(backGfx, b.minX, b.minY, b.maxX, b.minY, 3);
      drawFenceSeg(backGfx, b.minX, b.minY, b.minX, b.maxY, 2);

      // Front fence rails (strictly in front of every interior display animal)
      const frontGfx = this.add.graphics();
      frontGfx.setDepth((b.maxX + b.maxY) * 100 + 60);
      drawFenceSeg(frontGfx, b.minX, b.maxY, b.maxX, b.maxY, 3);
      drawFenceSeg(frontGfx, b.maxX, b.minY, b.maxX, b.maxY, 2);

      // Timber market stall / pavilion sprite
      const sp = MapSystem.tileToWorld(stall.structureTileX, stall.structureTileY);
      const stallDepth = (stall.structureTileX + stall.structureTileY) * 100 + 26;
      if (this.textures.exists(stall.textureKey)) {
        const stallSprite = this.add
          .sprite(sp.x, sp.y + 16, stall.textureKey)
          .setOrigin(0.5, stall.originY)
          .setScale(stall.textureScale)
          .setDepth(stallDepth);
        this.registerStaticCulled(stallSprite, sp.x, sp.y + 16, 'world');

        // Subtle warm dusk/night glow under hanging stall lantern
        const lanternGlow = this.add
          .image(sp.x + stall.lanternOffset.x, sp.y + 16 + stall.lanternOffset.y, 'fx_glow_warm')
          .setOrigin(0.5)
          .setDepth(24514)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.95)
          .setAlpha(0);
        this.townLights.push({
          sprite: lanternGlow,
          baseAlpha: 0.62,
          baseScale: 0.95,
          flicker: true,
          alwaysWarmMin: 0,
          phase: stall.npcTileX * 0.6 + stall.npcTileY * 0.9,
        });
      }
    }

    // 4. Scenic rural countryside market props
    for (const prop of CENTRAL_MARKET_DECOR_PROPS) {
      if (!this.textures.exists(prop.tex)) continue;
      const pp = MapSystem.tileToWorld(prop.tx, prop.ty);
      const propSprite = this.add
        .sprite(pp.x, pp.y + 16, prop.tex)
        .setOrigin(0.5, prop.originY)
        .setScale(prop.scale)
        .setDepth((prop.tx + prop.ty) * 100 + 34);
      this.registerStaticCulled(propSprite, pp.x, pp.y + 16, 'world');
    }

    // 5. Spawn strictly isolated deterministic Market Display Animals (zero WS/Save/Ownership)
    for (const def of MARKET_DISPLAY_ANIMALS) {
      const texKey = `ranch_animal_${def.animalType}`;
      if (!this.textures.exists(texKey)) continue;
      const pose = evaluateMarketDisplayAnimalPose(def, Date.now() / 1000);
      const wp = MapSystem.tileToWorld(pose.tileX, pose.tileY);
      const shadowBase = def.animalType === 'cow' ? 0.88 : def.animalType === 'pig' ? 0.68 : 0.44;
      const shadow = this.add
        .image(wp.x, wp.y + 10, 'shadow_soft')
        .setOrigin(0.5, 0.5)
        .setScale(shadowBase * def.visualScaleMul, shadowBase * def.visualScaleMul * 0.55)
        .setAlpha(0.28)
        .setDepth((pose.tileX + pose.tileY) * 100 + 22);
      const sprite = this.add
        .sprite(wp.x, wp.y + 10, texKey, 0)
        .setOrigin(0.5, 0.88)
        .setFlipX(pose.facing === 'left')
        .setDepth((pose.tileX + pose.tileY) * 100 + 46);

      this.marketDisplayAnimalVisuals.set(def.id, {
        def,
        sprite,
        shadow,
        lastFrameIdx: 0,
        lastAnimAt: 0,
      });
    }
  }

  /**
   * Step 92: Deterministic, viewport-culled animation update for decorative Market Display Animals.
   * Identical across multiplayer clients with ZERO network messages or server state.
   */
  private updateMarketDisplayAnimals(time: number): void {
    if (this.marketDisplayAnimalVisuals.size === 0) return;
    const camView = this.cameras?.main?.worldView;
    const pad = this.qualityProfile.cullingPadPx + 90;
    const minX = camView ? camView.x - pad : -99999;
    const maxX = camView ? camView.right + pad : 99999;
    const minY = camView ? camView.y - pad : -99999;
    const maxY = camView ? camView.bottom + pad : 99999;
    const allowShadow = this.qualityProfile.shadowMode !== 'minimal';
    const animThrottleMs =
      this.qualityProfile.level === 'low' ? 180 : this.qualityProfile.level === 'medium' ? 90 : 45;
    const epochSec = Date.now() / 1000;
    const animClockSec = time / 1000;

    for (const entry of this.marketDisplayAnimalVisuals.values()) {
      const def = entry.def;
      const pose = evaluateMarketDisplayAnimalPose(def, epochSec);
      const wp = MapSystem.tileToWorld(pose.tileX, pose.tileY);
      const inView = wp.x >= minX && wp.x <= maxX && wp.y >= minY && wp.y <= maxY;
      if (!inView) {
        if (entry.sprite.visible) entry.sprite.setVisible(false);
        if (entry.shadow.visible) entry.shadow.setVisible(false);
        continue;
      }

      const baseScale = def.animalType === 'cow' ? 0.72 : def.animalType === 'pig' ? 0.62 : 0.54;
      const finalScale = baseScale * def.visualScaleMul;
      const bob =
        pose.activity === 'walk'
          ? Math.abs(Math.sin(animClockSec * (def.animalType === 'chicken' ? 9.5 : 5.8) + def.phaseOffsetSec)) *
            (def.animalType === 'chicken' ? 1.8 : 1.1)
          : pose.activity === 'flap'
          ? Math.abs(Math.sin(animClockSec * 14 + def.phaseOffsetSec)) * 3.0
          : 0;

      entry.sprite.setVisible(true);
      entry.sprite.setPosition(wp.x, wp.y + 10 - bob);
      entry.sprite.setScale(finalScale);
      entry.sprite.setFlipX(pose.facing === 'left');
      entry.sprite.setDepth((pose.tileX + pose.tileY) * 100 + 46);

      if (allowShadow) {
        entry.shadow.setVisible(true);
        entry.shadow.setPosition(wp.x, wp.y + 10);
        entry.shadow.setDepth((pose.tileX + pose.tileY) * 100 + 22);
      } else if (entry.shadow.visible) {
        entry.shadow.setVisible(false);
      }

      if (time - entry.lastAnimAt >= animThrottleMs) {
        entry.lastAnimAt = time;
        const nextFrame = resolveAnimalFrameIndex(
          def.animalType,
          pose.activity,
          animClockSec,
          Math.floor(def.phaseOffsetSec * 10)
        );
        if (nextFrame !== entry.lastFrameIdx) {
          entry.lastFrameIdx = nextFrame;
          entry.sprite.setFrame(nextFrame);
        }
      }
    }
  }

  private updateRanchBuildingCulling(): void {
    if (this.ranchBuildingVisuals.size === 0) return;
    const camView = this.cameras?.main?.worldView;
    const pad = this.qualityProfile.cullingPadPx + 140;
    const allowShadow = this.qualityProfile.shadowMode !== 'minimal';
    const minX = camView ? camView.x - pad : -99999;
    const maxX = camView ? camView.right + pad : 99999;
    const minY = camView ? camView.y - pad : -99999;
    const maxY = camView ? camView.bottom + pad : 99999;

    for (const entry of this.ranchBuildingVisuals.values()) {
      const visible =
        entry.worldX >= minX &&
        entry.worldX <= maxX &&
        entry.worldY >= minY &&
        entry.worldY <= maxY;
      if (entry.sprite.visible !== visible) entry.sprite.setVisible(visible);
      const showLabel = visible && this.contextualHudVisible;
      if (entry.label.visible !== showLabel) entry.label.setVisible(showLabel);
      const showShadow = visible && allowShadow;
      if (entry.shadow.visible !== showShadow) entry.shadow.setVisible(showShadow);
    }
  }

  public syncRanchAnimalMotionStates(): void {
    if (!this.add || !this.textures) return;
    const motionMap = this.networkSystem?.ranchAnimalStates || {};
    const animals = this.networkSystem?.ranchAnimals || {};
    const seen = new Set<string>();

    for (const raw of Object.values(motionMap) as RanchAnimalMotionState[]) {
      if (!raw || !raw.animalId) continue;
      const meta = animals[raw.animalId];
      // Step 90: Immediately remove sold animals from the rendered world
      if (meta && (meta.sold || meta.status === 'sold')) continue;
      // Show animals that are either in the live record map or provided directly in motion state
      const animalType: LivestockKind = meta?.animalType || raw.animalType;
      const growthStage: LivestockGrowthStage = meta?.growthStage || 'baby';
      const texKey = `ranch_animal_${animalType}`;
      if (!this.textures.exists(texKey)) continue;

      seen.add(raw.animalId);
      const existing = this.ranchAnimalVisuals.get(raw.animalId);
      if (existing) {
        existing.targetX = raw.tileX;
        existing.targetY = raw.tileY;
        existing.facing = raw.facing;
        existing.activity = raw.activity;
        existing.phaseSeed = raw.phaseSeed;
        existing.growthStage = growthStage;
        continue;
      }

      const wp = MapSystem.tileToWorld(raw.tileX, raw.tileY);
      const shadowScale = animalType === 'cow' ? 0.92 : animalType === 'pig' ? 0.72 : 0.46;
      const shadow = this.add
        .image(wp.x, wp.y + 10, 'shadow_soft')
        .setOrigin(0.5, 0.5)
        .setScale(shadowScale, shadowScale * 0.55)
        .setAlpha(0.32)
        .setDepth((raw.tileX + raw.tileY) * 100 + 22);

      const sprite = this.add
        .sprite(wp.x, wp.y + 10, texKey, 0)
        .setOrigin(0.5, 0.88)
        .setFlipX(raw.facing === 'left')
        .setDepth((raw.tileX + raw.tileY) * 100 + 46);

      this.ranchAnimalVisuals.set(raw.animalId, {
        animalId: raw.animalId,
        ranchPlotId: raw.ranchPlotId,
        animalType,
        growthStage,
        phaseSeed: raw.phaseSeed,
        curX: raw.tileX,
        curY: raw.tileY,
        targetX: raw.tileX,
        targetY: raw.tileY,
        facing: raw.facing,
        activity: raw.activity,
        sprite,
        shadow,
        lastFrameIdx: 0,
        lastAnimAt: 0,
      });
    }

    for (const [id, entry] of this.ranchAnimalVisuals.entries()) {
      if (!seen.has(id)) {
        entry.sprite.destroy();
        entry.shadow.destroy();
        this.ranchAnimalVisuals.delete(id);
      }
    }
  }

  private updateRanchAnimalVisuals(time: number, dt: number): void {
    if (this.ranchAnimalVisuals.size === 0) return;
    const lerpAlpha = 1 - Math.exp(-3.2 * dt);
    const camView = this.cameras?.main?.worldView;
    const pad = this.qualityProfile.cullingPadPx + 90;
    const minX = camView ? camView.x - pad : -99999;
    const maxX = camView ? camView.right + pad : 99999;
    const minY = camView ? camView.y - pad : -99999;
    const maxY = camView ? camView.bottom + pad : 99999;
    const allowShadow = this.qualityProfile.shadowMode !== 'minimal';
    const animThrottleMs =
      this.qualityProfile.level === 'low' ? 160 : this.qualityProfile.level === 'medium' ? 85 : 40;
    const animClockSec = time / 1000;

    for (const entry of this.ranchAnimalVisuals.values()) {
      const gap = Math.hypot(entry.targetX - entry.curX, entry.targetY - entry.curY);
      if (gap > 6) {
        entry.curX = entry.targetX;
        entry.curY = entry.targetY;
      } else if (gap > 0.002) {
        entry.curX += (entry.targetX - entry.curX) * lerpAlpha;
        entry.curY += (entry.targetY - entry.curY) * lerpAlpha;
      }

      const wp = MapSystem.tileToWorld(entry.curX, entry.curY);
      const inView = wp.x >= minX && wp.x <= maxX && wp.y >= minY && wp.y <= maxY;
      if (!inView) {
        if (entry.sprite.visible) entry.sprite.setVisible(false);
        if (entry.shadow.visible) entry.shadow.setVisible(false);
        continue;
      }

      const stageMul =
        entry.growthStage === 'adult' ? 1.0 : entry.growthStage === 'juvenile' ? 0.84 : 0.68;
      const baseScale =
        entry.animalType === 'cow' ? 0.78 : entry.animalType === 'pig' ? 0.66 : 0.56;
      const finalScale = baseScale * stageMul;

      const bob =
        entry.activity === 'walk'
          ? Math.abs(Math.sin(animClockSec * (entry.animalType === 'chicken' ? 9.5 : 6.0) + entry.phaseSeed)) *
            (entry.animalType === 'chicken' ? 1.9 : 1.2)
          : entry.activity === 'flap'
          ? Math.abs(Math.sin(animClockSec * 14 + entry.phaseSeed)) * 3.4
          : 0;

      entry.sprite.setVisible(true);
      entry.sprite.setPosition(wp.x, wp.y + 10 - bob);
      entry.sprite.setScale(finalScale);
      entry.sprite.setFlipX(entry.facing === 'left');
      entry.sprite.setDepth((entry.curX + entry.curY) * 100 + 46);

      if (allowShadow) {
        entry.shadow.setVisible(true);
        entry.shadow.setPosition(wp.x, wp.y + 10);
        entry.shadow.setDepth((entry.curX + entry.curY) * 100 + 22);
        const sMul = (entry.animalType === 'cow' ? 0.92 : entry.animalType === 'pig' ? 0.72 : 0.46) * stageMul;
        entry.shadow.setScale(sMul, sMul * 0.55);
      } else if (entry.shadow.visible) {
        entry.shadow.setVisible(false);
      }

      if (time - entry.lastAnimAt >= animThrottleMs) {
        entry.lastAnimAt = time;
        const nextFrame = resolveAnimalFrameIndex(
          entry.animalType,
          entry.activity,
          animClockSec,
          entry.phaseSeed
        );
        if (nextFrame !== entry.lastFrameIdx) {
          entry.lastFrameIdx = nextFrame;
          entry.sprite.setFrame(nextFrame);
        }
      }
    }
  }

  private getWildlifeTextureKey(w: WildlifeStateSnapshot): string {
    if (w.kind === 'crocodile') {
      if (w.inWater) {
        return w.facing === 'left' ? 'wildlife_croc_swim_l' : 'wildlife_croc_swim_r';
      }
      return w.facing === 'left' ? 'wildlife_croc_land_l' : 'wildlife_croc_land_r';
    }
    if (w.kind === 'leopard') {
      return w.facing === 'left' ? 'wildlife_leopard_l' : 'wildlife_leopard_r';
    }
    return w.facing === 'left' ? 'wildlife_boar_l' : 'wildlife_boar_r';
  }

  private syncServerWildlifeStates(list: WildlifeStateSnapshot[], mergeOnly = false): void {
    if (!this.add) return;
    const seenIds = new Set<string>();

    for (const raw of list) {
      if (!raw || !raw.id) continue;
      seenIds.add(raw.id);
      const existing = this.serverWildlifeVisuals.get(raw.id);
      if (existing) {
        existing.state = { ...raw };
        if (!raw.alive) {
          existing.sprite.setVisible(false);
          existing.shadow.setVisible(false);
          existing.hpBg.setVisible(false);
          existing.hpFill.setVisible(false);
          existing.cueText?.setVisible(false);
        }
        continue;
      }

      const wp = MapSystem.tileToWorld(raw.tileX, raw.tileY);
      const texKey = this.getWildlifeTextureKey(raw);
      const shadow = this.add
        .image(wp.x, wp.y + 8, 'shadow_soft')
        .setOrigin(0.5)
        .setDepth((raw.tileX + raw.tileY) * 100 + 20)
        .setScale(raw.kind === 'crocodile' ? 1.15 : 0.92, 0.56)
        .setAlpha(raw.inWater ? 0.18 : 0.42);
      const sprite = this.add
        .sprite(wp.x, wp.y + 8, texKey)
        .setOrigin(0.5, 0.85)
        .setDepth((raw.tileX + raw.tileY) * 100 + 50);
      const hpBg = this.add.graphics().setDepth(25040).setVisible(false);
      const hpFill = this.add.graphics().setDepth(25041).setVisible(false);

      this.serverWildlifeVisuals.set(raw.id, {
        state: { ...raw },
        renderX: raw.tileX,
        renderY: raw.tileY,
        sprite,
        shadow,
        hpBg,
        hpFill,
      });
    }

    if (!mergeOnly) {
      for (const [id, entry] of this.serverWildlifeVisuals.entries()) {
        if (!seenIds.has(id)) {
          entry.sprite.destroy();
          entry.shadow.destroy();
          entry.hpBg.destroy();
          entry.hpFill.destroy();
          entry.cueText?.destroy();
          this.serverWildlifeVisuals.delete(id);
        }
      }
    }
  }

  private updateServerWildlifeVisuals(time: number, dt: number): void {
    const lerpAlpha = 1 - Math.exp(-10 * dt);
    const camView = this.cameras?.main?.worldView;
    const minX = camView ? camView.x - 160 : -99999;
    const maxX = camView ? camView.right + 160 : 99999;
    const minY = camView ? camView.y - 160 : -99999;
    const maxY = camView ? camView.bottom + 160 : 99999;

    for (const entry of this.serverWildlifeVisuals.values()) {
      const w = entry.state;
      if (!w.alive) {
        if (entry.sprite.visible) entry.sprite.setVisible(false);
        if (entry.shadow.visible) entry.shadow.setVisible(false);
        if (entry.hpBg.visible) entry.hpBg.setVisible(false);
        if (entry.hpFill.visible) entry.hpFill.setVisible(false);
        if (entry.cueText?.visible) entry.cueText.setVisible(false);
        continue;
      }

      const gap = Math.hypot(w.tileX - entry.renderX, w.tileY - entry.renderY);
      if (gap > 5) {
        entry.renderX = w.tileX;
        entry.renderY = w.tileY;
      } else {
        entry.renderX += (w.tileX - entry.renderX) * lerpAlpha;
        entry.renderY += (w.tileY - entry.renderY) * lerpAlpha;
      }

      const wp = MapSystem.tileToWorld(entry.renderX, entry.renderY);
      const inView = wp.x >= minX && wp.x <= maxX && wp.y >= minY && wp.y <= maxY;
      if (!inView) {
        if (entry.sprite.visible) entry.sprite.setVisible(false);
        if (entry.shadow.visible) entry.shadow.setVisible(false);
        if (entry.hpBg.visible) entry.hpBg.setVisible(false);
        if (entry.hpFill.visible) entry.hpFill.setVisible(false);
        if (entry.cueText?.visible) entry.cueText.setVisible(false);
        continue;
      }

      const texKey = this.getWildlifeTextureKey(w);
      if (entry.sprite.texture.key !== texKey) {
        entry.sprite.setTexture(texKey);
      }

      const bob =
        w.kind === 'crocodile' && w.inWater
          ? Math.sin(time * 0.004 + w.homeTileX) * 1.4
          : Math.sin(time * 0.006 + w.homeTileY) * 0.7;

      const depthSum = entry.renderX + entry.renderY;
      entry.sprite.setVisible(true);
      entry.sprite.setPosition(wp.x, wp.y + 8 + bob);
      entry.sprite.setDepth(depthSum * 100 + 50);

      entry.shadow.setVisible(true);
      entry.shadow.setPosition(wp.x, wp.y + 8.5);
      entry.shadow.setDepth(depthSum * 100 + 20);
      entry.shadow.setAlpha(w.inWater ? 0.16 : 0.40);

      const showHp =
        this.contextualHudVisible &&
        (w.hp < w.maxHp || this.nearbyServerWildlife?.id === w.id);
      if (showHp) {
        const barW = 36;
        const barH = 4.5;
        const bx = wp.x - barW / 2;
        const by = wp.y - (w.kind === 'crocodile' ? 24 : 30);
        const ratio = Math.max(0, Math.min(1, w.hp / Math.max(1, w.maxHp)));

        entry.hpBg.clear().setVisible(true);
        entry.hpBg.fillStyle(0x0f172a, 0.88);
        entry.hpBg.fillRect(bx - 1, by - 1, barW + 2, barH + 2);

        entry.hpFill.clear().setVisible(true);
        entry.hpFill.fillStyle(w.kind === 'crocodile' ? 0x22c55e : 0xf59e0b, 1);
        entry.hpFill.fillRect(bx, by, barW * ratio, barH);
      } else {
        if (entry.hpBg.visible) entry.hpBg.setVisible(false);
        if (entry.hpFill.visible) entry.hpFill.setVisible(false);
      }

      if (this.contextualHudVisible && w.mode === 'aggro') {
        if (!entry.cueText) {
          entry.cueText = createCrispWorldText(this, wp.x, wp.y - 38, '!', 'floating', {
            color: '#f87171',
          })
            .setOrigin(0.5, 1)
            .setDepth(25045);
        }
        entry.cueText.setVisible(true);
        entry.cueText.setPosition(Math.round(wp.x), Math.round(wp.y - 34 + Math.sin(time * 0.01) * 2));
      } else if (entry.cueText?.visible) {
        entry.cueText.setVisible(false);
      }
    }
  }

  private syncNightMushroomStates(list: NightMushroomNodeSnapshot[], mergeOnly = false): void {
    if (!this.add) return;
    const seenIds = new Set<string>();

    for (const raw of list) {
      if (!raw || !raw.id) continue;
      seenIds.add(raw.id);
      const existing = this.nightMushroomVisuals.get(raw.id);
      if (existing) {
        existing.node = { ...raw };
        continue;
      }

      const wp = MapSystem.tileToWorld(raw.tileX, raw.tileY);
      const baseDepth = (raw.tileX + raw.tileY) * 100;
      const shadow = this.add
        .image(wp.x, wp.y + 8, 'shadow_soft')
        .setOrigin(0.5)
        .setDepth(baseDepth + 19)
        .setScale(0.65, 0.42)
        .setAlpha(0.36)
        .setVisible(false);
      const glow = this.add
        .image(wp.x, wp.y + 2, 'fx_glow_warm')
        .setOrigin(0.5)
        .setDepth(baseDepth + 24)
        .setScale(0.7)
        .setTint(0xc084fc)
        .setAlpha(0.35)
        .setVisible(false);
      const sprite = this.add
        .sprite(wp.x, wp.y + 8, 'obj_night_mushroom')
        .setOrigin(0.5, 0.85)
        .setDepth(baseDepth + 38)
        .setVisible(false);

      this.nightMushroomVisuals.set(raw.id, {
        node: { ...raw },
        sprite,
        shadow,
        glow,
      });
    }

    if (!mergeOnly) {
      for (const [id, entry] of this.nightMushroomVisuals.entries()) {
        if (!seenIds.has(id)) {
          entry.sprite.destroy();
          entry.shadow.destroy();
          entry.glow.destroy();
          this.nightMushroomVisuals.delete(id);
        }
      }
    }
  }

  private updateNightMushroomVisuals(time: number): void {
    const isNight = Boolean(this.currentAtmosphereSnapshot?.isNight);
    const camView = this.cameras?.main?.worldView;
    const hasCam = Boolean(camView && camView.width > 0 && camView.height > 0);
    const pad = this.qualityProfile.cullingPadPx + 60;
    const allowShadows = this.qualityProfile.shadowMode !== 'minimal';
    const staticLight = this.qualityProfile.dynamicLightMode === 'static';

    for (const entry of this.nightMushroomVisuals.values()) {
      const inView =
        !hasCam ||
        WorldScene.isPointInPaddedView(
          entry.sprite.x,
          entry.sprite.y,
          camView!.x,
          camView!.y,
          camView!.right,
          camView!.bottom,
          pad
        );
      const visible = isNight && entry.node.active && inView;
      if (!visible) {
        if (entry.sprite.visible) entry.sprite.setVisible(false);
        if (entry.shadow.visible) entry.shadow.setVisible(false);
        if (entry.glow.visible) entry.glow.setVisible(false);
        continue;
      }
      if (!entry.sprite.visible) entry.sprite.setVisible(true);
      if (entry.shadow.visible !== allowShadows) entry.shadow.setVisible(allowShadows);
      if (!entry.glow.visible) entry.glow.setVisible(true);
      const pulse = staticLight ? 0.3 : 0.28 + 0.14 * Math.sin(time * 0.004 + entry.node.tileX);
      entry.glow.setAlpha(pulse);
    }
  }

  private triggerWildlifeAttack(target: WildlifeStateSnapshot): void {
    const now = Date.now();
    if (now - this.lastWildlifeAttackSentAt < 420) return;
    this.lastWildlifeAttackSentAt = now;

    const dx = target.tileX - this.playerTileX;
    const dy = target.tileY - this.playerTileY;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (Math.abs(dx) > 0.02) this.playerDirection = dx >= 0 ? 'right' : 'left';
    } else {
      if (Math.abs(dy) > 0.02) this.playerDirection = dy >= 0 ? 'down' : 'up';
    }

    this.stowWaterBucket();
    const hasSpear = this.inventorySystem.hasItem('hunting_spear', 1);
    const weaponItemId = hasSpear ? 'hunting_spear' : this.playerProfile.currentTool || 'axe_basic';
    this.localCombatTool = hasSpear ? 'spear' : 'hunt';
    this.localCombatSwingStartedAt = this.time.now;
    this.localCombatSwingUntil = this.time.now + 360;

    if (hasSpear) {
      SoundSynth.playSpearThrust();
    } else {
      SoundSynth.playRustle();
    }

    this.networkSystem.broadcastActionState(
      this.playerTileX,
      this.playerTileY,
      this.playerDirection,
      'gathering',
      this.localCombatTool
    );

    if (this.networkSystem.status === 'connected') {
      this.networkSystem.attackWildlife(target.id, weaponItemId);
    } else {
      SoundSynth.playRustle();
      this.spawnFloatingText(
        target.tileX,
        target.tileY,
        'အွန်လိုင်းဆာဗာ ချိတ်ဆက်ထားမှ အမဲလိုက်နိုင်ပါသည်',
        '#fbbf24'
      );
    }
  }

  private triggerMushroomGather(node: NightMushroomNodeSnapshot): void {
    const now = Date.now();
    if (now - this.lastMushroomGatherSentAt < 450) return;
    this.lastMushroomGatherSentAt = now;

    if (!this.currentAtmosphereSnapshot?.isNight) {
      SoundSynth.playRustle();
      this.spawnFloatingText(node.tileX, node.tileY, '🌙 ညမှိုထူးကို ညအချိန်တွင်သာ ခူးဆွတ်နိုင်ပါသည်', '#fbbf24');
      return;
    }

    if (!this.inventorySystem.canFitItem(node.itemId, 1)) {
      SoundSynth.playRustle();
      this.spawnFloatingText(node.tileX, node.tileY, '🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိပါ', '#f87171');
      return;
    }

    const dx = node.tileX - this.playerTileX;
    const dy = node.tileY - this.playerTileY;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (Math.abs(dx) > 0.02) this.playerDirection = dx >= 0 ? 'right' : 'left';
    } else {
      if (Math.abs(dy) > 0.02) this.playerDirection = dy >= 0 ? 'down' : 'up';
    }

    SoundSynth.playRustle();
    if (this.networkSystem.status === 'connected') {
      this.networkSystem.gatherMushroom(node.id);
    } else {
      node.active = false;
      this.inventorySystem.addItem(node.itemId, 1);
      SoundSynth.playSuccess();
      this.spawnFloatingText(node.tileX, node.tileY, `🍄 +1 ${ITEMS[node.itemId]?.name || 'ညမှိုထူး'}`, '#c084fc');
      this.onResourceGathered?.();
      this.onStateChanged?.();
    }
  }

  public syncFarmCropTiles(map: FarmCropTilesMap): void {
    if (!this.add) return;
    const seenKeys = new Set<string>();

    for (const [key, rawCrop] of Object.entries(map || {})) {
      if (!rawCrop) continue;
      const spec = getCropById(rawCrop.cropId);
      if (!spec) continue;
      seenKeys.add(key);

      const texKey = getCropSpriteTextureKey(spec.id, rawCrop.stage);
      const wp = MapSystem.tileToWorld(rawCrop.tx, rawCrop.ty);
      const baseDepth = (rawCrop.tx + rawCrop.ty) * 100;
      const existing = this.cropTileVisuals.get(key);

      if (existing) {
        const prevStage = existing.state.stage;
        existing.state = { ...rawCrop };
        existing.wetOverlay.setVisible(Boolean(rawCrop.wateredToday));
        if (existing.sprite.texture.key !== texKey) {
          existing.sprite.setTexture(texKey);
        }
        if (prevStage !== rawCrop.stage) {
          existing.sprite.setScale(1.18, 0.84);
          this.tweens.add({
            targets: existing.sprite,
            scaleX: 1,
            scaleY: 1,
            duration: 280,
            ease: 'Back.easeOut',
          });
        }
        if (rawCrop.stage >= 4) {
          if (!existing.sparkle) {
            existing.sparkle = this.add
              .image(wp.x + 8, wp.y - 8, 'fx_harvest_sparkle')
              .setOrigin(0.5)
              .setDepth(baseDepth + 54);
          }
          existing.sparkle.setVisible(true);
        } else if (existing.sparkle) {
          existing.sparkle.setVisible(false);
        }
        continue;
      }

      const wetOverlay = this.add
        .image(wp.x, wp.y + 16, 'tile_farmland_wet')
        .setOrigin(0.5)
        .setDepth(10)
        .setVisible(Boolean(rawCrop.wateredToday));

      const sprite = this.add
        .sprite(wp.x, wp.y + 18, texKey)
        .setOrigin(0.5, 0.8)
        .setDepth(baseDepth + 36)
        .setScale(0.35);

      this.tweens.add({
        targets: sprite,
        scaleX: 1,
        scaleY: 1,
        duration: 260,
        ease: 'Back.easeOut',
      });

      const sparkle =
        rawCrop.stage >= 4
          ? this.add
              .image(wp.x + 8, wp.y - 8, 'fx_harvest_sparkle')
              .setOrigin(0.5)
              .setDepth(baseDepth + 54)
          : null;

      this.cropTileVisuals.set(key, {
        state: { ...rawCrop },
        wetOverlay,
        sprite,
        sparkle,
        phase: (rawCrop.tx * 0.73 + rawCrop.ty * 0.41) % (Math.PI * 2),
      });
    }

    for (const [key, entry] of this.cropTileVisuals.entries()) {
      if (!seenKeys.has(key)) {
        entry.wetOverlay.destroy();
        entry.sprite.destroy();
        entry.sparkle?.destroy();
        this.cropTileVisuals.delete(key);
      }
    }

    if (this.selectiveWateringActive) {
      this.redrawSelectiveWateringOverlay();
      this.emitSelectiveWateringState();
    }
    this.updateNearbyWaterPrompt();
    this.updateNearbyFarmPlotHudInfo();
  }

  private updateCropVisualAnimations(time: number): void {
    const swayOff = this.qualityProfile.swayMode === 'off';
    const rainIntensity = this.currentAtmosphereSnapshot?.effectiveRainIntensity ?? 0;
    const windMul = 1 + rainIntensity * 0.45;
    for (const entry of this.cropTileVisuals.values()) {
      if (!entry.sprite.visible) continue;
      const stage = entry.state.stage;
      const swayProfile = getCropSwayProfile(entry.state.cropId);
      const baseRotAmp = swayProfile.rotAmpByStage[stage] ?? 0;

      if (stage >= 1 && !swayOff) {
        const wave = Math.sin(time * 0.0024 * windMul * swayProfile.speedMul + entry.phase);
        const sway = wave * baseRotAmp * windMul;
        entry.sprite.setRotation(sway);

        if (swayProfile.kind === 'ground_gourd') {
          const breath = Math.sin(time * 0.0020 * swayProfile.speedMul + entry.phase) * swayProfile.breathScaleAmp;
          entry.sprite.setScale(1 + breath * 0.5, 1 - breath * 0.45);
        }
      } else {
        if (entry.sprite.rotation !== 0) entry.sprite.setRotation(0);
      }

      if (entry.sparkle && stage >= 4) {
        const wp = MapSystem.tileToWorld(entry.state.tx, entry.state.ty);
        if (swayOff) {
          entry.sparkle.setPosition(wp.x + 8, wp.y - 9);
          entry.sparkle.setScale(0.85);
          entry.sparkle.setAlpha(0.8);
        } else {
          const bob = Math.sin(time * 0.005 + entry.phase) * 2.5;
          entry.sparkle.setPosition(wp.x + 8, wp.y - 9 + bob);
          const pulse = 0.78 + 0.28 * Math.sin(time * 0.007 + entry.phase);
          entry.sparkle.setScale(pulse);
          entry.sparkle.setAlpha(0.65 + 0.35 * Math.sin(time * 0.006 + entry.phase));
        }
      }
    }
  }

  public setPlantingSeed(seedItemId: CropSeedItemId | null): void {
    if (seedItemId) {
      this.stowWaterBucket();
    }
    if (seedItemId && this.selectiveWateringActive) {
      this.setSelectiveWateringMode(false);
    }
    if (seedItemId && this.buildModeType) {
      this.setBuildMode(null);
    }

    this.activeSeedItemId = seedItemId;
    this.placementCooldown = Date.now() + 220;

    if (!seedItemId) {
      this.seedPreviewHighlight?.setVisible(false);
      this.seedPreviewSprite?.setVisible(false);
      if (this.buildableZoneGraphics && !this.buildModeType) {
        this.buildableZoneGraphics.setVisible(false);
      }
      this.onPlantingSeedChange?.(null);
      return;
    }

    if (this.buildableZoneGraphics) {
      this.redrawBuildableZoneGraphics();
      this.buildableZoneGraphics.setVisible(true);
    }

    const ox = this.playerDirection === 'right' ? 1 : this.playerDirection === 'left' ? -1 : 0;
    const oy = this.playerDirection === 'down' ? 1 : this.playerDirection === 'up' ? -1 : 0;
    const frontX = Math.round(this.playerTileX + ox);
    const frontY = Math.round(this.playerTileY + oy);
    const standX = Math.round(this.playerTileX);
    const standY = Math.round(this.playerTileY);
    const initTile = getFarmPlotAtTile(frontX, frontY)
      ? { tx: frontX, ty: frontY }
      : { tx: standX, ty: standY };

    this.seedTargetTile = initTile;
    this.updateSeedPreview(initTile.tx, initTile.ty);
    this.onPlantingSeedChange?.(seedItemId);
  }

  private validateClientPlantTarget(
    tx: number,
    ty: number,
    seedItemId: CropSeedItemId
  ): { valid: boolean; reason?: string } {
    if (!this.inventorySystem.hasItem(seedItemId, 1)) {
      return { valid: false, reason: 'အိတ်ထဲတွင် မျိုးစေ့ မရှိတော့ပါ' };
    }
    const plot = getFarmPlotAtTile(tx, ty);
    if (!plot) {
      return {
        valid: false,
        reason: 'ပိုင်ဆိုင်ထားသော စိုက်ပျိုးမြေကွက်အတွင်း၌သာ စိုက်ပျိုးနိုင်ပါသည်',
      };
    }
    const effectiveUid = this.networkSystem.localPlayerId || this.playerProfile.name;
    const owner = this.buildingSystem.farmPlotOwners[plot.id];
    if (!owner) {
      return { valid: false, reason: 'ဤမြေကွက်ကို မဝယ်ယူရသေးပါ' };
    }
    if (owner.ownerId !== effectiveUid) {
      return { valid: false, reason: `${owner.ownerName} ပိုင်ဆိုင်သော မြေကွက်ဖြစ်ပါသည်` };
    }
    const occupiedBuilding = this.buildingSystem.buildings.some(
      (b) => tx >= b.tileX && tx < b.tileX + (b.width || 1) && ty >= b.tileY && ty < b.tileY + (b.height || 1)
    );
    if (occupiedBuilding) {
      return { valid: false, reason: 'အဆောက်အအုံ/ခြံစည်းရိုးရှိသော အကွက်တွင် စိုက်၍မရပါ' };
    }
    const key = `${tx},${ty}`;
    if (this.cropTileVisuals.has(key) || this.networkSystem.farmCropTiles[key]) {
      return { valid: false, reason: 'ဤအကွက်တွင် အပင်စိုက်ပျိုးပြီးသား ဖြစ်နေပါသည်' };
    }
    return { valid: true };
  }

  public updateSeedPreview(tx: number, ty: number): void {
    if (!this.activeSeedItemId || !this.seedPreviewHighlight || !this.seedPreviewSprite) return;
    const spec = getCropBySeedItemId(this.activeSeedItemId);
    if (!spec) return;

    const wp = MapSystem.tileToWorld(tx, ty);
    const check = this.validateClientPlantTarget(tx, ty, this.activeSeedItemId);

    this.seedPreviewHighlight.setPosition(wp.x, wp.y + 16);
    this.seedPreviewHighlight.setTexture(check.valid ? 'grid_valid' : 'grid_invalid');
    this.seedPreviewHighlight.setVisible(true);

    this.seedPreviewSprite.setTexture(getCropSpriteTextureKey(spec.id, 1));
    this.seedPreviewSprite.setPosition(wp.x, wp.y + 18);
    this.seedPreviewSprite.setTint(check.valid ? 0x4ade80 : 0xf87171);
    this.seedPreviewSprite.setAlpha(check.valid ? 0.85 : 0.65);
    this.seedPreviewSprite.setVisible(true);
  }

  private async attemptPlantSeed(tx: number, ty: number): Promise<void> {
    const seedId = this.activeSeedItemId;
    if (!seedId) return;

    const now = Date.now();
    if (now - this.lastCropActionSentAt < 380) return;
    this.lastCropActionSentAt = now;

    if (this.networkSystem.status !== 'connected') {
      SoundSynth.playRustle();
      this.spawnFloatingText(tx, ty, 'အွန်လိုင်းဆာဗာ ချိတ်ဆက်ထားမှ စိုက်ပျိုးနိုင်ပါသည်', '#fbbf24');
      return;
    }

    const check = this.validateClientPlantTarget(tx, ty, seedId);
    if (!check.valid) {
      SoundSynth.playRustle();
      this.spawnFloatingText(tx, ty, check.reason || 'ဤနေရာတွင် စိုက်ပျိုး၍မရပါ', '#f87171');
      return;
    }

    const dx = tx - this.playerTileX;
    const dy = ty - this.playerTileY;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (Math.abs(dx) > 0.05) this.playerDirection = dx >= 0 ? 'right' : 'left';
    } else {
      if (Math.abs(dy) > 0.05) this.playerDirection = dy >= 0 ? 'down' : 'up';
    }

    const res = await this.networkSystem.plantCrop(tx, ty, seedId);
    if (res.farmCropTiles) {
      this.syncFarmCropTiles(res.farmCropTiles);
    }
    if (res.ok) {
      const spec = getCropBySeedItemId(seedId);
      SoundSynth.playPlant();
      this.spawnCropActionEffects(tx, ty, 'plant');
      this.spawnFloatingText(
        tx,
        ty,
        `🌱 ${spec?.nameMy || 'သီးနှံ'} စိုက်ပျိုးပြီး!`,
        '#4ade80'
      );
      const remaining = Array.isArray(res.inventorySlots)
        ? res.inventorySlots.reduce((sum, s) => (s.item === seedId ? sum + s.quantity : sum), 0)
        : this.inventorySystem.getItemCount(seedId);
      if (remaining <= 0) {
        this.setPlantingSeed(null);
      } else {
        this.updateSeedPreview(this.seedTargetTile.tx, this.seedTargetTile.ty);
      }
    } else {
      SoundSynth.playRustle();
      this.spawnFloatingText(tx, ty, res.reason || 'စိုက်ပျိုး၍မရပါ', '#fbbf24');
    }
  }

  public async triggerWellFetchWater(): Promise<void> {
    const now = Date.now();
    if (now - this.lastCropActionSentAt < 400) return;
    this.lastCropActionSentAt = now;

    if (this.networkSystem.status !== 'connected') {
      SoundSynth.playRustle();
      this.spawnFloatingText(
        FARMING_SERVICE_ZONE.well.tileX,
        FARMING_SERVICE_ZONE.well.tileY,
        'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှ ရေခပ်နိုင်ပါသည်',
        '#fbbf24'
      );
      return;
    }

    const res = await this.networkSystem.fetchWaterFromWell();
    if (res.ok) {
      this.waterBucketState = transitionBucketOnWellFetch(
        res.waterUnits || this.networkSystem.playerWaterUnits,
        this.time?.now ?? Date.now()
      );
      SoundSynth.playWater();
      this.spawnCropActionEffects(FARMING_SERVICE_ZONE.well.tileX, FARMING_SERVICE_ZONE.well.tileY, 'water');
      this.spawnFloatingText(
        FARMING_SERVICE_ZONE.well.tileX,
        FARMING_SERVICE_ZONE.well.tileY,
        `💧 ရေပုံးပြည့်ပါပြီ (${res.waterUnits}/${res.maxWaterUnits})`,
        '#38bdf8'
      );
    } else {
      SoundSynth.playRustle();
      this.spawnFloatingText(
        FARMING_SERVICE_ZONE.well.tileX,
        FARMING_SERVICE_ZONE.well.tileY,
        res.reason || 'ရေခပ်၍မရပါ',
        '#fbbf24'
      );
    }
  }

  private updateNearbyWaterPrompt(): void {
    const effectiveUid = this.networkSystem?.localPlayerId || this.playerProfile?.name;
    const prompt = computeNearbyPlotWaterPrompt({
      playerX: this.playerTileX,
      playerY: this.playerTileY,
      effectiveUid,
      farmPlotOwners: this.buildingSystem?.farmPlotOwners,
      farmCropTiles: this.networkSystem?.farmCropTiles,
      waterUnits: this.networkSystem?.playerWaterUnits ?? 0,
      maxWaterUnits: this.networkSystem?.playerMaxWaterUnits ?? 0,
    });
    const nextKey = prompt
      ? `${prompt.plotId}|${prompt.isOwner ? 1 : 0}|${prompt.dryCount}|${prompt.plantedCount}|${prompt.availableWater}|${prompt.maxWater}`
      : 'none';
    if (nextKey !== this.lastNearbyWaterPromptKey) {
      this.lastNearbyWaterPromptKey = nextKey;
      this.onNearbyWaterPromptChange?.(prompt);
    }
  }

  private updateNearbyFarmPlotHudInfo(): void {
    if (!this.onNearbyFarmPlotHudChange) return;
    const effectiveUid = this.networkSystem?.localPlayerId || this.playerProfile?.name;
    const activeDayKey =
      this.atmosphereSystem?.getCurrentClockSnapshot().rainDayKey ||
      this.networkSystem?.worldClock?.rainDayKey ||
      '';
    const info = computeFarmPlotHudInfo({
      plot: this.nearbyFarmPlot,
      effectiveUid,
      farmPlotOwners: this.buildingSystem?.farmPlotOwners,
      farmCropTiles: this.networkSystem?.farmCropTiles,
      waterRecord: this.nearbyFarmPlot
        ? this.networkSystem?.farmPlotWaterState?.[this.nearbyFarmPlot.id]
        : undefined,
      activeDayKey,
      purchaseLocked: FARM_PLOT_PURCHASES_LOCKED,
    });
    const nextKey = info
      ? `${info.plotId}|${info.ownerId || 'free'}|${info.ownerName || ''}|${info.plantedCount}|${info.dryCount}|${info.readyCount}|${info.isWateredToday ? 1 : 0}`
      : 'none';
    if (nextKey !== this.lastNearbyFarmPlotHudKey) {
      this.lastNearbyFarmPlotHudKey = nextKey;
      this.onNearbyFarmPlotHudChange(info);
    }
  }

  private emitPlayerWaterPromptAnchorIfNeeded(pScreenX: number, pScreenY: number): void {
    if (!this.onPlayerWaterPromptAnchorChange) return;
    const shouldProject =
      this.lastNearbyWaterPromptKey !== '' &&
      this.lastNearbyWaterPromptKey !== 'none' &&
      !this.selectiveWateringActive &&
      !this.isUiOverlayOpen &&
      !this.buildModeType &&
      !this.activeSeedItemId &&
      !this.fishingState;

    if (!shouldProject) {
      if (this.lastWaterPromptAnchorKey !== 'none') {
        this.lastWaterPromptAnchorKey = 'none';
        this.onPlayerWaterPromptAnchorChange(null);
      }
      return;
    }

    const cam = this.cameras?.main;
    if (!cam) return;
    const z = cam.zoom && cam.zoom > 0 ? cam.zoom : 1;
    const vw = this.scale?.width || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const vh = this.scale?.height || (typeof window !== 'undefined' ? window.innerHeight : 720);
    const screenX = Math.round((pScreenX - cam.worldView.x) * z);
    const screenY = Math.round((pScreenY - cam.worldView.y) * z);
    const qx = Math.round(screenX / 4);
    const qy = Math.round(screenY / 4);
    const nextAnchorKey = `${qx}|${qy}|${Math.round(vw)}|${Math.round(vh)}`;
    if (nextAnchorKey !== this.lastWaterPromptAnchorKey) {
      this.lastWaterPromptAnchorKey = nextAnchorKey;
      this.onPlayerWaterPromptAnchorChange({
        x: screenX,
        y: screenY,
        viewportWidth: vw,
        viewportHeight: vh,
      });
    }
  }

  private emitBuildTargetScreenAnchor(worldX: number, worldY: number): void {
    if (!this.onBuildTargetScreenAnchorChange) return;
    if (!this.buildModeType || this.isUiOverlayOpen) {
      if (this.lastBuildTargetAnchorKey !== 'none') {
        this.lastBuildTargetAnchorKey = 'none';
        this.onBuildTargetScreenAnchorChange(null);
      }
      return;
    }
    const cam = this.cameras?.main;
    if (!cam) return;
    const z = cam.zoom && cam.zoom > 0 ? cam.zoom : 1;
    const vw = this.scale?.width || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const vh = this.scale?.height || (typeof window !== 'undefined' ? window.innerHeight : 720);
    const screenX = Math.round((worldX - cam.worldView.x) * z);
    const screenY = Math.round((worldY - cam.worldView.y) * z);
    const key = `${Math.round(screenX / 4)}|${Math.round(screenY / 4)}|${Math.round(vw)}|${Math.round(vh)}`;
    if (key !== this.lastBuildTargetAnchorKey) {
      this.lastBuildTargetAnchorKey = key;
      this.onBuildTargetScreenAnchorChange({
        x: screenX,
        y: screenY,
        viewportWidth: vw,
        viewportHeight: vh,
      });
    }
  }

  private emitUnifiedScreenAnchorsIfNeeded(pScreenX: number, pScreenY: number): void {
    const cam = this.cameras?.main;
    if (!cam) return;
    const z = cam.zoom && cam.zoom > 0 ? cam.zoom : 1;
    const vw = this.scale?.width || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const vh = this.scale?.height || (typeof window !== 'undefined' ? window.innerHeight : 720);

    if (this.onPlayerScreenAnchorChange) {
      const shouldProjectPlayer =
        !this.isUiOverlayOpen &&
        (Boolean(this.buildModeType) || Boolean(this.lastEmittedTargetId) || Boolean(this.activeSeedItemId));
      if (!shouldProjectPlayer) {
        if (this.lastPlayerScreenAnchorKey !== 'none') {
          this.lastPlayerScreenAnchorKey = 'none';
          this.onPlayerScreenAnchorChange(null);
        }
      } else {
        const screenX = Math.round((pScreenX - cam.worldView.x) * z);
        const screenY = Math.round((pScreenY - cam.worldView.y) * z);
        const key = `${Math.round(screenX / 4)}|${Math.round(screenY / 4)}|${Math.round(vw)}|${Math.round(vh)}`;
        if (key !== this.lastPlayerScreenAnchorKey) {
          this.lastPlayerScreenAnchorKey = key;
          this.onPlayerScreenAnchorChange({
            x: screenX,
            y: screenY,
            viewportWidth: vw,
            viewportHeight: vh,
          });
        }
      }
    }

    if (this.onBuildTargetScreenAnchorChange) {
      if (!this.buildModeType || this.isUiOverlayOpen) {
        if (this.lastBuildTargetAnchorKey !== 'none') {
          this.lastBuildTargetAnchorKey = 'none';
          this.onBuildTargetScreenAnchorChange(null);
        }
      } else {
        const fp = BuildingSystem.getFootprint(this.buildModeType);
        const { x: ghostX, y: ghostY } = this.getFootprintWorldPos(
          this.selectedPlacementTile.tx,
          this.selectedPlacementTile.ty,
          fp.width,
          fp.height
        );
        this.emitBuildTargetScreenAnchor(ghostX, ghostY);
      }
    }
  }

  public guideToWaterWell(): void {
    this.showGameplayGuide({
      kind: 'action',
      badgeIcon: '💧',
      title: 'ရွာရေတွင်း (Stone Well) သို့ သွားပါ',
      subtitle: 'ရေတွင်း (35, 87) အနီးတွင် [E] နှိပ်၍ ရေခပ်နိုင်ပါသည်',
      targetX: FARMING_SERVICE_ZONE.well.tileX,
      targetY: FARMING_SERVICE_ZONE.well.tileY,
      targetLabel: 'ရွာရေတွင်း',
      durationMs: 6500,
      cooldownKey: 'water_well_guide',
      cooldownMs: 2500,
    });
  }

  public setSelectiveWateringMode(enabled: boolean, preselectPlotId?: string): void {
    if (enabled) {
      if (this.buildModeType) this.setBuildMode(null);
      if (this.activeSeedItemId) this.setPlantingSeed(null);
      this.waterBucketState = transitionBucketOnWateringMode(true, this.networkSystem?.playerWaterUnits ?? 0);
    } else {
      this.stowWaterBucket();
    }
    this.selectiveWateringActive = enabled;
    this.activeWateringPlotId = enabled && preselectPlotId ? preselectPlotId : null;
    this.selectedWaterTiles.clear();
    this.placementCooldown = Date.now() + 220;

    if (enabled && preselectPlotId) {
      const avail = Math.max(0, this.networkSystem?.playerWaterUnits ?? 0);
      if (avail > 0) {
        const plot = FARM_PLOTS.find((p) => p.id === preselectPlotId);
        const plotDry = this.getWaterableCropStatesList(preselectPlotId)
          .filter((c) => {
            if (c.stage >= 4 || c.wateredToday) return false;
            if (!plot) return c.plotId === preselectPlotId;
            return (
              c.plotId === plot.id ||
              (c.tx >= plot.bounds.minX &&
                c.tx <= plot.bounds.maxX &&
                c.ty >= plot.bounds.minY &&
                c.ty <= plot.bounds.maxY)
            );
          })
          .sort((a, b) => a.ty - b.ty || a.tx - b.tx);
        for (const c of plotDry.slice(0, avail)) {
          this.selectedWaterTiles.set(`${c.tx},${c.ty}`, { tx: c.tx, ty: c.ty });
        }
      }
    }

    if (!this.wateringOverlayGfx && this.add && enabled) {
      this.wateringOverlayGfx = this.add.graphics().setDepth(25036);
    }
    this.redrawSelectiveWateringOverlay();
    this.emitSelectiveWateringState();
  }

  public clearSelectiveWateringTiles(): void {
    this.selectedWaterTiles.clear();
    this.redrawSelectiveWateringOverlay();
    this.emitSelectiveWateringState();
  }

  private getWaterableCropStatesList(focusPlotId?: string | null): PlantedCropTileState[] {
    const owners = this.buildingSystem?.farmPlotOwners || {};
    const map = this.networkSystem?.farmCropTiles || {};
    const list: PlantedCropTileState[] = [];
    const targetPlotId = focusPlotId ?? this.activeWateringPlotId;
    for (const crop of Object.values(map)) {
      if (!crop) continue;
      const plot = getFarmPlotAtTile(crop.tx, crop.ty);
      if (!plot) continue;
      const plotOwner = owners[plot.id];
      if (!plotOwner) continue;
      if (targetPlotId && plot.id !== targetPlotId) {
        // Always include player's own crops OR focused neighbor plot crops
        const effectiveUid = this.networkSystem?.localPlayerId || this.playerProfile?.name;
        const isMine = Boolean(effectiveUid && plotOwner.ownerId === effectiveUid);
        if (!isMine) continue;
      }
      list.push(crop);
    }
    return list;
  }

  private emitSelectiveWateringState(): void {
    const currentWater = Math.max(0, this.networkSystem?.playerWaterUnits ?? 0);
    const maxCapacity = Math.max(0, this.networkSystem?.playerMaxWaterUnits ?? 0);
    const waterableCrops = this.getWaterableCropStatesList(this.activeWateringPlotId);
    const plantedCount = waterableCrops.length;

    // Prune selections that are no longer valid dry crops or exceed water
    for (const [k, pos] of Array.from(this.selectedWaterTiles.entries())) {
      const crop = this.networkSystem?.farmCropTiles?.[k];
      if (!crop || crop.stage >= 4 || crop.wateredToday) {
        this.selectedWaterTiles.delete(k);
      } else if (this.selectedWaterTiles.size > currentWater) {
        this.selectedWaterTiles.delete(k);
      } else {
        void pos;
      }
    }

    const selectedTiles = Array.from(this.selectedWaterTiles.values());
    const selectedCount = selectedTiles.length;
    this.onSelectiveWateringStateChange?.({
      active: this.selectiveWateringActive,
      maxCapacity,
      currentWater,
      plantedCount,
      selectedCount,
      selectedTiles,
      remainingAfter: Math.max(0, currentWater - selectedCount),
    });
  }

  private redrawSelectiveWateringOverlay(): void {
    const g = this.wateringOverlayGfx;
    if (!g) return;
    g.clear();
    if (!this.selectiveWateringActive) {
      g.setVisible(false);
      return;
    }
    g.setVisible(true);

    const drawIsoTile = (tx: number, ty: number, fillCol: number, fillAlpha: number, lineCol: number, lineAlpha: number, lineWidth = 2) => {
      const n = MapSystem.tileToWorld(tx - 0.45, ty - 0.45);
      const e = MapSystem.tileToWorld(tx + 0.45, ty - 0.45);
      const s = MapSystem.tileToWorld(tx + 0.45, ty + 0.45);
      const w = MapSystem.tileToWorld(tx - 0.45, ty + 0.45);
      if (fillAlpha > 0) {
        g.fillStyle(fillCol, fillAlpha);
        g.beginPath();
        g.moveTo(n.x, n.y + 16);
        g.lineTo(e.x, e.y + 16);
        g.lineTo(s.x, s.y + 16);
        g.lineTo(w.x, w.y + 16);
        g.closePath();
        g.fillPath();
      }
      g.lineStyle(lineWidth, lineCol, lineAlpha);
      g.beginPath();
      g.moveTo(n.x, n.y + 16);
      g.lineTo(e.x, e.y + 16);
      g.lineTo(s.x, s.y + 16);
      g.lineTo(w.x, w.y + 16);
      g.closePath();
      g.strokePath();
    };

    const waterableCrops = this.getWaterableCropStatesList(this.activeWateringPlotId);
    for (const c of waterableCrops) {
      const key = `${c.tx},${c.ty}`;
      if (c.stage >= 4) {
        drawIsoTile(c.tx, c.ty, 0xfde047, 0.08, 0xfde047, 0.36, 1.5);
      } else if (c.wateredToday) {
        drawIsoTile(c.tx, c.ty, 0x0284c7, 0.08, 0x0284c7, 0.34, 1.5);
      } else if (this.selectedWaterTiles.has(key)) {
        drawIsoTile(c.tx, c.ty, 0x06b6d4, 0.36, 0x67e8f9, 0.98, 2.8);
      } else {
        drawIsoTile(c.tx, c.ty, 0x38bdf8, 0.14, 0x38bdf8, 0.78, 2);
      }
    }
  }

  private handleSelectiveWaterTileClick(tx: number, ty: number): void {
    const key = `${tx},${ty}`;
    const crop = this.cropTileVisuals.get(key)?.state || this.networkSystem?.farmCropTiles?.[key];
    const plot = getFarmPlotAtTile(tx, ty);
    const plotOwner = plot ? this.buildingSystem?.farmPlotOwners?.[plot.id] : undefined;

    if (!crop) {
      SoundSynth.playRustle();
      this.spawnFloatingText(tx, ty, '🌱 အပင်စိုက်ထားသော အကွက်ကို ရွေးချယ်ပါ', '#fde68a');
      return;
    }

    if (!plot || !plotOwner) {
      SoundSynth.playRustle();
      this.spawnFloatingText(tx, ty, 'ပိုင်ဆိုင်သူရှိသော မြေကွက်အတွင်း၌သာ ရေလောင်းနိုင်ပါသည်', '#f87171');
      return;
    }

    if (crop.stage >= 4) {
      SoundSynth.playRustle();
      this.spawnFloatingText(tx, ty, '✨ ရိတ်သိမ်းရန် အသင့်ဖြစ်နေပါပြီ', '#fde047');
      return;
    }

    if (crop.wateredToday) {
      SoundSynth.playRustle();
      this.spawnFloatingText(tx, ty, '💧 ယနေ့ ရေလောင်းပြီးသားဖြစ်ပါသည်', '#7dd3fc');
      return;
    }

    if (this.selectedWaterTiles.has(key)) {
      this.selectedWaterTiles.delete(key);
      SoundSynth.playRustle();
    } else {
      const avail = this.networkSystem?.playerWaterUnits ?? 0;
      if (avail <= 0) {
        SoundSynth.playRustle();
        this.spawnFloatingText(
          tx,
          ty,
          '💧 ရေပုံးထဲတွင် ရေမရှိပါ — ရွာရေတွင်း (35,87) မှ ရေခပ်ပါ',
          '#fbbf24'
        );
        return;
      }
      if (this.selectedWaterTiles.size >= avail) {
        SoundSynth.playRustle();
        this.spawnFloatingText(tx, ty, `💧 ယူထားသော ရေ (${avail} ယူနစ်) ပြည့်နေပါပြီ`, '#fbbf24');
        return;
      }
      this.selectedWaterTiles.set(key, { tx, ty });
      SoundSynth.playRustle();
    }

    this.redrawSelectiveWateringOverlay();
    this.emitSelectiveWateringState();
  }

  public async submitSelectiveWateringBatch(
    overrideTiles?: Array<{ tx: number; ty: number }>
  ): Promise<{
    ok: boolean;
    wateredCount: number;
    waterUnits: number;
    maxWaterUnits: number;
    reason?: string;
  }> {
    const targets = overrideTiles ?? Array.from(this.selectedWaterTiles.values());
    if (targets.length === 0) {
      return {
        ok: false,
        wateredCount: 0,
        waterUnits: this.networkSystem.playerWaterUnits,
        maxWaterUnits: this.networkSystem.playerMaxWaterUnits,
        reason: 'ရေလောင်းမည့် သီးနှံကွက် ရွေးချယ်ထားခြင်းမရှိပါ',
      };
    }

    const res = await this.networkSystem.waterCropsBatch(targets);
    if (res.farmCropTiles) {
      this.syncFarmCropTiles(res.farmCropTiles);
    }

    if (res.ok && res.wateredTiles.length > 0) {
      SoundSynth.playWater();
      for (const wt of res.wateredTiles) {
        this.spawnCropActionEffects(wt.tx, wt.ty, 'water');
      }
      this.spawnFloatingText(
        res.wateredTiles[0].tx,
        res.wateredTiles[0].ty,
        `💧 သီးနှံ ${res.wateredTiles.length} ကွက် ရေလောင်းပြီး!`,
        '#38bdf8'
      );
      this.setSelectiveWateringMode(false);
      this.stowWaterBucket();
    } else {
      SoundSynth.playRustle();
      this.spawnFloatingText(
        this.playerTileX,
        this.playerTileY,
        res.reason || 'ရေလောင်း၍မရပါ',
        '#fbbf24'
      );
    }

    return {
      ok: Boolean(res.ok),
      wateredCount: res.wateredTiles?.length ?? 0,
      waterUnits: res.waterUnits ?? this.networkSystem.playerWaterUnits,
      maxWaterUnits: res.maxWaterUnits ?? this.networkSystem.playerMaxWaterUnits,
      reason: res.reason,
    };
  }

  private async triggerCropWater(crop: PlantedCropTileState): Promise<void> {
    const now = Date.now();
    if (now - this.lastCropActionSentAt < 380) return;
    this.lastCropActionSentAt = now;

    if (this.networkSystem.status !== 'connected') {
      SoundSynth.playRustle();
      this.spawnFloatingText(crop.tx, crop.ty, 'အွန်လိုင်းဆာဗာ ချိတ်ဆက်ထားမှ ရေလောင်းနိုင်ပါသည်', '#fbbf24');
      return;
    }

    const dx = crop.tx - this.playerTileX;
    const dy = crop.ty - this.playerTileY;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (Math.abs(dx) > 0.05) this.playerDirection = dx >= 0 ? 'right' : 'left';
    } else {
      if (Math.abs(dy) > 0.05) this.playerDirection = dy >= 0 ? 'down' : 'up';
    }

    const res = await this.networkSystem.waterCrop(crop.tx, crop.ty);
    if (res.farmCropTiles) {
      this.syncFarmCropTiles(res.farmCropTiles);
    }
    if (res.ok) {
      const spec = getCropById(crop.cropId);
      SoundSynth.playWater();
      this.spawnCropActionEffects(crop.tx, crop.ty, 'water');
      this.waterBucketState = transitionBucketOnWateringComplete(
        this.networkSystem.playerWaterUnits,
        this.time?.now ?? Date.now()
      );
      this.spawnFloatingText(
        crop.tx,
        crop.ty,
        `💧 ${spec?.nameMy || 'အပင်'} ရေလောင်းပြီး!`,
        '#38bdf8'
      );
    } else {
      SoundSynth.playRustle();
      this.spawnFloatingText(crop.tx, crop.ty, res.reason || 'ရေလောင်း၍မရပါ', '#fbbf24');
    }
  }

  private async triggerCropHarvest(crop: PlantedCropTileState): Promise<void> {
    const now = Date.now();
    if (now - this.lastCropActionSentAt < 380) return;
    this.lastCropActionSentAt = now;

    if (this.networkSystem.status !== 'connected') {
      SoundSynth.playRustle();
      this.spawnFloatingText(crop.tx, crop.ty, 'အွန်လိုင်းဆာဗာ ချိတ်ဆက်ထားမှ ရိတ်သိမ်းနိုင်ပါသည်', '#fbbf24');
      return;
    }

    const spec = getCropById(crop.cropId);
    if (spec && !this.inventorySystem.canFitItem(spec.cropItemId, spec.harvestYield)) {
      SoundSynth.playRustle();
      this.spawnFloatingText(crop.tx, crop.ty, '🎒 အိတ်ထဲတွင် နေရာလွတ်မရှိပါ', '#f87171');
      return;
    }

    const dx = crop.tx - this.playerTileX;
    const dy = crop.ty - this.playerTileY;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (Math.abs(dx) > 0.05) this.playerDirection = dx >= 0 ? 'right' : 'left';
    } else {
      if (Math.abs(dy) > 0.05) this.playerDirection = dy >= 0 ? 'down' : 'up';
    }

    const res = await this.networkSystem.harvestCrop(crop.tx, crop.ty);
    if (res.farmCropTiles) {
      this.syncFarmCropTiles(res.farmCropTiles);
    }
    if (res.ok) {
      SoundSynth.playHarvest();
      this.spawnCropActionEffects(crop.tx, crop.ty, 'harvest', crop.cropId);
      const qty = res.quantity ?? spec?.harvestYield ?? 1;
      const label = spec ? `${spec.cropIcon} ${spec.nameMy}` : 'သီးနှံ';
      this.spawnFloatingText(crop.tx, crop.ty, `✨ +${qty} ${label}`, '#fde047');
    } else {
      SoundSynth.playRustle();
      this.spawnFloatingText(crop.tx, crop.ty, res.reason || 'ရိတ်သိမ်း၍မရပါ', '#fbbf24');
    }
  }

  private spawnCropActionEffects(
    tx: number,
    ty: number,
    kind: 'plant' | 'water' | 'harvest',
    cropId?: string
  ): void {
    const wp = MapSystem.tileToWorld(tx, ty);
    const depth = (tx + ty) * 100 + 68;
    const maxBursts = Math.max(1, this.qualityProfile.cropParticleCap);

    if (kind === 'plant') {
      const count = Math.min(5, maxBursts);
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * 0.9 + (i / Math.max(1, count - 1)) * Math.PI * 0.8 + (Math.random() - 0.5) * 0.25;
        const dist = 8 + Math.random() * 10;
        const lifeSec = 0.34;
        this.spawnTransientParticle({
          x: wp.x + (Math.random() - 0.5) * 8,
          y: wp.y + 12,
          texKey: 'fx_soil_clod',
          depth,
          vx: (Math.cos(angle) * dist) / lifeSec,
          vy: (Math.sin(angle) * dist + 5) / lifeSec,
          lifeSec,
          startScale: 1,
          endScale: 0.75,
          startAlpha: 1,
          rotSpeed: (Math.random() - 0.5) * 320,
        });
      }
      return;
    }

    if (kind === 'water') {
      this.spawnTransientParticle({
        x: wp.x,
        y: wp.y + 15,
        texKey: 'fx_water_rain_ripple',
        depth: depth - 40,
        vx: 0,
        vy: 0,
        lifeSec: 0.42,
        startScale: 0.45,
        endScale: 1.25,
        startAlpha: 0.85,
      });

      const dropCount = Math.min(6, maxBursts);
      for (let i = 0; i < dropCount; i++) {
        const startY = wp.y - 6 - Math.random() * 8;
        const lifeSec = 0.32 + i * 0.028;
        this.spawnTransientParticle({
          x: wp.x + (Math.random() - 0.5) * 18,
          y: startY,
          texKey: 'fx_rain_splash',
          depth,
          vx: 0,
          vy: (wp.y + 14 + Math.random() * 4 - startY) / lifeSec,
          lifeSec,
          startScale: 0.75,
          endScale: 0.4,
          startAlpha: 0.95,
          tint: 0x38bdf8,
        });
      }
      return;
    }

    // Species/Category-matched harvest effect (purely visual, pooled for mobile smoothness)
    const fxProfile = getCropHarvestEffectProfile(cropId || 'wheat');
    this.localCombatTool = fxProfile.kind === 'tuber_dig' ? 'pickaxe' : 'scythe';
    this.localCombatSwingStartedAt = this.time.now;
    this.localCombatSwingUntil = this.time.now + 340;

    if (fxProfile.showCutStubble) {
      this.spawnTransientParticle({
        x: wp.x,
        y: wp.y + 12,
        texKey: 'fx_harvest_stubble',
        depth: depth - 36,
        vx: 0,
        vy: 0,
        lifeSec: 0.58,
        startScale: 1,
        endScale: 0.78,
        startAlpha: 0.92,
      });
    }

    const burstCount = Math.min(fxProfile.burstCount, maxBursts);

    if (fxProfile.kind === 'tuber_dig') {
      for (let i = 0; i < burstCount; i++) {
        const isTuber = i % 2 === 0;
        const texKey = isTuber ? 'fx_harvest_tuber' : 'fx_soil_clod';
        const angle = -Math.PI * 0.88 + (i / Math.max(1, burstCount - 1)) * Math.PI * 0.76;
        const dist = 10 + Math.random() * 12;
        const lifeSec = isTuber ? 0.48 : 0.36;
        const startY = wp.y + 10;
        this.spawnTransientParticle({
          x: wp.x + (Math.random() - 0.5) * 6,
          y: startY,
          texKey,
          depth,
          vx: (Math.cos(angle) * dist) / lifeSec,
          vy: ((isTuber ? -22 : -14) + Math.sin(angle) * 6) / lifeSec,
          lifeSec,
          startScale: 0.9,
          endScale: isTuber ? 1.1 : 0.75,
          startAlpha: 1,
          rotSpeed: (Math.random() - 0.5) * 280,
        });
      }
      return;
    }

    if (fxProfile.kind === 'flower_clip') {
      for (let i = 0; i < burstCount; i++) {
        const isSparkle = i === 0 || i === 4;
        const angle = (i / Math.max(1, burstCount)) * Math.PI * 2;
        const dist = 12 + Math.random() * 12;
        const lifeSec = 0.54;
        this.spawnTransientParticle({
          x: wp.x + (Math.random() - 0.5) * 10,
          y: wp.y - 2,
          texKey: isSparkle ? 'fx_harvest_sparkle' : 'fx_harvest_petal',
          depth,
          vx: (Math.cos(angle) * dist) / lifeSec,
          vy: (Math.sin(angle) * dist * 0.55 + 8) / lifeSec,
          lifeSec,
          startScale: 1,
          endScale: isSparkle ? 0.65 : 0.8,
          startAlpha: 1,
          rotSpeed: (Math.random() - 0.5) * 320,
          tint: isSparkle ? undefined : fxProfile.particleColorHex,
        });
      }
      return;
    }

    if (fxProfile.kind === 'grain_reap') {
      for (let i = 0; i < burstCount; i++) {
        const texKey = i % 3 === 0 ? 'fx_harvest_sparkle' : i % 2 === 0 ? 'fx_harvest_chaff' : 'fx_chip_grass';
        const angle = -Math.PI * 0.85 + (i / Math.max(1, burstCount - 1)) * Math.PI * 0.7;
        const dist = 12 + Math.random() * 14;
        const lifeSec = 0.46;
        this.spawnTransientParticle({
          x: wp.x,
          y: wp.y + 3,
          texKey,
          depth,
          vx: (Math.cos(angle) * dist) / lifeSec,
          vy: (Math.sin(angle) * dist * 0.7 - 8) / lifeSec,
          lifeSec,
          startScale: 1,
          endScale: 0.6,
          startAlpha: 1,
          rotSpeed: (Math.random() - 0.5) * 320,
        });
      }
      return;
    }

    // vine_pick / bush_pick / gourd_lift: species-colored produce sparkles + foliage burst
    for (let i = 0; i < burstCount; i++) {
      const angle = (i / Math.max(1, burstCount)) * Math.PI * 2;
      const dist = 11 + Math.random() * 12;
      const isTintPetal = i % 2 === 1;
      const texKey = i === 0 || i === 4 ? 'fx_harvest_sparkle' : isTintPetal ? 'fx_harvest_petal' : 'fx_chip_grass';
      const lifeSec = 0.44;
      this.spawnTransientParticle({
        x: wp.x,
        y: wp.y + 4,
        texKey,
        depth,
        vx: (Math.cos(angle) * dist) / lifeSec,
        vy: (Math.sin(angle) * dist * 0.65 - 10) / lifeSec,
        lifeSec,
        startScale: 1,
        endScale: 0.65,
        startAlpha: 1,
        rotSpeed: (Math.random() - 0.5) * 280,
        tint: isTintPetal ? fxProfile.particleColorHex : undefined,
      });
    }
  }

  public showGameplayGuide(options: {
    kind: 'merchant' | 'crafting' | 'fishing' | 'action';
    badgeIcon: string;
    title: string;
    subtitle: string;
    targetX: number;
    targetY: number;
    targetLabel?: string;
    requirements?: GuidanceRequirementItem[];
    autoCloseOnShop?: boolean;
    autoCloseOnCraft?: boolean;
    dismissWhenHasItem?: ItemId | null;
    durationMs?: number;
    cooldownKey?: string;
    cooldownMs?: number;
  }): boolean {
    const now = Date.now();
    if (options.cooldownKey) {
      const cooldownUntil = this.guidanceCooldowns.get(options.cooldownKey) ?? 0;
      if (now < cooldownUntil && this.merchantGuideUntil > now) {
        return false;
      }
      this.guidanceCooldowns.set(options.cooldownKey, now + (options.cooldownMs ?? 3500));
    }

    this.merchantGuideKind = options.kind;
    this.merchantGuideBadgeIcon = options.badgeIcon;
    this.merchantGuideTitle = options.title;
    this.merchantGuideSubtitle = options.subtitle;
    this.merchantGuideTargetX = options.targetX;
    this.merchantGuideTargetY = options.targetY;
    this.merchantGuideTargetLabel = options.targetLabel ?? '';
    this.merchantGuideRequirements = options.requirements;
    this.merchantGuideAutoCloseOnShop = Boolean(options.autoCloseOnShop);
    this.merchantGuideAutoCloseOnCraft = Boolean(options.autoCloseOnCraft);
    this.merchantGuideDismissItemId = options.dismissWhenHasItem ?? null;
    this.merchantGuideUntil = now + (options.durationMs ?? 5800);
    this.lastMerchantGuideKey = '';
    this.updateMerchantGuide();
    return true;
  }

  public showFishingRodGuidance(): boolean {
    const hasRod = this.inventorySystem.hasItem('rod_basic', 1);
    const woodHave = this.inventorySystem.getItemCount('wood');
    const fiberHave = this.inventorySystem.getItemCount('fiber');
    const coins = this.playerProfile?.coins ?? 0;
    const spec = WorldScene.buildFishingGuidanceSpec(hasRod, woodHave, fiberHave, coins);
    if (!spec) return false;
    return this.showGameplayGuide({
      ...spec,
      durationMs: 6200,
      cooldownKey: 'fishing_norod',
      cooldownMs: 3500,
    });
  }

  public showCraftingStationGuide(title = 'ပစ္စည်းဖန်တီးခုံသို့ သွားပါ', subtitle = 'Crafting Station [33,25] အနီးတွင် ဖန်တီးနိုင်သည်'): boolean {
    return this.showGameplayGuide({
      kind: 'crafting',
      badgeIcon: '🔨',
      title,
      subtitle,
      targetX: CRAFTING_STATION_LOCATION.tileX,
      targetY: CRAFTING_STATION_LOCATION.tileY,
      targetLabel: 'Crafting Station',
      autoCloseOnCraft: true,
      durationMs: 5500,
      cooldownKey: 'craft_station_guide',
      cooldownMs: 3200,
    });
  }

  public showMerchantGuide(title: string, subtitle: string, durationMs = 6000): void {
    this.showGameplayGuide({
      kind: 'merchant',
      badgeIcon: '🏪',
      title,
      subtitle,
      targetX: MERCHANT_LOCATION.tileX,
      targetY: MERCHANT_LOCATION.tileY,
      targetLabel: 'Barnaby ဆိုင်',
      autoCloseOnShop: true,
      durationMs,
      cooldownKey: 'merchant_guide',
      cooldownMs: 3200,
    });
  }

  public dismissMerchantGuide(): void {
    this.merchantGuideUntil = 0;
    this.merchantGuideRequirements = undefined;
    if (this.lastMerchantGuideKey !== '') {
      this.lastMerchantGuideKey = '';
      this.onMerchantGuideChange?.(null);
    }
  }

  private updateMerchantGuide(): void {
    if (!this.onMerchantGuideChange) return;
    const now = Date.now();
    const resolvedByShop = this.merchantGuideAutoCloseOnShop && this.isNearShop;
    const resolvedByCraft = this.merchantGuideAutoCloseOnCraft && this.isNearCraftStation;
    const resolvedByItem = Boolean(
      this.merchantGuideDismissItemId &&
        this.inventorySystem?.hasItem(this.merchantGuideDismissItemId, 1)
    );

    if (this.merchantGuideUntil <= now || resolvedByShop || resolvedByCraft || resolvedByItem) {
      if (this.lastMerchantGuideKey !== '') {
        this.lastMerchantGuideKey = '';
        this.merchantGuideUntil = 0;
        this.merchantGuideRequirements = undefined;
        this.onMerchantGuideChange(null);
      }
      return;
    }

    const dx = this.merchantGuideTargetX - this.playerTileX;
    const dy = this.merchantGuideTargetY - this.playerTileY;
    const distanceTiles = Math.max(1, Math.round(Math.hypot(dx, dy)));

    // Convert grid delta into isometric screen space so compass arrow matches player view
    const screenDx = dx - dy;
    const screenDy = (dx + dy) * 0.5;
    const angleDeg = Math.round(Math.atan2(screenDy, screenDx) * (180 / Math.PI));

    let directionLabelMy = 'အရှေ့';
    if (angleDeg >= -22 && angleDeg < 22) directionLabelMy = 'အရှေ့ဘက်';
    else if (angleDeg >= 22 && angleDeg < 67) directionLabelMy = 'အရှေ့တောင်';
    else if (angleDeg >= 67 && angleDeg < 112) directionLabelMy = 'တောင်ဘက်';
    else if (angleDeg >= 112 && angleDeg < 157) directionLabelMy = 'အနောက်တောင်';
    else if (angleDeg >= 157 || angleDeg < -157) directionLabelMy = 'အနောက်ဘက်';
    else if (angleDeg >= -157 && angleDeg < -112) directionLabelMy = 'အနောက်မြောက်';
    else if (angleDeg >= -112 && angleDeg < -67) directionLabelMy = 'မြောက်ဘက်';
    else directionLabelMy = 'အရှေ့မြောက်';

    const reqSig = this.merchantGuideRequirements
      ? this.merchantGuideRequirements.map((r) => `${r.itemId}:${r.have}/${r.need}`).join(',')
      : '';
    const key = `${this.merchantGuideKind}|${this.merchantGuideTitle}|${distanceTiles}|${directionLabelMy}|${reqSig}`;
    if (key !== this.lastMerchantGuideKey) {
      this.lastMerchantGuideKey = key;
      this.onMerchantGuideChange({
        active: true,
        title: this.merchantGuideTitle,
        subtitle: this.merchantGuideSubtitle,
        targetX: this.merchantGuideTargetX,
        targetY: this.merchantGuideTargetY,
        distanceTiles,
        directionLabelMy,
        angleDeg,
        kind: this.merchantGuideKind,
        badgeIcon: this.merchantGuideBadgeIcon,
        targetLabel: this.merchantGuideTargetLabel,
        requirements: this.merchantGuideRequirements,
      });
    }
  }

  public setZoom(zoom: number, immediate = false): void {
    const clamped = WorldScene.clampZoom(zoom);
    this.camTargetZoom = clamped;
    this.hasManualZoom = true;
    if (immediate && this.cameras?.main) {
      this.cameras.main.setZoom(clamped);
      const target = this.getDesiredCameraTarget(clamped);
      this.camFollowX = WorldScene.snapToPixelGrid(target.x, clamped);
      this.camFollowY = WorldScene.snapToPixelGrid(target.y, clamped);
      this.cameras.main.centerOn(this.camFollowX, this.camFollowY);
    }
  }

  public adjustZoom(delta: number): void {
    const base = this.camTargetZoom || this.cameras.main?.zoom || 1.125;
    const stepped = Math.round((base + delta) / WorldScene.ZOOM_STEP) * WorldScene.ZOOM_STEP;
    this.setZoom(stepped);
  }

  public resetZoom(): void {
    this.hasManualZoom = false;
    this.camTargetZoom = WorldScene.computeRecommendedZoom(this.scale.width, this.scale.height);
  }

  public getTargetZoom(): number {
    return this.camTargetZoom;
  }

  public getZoom(): number {
    return this.cameras.main ? this.cameras.main.zoom : this.camTargetZoom;
  }

  /**
   * Step 95: Viewport-culled, collision-safe living Pet Companion simulation & rendering.
   * Free-plan friendly: local smooth AI + low-frequency throttled owner position sync.
   */
  private updatePetCompanions(
    time: number,
    delta: number,
    camView: Phaser.Geom.Rectangle | null,
    hasCamView: boolean,
    cullPad: number
  ): void {
    for (const dp of this.petDisplaySprites) {
      if (!dp.sprite.active) continue;
      const breath = Math.sin(time * 0.0032 + dp.phase) * 0.03;
      const baseScale = Math.abs(dp.sprite.scaleX) || 0.9;
      dp.sprite.setScale(dp.sprite.scaleX < 0 ? -baseScale : baseScale, baseScale * (1 + breath));
    }

    if (!this.networkSystem) return;
    const pets = (this.networkSystem.playerPets || {}) as Record<string, PlayerPetRecord>;
    const states = (this.networkSystem.petStates || {}) as Record<string, PetMotionState>;
    const careMap = (this.networkSystem.petCareState || {}) as Record<string, PetCareState>;
    const localUid = this.networkSystem.localPlayerId || '';
    const dt = Math.min(delta / 1000, 0.05);

    const activeIds = new Set<string>();
    for (const [petId, rec] of Object.entries(pets)) {
      const st = states[petId];
      if (!st || st.locationScope !== 'world') continue;
      const breed = getPetBreedDef(rec.breedId);
      if (!breed || !this.textures.exists(breed.spriteKey)) continue;
      activeIds.add(petId);

      let vis = this.worldPetVisuals.get(petId);
      if (!vis) {
        const wp = MapSystem.tileToWorld(st.tileX, st.tileY);
        const sprite = this.add
          .sprite(wp.x, wp.y + 16, breed.spriteKey, 0)
          .setOrigin(0.5, 0.88)
          .setScale(breed.scale)
          .setInteractive({ useHandCursor: true });
        sprite.on('pointerdown', () => {
          if (this.onSelectPet) this.onSelectPet(petId);
        });
        const nameText = createCrispWorldText(this, wp.x, wp.y - 24, rec.name, 'npc', {
          color: '#fef3c7',
          backgroundColor: 'rgba(18, 22, 28, 0.78)',
        })
          .setOrigin(0.5)
          .setDepth(25052);
        const hungerText = this.add
          .text(wp.x, wp.y - 38, rec.species === 'dog' ? '🍖' : '🐟', {
            fontSize: '12px',
          })
          .setOrigin(0.5)
          .setDepth(25053)
          .setVisible(false);
        vis = {
          sprite,
          nameText,
          hungerText,
          tileX: st.tileX,
          tileY: st.tileY,
          facing: st.facing || 'down',
          phase: (petId.length * 1.7) % 6.28,
          lastBurstAt: 0,
        };
        this.worldPetVisuals.set(petId, vis);
      }

      if (vis.nameText.text !== rec.name) vis.nameText.setText(rec.name);

      const isMine = Boolean(localUid && rec.ownerId === localUid);
      let animPose = 0;
      let isMovingNow = false;

      if (st.mode === 'carried' && st.carriedByUid) {
        if (st.carriedByUid === localUid) {
          vis.tileX = this.playerTileX;
          vis.tileY = this.playerTileY + 0.08;
        } else {
          const remote = this.networkSystem.remotePlayers.get(st.carriedByUid);
          if (remote) {
            vis.tileX = remote.tileX;
            vis.tileY = remote.tileY + 0.08;
          }
        }
        animPose = 5; // happy when carried
      } else if (isMine && st.mode === 'follow' && rec.species === 'dog') {
        const targetX = this.playerTileX - (this.playerDirection === 'right' ? 1.05 : -1.05);
        const targetY = this.playerTileY + 0.35;
        const dx = targetX - vis.tileX;
        const dy = targetY - vis.tileY;
        const dist = Math.hypot(dx, dy);
        if (dist > 10.5) {
          if (this.mapSystem.isWalkable(targetX, targetY)) {
            vis.tileX = targetX;
            vis.tileY = targetY;
          }
        } else if (dist > 0.35) {
          const isRunning = dist > 2.6;
          const speed = isRunning ? 4.6 : 2.9;
          const nx = vis.tileX + (dx / dist) * speed * dt;
          const ny = vis.tileY + (dy / dist) * speed * dt;
          if (this.mapSystem.isWalkable(nx, vis.tileY)) vis.tileX = nx;
          if (this.mapSystem.isWalkable(vis.tileX, ny)) vis.tileY = ny;
          vis.facing = dx < -0.05 ? 'left' : dx > 0.05 ? 'right' : vis.facing;
          isMovingNow = true;
          // Distinct dog trot vs bounding sprint
          animPose = isRunning
            ? Math.floor(time / 120) % 2 === 0
              ? 2
              : 1
            : Math.floor(time / 165) % 2 === 0
            ? 0
            : 1;
          this.networkSystem.sendSyncPetPos(
            petId,
            Number(vis.tileX.toFixed(2)),
            Number(vis.tileY.toFixed(2)),
            vis.facing,
            isRunning ? 'run' : 'walk',
            'world'
          );
        } else {
          // Friendly attentive sit / occasional happy wag
          animPose = st.animation === 'happy' ? 5 : Math.floor((time + vis.phase * 700) / 2000) % 3 === 0 ? 3 : 0;
        }
      } else if (isMine && (st.mode === 'home' || (st.mode === 'roam_outdoor' && rec.species === 'cat'))) {
        const dx = st.homeTileX - vis.tileX;
        const dy = st.homeTileY - vis.tileY;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.28 && st.mode === 'home') {
          const speed = rec.species === 'cat' ? 1.85 : 2.4;
          const nx = vis.tileX + (dx / dist) * speed * dt;
          const ny = vis.tileY + (dy / dist) * speed * dt;
          if (this.mapSystem.isWalkable(nx, ny)) {
            vis.tileX = nx;
            vis.tileY = ny;
          } else {
            vis.tileX = st.homeTileX;
            vis.tileY = st.homeTileY;
          }
          vis.facing = dx < -0.05 ? 'left' : 'right';
          isMovingNow = true;
          animPose = Math.floor(time / (rec.species === 'cat' ? 210 : 175)) % 2 === 0 ? 0 : 1;
        } else if (st.animation === 'happy') {
          animPose = 5;
        } else {
          const cycle = Math.floor((time + vis.phase * 1000) / 5200) % 3;
          animPose = cycle === 0 ? 3 : cycle === 1 ? 4 : 0; // sit / sleep / idle breathing
        }
      } else {
        const lerp = 1 - Math.exp(-8 * dt);
        vis.tileX += (st.tileX - vis.tileX) * lerp;
        vis.tileY += (st.tileY - vis.tileY) * lerp;
        const moveDist = Math.hypot(st.tileX - vis.tileX, st.tileY - vis.tileY);
        isMovingNow = moveDist > 0.1;
        animPose =
          st.animation === 'sleep'
            ? 4
            : st.animation === 'sit'
            ? 3
            : st.animation === 'happy'
            ? 5
            : st.animation === 'run' && isMovingNow
            ? Math.floor(time / 120) % 2 === 0
              ? 2
              : 1
            : isMovingNow
            ? Math.floor(time / 170) % 2
            : 0;
      }

      const wp = MapSystem.tileToWorld(vis.tileX, vis.tileY);
      const carriedLiftY = st.mode === 'carried' ? -22 : 0;
      const inView =
        !hasCamView ||
        !camView ||
        WorldScene.isPointInPaddedView(wp.x, wp.y + 16, camView.x, camView.y, camView.right, camView.bottom, cullPad);
      vis.sprite.setVisible(inView);
      vis.nameText.setVisible(inView && this.contextualHudVisible);
      const care = careMap[petId];
      const isHungry = Boolean(care && care.hunger < PET_HUNGRY_THRESHOLD);
      vis.hungerText.setVisible(inView && isHungry);

      if (!inView) continue;

      const isCat = rec.species === 'cat';
      const hop =
        animPose === 5 && !isMovingNow
          ? Math.abs(Math.sin(time * (isCat ? 0.008 : 0.013))) * (isCat ? -3.2 : -4.8)
          : animPose === 2 && isMovingNow
          ? Math.abs(Math.sin(time * 0.018)) * -2.6
          : 0;
      const breathScaleY =
        animPose === 0 || animPose === 4 ? 1 + Math.sin(time * 0.003 + vis.phase) * 0.032 : 1;
      vis.sprite.setScale(1, breathScaleY);
      vis.sprite.setPosition(wp.x, wp.y + 16 + carriedLiftY + hop);
      vis.sprite.setFrame(animPose);
      vis.sprite.setFlipX(vis.facing === 'right');
      vis.sprite.setDepth((vis.tileX + vis.tileY) * 100 + (st.mode === 'carried' ? 60 : 48));
      vis.nameText.setPosition(Math.round(wp.x), Math.round(wp.y - 24 + carriedLiftY));
      vis.hungerText.setPosition(
        Math.round(wp.x),
        Math.round(wp.y - 38 + carriedLiftY + Math.sin(time * 0.006) * 2)
      );

      if (care && care.lastSparkleAt > vis.lastBurstAt) {
        vis.lastBurstAt = care.lastSparkleAt;
        if (time > 1000 && Date.now() - care.lastSparkleAt < 5000) {
          this.spawnFloatingText(Math.round(vis.tileX), Math.round(vis.tileY) - 1, '✨❤️', '#fde047');
        }
      }
    }

    for (const [petId, vis] of Array.from(this.worldPetVisuals.entries())) {
      if (!activeIds.has(petId)) {
        vis.sprite.destroy();
        vis.nameText.destroy();
        vis.hungerText.destroy();
        this.worldPetVisuals.delete(petId);
      }
    }
  }
}
